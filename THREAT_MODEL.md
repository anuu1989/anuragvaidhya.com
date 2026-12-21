# Threat model: anuragvaidhya.com

Last reviewed: 2026-12-20 · Owner: repository maintainer · Template: [security-review-kit](https://github.com/anuu1989/security-review-kit/blob/main/templates/THREAT_MODEL.md)

Update this file in the same pull request as any change that adds an entry point, data flow, dependency, secret or trust boundary. The **Threat model check** on each PR flags likely gaps and drafts an update for you to approve.

## 1. What this system is

A personal portfolio site: a Vite + React single-page app built in GitHub Actions and served from GitHub Pages behind a Cloudflare proxy at www.anuragvaidhya.com. There is no server-side code that we own. Everything that executes is either the visitor's browser running our bundle or our CI jobs.

## 2. Assets

| Asset | Why it matters | Where it lives |
|---|---|---|
| Site integrity (the JS/HTML visitors run) | Anyone who can change the bundle can run code in every visitor's browser and deface the owner's professional identity | `build/` artifact → GitHub Pages |
| Deploy rights | `pages: write` + `id-token: write` publish the site | `deploy` job in `.github/workflows/ci.yml` |
| Domain and DNS | Hijacking it redirects all traffic | Cloudflare account; `CNAME` file |
| `CLOUD_FARE_API_TOKEN` | Read-only Zone Analytics for one zone | GitHub Actions secret; used only by the stats fetch step |
| `ANTHROPIC_API_KEY` | Spend on the owner's Anthropic account | GitHub Actions secret; used by the security review workflow |
| Visitor privacy | Visitors expect not to be tracked beyond basic analytics | GA4 (opt-out honoured), contact form via web3forms |
| Repository write access | Root of trust for everything above | GitHub account of the maintainer |

## 3. Entry points

| Entry point | Who controls the input | Notes |
|---|---|---|
| Public URLs and client-side routes | Anyone | Static files only; unknown paths get `404.html` |
| Joke files for secret scanners (`public/.env.bak`, `public/dev/.env`, `public/aws-config.json`, `public/firebase-credentials.json`, `public/host.key`, `public/log/production.log`, `public/db.sqlite`, `public/.svn/wc.db`) | Us | **Deliberately fake.** Must never hold a real-looking key format. CI refuses any other hidden file in `build/` |
| Contact form → `api.web3forms.com` | Visitor | The web3forms access key is public by design; the provider handles spam and delivery |
| `api.github.com` calls from the browser (`useGitHub`, `StatusPage`) | GitHub | Unauthenticated, cached in `localStorage` with ETags |
| `wall-stats.json` (same origin) | CI (from Cloudflare) | Validated before use; counts only, never IPs |
| `localStorage` / `sessionStorage` | Visitor (and any script on the origin) | Preferences, drafts, game scores, easter-egg progress. Treat as untrusted on read |
| Keyboard input (Konami/`retro`/`sudo` easter eggs) | Visitor | Ignored inside form fields |
| CI triggers: `push`, `pull_request`, `schedule`, `workflow_dispatch` | Maintainer; PR authors for `pull_request` | Fork PRs get no secrets and a read-only token |
| Dependabot PRs (npm, GitHub Actions) | Upstream package authors | Reviewed like any PR; no secrets on Dependabot runs |

## 4. Trust boundaries

1. **Visitor browser ↔ our bundle.** React escapes text. The only raw HTML sink is `src/icons.js` (`innerHTML` from our own SVG definitions, never from input).
2. **Our bundle ↔ third-party APIs** (GitHub, web3forms, GA4). Responses are data and are rendered as text.
3. **CI ↔ PR authors.** Workflows run on `pull_request` (never `pull_request_target`). Tokens default to `contents: read`, and checkouts don't persist credentials.
4. **CI ↔ third-party actions and npm.** Actions are pinned to commit SHAs. `npm ci` uses the lockfile; `npm audit signatures` and dependency review run in CI.
5. **CI ↔ Cloudflare API.** Scoped token (one zone, Analytics Read). The step uses `continue-on-error` and falls back to built-in numbers.
6. **CI ↔ Anthropic API.** The security review sends PR diffs and repository context to Anthropic. Only same-repository PRs are reviewed, because forks get no secrets.
7. **Cloudflare ↔ GitHub Pages.** Cloudflare proxies and caches. Response headers come only from Cloudflare rules plus the `<meta>` tags in `index.html`.

## 5. Data flows

- **Build and deploy:** a push to `master` (or the daily schedule) → `npm ci` → stats fetch → `vite build` → checks (hidden-file allowlist, routes, bundle size, Lighthouse) → `upload-pages-artifact` (`include-hidden-files: true`) → `deploy-pages`.
- **Daily stats:** Cloudflare GraphQL (`httpRequestsAdaptiveGroups`, last 24h) → `public/wall-stats.json`: totals and counts for watched paths, with no IPs and no user agents.
- **Contact form:** visitor input → `POST https://api.web3forms.com/submit` → the maintainer's inbox. A draft is kept in `localStorage` until it is sent.
- **Security review:** PR diff + repository → Anthropic API (via `anuu1989/security-review-kit`, which wraps `anthropics/claude-code-security-review`) → PR comments and a gate result. The threat model check sends flagged diffs and this file to the Anthropic API to draft updates.

## 6. Dependencies that cross a boundary

- **Runtime (shipped to visitors):** React 19, react-router, FontAwesome icons (registered explicitly), react-ga4 (loaded lazily).
- **Build/CI:** Vite, ESLint, Vitest, Lighthouse CI.
- **GitHub Actions:** checkout, setup-node, upload/download-artifact, upload-pages-artifact, deploy-pages, dependency-review, codeql-action, treosh/lighthouse-ci-action, anuu1989/security-review-kit (our own; it pins anthropics/claude-code-security-review and installs its own locked `@anthropic-ai/sdk` with `--ignore-scripts`). All pinned by SHA.

## 7. Known risks and decisions

| # | Risk | Current control | Residual / decision |
|---|---|---|---|
| R1 | A real secret lands in `public/` and gets published (hidden files are now included in the Pages artifact) | Hidden-file allowlist in CI; `.gitignore` exceptions only for the named joke files | Accepted. The allowlist must be edited deliberately to add a file |
| R2 | A joke file looks like a real credential format and trips other people's scanners or gets "used" | Values are obviously fake; no real key prefixes | Review joke file changes for key-shaped strings |
| R3 | A compromised third-party action or npm package changes the bundle | SHA pinning, lockfile, `npm audit signatures`, dependency review, Dependabot | A pinned SHA is only as trustworthy as the review of each bump |
| R4 | A PR changes a workflow to exfiltrate secrets or skip checks | Fork PRs get no secrets; review settings, exceptions and the threat model are loaded from `master`, and the gate and drift logic run from the SHA-pinned kit, never from the PR | Same-repository PRs run their own workflow definition. Only branch protection plus review stop a malicious collaborator |
| R5 | Prompt injection in a PR steers the AI reviewer | Same-repository PRs only; review settings from `master`; the gate blocks only on HIGH + high confidence; human review still required | The reviewer is advisory input, not an authority |
| R6 | Missing security headers (CSP, frame-ancestors) | `nosniff` and `Referrer-Policy` meta tags | Open: add CSP/`frame-ancestors` through a Cloudflare response header rule |
| R7 | GA4 and web3forms see visitor data | Opt-out honoured; no PII stored by us | Accepted |
| R8 | The Cloudflare token leaks | Scoped to Zone Analytics Read on one zone; never echoed | Low impact; rotate yearly |
