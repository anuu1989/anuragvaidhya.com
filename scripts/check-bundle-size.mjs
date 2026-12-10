// Fails the build when shipped assets grow past their budget. Run after `npm run build`.
// Sizes are gzip (what GitHub Pages sends), except fonts, which are already compressed (woff2).
// Raise a budget deliberately, in the same PR as the change that needs it.
import { readFileSync, readdirSync, appendFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const KB = 1024;
const BUDGETS = {
  entryJs: 140 * KB, // app shell + home page
  entryCss: 18 * KB, // global stylesheet
  chunkJs: 20 * KB, // largest lazy route chunk
  chunkCss: 5 * KB, // largest route stylesheet
  fonts: 230 * KB, // all self-hosted font files together
};

const build = new URL("../build/", import.meta.url).pathname;
const assets = join(build, "assets");
const gz = (file) => gzipSync(readFileSync(file)).length;
const files = readdirSync(assets);

// The entry chunks are the ones index.html references directly.
const html = readFileSync(join(build, "index.html"), "utf8");
const entryJs = html.match(/src="\/assets\/(index-[^"]+\.js)"/)?.[1];
const entryCss = html.match(/href="\/assets\/(index-[^"]+\.css)"/)?.[1];
if (!entryJs || !entryCss) {
  console.error("check-bundle-size: could not find the entry JS/CSS in build/index.html");
  process.exit(1);
}

const largest = (ext, skip) =>
  files
    .filter((f) => f.endsWith(ext) && f !== skip)
    .map((f) => ({ name: f, size: gz(join(assets, f)) }))
    .sort((a, b) => b.size - a.size)[0] ?? { name: "(none)", size: 0 };

const chunkJs = largest(".js", entryJs);
const chunkCss = largest(".css", entryCss);
const fontsDir = join(build, "fonts");
const fonts = readdirSync(fontsDir).reduce((sum, f) => sum + readFileSync(join(fontsDir, f)).length, 0);

const rows = [
  ["Entry JS", entryJs, gz(join(assets, entryJs)), BUDGETS.entryJs],
  ["Entry CSS", entryCss, gz(join(assets, entryCss)), BUDGETS.entryCss],
  ["Largest lazy JS", chunkJs.name, chunkJs.size, BUDGETS.chunkJs],
  ["Largest route CSS", chunkCss.name, chunkCss.size, BUDGETS.chunkCss],
  ["Fonts (woff2 total)", "build/fonts", fonts, BUDGETS.fonts],
];

const kb = (n) => `${(n / KB).toFixed(1)} KB`;
let failed = false;
const lines = ["| Asset | File | Size | Budget | |", "|---|---|---:|---:|---|"];
for (const [label, file, size, budget] of rows) {
  const ok = size <= budget;
  failed ||= !ok;
  lines.push(`| ${label} | \`${file}\` | ${kb(size)} | ${kb(budget)} | ${ok ? "✅" : "❌ over"} |`);
  console.log(`${ok ? "ok  " : "OVER"} ${label.padEnd(20)} ${kb(size).padStart(9)} / ${kb(budget)}  ${file}`);
}

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Bundle size\n\n${lines.join("\n")}\n`);
}
if (failed) {
  console.error("\ncheck-bundle-size: over budget. Shrink the asset or raise its budget in scripts/check-bundle-size.mjs.");
  process.exit(1);
}
