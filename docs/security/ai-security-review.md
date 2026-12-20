# AI security review and threat modeling

> **How it works, and the steps for authors, reviewers and maintainers:** [security-review-guide.md](security-review-guide.md). This page is the rollout plan.

Every pull request gets an AI security review and a threat model check. The review covers application code, CI workflows and hosting config. It starts in **advisory** mode (comments only). It becomes a **required** check that blocks merges on high-confidence findings once the criteria below are met.

## What runs on a pull request

`.github/workflows/security-review.yml` has two jobs.

| Job | What it does | Blocks? |
|---|---|---|
| **Security review** | Runs [`anthropics/claude-code-security-review`](https://github.com/anthropics/claude-code-security-review) on the diff, with the repository's [threat model](../../THREAT_MODEL.md) and [scan instructions](../../.github/security-review/scan-instructions.md) as context. Findings appear as PR review comments. [`scripts/security-gate.mjs`](../../scripts/security-gate.mjs) then decides pass or fail and writes a table to the job summary. | Only in required mode, and only on HIGH findings with reviewer confidence ≥ 0.9 **and** filter score ≥ 8/10 |
| **Threat model check** | [`scripts/threat-model-drift.mjs`](../../scripts/threat-model-drift.mjs) flags changes that usually belong in `THREAT_MODEL.md`: workflows, new public files, new dependencies, new network calls, storage or HTML sinks, and hosting config. If the model wasn't updated, it drafts an update as a PR comment for the author to approve. | Only when `THREAT_MODEL_MODE=required`, and then only until the model is updated or the PR description says `Threat model: no change needed - <reason>` |

**Review settings come from the base branch, not the PR.** The scan instructions, false-positive rules, exceptions, gate script, drift script and threat model are all read from the PR's base commit, so a PR can't loosen its own review. A PR that first adds one of these files uses its own copy, which is the bootstrap case.

**Who gets reviewed:** every PR from a branch in this repository, including PRs written by agents. Fork PRs and Dependabot PRs get no secrets in GitHub Actions, so both jobs skip them. CodeQL, dependency review and `npm audit` still cover those PRs.

## One-time setup

1. Create an Anthropic API key with access to the Claude API and Claude Code, then add it as a repository secret:
   ```sh
   gh secret set ANTHROPIC_API_KEY
   ```
2. Open a test PR and check that both jobs run, review comments appear, and the job summaries show the gate table.

Nothing else is needed for advisory mode.

## Rollout plan

### 1. Baseline (week 1)

The backtest re-runs the review on the PRs that introduced past issues, and reports the catch rate. Cases live in [`backtest-cases.json`](backtest-cases.json). Add a case every time a vulnerability is found or fixed.

```sh
git clone https://github.com/anthropics/claude-code-security-review ../ccsr
pip install -r ../ccsr/claudecode/requirements.txt
npm i -g @anthropic-ai/claude-code
export ANTHROPIC_API_KEY=...            # billed: one full review per case
node scripts/security-backtest.mjs --tool ../ccsr --yes
```

The report is written to `security-backtest/report.md`. It includes the catch rate, how many would have blocked, and false blocks on known-safe PRs.

> **This repository has only three cases.** The plan asks for the last ten vulnerabilities, but this repository hasn't had ten. It has one CI hardening gap (the old deploy workflow) and one CodeQL false positive, plus one safe-but-sensitive change used as a control. Treat the number as a smoke test, not a statistic. A meaningful catch rate needs a repository with real vulnerability history.

### 2. Threat models (weeks 1–2)

- The template is at [`threat-model-template.md`](threat-model-template.md).
- This repository's model is at [`THREAT_MODEL.md`](../../THREAT_MODEL.md).
- For each pilot repository, copy the template to `THREAT_MODEL.md` at the repository root and fill in assets, entry points, trust boundaries, data flows, dependencies and known risks. Keep it short. A model that is current beats one that is complete.

### 3. Advisory mode (weeks 2–4)

This is the default: `SECURITY_REVIEW_MODE` is unset. The review comments on PRs and never blocks. The job summary shows what *would* have blocked.

Triage every review comment with a reaction. The action adds its own 👍 and 👎 to each comment as buttons; leave those, and click one yourself. Only people's reactions are counted.

- 👍 **true positive:** a real issue (fix it, or file it)
- 👎 **false positive:** not a real issue

The action posts inline comments only on its first run with findings on a PR. Later pushes are still reviewed and gated, and their findings appear in the gate's job summary.

Then read the log:

```sh
node scripts/security-metrics.mjs triage            # precision per category, plus untriaged links
```

### 4. Tune

| Problem | Where to fix it |
|---|---|
| Noisy category or file type | [`false-positive-filtering.md`](../../.github/security-review/false-positive-filtering.md). It *replaces* the action's default rules: this file is those defaults plus repository precedents (18–21) and narrowed CI rules (6, 7, 9). Add precedents; don't delete the defaults. |
| Missed issue class | [`scan-instructions.md`](../../.github/security-review/scan-instructions.md) |
| Generated or vendored code | `exclude-directories` in the workflow |
| Gate too strict or too loose | `DEFAULTS` in `scripts/security-gate.mjs` (confidence 0.9, filter score 8) |
| Wrong context about the system | `THREAT_MODEL.md` |

Changes to these files take effect for PRs opened *after* they merge, because settings are read from the base branch.

### 5. Required check

Switch only when **all** of these hold:

- [ ] At least 4 weeks in advisory mode, or at least 20 triaged findings, whichever comes later
- [ ] No false blocks (findings that would have blocked but got 👎) in the last 2 weeks
- [ ] Precision at least 80% overall in `security-metrics.mjs triage`
- [ ] Backtest: zero false blocks, and every `catch` case either caught or explained
- [ ] The review job finishes in under 15 minutes on typical PRs
- [ ] The team agrees in a short review of the numbers above

Then:

```sh
gh variable set SECURITY_REVIEW_MODE --body required
gh variable set THREAT_MODEL_MODE --body required     # optional; can follow later

# Require the check on the default branch (repository ruleset):
gh api repos/{owner}/{repo}/rulesets -X POST --input - <<'EOF'
{
  "name": "Security review required",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [{
    "type": "required_status_checks",
    "parameters": {
      "strict_required_status_checks_policy": false,
      "required_status_checks": [{ "context": "Security review" }]
    }
  }]
}
EOF
```

To go back to advisory mode, delete the variable: `gh variable delete SECURITY_REVIEW_MODE`.

#### Exception path

When a high-confidence finding blocks a PR and the team accepts the risk:

1. Open a **separate PR** that adds an entry to [`.github/security-review/exceptions.json`](../../.github/security-review/exceptions.json):
   ```json
   {
     "file": ".github/workflows/ci.yml",
     "category": "ci_secret_exposure",
     "reason": "Token is read-only and scoped to one zone; tracked in issue #123",
     "approved_by": "github-handle-of-approver",
     "approved_on": "2026-12-20",
     "expires": "2027-02-15"
   }
   ```
   `file` and `category` must match the finding exactly, as shown in the gate's job summary. Expiry is at most 90 days after approval. The approver must not be the author of the blocked PR.
2. Merge it after review. The gate reads exceptions from the **base branch**, so an exception can't be added inside the PR it excuses.
3. Re-run the **Security review** job on the blocked PR.

Every exception is logged three ways: in git history (who added it and who approved the PR), in the gate's job summary ("Allowed by an exception", with approver and reason), and as a notice annotation on the run. Expired or incomplete entries are ignored and listed under "Ignored exceptions".

### 6. Measure

```sh
node scripts/security-metrics.mjs coverage <owner>
```

This reports the share of non-archived, non-fork repositories that have **both** a required `Security review` status check on the default branch **and** a `THREAT_MODEL.md` changed in the last 90 days. Run it monthly and track the number.

## Known limitations

- **A same-repository PR can edit the workflow itself.** GitHub runs the PR's version of `security-review.yml`, so a collaborator could remove the gate in the same PR. Mitigate this with a CODEOWNERS rule on `.github/` and a required human review. The settings files and scripts are already loaded from the base branch.
- **Skipped jobs count as passing for required checks.** Fork and Dependabot PRs, and runs with no API key, skip the review, and GitHub treats a skipped job as successful.
- **The gate fails open when the review errors** (timeout, API outage, malformed output). The job summary says so, and the job shows a warning. This follows the rule to block only on high-confidence findings.
- **Prompt injection.** The action isn't hardened against instructions hidden in the PR. Its maintainers recommend running it only on trusted PRs, which is one reason fork PRs are skipped. Treat the review as input to a human reviewer, not a replacement.
- **Data sharing.** PR diffs and repository content are sent to the Anthropic API.
- **Cost.** `run-every-commit: true` reviews every push so the gate sees the final code. Check usage after the first week; if it's high, set it to `false`. The action then reviews only a PR's first push, and the gate goes stale on later pushes.
- **Pinning.** The action is pinned to commit `0c6a49f` (its `main` on 2026-02-11). It installs the latest `@anthropic-ai/claude-code` at run time, on Node 18. Bump the pin deliberately, and re-run the backtest after each bump.
