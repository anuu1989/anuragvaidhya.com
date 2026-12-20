#!/usr/bin/env node
// Decides whether the AI security review should block a pull request.
//
// Reads the results file written by anthropics/claude-code-security-review and
// blocks only on high-confidence HIGH findings that have no valid exception.
// Everything else is reported, never blocked. In advisory mode nothing blocks;
// the summary says what *would* have blocked.
//
// The workflow runs the copy of this script from the base branch, so a PR
// can't change its own gate. Exceptions are read from the base branch too: an
// exception has to be merged (and so reviewed) before the PR it covers.
//
// Usage:
//   node scripts/security-gate.mjs --results claudecode-results.json \
//     --exceptions .github/security-review/exceptions.json --mode advisory
//
// Exit codes: 0 pass (or advisory), 1 blocked.

import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const DEFAULTS = {
  // The reviewer's own confidence, 0-1. 0.9+ means "certain exploit path".
  minConfidence: 0.9,
  // The false-positive filter's score, 1-10. 8+ means "likely true vulnerability".
  minFilterScore: 8,
};

export const MAX_EXCEPTION_DAYS = 90;

function parseArgs(argv) {
  const args = { mode: "advisory", ...DEFAULTS };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i].replace(/^--/, "");
    const value = argv[i + 1];
    if (key === "results") args.results = value;
    else if (key === "exceptions") args.exceptions = value;
    else if (key === "mode") args.mode = value;
    else if (key === "min-confidence") args.minConfidence = Number(value);
    else if (key === "min-filter-score") args.minFilterScore = Number(value);
    else throw new Error(`Unknown option --${key}`);
  }
  if (!["advisory", "required"].includes(args.mode)) {
    throw new Error(`--mode must be "advisory" or "required", not "${args.mode}"`);
  }
  return args;
}

function readJson(path, fallback) {
  if (!path || !existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

/** Checks one exception entry. Returns an error message, or null if it is valid on `today`. */
export function exceptionProblem(entry, today = new Date()) {
  for (const field of ["file", "category", "reason", "approved_by", "approved_on", "expires"]) {
    if (!entry?.[field] || typeof entry[field] !== "string") return `missing "${field}"`;
  }
  const approved = new Date(entry.approved_on);
  const expires = new Date(entry.expires);
  if (Number.isNaN(approved.getTime()) || Number.isNaN(expires.getTime())) return "dates must be YYYY-MM-DD";
  if ((expires - approved) / 86_400_000 > MAX_EXCEPTION_DAYS) return `expires more than ${MAX_EXCEPTION_DAYS} days after approval`;
  if (expires < today) return `expired on ${entry.expires}`;
  return null;
}

/** Sorts findings into blocking, excepted and informational. Pure, so it can be tested. */
export function evaluate(results, exceptions, options = DEFAULTS, today = new Date()) {
  const findings = Array.isArray(results?.findings) ? results.findings : [];
  const valid = [];
  const invalidExceptions = [];
  for (const entry of Array.isArray(exceptions) ? exceptions : []) {
    const problem = exceptionProblem(entry, today);
    if (problem) invalidExceptions.push({ entry, problem });
    else valid.push(entry);
  }

  const blocking = [];
  const excepted = [];
  const info = [];
  for (const f of findings) {
    const confidence = Number(f.confidence ?? 0);
    const filterScore = Number(f._filter_metadata?.confidence_score ?? 10);
    const highConfidence =
      String(f.severity).toUpperCase() === "HIGH" &&
      confidence >= options.minConfidence &&
      filterScore >= options.minFilterScore;
    if (!highConfidence) {
      info.push(f);
      continue;
    }
    const exception = valid.find((e) => e.file === f.file && e.category === f.category);
    if (exception) excepted.push({ finding: f, exception });
    else blocking.push(f);
  }
  return { blocking, excepted, info, invalidExceptions, error: results?.error ?? null };
}

const cell = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\s+/g, " ").slice(0, 200);

function row(f) {
  const where = `${f.file ?? "?"}${f.line ? `:${f.line}` : ""}`;
  const score = f._filter_metadata?.confidence_score ?? "–";
  return `| ${cell(f.severity)} | ${cell(f.category)} | \`${cell(where)}\` | ${cell(f.confidence)} / ${cell(score)} | ${cell(f.description)} |`;
}

export function summary(outcome, mode, options = DEFAULTS) {
  const lines = [`## Security review gate (${mode} mode)`, ""];
  if (outcome.error) {
    lines.push(`> [!WARNING]\n> The review didn't complete: ${cell(outcome.error)}. Nothing was blocked. Re-run the job, or check the "Run ClaudeCode scan" step log.`, "");
  }
  lines.push(
    `Blocks only on **HIGH** findings with reviewer confidence ≥ ${options.minConfidence} and filter score ≥ ${options.minFilterScore}.`,
    "",
  );
  const table = (title, items) => {
    if (!items.length) return;
    lines.push(`### ${title}`, "", "| Severity | Category | Location | Confidence / filter | Description |", "|---|---|---|---|---|", ...items.map(row), "");
  };
  table(mode === "required" ? "Blocking" : "Would block in required mode", outcome.blocking);
  if (outcome.excepted.length) {
    lines.push("### Allowed by an exception", "", "| Location | Category | Approved by | On | Expires | Reason |", "|---|---|---|---|---|---|");
    for (const { finding: f, exception: e } of outcome.excepted) {
      lines.push(`| \`${cell(f.file)}\` | ${cell(f.category)} | ${cell(e.approved_by)} | ${cell(e.approved_on)} | ${cell(e.expires)} | ${cell(e.reason)} |`);
    }
    lines.push("");
  }
  table("For information (not blocking)", outcome.info);
  if (outcome.invalidExceptions.length) {
    lines.push("### Ignored exceptions", "");
    for (const { entry, problem } of outcome.invalidExceptions) lines.push(`- \`${cell(entry?.file)}\` / ${cell(entry?.category)}: ${problem}`);
    lines.push("");
  }
  if (!outcome.blocking.length && !outcome.excepted.length && !outcome.info.length && !outcome.error) {
    lines.push("No findings.", "");
  }
  return lines.join("\n");
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const results = readJson(args.results, { error: `results file not found (${args.results})` });
  const exceptions = readJson(args.exceptions, []);
  const outcome = evaluate(results, exceptions, args);
  const text = summary(outcome, args.mode, args);

  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);

  for (const f of outcome.blocking) {
    const level = args.mode === "required" ? "error" : "warning";
    console.log(`::${level} file=${f.file ?? ""},line=${f.line ?? 1}::${cell(f.category)}: ${cell(f.description)}`);
  }
  for (const { finding: f, exception: e } of outcome.excepted) {
    console.log(`::notice file=${f.file ?? ""}::Security exception applied (${e.category}), approved by ${e.approved_by} on ${e.approved_on}: ${cell(e.reason)}`);
  }

  if (args.mode === "required" && outcome.blocking.length) {
    console.log(`Blocking: ${outcome.blocking.length} high-confidence finding(s).`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
