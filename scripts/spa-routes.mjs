// Runs after `vite build`. GitHub Pages has no SPA fallback, so a direct visit to
// /about used to hit 404.html, redirect through /?/about and only then boot the
// app: two document round trips and an HTTP 404 for a real page.
//
// This writes build/<route>.html (a copy of index.html) for every static route in
// src/App.jsx. GitHub Pages serves /about from about.html with a 200 and no
// redirect. 404.html keeps handling unknown paths and dynamic ones such as
// /blog/:id.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const build = join(root, "build");
const app = readFileSync(join(root, "src/App.jsx"), "utf8");
const config = JSON.parse(readFileSync(join(root, "src/editable-stuff/configurations.json"), "utf8"));
const html = readFileSync(join(build, "index.html"), "utf8");

const routes = [...app.matchAll(/path="\/([^"]+)"/g)]
  .map((m) => m[1])
  .filter((p) => !p.includes(":") && !p.includes("*"))
  .filter((p) => config.showBlog || !p.startsWith("blog"));

for (const route of new Set(routes)) {
  const file = join(build, `${route}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

console.log(`spa-routes: wrote ${routes.length} route files: ${routes.join(", ")}`);
