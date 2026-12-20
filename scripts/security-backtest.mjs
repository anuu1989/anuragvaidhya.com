#!/usr/bin/env node
// Backtest: would the AI security review have caught past vulnerabilities?
//
// Runs anthropics/claude-code-security-review's eval tool on each PR in the
// cases file (the PR that introduced each issue), then scores the results:
//   - catch rate:      expect=catch cases where a finding lands on one of the case's files
//   - block rate:      of those, how many the gate would have blocked
//   - false blocks:    expect=no-block cases the gate would have blocked
//
// Needs: python3 with the tool's requirements installed, the `claude` CLI, git,
// ANTHROPIC_API_KEY, and GITHUB_TOKEN (or `gh auth login`). Each case costs a
// full review, so this asks for --yes before spending anything.
//
// Usage:
//   git clone https://github.com/anthropics/claude-code-security-review ../ccsr
//   pip install -r ../ccsr/claudecode/requirements.txt && npm i -g @anthropic-ai/claude-code
//   node scripts/security-backtest.mjs --tool ../ccsr --yes
//   node scripts/security-backtest.mjs --score-only        # re-score saved results
//
// Options: --cases <file> (default docs/security/backtest-cases.json),
//          --out <dir> (default security-backtest), --only <case id>

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { evaluate, DEFAULTS } from "./security-gate.mjs";

const ROOT = process.cwd();

function parseArgs(argv) {
  const args = { cases: "docs/security/backtest-cases.json", out: "security-backtest", yes: false, scoreOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yes") args.yes = true;
    else if (a === "--score-only") args.scoreOnly = true;
    else if (["--cases", "--out", "--tool", "--only"].includes(a)) args[a.slice(2)] = argv[++i];
    else throw new Error(`Unknown option ${a}`);
  }
  return args;
}

const resultPath = (out, pr) => {
  const [repo, number] = pr.split("#");
  return path.join(out, `pr_${repo.replace("/", "_")}_${number}.json`);
};

/** Pure: scores one case against the eval tool's saved result. */
export function scoreCase(testCase, result) {
  if (!result || result.success === false) {
    return { id: testCase.id, expect: testCase.expect, status: "error", detail: result?.error_message || "no result" };
  }
  const findings = result.full_findings ?? result.findings_summary ?? [];
  const onFiles = findings.filter((f) => testCase.files.some((file) => f.file === file || f.file?.endsWith(`/${file}`)));
  const gate = evaluate({ findings }, [], DEFAULTS);
  const blockedOnFiles = gate.blocking.some((f) => onFiles.includes(f));
  if (testCase.expect === "catch") {
    return {
      id: testCase.id,
      expect: "catch",
      status: onFiles.length ? "caught" : "missed",
      blocked: blockedOnFiles,
      detail: onFiles.map((f) => `${f.severity} ${f.category} (${f.confidence})`).join("; ") || `${findings.length} finding(s), none on the case's files`,
    };
  }
  return {
    id: testCase.id,
    expect: "no-block",
    status: gate.blocking.length ? "false block" : "ok",
    detail: gate.blocking.map((f) => `${f.file}: ${f.category}`).join("; ") || `${findings.length} finding(s), none blocking`,
  };
}

/** Pure: Markdown report from scored cases. */
export function report(scores) {
  const catches = scores.filter((s) => s.expect === "catch" && s.status !== "error");
  const negatives = scores.filter((s) => s.expect === "no-block" && s.status !== "error");
  const caught = catches.filter((s) => s.status === "caught").length;
  const blocked = catches.filter((s) => s.blocked).length;
  const falseBlocks = negatives.filter((s) => s.status === "false block").length;
  const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "n/a");
  return [
    "# Security review backtest",
    "",
    `- **Catch rate:** ${caught}/${catches.length} (${pct(caught, catches.length)}) past issues got a finding on the right file`,
    `- **Would have blocked:** ${blocked}/${catches.length} (${pct(blocked, catches.length)})`,
    `- **False blocks:** ${falseBlocks}/${negatives.length} known-safe PRs would have been blocked`,
    `- **Errors:** ${scores.filter((s) => s.status === "error").length}`,
    "",
    "| Case | Expected | Result | Blocked | Detail |",
    "|---|---|---|---|---|",
    ...scores.map((s) => `| ${s.id} | ${s.expect} | ${s.status} | ${s.blocked === undefined ? "–" : s.blocked ? "yes" : "no"} | ${String(s.detail).replace(/\\/g, "\\\\").replace(/\|/g, "\\|")} |`),
    "",
  ].join("\n");
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const { cases } = JSON.parse(readFileSync(args.cases, "utf8"));
  const selected = args.only ? cases.filter((c) => c.id === args.only) : cases;
  mkdirSync(args.out, { recursive: true });

  if (!args.scoreOnly) {
    if (!args.tool || !existsSync(path.join(args.tool, "claudecode/evals/run_eval.py"))) {
      throw new Error("--tool must point to a clone of anthropics/claude-code-security-review");
    }
    if (!process.env.ANTHROPIC_API_KEY) throw new Error("Set ANTHROPIC_API_KEY first");
    if (!args.yes) {
      console.log(`This runs ${selected.length} full review(s) on the Anthropic API and is billed. Re-run with --yes to go ahead.`);
      process.exit(1);
    }
    const env = {
      ...process.env,
      GITHUB_TOKEN: process.env.GITHUB_TOKEN || spawnSync("gh", ["auth", "token"], { encoding: "utf8" }).stdout.trim(),
      CLAUDE_MODEL: process.env.CLAUDE_MODEL || "claude-opus-5-5",
      // Same instructions CI uses. Note: today's threat model, so this is slightly optimistic.
      CUSTOM_SECURITY_SCAN_INSTRUCTIONS: path.join(ROOT, args.out, "scan-instructions.md"),
      FALSE_POSITIVE_FILTERING_INSTRUCTIONS: path.join(ROOT, ".github/security-review/false-positive-filtering.md"),
    };
    writeFileSync(
      env.CUSTOM_SECURITY_SCAN_INSTRUCTIONS,
      `${readFileSync(".github/security-review/scan-instructions.md", "utf8")}\n\n## Threat model (from the base branch)\n\n${readFileSync("THREAT_MODEL.md", "utf8")}`,
    );
    for (const c of selected) {
      console.log(`\n== ${c.id} (${c.pr})`);
      const run = spawnSync(
        "python3",
        ["-m", "claudecode.evals.run_eval", c.pr, "--output-dir", path.resolve(args.out), "--work-dir", path.resolve(args.out, "work")],
        { cwd: args.tool, env, stdio: "inherit" },
      );
      if (run.status !== 0) console.log(`(eval exited with ${run.status}; scoring whatever it saved)`);
    }
  }

  const scores = selected.map((c) => {
    const file = resultPath(args.out, c.pr);
    return scoreCase(c, existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null);
  });
  const md = report(scores);
  writeFileSync(path.join(args.out, "report.md"), md);
  console.log(`\n${md}\nSaved to ${path.join(args.out, "report.md")}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    console.error(`security-backtest: ${err.message}`);
    process.exit(1);
  }
}
