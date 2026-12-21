# Security review and threat model checks

Every pull request from a branch in this repository gets two checks, from [security-review-kit](https://github.com/anuu1989/security-review-kit):

| Check | What it does | Blocks? |
|---|---|---|
| **Security review** | Claude reviews the diff for vulnerabilities in code, workflows and hosting config, with this repository's rules and `THREAT_MODEL.md` as context. Findings appear as PR comments; the job summary shows the gate table. | Only when `SECURITY_REVIEW_MODE=required`, and then only on HIGH findings with confidence ≥ 0.9 and filter score ≥ 8 |
| **Threat model check** | Flags changes that usually belong in `THREAT_MODEL.md` and drafts the update as a PR comment. | Only when `THREAT_MODEL_MODE=required`, and then only until the model is updated or waived |

Both are in **advisory** mode. Neither repository variable is set.

How the checks decide, the inputs, the security design and the CLI are in the kit's [README](https://github.com/anuu1989/security-review-kit#readme). The path from advisory to required is in its [rollout guide](https://github.com/anuu1989/security-review-kit/blob/main/docs/rollout.md). This page covers only what is specific to this repository.

## What lives where

| File | Purpose |
|---|---|
| [`.github/workflows/security-review.yml`](../../.github/workflows/security-review.yml) | Calls the kit, pinned to a commit SHA. Dependabot bumps it. |
| [`THREAT_MODEL.md`](../../THREAT_MODEL.md) | The threat model the review compares each change against |
| [`.github/security-review/false-positive-filtering.md`](../../.github/security-review/false-positive-filtering.md) | Precedents 18–21: the joke decoy files, the public web3forms key, harmless `localStorage`, and no server-side code we own. Added after the kit's defaults. |
| [`.github/security-review/threat-model.json`](../../.github/security-review/threat-model.json) | Our own domains (not flagged as new external hosts), and `index.html`, `vite.config.js` and `lighthouserc.json` as hosting config |
| [`.github/security-review/exceptions.json`](../../.github/security-review/exceptions.json) | Approved, expiring exceptions to the gate. Empty. |
| [`.github/security-review/backtest-cases.json`](../../.github/security-review/backtest-cases.json) | Past issues for the backtest |

The repository has no `scan-instructions.md`: the kit's defaults already cover CI workflows, hosting config and supply chain, which is where this site's risk is.

Changes to any of these files take effect for PRs opened after they merge, because the kit reads them from the base branch.

## Opening a pull request (author)

1. **Before pushing,** if your change adds an entry point, data flow, secret, dependency or trust boundary, update `THREAT_MODEL.md` in the same PR.
2. **After the checks run** (usually a few minutes):
   - **Threat model check comment:** read the suggested update. If it's right, apply it to `THREAT_MODEL.md` and push. If it isn't needed, add this line to the PR description with a reason, then re-run the job:
     ```
     Threat model: no change needed - <reason>
     ```
   - **🤖 Security Issue comments:** fix real issues and push. If you disagree, reply in the thread with why; the reviewer decides.
3. **After each push,** check the latest **Security review** job summary. Findings on later pushes appear there, not as new inline comments.

## Reviewing a pull request (reviewer)

1. Read the **Security review** job summary: the "Would block" table first, then "For information".
2. **Triage each 🤖 comment:** 👍 if it's a real issue, 👎 if it's a false positive. Leave the bot's own reactions; only yours count.
3. If the PR touches workflows, `public/`, dependencies or network calls, check that `THREAT_MODEL.md` was updated correctly, or that the waiver holds up.
4. If the PR changes `.github/workflows/security-review.yml`, review it line by line. GitHub runs the PR's own copy of the workflow, so this is the one place a PR could switch the review off.

## Maintainer tasks

```sh
npx github:anuu1989/security-review-kit triage          # monthly: precision from 👍/👎
npx github:anuu1989/security-review-kit compose         # see exactly what the review is sent
npx github:anuu1989/security-review-kit backtest --tool ../ccsr --yes   # billed; see the kit README
```

- **Exceptions:** follow the kit's [exception path](https://github.com/anuu1989/security-review-kit/blob/main/docs/rollout.md#exception-path). Add the entry in a separate PR, which someone other than the blocked PR's author approves.
- **Upgrading the kit:** Dependabot opens a PR that bumps the SHA. Read the kit's release notes. A minor release can change what blocks, so re-run the backtest when it does.
- **Switching to required mode:** only when the rollout guide's criteria hold. Then run `gh variable set SECURITY_REVIEW_MODE --body required` and make **Security review** a required status check on `master`.

## Notes for this repository

- **The backtest is a smoke test.** This repository has three cases: one CI hardening gap (the old deploy workflow), one CodeQL false positive, and one safe-but-sensitive change used as a control. A meaningful catch rate needs more history.
- **The `ANTHROPIC_API_KEY` secret isn't set yet,** so the review is skipped with a warning, and the threat model check lists flagged changes without drafting an update.
