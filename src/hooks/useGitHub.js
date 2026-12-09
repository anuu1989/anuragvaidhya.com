import { useEffect, useState } from "react";
import { gitHubUsername } from "../editable-stuff/configurations.json";

/*
  Shared, cached GitHub fetchers, kept live.

  Unauthenticated GitHub API calls are limited to 60/hour per IP, so:
  - every consumer (home bento, projects page, stats panel, command palette)
    shares one in-flight promise per resource;
  - responses are kept in localStorage with their ETag. Data younger than
    FRESH_MS is used as-is; older data is revalidated with If-None-Match, and a
    304 just refreshes the timestamp;
  - on a rate-limit 403/429 the reset time from X-RateLimit-Reset is stored and
    no further calls are made until then. Meanwhile the last good data is
    shown, so a rate limit only shows an error to someone who has never loaded
    the data before.
*/

const API = "https://api.github.com";
const FRESH_MS = 2 * 60 * 1000;
const COOLDOWN_KEY = "gh:cooldown-until";
const inflight = {};

const store = {
  get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or blocked — cache is best-effort */
    }
  },
};

export class GitHubRateLimitError extends Error {
  constructor(resetAt) {
    super("GitHub API rate limit reached");
    this.name = "GitHubRateLimitError";
    this.resetAt = resetAt;
  }
}

const cooldownUntil = () => Number(store.get(COOLDOWN_KEY) || 0);

const startCooldown = (res) => {
  const reset = Number(res.headers.get("X-RateLimit-Reset")) * 1000;
  const retryAfter = Number(res.headers.get("Retry-After")) * 1000;
  // Fall back to a minute if GitHub sent neither header.
  const until = reset || (retryAfter ? Date.now() + retryAfter : Date.now() + 60 * 1000);
  store.set(COOLDOWN_KEY, until);
  return until;
};

const isRateLimited = (res) =>
  res.status === 429 || (res.status === 403 && res.headers.get("X-RateLimit-Remaining") === "0");

const cachedFetch = (key, url, shape = (data) => data) => {
  const cacheKey = `gh:${key}`;
  const cached = store.get(cacheKey);

  if (cached && Date.now() - cached.at < FRESH_MS) return Promise.resolve(cached.data);

  const until = cooldownUntil();
  if (Date.now() < until) {
    return cached ? Promise.resolve(cached.data) : Promise.reject(new GitHubRateLimitError(until));
  }

  if (!inflight[key]) {
    const headers = { Accept: "application/vnd.github+json" };
    if (cached?.etag) headers["If-None-Match"] = cached.etag;

    inflight[key] = fetch(url, { headers })
      .then(async (res) => {
        if (res.status === 304 && cached) {
          store.set(cacheKey, { ...cached, at: Date.now() });
          return cached.data;
        }
        if (res.ok) {
          const data = shape(await res.json());
          store.set(cacheKey, { at: Date.now(), etag: res.headers.get("ETag"), data });
          return data;
        }
        const error = isRateLimited(res)
          ? new GitHubRateLimitError(startCooldown(res))
          : new Error(`GitHub API error: ${res.status}`);
        // Prefer showing slightly old data over an error.
        if (cached) return cached.data;
        throw error;
      })
      .catch((error) => {
        if (cached) return cached.data; // offline or network failure
        throw error;
      })
      .finally(() => {
        delete inflight[key];
      });
  }
  return inflight[key];
};

// Only the fields the site reads. Full repo objects are large; trimming them keeps
// the sessionStorage cache small and parsing cheap.
const REPO_FIELDS = [
  "id", "name", "description", "language", "topics", "homepage", "html_url",
  "stargazers_count", "forks_count", "updated_at", "pushed_at",
];
const slimRepos = (repos) =>
  Array.isArray(repos)
    ? repos.filter((r) => !r.fork).map((r) => Object.fromEntries(REPO_FIELDS.map((f) => [f, r[f]])))
    : [];

export const fetchRepos = () =>
  cachedFetch("repos", `${API}/users/${gitHubUsername}/repos?per_page=100&sort=updated`, slimRepos);

export const fetchProfile = () => cachedFetch("profile", `${API}/users/${gitHubUsername}`);

export const fetchEvents = () =>
  cachedFetch("events", `${API}/users/${gitHubUsername}/events/public?per_page=100`).then((e) =>
    Array.isArray(e) ? e : []
  );

/**
 * Generic hook: `useGitHub(fetchRepos)` → { data, error, loading }.
 * Pass `null` as the fetcher to hold off fetching (for example until the
 * consuming section is near the viewport).
 */
export const useGitHub = (fetcher) => {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useEffect(() => {
    if (!fetcher) return undefined;
    let cancelled = false;
    fetcher()
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((error) => !cancelled && setState({ data: null, error, loading: false }));
    return () => {
      cancelled = true;
    };
  }, [fetcher]);

  return state;
};

/* ---- derived stats ---- */

export const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", Java: "#b07219",
  HTML: "#e34c26", CSS: "#563d7c", Shell: "#89e051", Dockerfile: "#384d54",
  Go: "#00ADD8", PHP: "#4F5D95", Ruby: "#701516", "C++": "#f34b7d", C: "#555555",
  Swift: "#ffac45", Kotlin: "#A97BFF", Rust: "#dea584", HCL: "#844FBA", SCSS: "#c6538c",
};

export const topLanguages = (repos, limit = 6) => {
  const counts = {};
  repos.forEach((r) => {
    if (r.language) counts[r.language] = (counts[r.language] || 0) + 1;
  });
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count, pct: Math.round((count / total) * 100) }));
};

/** Buckets public events into a weeks × 7 grid (oldest week first) for the heatmap. */
export const activityGrid = (events, weeks = 13) => {
  const DAY = 86400000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Grid ends on the Saturday of the current week so columns are calendar weeks.
  const end = new Date(today.getTime() + (6 - today.getDay()) * DAY);
  const start = new Date(end.getTime() - (weeks * 7 - 1) * DAY);

  const counts = {};
  events.forEach((e) => {
    const d = new Date(e.created_at);
    d.setHours(0, 0, 0, 0);
    const key = d.toDateString();
    const weight = e.type === "PushEvent" ? e.payload?.size || 1 : 1;
    counts[key] = (counts[key] || 0) + weight;
  });

  const grid = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start.getTime() + (w * 7 + d) * DAY);
      col.push({ date, count: date > today ? null : counts[date.toDateString()] || 0 });
    }
    grid.push(col);
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return { grid, total };
};
