#!/usr/bin/env node
// Metrics for the AI security review rollout. Uses the `gh` CLI's login.
//
//   node scripts/security-metrics.mjs triage [owner/repo]
//     True/false positive log. Each review comment from the action is triaged
//     with a reaction: 👍 = true positive, 👎 = false positive. Prints counts
//     and precision per category, plus untriaged comments with links.
//
//   node scripts/security-metrics.mjs coverage [owner]
//     The rollout metric: % of repositories that have both a required
//     "Security review" status check on the default branch and a THREAT_MODEL.md
//     changed in the last 90 days.

import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const CHECK_NAME = "Security review";
export const MODEL_MAX_AGE_DAYS = 90;
const COMMENT_PREFIX = "🤖 **Security Issue:";

function gh(args, { allowFail = false } = {}) {
  const res = spawnSync("gh", ["api", ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (res.status !== 0) {
    if (allowFail) return null;
    throw new Error(`gh api ${args.join(" ")}: ${res.stderr.trim()}`);
  }
  // --paginate --slurp returns an array of pages.
  return JSON.parse(res.stdout || "null");
}

/** Pure: turns review comments into a triage table. */
export function triage(comments) {
  const rows = comments
    .filter((c) => c.body?.startsWith(COMMENT_PREFIX))
    .map((c) => {
      const category = c.body.match(/\*\*Category:\*\*\s*(.+)/)?.[1]?.trim() ?? "unknown";
      // The action adds its own 👍 and 👎 to each comment as voting buttons,
      // so only reactions from people count (`humanReactions`, see runTriage).
      const up = c.humanReactions?.["+1"] ?? 0;
      const down = c.humanReactions?.["-1"] ?? 0;
      const verdict = up && !down ? "true positive" : down && !up ? "false positive" : up && down ? "disputed" : "untriaged";
      return { category, verdict, url: c.html_url };
    });
  const byCategory = {};
  for (const r of rows) {
    byCategory[r.category] ??= { tp: 0, fp: 0, other: 0 };
    if (r.verdict === "true positive") byCategory[r.category].tp++;
    else if (r.verdict === "false positive") byCategory[r.category].fp++;
    else byCategory[r.category].other++;
  }
  return { rows, byCategory };
}

/** Pure: does a branch rules response or classic protection require the check? */
export function requiresCheck(rules, classicContexts = []) {
  const fromRules = (rules ?? [])
    .filter((r) => r.type === "required_status_checks")
    .flatMap((r) => r.parameters?.required_status_checks ?? [])
    .map((c) => c.context);
  return [...fromRules, ...classicContexts].includes(CHECK_NAME);
}

export function isCurrent(isoDate, today = new Date()) {
  return Boolean(isoDate) && (today - new Date(isoDate)) / 86_400_000 <= MODEL_MAX_AGE_DAYS;
}

function runTriage(repo) {
  const pages = gh(["--paginate", "--slurp", `repos/${repo}/pulls/comments?per_page=100`]);
  const comments = pages.flat().filter((c) => c.body?.startsWith(COMMENT_PREFIX));
  for (const c of comments) {
    const reactions = gh(["--paginate", "--slurp", `repos/${repo}/pulls/comments/${c.id}/reactions?per_page=100`]).flat();
    c.humanReactions = { "+1": 0, "-1": 0 };
    for (const r of reactions) {
      if (r.user?.type !== "Bot" && r.content in c.humanReactions) c.humanReactions[r.content]++;
    }
  }
  const { rows, byCategory } = triage(comments);
  console.log(`# Security review triage: ${repo}\n`);
  if (!rows.length) {
    console.log("No review comments from the security review yet.");
    return;
  }
  console.log("| Category | True positive | False positive | Untriaged/disputed | Precision |\n|---|---|---|---|---|");
  let tp = 0;
  let fp = 0;
  for (const [category, c] of Object.entries(byCategory).sort()) {
    tp += c.tp;
    fp += c.fp;
    const precision = c.tp + c.fp ? `${Math.round((100 * c.tp) / (c.tp + c.fp))}%` : "n/a";
    console.log(`| ${category} | ${c.tp} | ${c.fp} | ${c.other} | ${precision} |`);
  }
  console.log(`\n**Overall precision:** ${tp + fp ? `${Math.round((100 * tp) / (tp + fp))}%` : "n/a"} (${tp} TP, ${fp} FP, ${rows.length - tp - fp} not triaged)`);
  const open = rows.filter((r) => r.verdict === "untriaged" || r.verdict === "disputed");
  if (open.length) console.log(`\nNeeds a 👍 or 👎:\n${open.map((r) => `- ${r.category}: ${r.url}`).join("\n")}`);
}

function runCoverage(owner) {
  const repos = gh(["--paginate", "--slurp", `users/${owner}/repos?per_page=100&type=owner`])
    .flat()
    .filter((r) => !r.archived && !r.fork);
  console.log(`# Security review coverage: ${owner}\n\n| Repository | Required review | Threat model updated | Both |\n|---|---|---|---|`);
  let both = 0;
  for (const r of repos) {
    const branch = r.default_branch;
    const rules = gh([`repos/${r.full_name}/rules/branches/${branch}`], { allowFail: true });
    const classic = gh([`repos/${r.full_name}/branches/${branch}/protection/required_status_checks`], { allowFail: true });
    const required = requiresCheck(rules, classic?.contexts ?? []);
    const commits = gh([`repos/${r.full_name}/commits?path=THREAT_MODEL.md&per_page=1`], { allowFail: true });
    const date = commits?.[0]?.commit?.committer?.date;
    const current = isCurrent(date);
    if (required && current) both++;
    console.log(`| ${r.full_name} | ${required ? "yes" : "no"} | ${date ? date.slice(0, 10) : "none"}${date && !current ? " (stale)" : ""} | ${required && current ? "✅" : "–"} |`);
  }
  const pct = repos.length ? Math.round((100 * both) / repos.length) : 0;
  console.log(`\n**Coverage:** ${both}/${repos.length} repositories (${pct}%) have a required security review and a current threat model.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, target] = process.argv.slice(2);
  const repo = target || gh(["repos/{owner}/{repo}"]).full_name;
  try {
    if (command === "triage") runTriage(repo);
    else if (command === "coverage") runCoverage(target || repo.split("/")[0]);
    else throw new Error("Usage: security-metrics.mjs triage [owner/repo] | coverage [owner]");
  } catch (err) {
    console.error(`security-metrics: ${err.message}`);
    process.exit(1);
  }
}
