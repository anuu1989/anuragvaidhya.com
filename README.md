# anuragvaidhya.com

Personal site of Anurag Vaidhya: cloud, platform engineering, DevOps and DevSecOps.

**Live:** [www.anuragvaidhya.com](https://www.anuragvaidhya.com)

## Stack

- React 19 and React Router 7, client-rendered, with lazy-loaded routes
- Vite 8 (production output in `build/`)
- Plain CSS with design tokens (`src/styles/tokens.css`) and self-hosted fonts (`public/fonts`)
- Font Awesome 7, bundled as inline SVG (only the icons listed in `src/icons.js`)
- Vitest and Testing Library, ESLint 10
- GitHub Pages hosting, deployed by GitHub Actions

## Getting started

Requires Node.js 26 (pinned in `.nvmrc`).

```bash
nvm use
npm install
npm run dev        # http://localhost:3000
```

`./run-local.sh` does the same and switches Node for you. It also takes `build`, `preview`, `test` and `lint`.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build, then writes one HTML file per route (`scripts/spa-routes.mjs`) |
| `npm run preview` | Serve the production build |
| `npm test` | Run tests |
| `npm run lint` | Run ESLint |
| `npm run size` | Check the built bundle against its size budgets (after `npm run build`) |

## Editing content

| What | Where |
|---|---|
| Name, social links, GitHub user, feature flags | `src/editable-stuff/configurations.json` |
| Career history, skills, certifications | `src/data/profile.js` |
| Landing-zone diagram on `/work` | `src/data/work.js` |
| Site-wide announcement bar | `src/data/announcement.js` |
| Resume PDF | `public/resume.pdf` |
| Colours, type, spacing | `src/styles/tokens.css` |

## Project layout

```
docs/              CI, deployment and hosting guide
public/            static files served as-is (fonts, images, 404.html, sitemap)
scripts/           Node version check, post-build route files, bundle-size budget
src/
  pages/           one component per route (all lazy except Home)
  components/      shared UI
  data/            site content
  hooks/           GitHub API cache, analytics, observers, shortcuts
  styles/          global CSS, plus route CSS imported by its page
```

## Architecture

The site is a static single-page app. There is no backend: GitHub Pages serves the built files, and the browser talks directly to three third-party APIs.

```mermaid
flowchart LR
    visitor(["Visitor's browser"])

    subgraph pages["GitHub Pages · www.anuragvaidhya.com"]
        html["index.html + one HTML file per route"]
        assets["/assets: hashed JS and CSS chunks"]
        static["/fonts, images, resume.pdf"]
        nf["404.html: redirect shim"]
    end

    gh["api.github.com<br/>repos, events, rate limit"]
    w3f["api.web3forms.com<br/>contact form"]
    ga["Google Analytics 4"]

    visitor --> html
    visitor --> assets
    visitor --> static
    visitor -. unknown path .-> nf
    visitor -- "fetch, cached in localStorage" --> gh
    visitor -- "POST on submit" --> w3f
    visitor -. "after load, when idle" .-> ga
```

### Build and deployment

```mermaid
flowchart LR
    lint["Lint<br/>ESLint + actionlint"] --> build["Build<br/>size + sitemap checks"]
    test["Test<br/>Vitest"] --> build
    build --> lh["Lighthouse<br/>3 runs on 4 pages"]
    build --> deploy["Deploy to Pages<br/>master only"]
    lh --> deploy
    audit["Dependency audit"] --> deploy
```

`.github/workflows/ci.yml` runs on every pull request and merge to `master`; only merges deploy, through GitHub's official `deploy-pages` action. CodeQL scans the code and workflows, and Dependabot opens weekly update PRs. The full guide to the checks, thresholds, hosting and rollback is in [docs/ci-deployment-hosting.md](docs/ci-deployment-hosting.md).

- `scripts/check-node.cjs` runs before `dev`, `build`, `preview` and `test`. It stops with a clear message if the Node version doesn't match `.nvmrc`.
- `vite.config.js` injects `__BUILD_INFO__` (version from `VERSION`, git commit, build time), which the `/status` page shows.
- `scripts/spa-routes.mjs` reads the static `path="/..."` routes from `src/App.jsx` and copies `build/index.html` to `build/<route>.html` for each one.

### How a URL is served

GitHub Pages has no fallback to `index.html` for client-side routes. Known routes get their own HTML file at build time; anything else goes through the [spa-github-pages](https://github.com/rafgraph/spa-github-pages) redirect.

```mermaid
sequenceDiagram
    autonumber
    actor V as Browser
    participant P as GitHub Pages
    participant A as React app

    V->>P: GET /about
    P-->>V: 200 about.html (copy of index.html)
    V->>A: Load JS, router renders /about

    V->>P: GET /some-typo
    P-->>V: 404 404.html
    Note over V: Script redirects to /?/some-typo
    V->>P: GET /?/some-typo
    P-->>V: 200 index.html
    Note over V: Inline script restores /some-typo with history.replaceState
    V->>A: Router matches "*", lazy-loads NotFound
```

The 404 page suggests the closest real route (edit distance) and offers search.

### Application structure

```mermaid
flowchart TB
    main["main.jsx<br/>icons, base CSS, deferred GA init"] --> eb["ErrorBoundary"]
    eb --> app["App"]
    app --> theme["ThemeProvider"]
    theme --> router["BrowserRouter"]
    router --> shell["AppRouter"]

    shell --> chrome["Always mounted<br/>ScrollToTop · AnnouncementBanner · Navbar<br/>FloatingContactButton · Toaster<br/>CommandPalette · ShortcutsModal · Footer"]
    shell --> hooks["App-wide hooks<br/>useAnalytics · useSpotlight<br/>useCommandPalette · useShortcutsHelp"]
    shell --> routesNode["Routes"]

    routesNode --> home["/ HomePage<br/>bundled with the app"]
    routesNode --> lazy["Lazy pages<br/>about · experience · leadership · projects<br/>skills · interests · contact · work<br/>resume · status"]
    routesNode --> nfPage["* NotFound (lazy)"]

    subgraph data["Content: src/data and src/editable-stuff"]
        profile["profile.js<br/>experiences, skills, certifications, pages, links"]
        work["work.js<br/>landing-zone diagram"]
        ann["announcement.js"]
        cfg["configurations.json<br/>name, socials, flags, keys"]
    end

    home --> data
    lazy --> data
    chrome --> data
```

- **One source of content.** Career history, skills and certifications live in `src/data/profile.js`. The home bento, career timeline, tech radar, resume page, terminal and command palette all read from it, so a change in one place shows up everywhere. `work.js` cites experiences by id, so the landing-zone diagram only quotes what the career history already says.
- **Routing.** Every page except Home is loaded with `React.lazy`, and each route's CSS is imported by its page so Vite ships it in that page's chunk. Home is bundled with the app because it is the most common entry point.
- **Errors.** `ErrorBoundary` shows an incident-style crash screen. If a lazy chunk fails to load after a deploy (its hashed name no longer exists), it reloads the page once to pick up the new build.
- **Page titles.** `useDocumentTitle` sets the tab title and meta description per route.

### State and persistence

There is no global store. Each feature keeps its own state and persists only what it needs:

| Feature | Where | Storage |
|---|---|---|
| Theme (light, dark, system) | `ThemeContext` + `useLocalStorage` | `localStorage.theme`; an inline script in `index.html` applies it before first paint |
| GitHub data | `useGitHub` | `localStorage` `gh:*` with ETag, plus a shared rate-limit cooldown |
| Contact form draft | `ContactSection` | `localStorage`, cleared after a successful send |
| Command palette recents | `CommandPalette` | `localStorage` |
| Dismissed announcement | `AnnouncementBanner` | `localStorage`, keyed by announcement id |
| Crash reload guard | `ErrorBoundary` | `sessionStorage` |
| Toasts | `lib/toast.js` | In memory: a tiny event bus that `<Toaster />` listens to |

### GitHub data

Unauthenticated GitHub API calls are limited to 60 per hour per IP address. `src/hooks/useGitHub.js` keeps the data live while staying inside that limit. All consumers (home bento, projects page, stats panel, terminal, command palette) share one in-flight request per resource. The cache keeps only the repo fields the site uses.

```mermaid
flowchart TD
    call["fetchRepos() / fetchEvents()"] --> fresh{"Cached and less<br/>than 2 minutes old?"}
    fresh -- yes --> useCache["Return cached data"]
    fresh -- no --> cool{"Rate-limit cooldown<br/>still active?"}
    cool -- "yes, cache exists" --> useCache
    cool -- "yes, no cache" --> err["Throw GitHubRateLimitError<br/>UI shows a fallback message"]
    cool -- no --> req["GET with If-None-Match: etag"]
    req --> r304{"Response"}
    r304 -- 304 --> touch["Refresh timestamp,<br/>return cached data"]
    r304 -- 200 --> store["Trim fields, store data + ETag,<br/>return new data"]
    r304 -- "403/429 rate limited" --> setCool["Store X-RateLimit-Reset<br/>as the cooldown"] --> stale{"Cache exists?"}
    r304 -- "other error / offline" --> stale
    stale -- yes --> useCache
    stale -- no --> err
```

The home page only starts the request when its "at a glance" section is near the viewport.

### Interaction layer

- **Command palette** (⌘K / Ctrl+K): fuzzy search (`src/utils/fuzzy.js`) over pages, experiences, skills, certifications, links and live GitHub repos, with recent picks remembered.
- **Interactive terminal** on the home page: a small command registry (`whoami`, `experience`, `skills`, `certs`, `projects`, `cd <page>`, `theme`, playful `terraform plan` / `kubectl get skills`, and more; `help` lists them) whose output comes from the same content data. It types a short intro, then hands over; history works with ↑/↓ and Tab autocompletes.
- **Keyboard shortcuts**: `?` opens a list (`useShortcutsHelp`).
- **Spotlight**: a pointer-following highlight on cards, written to CSS variables (`useSpotlight`).
- **Theme switch**: a circular reveal from the click point, using the View Transitions API where it exists.
- **Reveal and CountUp**: scroll-triggered entrances driven by one shared `IntersectionObserver` hook that disconnects after the first trigger.

Everything honours `prefers-reduced-motion`.

### Performance

| Area | What the site does |
|---|---|
| JavaScript | Route-level code splitting. Font Awesome icons are imported individually (`src/icons.js`), so only those ship. Google Analytics loads after the `load` event, when the browser is idle. |
| CSS | One global stylesheet built from `src/styles`; route-only styles (landing zone, resume, status, leadership, contact, 404) load with their page. |
| Fonts | Self-hosted, latin subset only. Fraunces is trimmed to its weight and optical-size axes. The hero font is preloaded, and metric-matched fallback faces (`src/styles/fonts.css`) keep the swap from shifting the layout. |
| Images | WebP, sized for their slots: square profile crops with `srcset`, 64 px-tall company logos with explicit width and height. |
| Rendering | Scroll and pointer handlers are passive and throttled to animation frames. The navbar progress bar and career timeline write to the DOM or CSS variables instead of re-rendering React. Looping hero animations pause when the hero is off-screen. |
| Network | The GitHub cache above; hashed asset filenames so new builds never mix with old cached chunks. |

## Deployment

Merging to `master` deploys automatically once lint, tests, the dependency audit, build checks, the bundle-size budget and Lighthouse pass. Pull requests run the same checks without deploying. See [docs/ci-deployment-hosting.md](docs/ci-deployment-hosting.md) for how CI, deployment and hosting work.

## License

[LGPL-3.0](LICENSE)
