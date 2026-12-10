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
public/            static files served as-is (fonts, images, 404.html, sitemap)
scripts/           Node version check and post-build route files
src/
  pages/           one component per route (all lazy except Home)
  components/      shared UI
  data/            site content
  hooks/           GitHub API cache, analytics, observers, shortcuts
  styles/          global CSS, plus route CSS imported by its page
```

## Deployment

Pushing to `master` runs `.github/workflows/main.yml`: lint, test, build, then publish `build/` to GitHub Pages. Pull requests run the same checks without deploying.

GitHub Pages has no SPA fallback, so the build writes `about.html`, `work.html` and so on for each static route. `public/404.html` redirects any other path into the app, which shows its own 404 page.

## License

[LGPL-3.0](LICENSE)
