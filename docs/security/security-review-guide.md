# Security review and threat model checks: how they work and what to do

This guide explains the two automated checks that run on every pull request in this repository, and the steps to follow as a PR author, a reviewer or a maintainer.

- **Security review:** an AI review of the change for vulnerabilities in code, CI workflows and hosting config, judged against the repository's threat model.
- **Threat model check:** spots changes that should be reflected in [`THREAT_MODEL.md`](../../THREAT_MODEL.md), and drafts the update.

For the rollout plan (advisory → required, exit criteria, metric), see [ai-security-review.md](ai-security-review.md). This guide is the operating manual.

---

## Contents

1. [The short version](#1-the-short-version)
2. [How it works](#2-how-it-works)
3. [The security review job in detail](#3-the-security-review-job-in-detail)
4. [The gate: when a PR is blocked](#4-the-gate-when-a-pr-is-blocked)
5. [The threat model check in detail](#5-the-threat-model-check-in-detail)
6. [Why settings come from the base branch](#6-why-settings-come-from-the-base-branch)
7. [Steps to follow](#7-steps-to-follow)
8. [Troubleshooting](#8-troubleshooting)
9. [FAQ](#9-faq)
10. [File reference](#10-file-reference)

---

## 1. The short version

| You are… | What to do |
|---|---|
| **Opening a PR** | Read any 🤖 **Security Issue** comments and fix or answer them. If the **Threat model check** comments, apply its suggested update to `THREAT_MODEL.md` (after checking it) or add `Threat model: no change needed - <reason>` to the PR description. |
| **Reviewing a PR** | Click 👍 or 👎 on each 🤖 comment (real issue / false positive). Check the job summaries. Don't approve a PR whose threat model update is wrong. |
| **Maintaining the setup** | Keep `ANTHROPIC_API_KEY` set. Run triage monthly, tune noisy rules, and decide when to switch to required mode. Handle exception requests. |

Both checks are **advisory** today. They comment but never block. Section 7.8 explains how to switch to required.

---

## 2. How it works

```mermaid
flowchart TD
    pr["Pull request opened or updated<br/>(branch in this repository)"] --> wf["Security review workflow"]
    wf --> j1["Job: Security review"]
    wf --> j2["Job: Threat model check"]

    base[("Base branch (master)<br/>scan instructions, filter rules,<br/>exceptions, gate + drift scripts,<br/>THREAT_MODEL.md")] -. loaded from .-> j1
    base -. loaded from .-> j2

    j1 --> scan["Claude reviews the diff<br/>with the threat model as context"]
    scan --> filter["Second pass scores each finding 1–10<br/>and drops false positives"]
    filter --> comments["Inline 🤖 Security Issue comments<br/>(first run on the PR only)"]
    filter --> gate{"Gate<br/>HIGH, confidence ≥ 0.9,<br/>score ≥ 8, no exception?"}
    gate -- "no" --> pass1["✅ pass"]
    gate -- "yes, advisory mode" --> warn["⚠️ pass with warning<br/>'would block'"]
    gate -- "yes, required mode" --> fail["❌ fail: merge blocked"]

    j2 --> trig{"Changes that usually<br/>affect the threat model?"}
    trig -- "none" --> pass2["✅ pass, stale comment removed"]
    trig -- "yes, THREAT_MODEL.md updated<br/>or waiver in PR description" --> pass3["✅ pass, listed for the reviewer"]
    trig -- "yes, not updated" --> draft["Claude drafts the update<br/>→ one PR comment, edited in place"]
    draft --> tm{"THREAT_MODEL_MODE"}
    tm -- "advisory" --> pass4["✅ pass"]
    tm -- "required" --> fail2["❌ fail until updated or waived"]
```

### What happens on a pull request, step by step

1. **A PR is opened, pushed to, reopened or marked ready for review.** The workflow [`.github/workflows/security-review.yml`](../../.github/workflows/security-review.yml) starts two jobs side by side.
2. **Both jobs check who opened it.** PRs from forks and from Dependabot are skipped, because GitHub gives them no secrets. Those PRs are still covered by CodeQL, dependency review and `npm audit` in the CI workflow.
3. **Each job loads its settings from the base commit** of the PR (usually the tip of `master`), not from the PR. See section 6.
4. **The Security review job** runs the review and comments on the PR. The gate then writes a summary table and passes or fails.
5. **The Threat model check job** lists the PR's changed files, decides whether the threat model is likely affected, and comments if it is.
6. **Results appear in three places:**
   - inline review comments on the **Files changed** tab
   - annotations on changed lines, from the gate
   - the **job summary**: open the run from the PR's Checks tab and scroll to the summary

---

## 3. The security review job in detail

### Steps in the job

| Step | What it does |
|---|---|
| Checkout | Checks out the PR's head commit with 2 commits of history and no saved git credentials |
| Load review settings from the base branch | Downloads the settings files from the base commit into the runner's temp folder (table below). It also builds one instructions file: the scan instructions followed by the threat model |
| Check for the API key | If `ANTHROPIC_API_KEY` is missing, writes a warning and skips the remaining steps |
| AI security review | Runs [`anthropics/claude-code-security-review`](https://github.com/anthropics/claude-code-security-review), pinned to commit `0c6a49f`, with model `claude-opus-5-5` |
| Gate on high-confidence findings | Runs the base branch's copy of [`scripts/security-gate.mjs`](../../scripts/security-gate.mjs) on the results |

### Inputs to the review

| Input | Where it comes from | Purpose |
|---|---|---|
| The PR diff | GitHub API | What to review. Only changed files are analysed, though Claude can open other files for context |
| [`scan-instructions.md`](../../.github/security-review/scan-instructions.md) | Base branch | Extra things to look for beyond the built-in categories: CI/CD pipeline risks, infrastructure-as-code and hosting config, supply chain, and comparison against the threat model |
| [`THREAT_MODEL.md`](../../THREAT_MODEL.md) | Base branch | Context: assets, entry points, trust boundaries and known risks. Lets the review report `threat_model_gap` and `control_regression` findings |
| [`false-positive-filtering.md`](../../.github/security-review/false-positive-filtering.md) | Base branch | Rules for the second pass that throws out noise. It **replaces** the action's built-in rules, so it contains them plus this repository's precedents |
| `exclude-directories` | Workflow | `build`, `node_modules` and `coverage` are never reviewed |

### What the review does

1. **Analysis.** Claude Code reads the diff and explores the repository as needed. It traces where input enters and where it ends up, and writes findings with file, line, severity (HIGH / MEDIUM / LOW), category, description, exploit scenario, recommendation and a **confidence** from 0 to 1. It is told not to report anything below 0.7.
2. **False-positive filtering.** Each finding goes through a second Claude call that applies the filtering rules and gives it a **filter score** from 1 to 10. Findings judged to be noise are dropped. The rest keep the score in `_filter_metadata.confidence_score`.
3. **Comments.** Kept findings are posted as one PR review with inline comments starting `🤖 **Security Issue:`. The action adds a 👍 and a 👎 to each comment as voting buttons.
4. **Results files.** `claudecode-results.json` (findings plus a filtering summary, including what was dropped and why), `findings.json` and `claudecode-error.log`. They are uploaded as the artifact **security-review-results** and kept for 7 days.

### Things the action does that are easy to miss

- **It only comments once per PR.** If any 🤖 comment already exists on the PR, later runs post no new inline comments, even when they find something new. Every run is still reviewed and gated (`run-every-commit: true`), so new findings show up in the **gate's job summary and annotations**. Always check the latest summary, not only the comments.
- **It never fails by itself.** The action ignores its own exit code, so passing or failing is decided only by the gate step.
- **A line outside the diff can't be commented inline.** Such findings appear only in the gate summary.

---

## 4. The gate: when a PR is blocked

[`scripts/security-gate.mjs`](../../scripts/security-gate.mjs) reads `claudecode-results.json` and sorts each finding into one of three groups:

| Group | Rule | Effect |
|---|---|---|
| **Blocking** | Severity HIGH **and** confidence ≥ 0.9 **and** filter score ≥ 8 (a finding with no filter score counts as 10), with no valid exception | Required mode: the job fails. Advisory mode: listed as "Would block in required mode", plus a warning annotation |
| **Allowed by an exception** | Would be blocking, but `exceptions.json` on the base branch has a valid entry with the same `file` and `category` | Passes. The approver, date, expiry and reason are written to the summary and a notice annotation |
| **For information** | Everything else (MEDIUM, LOW, or HIGH with lower confidence) | Listed in the summary; never blocks |

Other rules:

- **The mode** comes from the repository variable `SECURITY_REVIEW_MODE`: `advisory` (the default, when it's unset) or `required`.
- **If the review didn't complete** (no results file, a timeout, an API error), the gate **passes** and puts a warning at the top of the summary. This is deliberate: merges are blocked only on high-confidence findings, never on tool failures.
- **An invalid exception is ignored** (missing field, bad date, more than 90 days, or expired) and listed under "Ignored exceptions".
- **Exit codes:** 0 means pass (always 0 in advisory mode). 1 means blocked, in required mode only.

The thresholds are `DEFAULTS` at the top of the script: `minConfidence: 0.9` and `minFilterScore: 8`.

---

## 5. The threat model check in detail

[`scripts/threat-model-drift.mjs`](../../scripts/threat-model-drift.mjs) runs in its own job. It uses only the GitHub API, so it doesn't need the code checked out beyond installing the Anthropic SDK.

### What counts as "probably affects the threat model"

| Change | Flag | Model section |
|---|---|---|
| Any file in `.github/workflows/` | CI workflow changed (triggers, permissions, secrets) | Trust boundaries / Data flows |
| Any file in `.github/security-review/`, or `.github/dependabot.yml` | Security tooling config changed | Known risks and decisions |
| A **new** file in `public/` | New publicly served file | Entry points |
| `CNAME`, `index.html`, `vite.config.js`, `lighthouserc.json` | Hosting or page-level config changed | Trust boundaries |
| A **new** file in `scripts/` | New CI script | Data flows |
| A new name in `dependencies`, `devDependencies` or `optionalDependencies` (version bumps don't count) | New dependency | Dependencies |
| **Added lines** in `.js/.mjs/.jsx/.ts/.tsx` (not tests) containing: | | |
| &nbsp;&nbsp;`fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon` | Adds a network call | Entry points / Data flows |
| &nbsp;&nbsp;An `http(s)://` URL to a host other than anuragvaidhya.com | Adds a new external host | Trust boundaries |
| &nbsp;&nbsp;`dangerouslySetInnerHTML`, `.innerHTML =`, `insertAdjacentHTML`, `document.write`, `eval(`, `new Function(` | Adds a raw HTML or code sink | Trust boundaries |
| &nbsp;&nbsp;`localStorage`, `sessionStorage`, `indexedDB`, `document.cookie` | Adds browser storage | Entry points |
| &nbsp;&nbsp;`postMessage`, a `message` event listener | Adds cross-window messaging | Entry points |
| &nbsp;&nbsp;`process.env.`, `secrets.` | Adds a secret or environment input | Assets |

These rules are deliberately broad. A flag means "a human should glance at the threat model", not "there is a problem".

### What it decides

| Situation | Result |
|---|---|
| Nothing flagged | Passes. Removes its earlier comment, if there was one |
| Flagged, and `THREAT_MODEL.md` changed in this PR | Passes. Lists the flags in the job summary so the reviewer can check the update covers them |
| Flagged, and the PR description has a waiver line | Passes. Records the author's reason in the summary |
| Flagged, model not updated, no waiver | Posts (or edits) **one** comment titled **Threat model check**, with the flags and a drafted update. Advisory mode passes; required mode fails |

**The waiver line** must be its own line in the PR description, starting with `Threat model: no change needed`, followed by a reason. For example:

```
Threat model: no change needed - the new fetch() only reads our own wall-stats.json
```

**The drafted update** comes from `claude-opus-5-5`. It sees the current threat model from the base branch, the flagged changes, and the diff of the flagged files only. It is asked for the smallest accurate update, as `diff` blocks per section, and to say so when a flag doesn't actually matter. It is told to treat the PR as untrusted data. `@mentions` in its output are neutralised so the comment can't ping anyone. If the relevant diff is over 300,000 characters, it says so instead of drafting from a cut-off diff.

**Failures never block.** No API key, an API error, a refusal, or any other crash produces a warning and a pass. Missing GitHub settings do too.

---

## 6. Why settings come from the base branch

The PR being reviewed must not be able to weaken its own review. Suppose the settings came from the PR. A PR could then add a line to `false-positive-filtering.md` saying "exclude findings in `ci.yml`", or add itself to `exceptions.json`, and pass its own review.

So both jobs download these files **as they are on the PR's base commit**:

- `.github/security-review/scan-instructions.md`
- `.github/security-review/false-positive-filtering.md`
- `.github/security-review/exceptions.json`
- `scripts/security-gate.mjs`
- `scripts/threat-model-drift.mjs`
- `THREAT_MODEL.md`

Consequences:

- **Changes to these files take effect on the next PR after they merge.** A PR that edits them is still reviewed with the old versions.
- **Bootstrap:** if a file doesn't exist on the base branch yet (the PR that first adds it), the PR's own copy is used and a notice is logged.
- **The workflow file itself is the exception.** GitHub always runs the PR's version of `security-review.yml`. See section 9.

---

## 7. Steps to follow

### 7.1 One-time setup (maintainer)

1. In the [Anthropic Console](https://console.anthropic.com/), create an API key that can use both the Claude API and Claude Code. Use a dedicated key and set a spend limit on its workspace.
2. Add the key to the repository:
   ```sh
   gh secret set ANTHROPIC_API_KEY
   ```
3. Open a small test PR, for example one that adds a harmless `fetch()` to a component.
4. Check:
   - the PR's Checks tab shows **Security review** and **Threat model check**
   - the **Security review** job summary shows the "Security review gate (advisory mode)" table
   - the **Threat model check** posted a comment with a drafted update, because of the `fetch()`
5. Close the test PR.

### 7.2 Opening a pull request (author)

1. **Before pushing,** if your change adds an entry point, data flow, secret, dependency or trust boundary, update `THREAT_MODEL.md` in the same PR. The table in section 5 is a good guide.
2. **After the checks run** (usually a few minutes):
   - **Threat model check comment:** read the suggested update. If it's right, apply it to `THREAT_MODEL.md` (copy the `+` lines into the named sections) and push. If it's wrong or unnecessary, add the waiver line with a reason to the PR description, then re-run the job (Checks tab → Threat model check → Re-run).
   - **🤖 Security Issue comments:** read each one. Fix real issues and push. If you disagree, reply in the comment thread with why; the reviewer makes the call.
3. **After each push,** check the latest **Security review** job summary. New findings on later pushes appear there, not as new inline comments.
4. **If the gate blocks you** (required mode only): fix the issue, or follow 7.5 to request an exception. Don't change the gate or settings files in the same PR; they're read from `master` anyway.

### 7.3 Reviewing a pull request (reviewer)

1. Open the **Security review** job summary and read the "Would block" / "Blocking" table, then the "For information" table.
2. **Triage each 🤖 comment:** click 👍 if it's a real issue, 👎 if it's a false positive. Don't remove the bot's own reactions. Your click is the one that counts.
3. If the PR touches workflows, `public/`, dependencies or network calls, check that `THREAT_MODEL.md` was updated correctly, or that the waiver reason holds up.
4. If the PR changes `.github/workflows/security-review.yml`, review that file line by line (section 9 explains why).
5. Approve only when real findings are fixed or have an approved exception.

### 7.4 Triaging findings (maintainer, monthly)

```sh
node scripts/security-metrics.mjs triage
```

This prints true/false positives and precision per category, counting only people's reactions. It also prints links to comments nobody has triaged. Work through those links, then use the numbers in 7.7 and 7.8.

### 7.5 Requesting and approving an exception

Use this when a high-confidence finding blocks a PR and the risk is accepted, for example because a mitigating control exists elsewhere, or a fix is scheduled.

1. **Author:** copy the finding's exact `file` and `category` from the gate summary.
2. **Author:** open a **separate PR** against `master` that adds an entry to [`.github/security-review/exceptions.json`](../../.github/security-review/exceptions.json):
   ```json
   [
     {
       "file": ".github/workflows/ci.yml",
       "category": "ci_secret_exposure",
       "reason": "Token is read-only and scoped to one zone; rotation tracked in issue #123",
       "approved_by": "approver-github-handle",
       "approved_on": "2026-12-20",
       "expires": "2027-02-15"
     }
   ]
   ```
   All six fields are required. Dates are `YYYY-MM-DD`. `expires` must be no more than 90 days after `approved_on`.
3. **Approver** (not the author of the blocked PR): review the reasoning, then approve and merge the exception PR. The approval on that PR is the record of who approved it.
4. **Author:** re-run the **Security review** job on the blocked PR. The summary now lists the finding under "Allowed by an exception", with the approver and reason.
5. **When it expires,** the finding blocks again. Fix it, or renew the exception with a new PR and a fresh reason.

### 7.6 Keeping the threat model current

- Update it **in the same PR** as the change. The Threat model check exists to make that the easy path.
- When applying a drafted update, check it against the code. The draft can be wrong, and you are the one approving it.
- Change the "Last reviewed" date at the top whenever you make a meaningful edit.
- Every quarter, re-read the whole model. `security-metrics coverage` treats a model unchanged for 90 days as stale.
- To start a model for another repository, copy [`threat-model-template.md`](threat-model-template.md).

### 7.7 Tuning the review (maintainer)

Decide what to tune from the triage numbers:

| Symptom | Change | File |
|---|---|---|
| A category is mostly 👎 | Add a precedent explaining why it's not a vulnerability here (numbered after 21) | `false-positive-filtering.md` |
| A real issue class keeps being missed | Add a bullet under the right heading, or a new `**Heading:**` block | `scan-instructions.md` |
| The review misunderstands the system | Fix the model; it is the review's context | `THREAT_MODEL.md` |
| Generated or vendored files get reviewed | Add the folder to `exclude-directories` | `security-review.yml` |
| The gate would block too often, or too rarely | Change `minConfidence` / `minFilterScore` and their tests | `scripts/security-gate.mjs` |
| The threat model check flags too much | Narrow or remove a pattern in `RISKY_CODE` or `findTriggers`, and update the tests | `scripts/threat-model-drift.mjs` |

Notes:

- **Don't delete the default rules** at the top of `false-positive-filtering.md`. The file replaces the action's defaults, so anything you remove is gone.
- **Changes apply to PRs reviewed after the change merges.** To check a change before relying on it, run the backtest (7.9).
- **Add a backtest case** whenever a tuning change is prompted by a specific PR.

### 7.8 Switching to required mode, and back (maintainer)

1. Check the criteria in [ai-security-review.md § Required check](ai-security-review.md#5-required-check).
2. Turn on blocking in the gate:
   ```sh
   gh variable set SECURITY_REVIEW_MODE --body required
   ```
3. Make **Security review** a required status check on `master` (the ruleset command is in [ai-security-review.md](ai-security-review.md#5-required-check)). Without this, a failing job is visible but merging is still allowed.
4. Optional, once authors are used to the comments:
   ```sh
   gh variable set THREAT_MODEL_MODE --body required
   ```
   Add **Threat model check** to the ruleset's required checks too.
5. **To go back to advisory** at any point:
   ```sh
   gh variable delete SECURITY_REVIEW_MODE
   gh variable delete THREAT_MODEL_MODE
   ```

### 7.9 Running the backtest (maintainer)

The backtest replays the review on PRs that introduced past issues, and on known-safe PRs, to measure the catch rate and false blocks. It's billed (one full review per case), so it asks for `--yes`.

1. Install the tool once:
   ```sh
   git clone https://github.com/anthropics/claude-code-security-review ../ccsr
   pip install -r ../ccsr/claudecode/requirements.txt
   npm i -g @anthropic-ai/claude-code
   ```
2. Set credentials: `export ANTHROPIC_API_KEY=...`. A GitHub token is taken from `gh auth token` if `GITHUB_TOKEN` isn't set.
3. Run it:
   ```sh
   node scripts/security-backtest.mjs --tool ../ccsr --yes            # all cases
   node scripts/security-backtest.mjs --tool ../ccsr --yes --only ci-deploy-hardening
   node scripts/security-backtest.mjs --score-only                    # re-score saved results, free
   ```
4. Read `security-backtest/report.md`, which git ignores.
5. **Add cases** to [`backtest-cases.json`](backtest-cases.json) whenever a vulnerability is found or a false positive is reported. Use `expect: "catch"` with the files the review should flag, or `expect: "no-block"` for PRs that must not be blocked.

The backtest uses today's scan instructions and threat model, so it's slightly optimistic compared with what the review would have known at the time.

### 7.10 Measuring coverage

```sh
node scripts/security-metrics.mjs coverage <owner>
```

This prints each repository and whether it has a required **Security review** check and a threat model changed in the last 90 days, followed by the percentage that have both. Reading another repository's rules may need admin access; without it, that repository shows as "no".

### 7.11 Adding this to another repository

1. Copy these files into the new repository:
   - `.github/workflows/security-review.yml`
   - `.github/security-review/scan-instructions.md`
   - `.github/security-review/false-positive-filtering.md`
   - `.github/security-review/exceptions.json` (containing `[]`)
   - `scripts/security-gate.mjs`
   - `scripts/threat-model-drift.mjs`
   - `docs/security/threat-model-template.md`, filled in as `THREAT_MODEL.md` at the root
2. Edit the copies:
   - In `false-positive-filtering.md`, replace precedents 18–21 (they're about this site) with that repository's own, or delete them.
   - In `threat-model-drift.mjs`, change the own-domain exception in `RISKY_CODE` and the hosting file list in `findTriggers`.
   - In the workflow, change `exclude-directories`.
3. **The threat model job assumes a Node project** with `.nvmrc` and a `package-lock.json` containing `@anthropic-ai/sdk`. For other projects, replace its `setup-node` and `npm ci` steps with `actions/setup-node` (a fixed version) plus `npm install --no-save @anthropic-ai/sdk`.
4. Add the `ANTHROPIC_API_KEY` secret and follow 7.1 from step 3.
5. Merge in advisory mode first. Settings take full effect (loaded from the base branch) from the second PR onwards.

---

## 8. Troubleshooting

| What you see | Why | What to do |
|---|---|---|
| Neither job appears on the PR | The PR is from a fork or from Dependabot | Expected. Those PRs get no secrets. CodeQL and dependency review still run |
| Warning: "ANTHROPIC_API_KEY isn't set, so the AI security review was skipped" | The secret is missing | `gh secret set ANTHROPIC_API_KEY` |
| Gate summary: "The review didn't complete" | The action failed: timeout (30 min job limit, 20 min analysis), API error, or a bad key | Open the **AI security review** step log (its "Run ClaudeCode scan" part), or download the **security-review-results** artifact and read `claudecode-error.log`. Then re-run the job |
| No new 🤖 comments after a push | The action comments only on the first run with findings | Read the latest gate summary and the annotations on **Files changed** |
| A finding is in the summary but not inline | Its line isn't part of the diff | Expected. Use the summary's location |
| You edited `false-positive-filtering.md` or `scan-instructions.md`, but nothing changed | Settings come from the base branch | Merge the change first; it applies to the next PR |
| An exception isn't applied | `file` or `category` doesn't match exactly, a field is missing, it's expired or over 90 days, or it isn't merged to `master` yet | Check "Ignored exceptions" in the summary, fix the entry in a PR to `master`, then re-run |
| Threat model comment: "Drafting failed" | API error | Update the model by hand, or re-run the job later |
| Threat model comment: "too large to draft from" | The flagged files' diff is over 300k characters | Update by hand using the listed flags |
| The waiver isn't recognised | It's not on its own line, the wording is different, or there's no reason after it | Use exactly `Threat model: no change needed - <reason>` on its own line, then re-run |
| The threat model check flags something irrelevant | The rules are broad on purpose | Use the waiver. If it happens often, narrow the rule (7.7) |
| `security-metrics triage` shows "No review comments" | No review has posted yet, or the repository name is wrong | Pass `owner/repo` explicitly |
| The backtest says "Set ANTHROPIC_API_KEY first" or asks for `--yes` | Safety checks before spending | Export the key and add `--yes` |

---

## 9. FAQ

**Does this replace human review?**
No. The AI review is an input to the reviewer, and it can be wrong in both directions. Required mode blocks only on its most confident findings, and a person still approves every PR.

**Are PRs written by AI agents reviewed?**
Yes. Any PR from a branch in this repository is reviewed, whoever or whatever wrote it.

**Can a PR switch off its own review?**
Not through the settings files, the exceptions or the scripts, because those come from `master`. A PR **can** edit `.github/workflows/security-review.yml` itself, because GitHub runs the PR's copy of the workflow. Guard against that with a required human review on changes under `.github/` (a CODEOWNERS rule plus branch protection), and by following step 4 in 7.3.

**Can someone hide instructions in a PR to fool the reviewer?**
It's possible: the action isn't hardened against prompt injection. Mitigations: only same-repository PRs are reviewed, settings come from `master`, both prompts tell the model to treat the PR as data, only high-confidence HIGH findings can block, and a person reviews every PR.

**What leaves the repository?**
The PR diff and any repository files Claude opens during the review go to the Anthropic API. The threat model check sends the current threat model and the flagged files' diff. Nothing is sent for fork or Dependabot PRs.

**What does it cost?**
One review per push (`run-every-commit: true`), plus one draft call when the threat model check posts. Check Anthropic usage after the first week. If it's too high, setting `run-every-commit: false` makes the action review only the first push, but the gate then misses later pushes.

**Why is a skipped review shown as passing?**
GitHub counts a skipped job as successful for required checks. That's why fork and Dependabot PRs aren't held up.

**Why two confidence numbers?**
`confidence` (0–1) is the reviewer's own certainty about the exploit path. The filter score (1–10) is the second, independent pass that looks for false positives. Requiring both to be high is what keeps blocking rare and trustworthy.

---

## 10. File reference

| File | Purpose | Read from |
|---|---|---|
| [`.github/workflows/security-review.yml`](../../.github/workflows/security-review.yml) | The two jobs | The PR (a GitHub limitation) |
| [`.github/security-review/scan-instructions.md`](../../.github/security-review/scan-instructions.md) | Extra review categories and threat model comparison | Base branch |
| [`.github/security-review/false-positive-filtering.md`](../../.github/security-review/false-positive-filtering.md) | False-positive rules (defaults plus repository precedents) | Base branch |
| [`.github/security-review/exceptions.json`](../../.github/security-review/exceptions.json) | Approved, time-limited exceptions | Base branch |
| [`scripts/security-gate.mjs`](../../scripts/security-gate.mjs) | Pass/fail decision and job summary | Base branch |
| [`scripts/threat-model-drift.mjs`](../../scripts/threat-model-drift.mjs) | Threat model check and drafted update | Base branch |
| [`THREAT_MODEL.md`](../../THREAT_MODEL.md) | The threat model; review context | Base branch |
| [`scripts/security-backtest.mjs`](../../scripts/security-backtest.mjs) | Catch-rate backtest (run locally) | — |
| [`docs/security/backtest-cases.json`](backtest-cases.json) | Backtest cases | — |
| [`scripts/security-metrics.mjs`](../../scripts/security-metrics.mjs) | Triage log and coverage metric (run locally) | — |
| [`docs/security/threat-model-template.md`](threat-model-template.md) | Template for new threat models | — |
| [`docs/security/ai-security-review.md`](ai-security-review.md) | Rollout plan and criteria | — |

| Repository setting | Values | Effect |
|---|---|---|
| Secret `ANTHROPIC_API_KEY` | API key | Turns on the review and the drafted threat model updates |
| Variable `SECURITY_REVIEW_MODE` | `advisory` (default) / `required` | Whether the gate can fail the job |
| Variable `THREAT_MODEL_MODE` | `advisory` (default) / `required` | Whether a missing threat model update fails the job |
| Ruleset: required status checks | `Security review`, `Threat model check` | Whether a failing job blocks merging |
