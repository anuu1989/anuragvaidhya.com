# CI, deployment and hosting

How a change to anuragvaidhya.com is checked, published and served.

- [Overview](#overview)
- [Hosting](#hosting)
- [CI workflow](#ci-workflow)
- [The checks](#the-checks)
- [Deployment](#deployment)
- [Pipeline security](#pipeline-security)
- [Running and troubleshooting](#running-and-troubleshooting)
- [Migration checklist](#migration-checklist)

## Overview

Every change reaches the live site only through a merge to `master`, after its automated checks pass. The site is a static React app, so "deploying" means publishing a folder of HTML, JavaScript, CSS, fonts and images to GitHub Pages; there is no server to update.

```mermaid
flowchart LR
    pr["Pull request<br/>branch into master"] --> prc["Checks on the PR<br/>CI and CodeQL<br/>nothing deploys"]
    prc -- "a check fails:<br/>fix and push" --> pr
    prc --> merge["Merge to master"] --> mc["Checks on master<br/>same gates again"]
    mc -- "all gates pass" --> art["Pages artifact<br/>upload-pages-artifact"]
    art --> dep["deploy-pages<br/>one-off OIDC token"]
    dep --> live["GitHub Pages<br/>www.anuragvaidhya.com"]
    live --> v["Visitors<br/>fresh on next visit"]
```

1. Work happens on a branch and is opened as a pull request against `master`.
2. GitHub Actions runs the **CI** workflow (lint, tests, dependency audit and review, build, bundle-size budget, Lighthouse) and the **CodeQL** security scan. Nothing is deployed from a pull request.
3. When the pull request is merged, CI runs again on `master`. If every gate passes, the build is uploaded as a Pages artifact and published by GitHub's official `deploy-pages` action.
4. GitHub Pages serves the new files at https://www.anuragvaidhya.com within about a minute. Hashed asset names mean old and new files never mix.

A failed check on the pull request goes back to its author; a failed check on `master` stops the deploy, and the current site stays live.

## Hosting

The site is hosted on GitHub Pages from the public repository `anuu1989/anuragvaidhya.com`, under the custom domain `www.anuragvaidhya.com` with HTTPS enforced. GitHub provides the servers, CDN, TLS certificate and gzip compression; the repository only supplies static files.

| Setting | Value |
| --- | --- |
| Repository | `anuu1989/anuragvaidhya.com` (public) |
| Custom domain | `www.anuragvaidhya.com` |
| HTTPS | Enforced; certificate issued and renewed by GitHub |
| Pages source | GitHub Actions (`deploy-pages`); previously the `gh-pages` branch |
| What is published | The `build/` folder from `npm run build` |

### What gets served

| Path | Contents |
| --- | --- |
| `/index.html` | App shell: theme script, font preload, entry CSS and JS |
| `/about.html`, `/work.html`, … | One copy of `index.html` per static route, written by `scripts/spa-routes.mjs` |
| `/404.html` | Redirect shim for any path without its own file |
| `/assets/*` | Hashed JS and CSS chunks from Vite; each route has its own chunk |
| `/fonts/*` | Self-hosted woff2 files (Fraunces, IBM Plex Sans, IBM Plex Mono) |
| `/resume.pdf`, images, `sitemap.xml`, `robots.txt`, `manifest.json` | Copied from `public/` unchanged |

### How a URL is answered

GitHub Pages only serves files that exist; it has no "send every path to `index.html`" option that single-page apps usually rely on. The build works around that in two ways:

1. **Known routes get a real file.** `/about` is answered from `about.html` with HTTP 200, so the app starts directly and search engines see a normal page.
2. **Everything else hits `404.html`.** Its script rewrites `/some-typo` to `/?/some-typo` and reloads. `index.html` then restores the original path with `history.replaceState`, and the router shows the app's own 404 page, which suggests the closest real route.

```mermaid
sequenceDiagram
    autonumber
    actor B as Browser
    participant P as GitHub Pages
    participant A as React app
    B->>P: GET /about
    P-->>B: 200 about.html
    B->>A: Load JS, router renders /about
    B->>P: GET /some-typo
    P-->>B: 404 404.html
    Note over B: Script redirects to /?/some-typo
    B->>P: GET /?/some-typo
    P-->>B: 200 index.html
    Note over B: history.replaceState restores /some-typo
    B->>A: Router matches "*", shows the 404 page
```

Dynamic routes such as `/blog/:id` (switched off today) also use the 404 path.

### Joke files for secret scanners

Bots regularly scan the site for leaked secrets (`/.env.bak`, `/aws-config.json`, `/host.key` and so on). Instead of a 404 page, these paths serve joke files from `public/`. None of them contain real credentials, and their fake values avoid real key formats so secret scanners don't flag them.

| Path | Joke |
|---|---|
| `/.env.bak`, `/dev/.env` | Fake environment variables |
| `/aws-config.json`, `/firebase-credentials.json` | Fake cloud credentials |
| `/host.key` | A "private joke" in base64 |
| `/db.sqlite`, `/.svn/wc.db` | Fake database sessions (plain text) |
| `/log/production.log` | A log of the scanner's own visit |

`upload-pages-artifact` normally drops hidden files, so CI sets `include-hidden-files: true`. To stop a real dotfile from shipping with them, the Build job's "Verify build output" step fails if `build/` has any hidden file other than `.env.bak`, `dev/.env` and `.svn/wc.db`. `.gitignore` has exceptions for `public/dev/.env` and `public/log/production.log`. Add a new joke by putting it in `public/`. If it's a dotfile, also add it to the allowlist in that CI step.

The joke files link to `/wall-of-shame`, a page listing the most requested paths with a roast for each (data in `src/data/wallOfShame.js`). It isn't in the sitemap, the command palette or the navigation. `robots.txt` disallows it, and the page adds a `noindex` tag while it's shown.

The Wall of Shame numbers refresh daily. CI runs on a schedule (`17 19 * * *` UTC, early morning in Melbourne), and before the build `scripts/fetch-wall-stats.mjs` asks Cloudflare's GraphQL Analytics API for the last 24 hours and writes `public/wall-stats.json`. That file holds counts only, never IP addresses or user agents, and isn't committed.

- **Token:** the repository secret `CLOUD_FARE_API_TOKEN`, a read-only Cloudflare token with Analytics:Read and Zone:Read. Without Zone:Read, set the repository variable `CLOUDFLARE_ZONE_ID`.
- **If the fetch fails:** the step is allowed to fail. The page then shows the built-in December snapshot (`FALLBACK` in `src/data/wallOfShame.js`).
- **Testing:** run CI by hand on any branch (Actions → CI → Run workflow) to try the fetch without deploying. Pull requests never call Cloudflare.
- **Deploys:** scheduled and manual runs on `master` deploy, like pushes.

The site also has an easter egg hunt (`src/lib/easterEggs.js`, `src/components/SecretHunt.jsx`): five hidden secrets, tracked per browser in `localStorage`. A progress badge sits bottom-left from the start, with a hint and a "Show me how" answer for each secret. The Konami code turns on retro mode (`RetroMode.jsx`), which offers the Bot Invaders game (`BotInvaders.jsx`). The retro styles and the game are only downloaded when someone finds them.

### Caching

GitHub Pages sends a short cache lifetime (about 10 minutes) on every file, so a deploy is visible quickly. Vite puts a content hash in every JS and CSS filename, so a new build never reuses an old cached chunk. If an open tab asks for a chunk from a build that has since been replaced, `ErrorBoundary` reloads the page once to pick up the new build.

### Third-party services the browser calls

| Service | Used for | When |
| --- | --- | --- |
| `api.github.com` | Repos and activity on the home, projects and status pages | On demand, cached in `localStorage`, with a rate-limit cooldown |
| `api.web3forms.com` | Delivering the contact form | Only when the form is submitted |
| Google Analytics 4 | Page views | After the page has loaded and the browser is idle |

None of these are needed for the site to render; each has a fallback when it fails.

## CI workflow

`.github/workflows/ci.yml` runs seven jobs. Four start in parallel; Build waits for Lint and Test; Deploy waits for Build, Lighthouse and the audit, and only runs on `master`.

```mermaid
flowchart LR
    lint["Lint<br/>ESLint + actionlint"] --> build["Build<br/>size + sitemap checks"]
    test["Test<br/>Vitest"] --> build
    build --> lh["Lighthouse<br/>3 runs on 4 pages"]
    build --> deploy["Deploy to Pages<br/>master pushes only"]
    lh --> deploy
    audit["Dependency audit<br/>audit + signatures"] --> deploy
    review["Dependency review<br/>PRs only"]
```

Dependency review reports on the pull request and gates nothing downstream.

### Triggers

| Event | What runs |
| --- | --- |
| Pull request to `master` | Every job except Deploy; Dependency review runs only here |
| Push to `master` (a merge) | Every job except Dependency review; Deploy runs only here |
| Manual ("Run workflow" button) | Every job except Dependency review; Deploy only when run on `master` |

### Concurrency

- Runs are grouped per branch or pull request (`ci-<ref>`). A new push to a pull request cancels the run still going for the old commit.
- Runs on `master` are never cancelled, so every merge is fully checked.
- Deploys have their own group, `pages`, which queues deploys instead of cancelling one halfway.

### Permissions

The workflow starts with read-only access to the repository (`contents: read`). Only the Deploy job asks for more: `pages: write` to publish and `id-token: write` so GitHub can confirm the deploy really comes from this workflow. Checkouts set `persist-credentials: false`, so later steps cannot reuse the token to push.

### Jobs

Lint, Test, Dependency audit and Build each check out the code, install the Node version from `.nvmrc` with npm's cache, and run `npm ci` before their own steps. Lighthouse reuses the Build job's output instead of building again, and Deploy needs no code at all. Every job has a 10–15 minute timeout so a hung job cannot burn minutes.

## The checks

A failing check marks the run red, and a failure in lint, tests, the audit, the build or Lighthouse also stops the deploy. Merging itself is not blocked unless `master` has branch protection requiring these checks. Thresholds come from measurements of the current build, with headroom so normal variation does not fail a run.

| Check | Job | Command or tool | Fails when | Why it exists |
| --- | --- | --- | --- | --- |
| ESLint | Lint | `npm run lint -- --max-warnings 11` | Any error, or more than the 11 existing warnings | Catches bugs and React hook misuse; the cap stops new warnings creeping in |
| actionlint | Lint | actionlint 1.7.12 | A workflow file has a syntax, expression or shell error | A broken workflow fails silently or blocks every PR |
| Tests | Test | `npm test` (Vitest + Testing Library) | Any test fails | Confirms the app still renders |
| Vulnerability audit | Dependency audit | `npm audit --omit=dev --audit-level=high` | A shipped dependency has a known high or critical vulnerability | Dev-only tools never reach visitors, so only shipped packages gate the deploy |
| Signature check | Dependency audit | `npm audit signatures` | A package's registry signature or provenance does not verify | Detects tampered packages |
| Dependency review | Dependency review (PRs only) | `actions/dependency-review-action` | A PR adds or upgrades to a package with a high-severity advisory | Stops a risky dependency before merge, with the advisory shown on the PR |
| Build output | Build | `npm run build`, then shell checks | `index.html`, `404.html` or the entry JS link is missing, or a sitemap URL has no HTML file | Every page search engines know about returns 200 |
| Bundle size | Build | `npm run size` (`scripts/check-bundle-size.mjs`) | An asset passes its gzip budget | Keeps the site fast; growth has to be deliberate |
| Lighthouse | Lighthouse | Lighthouse CI, 3 mobile runs on `/`, `/about`, `/experience`, `/work` | Performance under 75; accessibility, best practices or SEO under 95; layout shift over 0.1 | Catches slow pages, accessibility and SEO regressions, and layout jumps |
| CodeQL | CodeQL workflow | `github/codeql-action`, `security-and-quality` queries | Findings appear in the Security tab and on the PR | Static analysis of the app code and the workflow files |
| Security review | Security review workflow | [`security-review-kit/review`](https://github.com/anuu1989/security-review-kit) (wraps `anthropics/claude-code-security-review`) | Advisory for now: comments only. Once required, a HIGH finding with confidence ≥ 0.9 and no exception | Reviews code, workflows and hosting config against `THREAT_MODEL.md` |
| Threat model check | Security review workflow | [`security-review-kit/threat-model`](https://github.com/anuu1989/security-review-kit) | Advisory: comments with a drafted model update | Keeps `THREAT_MODEL.md` current as entry points, data flows and dependencies change |

### Bundle-size budgets

| Asset | Size at setup (gzip) | Budget |
| --- | --- | --- |
| Entry JS (app shell + home page) | 123.5 KB | 140 KB |
| Entry CSS (global stylesheet) | 14.8 KB | 18 KB |
| Largest lazy JS chunk | 4.8 KB | 20 KB |
| Largest route stylesheet | 1.7 KB | 5 KB |
| Fonts, all woff2 files | 214 KB | 230 KB |

The job writes the current sizes to the run's summary page, so a PR shows them without opening logs.

### Lighthouse details

- The built site is served with gzip (`serve`), as GitHub Pages serves it, and tested on Lighthouse's default simulated mid-range phone on a slow 4G connection.
- Calls to the GitHub API and Google Analytics are blocked, so third-party speed and rate limits do not change the score.
- Each URL is tested three times and the median run is judged. Local runs scored 84–87 for performance and 100 for best practices and SEO, with layout shift at 0.
- Slow load (over 4 s) or main-thread blocking (over 300 ms) is reported as a warning, not a failure.
- The full reports are attached to the run as an artifact.

## Deployment

A deploy publishes the exact `build/` folder that passed the checks; nothing is rebuilt between testing and publishing.

1. **Build uploads two artifacts.** `site` is a plain copy for Lighthouse, kept 3 days. On a push to `master`, Build also runs `actions/upload-pages-artifact`, which packs `build/` into the format GitHub Pages expects.
2. **Deploy waits for its gates.** It needs Build, Lighthouse and Dependency audit to succeed. Lint and Test are covered too, because Build waits for them.
3. **`actions/deploy-pages` publishes.** With its short-lived `id-token`, the job asks GitHub Pages to take the uploaded artifact live. No branch is written and no long-lived token is used.
4. **The `github-pages` environment records it.** Each deploy is listed under the repository's Environments with the commit, the time and a link to the live URL.

### Moving off the `gh-pages` branch

The previous workflow used a third-party action (`JamesIves/github-pages-deploy-action`) to force-push `build/` to a `gh-pages` branch, which GitHub Pages then served.

| | Before: `gh-pages` branch | Now: Pages artifact |
| --- | --- | --- |
| Who publishes | Third-party action with write access to the repo | GitHub's official `deploy-pages` |
| What it writes | Force-pushes a generated branch | No commits; uploads an artifact |
| Deploy history | Hidden in a rewritten branch | Listed under the `github-pages` environment |
| Gates | Lint, tests, build in one job | Lint, tests, audit, build checks, size budget, Lighthouse |
| Custom domain | `CNAME` file kept in the branch | Repository Pages setting |

The switch needs one repository setting, Pages source = "GitHub Actions":

```bash
gh api -X PUT repos/anuu1989/anuragvaidhya.com/pages -f build_type=workflow
```

Run it right after the new workflow is merged, so the site never stops updating. The custom domain and HTTPS settings carry over. The `gh-pages` branch can be deleted once the first new deploy is live.

### Rollback

The standard rollback is a pull request that reverts the bad commit on `master`: it goes through the same checks and deploys like any change, in a few minutes. For a faster fix, re-run the Deploy job of an earlier successful `master` run from the Actions tab. That only works while the run's Pages artifact still exists, which is 1 day by default for `upload-pages-artifact`.

## Pipeline security

The pipeline gives a compromised dependency or action as little reach as possible, and updates arrive as reviewable pull requests.

| Measure | How | Protects against |
| --- | --- | --- |
| Actions pinned to commits | Every `uses:` names a full commit SHA, with the version as a comment (for example `actions/checkout@3d3c42e… # v7.0.1`) | A tag being moved to malicious code after review |
| Least-privilege token | `contents: read` by default; only Deploy gets `pages: write` and `id-token: write` | A compromised step pushing code or changing settings |
| No saved credentials | `persist-credentials: false` on every checkout | Later steps reusing the git token |
| Short-lived deploy identity | `deploy-pages` uses a one-off OIDC token, not a stored secret | Leaked or long-lived deploy keys |
| Few, narrow secrets | Two secrets, each passed to a single step: `CLOUD_FARE_API_TOKEN` (Zone Analytics Read, one zone) for the stats fetch, and `ANTHROPIC_API_KEY` for the security review. Fork PRs get neither | Secrets leaking through logs or pull requests from forks |
| AI security review | Every same-repository PR gets a review of code, workflows and hosting config, plus a threat model check. Settings load from the base branch. See the [guide](security/security-review-guide.md) | Vulnerabilities and threat model drift that pattern-based tools miss |
| Supply-chain checks | `npm audit`, `npm audit signatures`, dependency review | Known-vulnerable or tampered packages |
| CodeQL | Scans JavaScript and the workflow files on every PR, every merge and Mondays 03:27 UTC | Injection and unsafe patterns in the app or the workflows |
| Dependabot | Weekly PRs for npm packages and GitHub Actions | Falling behind on security fixes |

### Dependabot

`.github/dependabot.yml` opens update pull requests every Monday:

- **npm:** minor and patch updates are grouped into one PR for production packages and one for development packages; each major update gets its own PR. At most 5 npm PRs are open at once.
- **GitHub Actions:** all action updates are grouped into one PR, and the pinned SHAs and their version comments are updated together.

Every Dependabot PR runs the full CI, including Lighthouse and the bundle-size budget, so an update that slows the site or breaks a page is caught before merging.

### Values in the repository that are public by design

`configurations.json` holds the Google Analytics measurement ID and the Web3Forms access key. Both are meant to be visible in browser code: the measurement ID only receives page views, and the Web3Forms key only delivers form submissions to the configured inbox.

## Running and troubleshooting

Most checks run locally with the same commands CI uses. Node 26 is required (`nvm use` reads `.nvmrc`; `./run-local.sh` switches for you).

| To check | Run locally |
| --- | --- |
| Lint, with the warning cap | `npm run lint -- --max-warnings 11` |
| Tests | `npm test` |
| Vulnerabilities and signatures | `npm audit --omit=dev --audit-level=high`, then `npm audit signatures` |
| Build and bundle budgets | `npm run build`, then `npm run size` |
| Lighthouse with the CI budgets | `npm run build`, then `npx @lhci/cli autorun` (uses `lighthouserc.json` and local Chrome) |
| Workflow files | `actionlint` (install with `brew install actionlint`) |

### When a check fails

| Failure | Usual cause | Fix |
| --- | --- | --- |
| ESLint: too many warnings | A change added a warning | Fix it; raise the cap in `ci.yml` only if the warning is deliberate |
| Build output: sitemap URL not built | A page is in `public/sitemap.xml` but not in `src/App.jsx`, or a route was renamed | Make them match; `spa-routes.mjs` writes files for the routes in `App.jsx` |
| Bundle size over budget | A heavy import, often a whole library or icon set | Import less, lazy-load it, or raise the budget in `scripts/check-bundle-size.mjs` in the same PR, with the reason |
| Lighthouse: performance under 75 | More JS on first load, an unoptimised image, or render-blocking CSS | Open the attached report; its "Opportunities" list names the files |
| Lighthouse: layout shift over 0.1 | An image without width and height, or content that pushes the page down as it loads | Reserve the space; the report's layout-shift audit names the element |
| Lighthouse: accessibility under 95 | Missing labels, low contrast, or skipped heading levels | The report lists each failing element |
| npm audit | A new advisory for a shipped package | `npm audit fix`, or merge the Dependabot PR |
| Dependency review | The PR adds a package with a known advisory | Pick a fixed version or another package |
| Deploy fails with a Pages error | Pages source is still the `gh-pages` branch | Switch the source (see [Deployment](#moving-off-the-gh-pages-branch)) and re-run Deploy |

### Changing a threshold

Budgets and scores live in the repository: `scripts/check-bundle-size.mjs`, `lighthouserc.json`, and the warning cap in `ci.yml`. Change them in a pull request with the reason in its description, so the history shows why the bar moved. When the 11 existing ESLint warnings are fixed, lower the cap to match.

## Migration checklist

Steps to take the new pipeline live, in order:

- [ ] Open the pull request with the new workflows and confirm the first run is green, including actionlint and Lighthouse
- [ ] Merge, then immediately switch the Pages source to "GitHub Actions"
- [ ] Confirm the first deploy through `deploy-pages`, and that the custom domain and HTTPS still work
- [ ] Delete the `gh-pages` branch
- [ ] Optional: protect `master` so these checks are required before merging
