// Fetches the last 24 hours of scanner traffic from Cloudflare's GraphQL
// Analytics API and writes public/wall-stats.json for the Wall of Shame page.
//
// Runs in CI before the deploy build (see .github/workflows/ci.yml). Only
// counts are written: never IP addresses, user agents or anything else that
// identifies a visitor. If anything fails, it exits non-zero and writes
// nothing, and the page falls back to the numbers in src/data/wallOfShame.js.
//
// Env:
//   CLOUDFLARE_API_TOKEN  read-only token with Analytics:Read (and Zone:Read to look up the zone)
//   CLOUDFLARE_ZONE_ID    optional; skips the zone lookup when set
//   CLOUDFLARE_ZONE_NAME  optional; defaults to anuragvaidhya.com
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PATHS } from "../src/data/wallOfShame.js";

const API = "https://api.cloudflare.com/client/v4";
const OUT = fileURLToPath(new URL("../public/wall-stats.json", import.meta.url));
// Trim: a token pasted into a secret with a trailing newline would otherwise be rejected.
const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
const zoneName = process.env.CLOUDFLARE_ZONE_NAME || "anuragvaidhya.com";

const fail = (msg) => {
  console.error(`fetch-wall-stats: ${msg}`);
  process.exit(1);
};

if (!token) fail("CLOUDFLARE_API_TOKEN is not set");

// On an auth error, ask Cloudflare what's wrong with the token (never prints the token itself).
const explainAuth = async () => {
  const res = await fetch(`${API}/user/tokens/verify`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => ({}));
  const status = body.result?.status;
  if (status === "active") {
    return "the token is valid but not allowed to do this. Edit it in Cloudflare (My Profile → API Tokens) and add Zone → Analytics → Read for anuragvaidhya.com.";
  }
  if (status) return `the token's status is "${status}". Create a new one and update the CLOUD_FARE_API_TOKEN secret.`;
  return "Cloudflare doesn't recognise this as an API token. Make sure the secret holds an API Token (not the Global API Key), copied in full.";
};

const cf = async (path, init = {}) => {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = `${path} returned HTTP ${res.status}: ${JSON.stringify(body.errors ?? body).slice(0, 400)}`;
    if (res.status === 401 || res.status === 403) fail(`${detail}\nfetch-wall-stats: ${await explainAuth()}`);
    fail(detail);
  }
  return body;
};

const zoneId = async () => {
  if (process.env.CLOUDFLARE_ZONE_ID) return process.env.CLOUDFLARE_ZONE_ID;
  const body = await cf(`/zones?name=${encodeURIComponent(zoneName)}`);
  const id = body.result?.[0]?.id;
  if (!id) fail(`zone ${zoneName} not found. Give the token Zone:Read, or set CLOUDFLARE_ZONE_ID.`);
  return id;
};

const end = new Date();
const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
const watched = [...PATHS.map((p) => p.path), "/robots.txt"];

// Aliased queries against the same dataset; all filtered to the same 24 hours.
// The watched paths are our own constants, so they're written into the query directly.
const query = `
  query ($zoneTag: string, $start: Time, $end: Time) {
    viewer {
      zones(filter: { zoneTag: $zoneTag }) {
        total: httpRequestsAdaptiveGroups(limit: 1, filter: { datetime_geq: $start, datetime_lt: $end }) {
          count
          sum { visits }
        }
        paths: httpRequestsAdaptiveGroups(
          limit: 20
          filter: { datetime_geq: $start, datetime_lt: $end, clientRequestPath_in: ${JSON.stringify(watched)} }
          orderBy: [count_DESC]
        ) {
          count
          dimensions { clientRequestPath }
        }
        clientErrors: httpRequestsAdaptiveGroups(
          limit: 1
          filter: { datetime_geq: $start, datetime_lt: $end, edgeResponseStatus_geq: 400, edgeResponseStatus_lt: 500 }
        ) {
          count
        }
        noUserAgent: httpRequestsAdaptiveGroups(limit: 1, filter: { datetime_geq: $start, datetime_lt: $end, userAgent: "" }) {
          count
        }
        busiestClient: httpRequestsAdaptiveGroups(
          limit: 1
          filter: { datetime_geq: $start, datetime_lt: $end }
          orderBy: [count_DESC]
        ) {
          count
          dimensions { clientIP }
        }
      }
    }
  }`;

const body = await cf("/graphql", {
  method: "POST",
  body: JSON.stringify({
    query,
    variables: { zoneTag: await zoneId(), start: start.toISOString(), end: end.toISOString() },
  }),
});
if (body.errors?.length) fail(`GraphQL errors: ${JSON.stringify(body.errors).slice(0, 600)}`);

const zone = body.data?.viewer?.zones?.[0];
if (!zone) fail("no zone data returned; check the token's Analytics:Read permission");

const first = (rows) => rows?.[0]?.count ?? 0;
const hits = Object.fromEntries(watched.map((p) => [p, 0]));
for (const row of zone.paths ?? []) hits[row.dimensions.clientRequestPath] = row.count;

const stats = {
  version: 1,
  generatedAt: end.toISOString(),
  window: { start: start.toISOString(), end: end.toISOString() },
  totalRequests: first(zone.total),
  visits: zone.total?.[0]?.sum?.visits ?? 0,
  clientErrors: first(zone.clientErrors),
  noUserAgent: first(zone.noUserAgent),
  // Only the count: the IP address itself is deliberately dropped.
  busiestClientRequests: first(zone.busiestClient),
  robots: hits["/robots.txt"],
  paths: Object.fromEntries(PATHS.map((p) => [p.path, hits[p.path]])),
};

writeFileSync(OUT, `${JSON.stringify(stats, null, 2)}\n`);
console.log(`fetch-wall-stats: ${stats.totalRequests} requests, ${stats.visits} visits in the last 24 hours`);
console.log(JSON.stringify(stats.paths));
