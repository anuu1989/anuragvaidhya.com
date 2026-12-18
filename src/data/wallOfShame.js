// The Wall of Shame: what secret scanners ask this site for, and the joke file
// each one gets back (see public/). Counts come from public/wall-stats.json,
// which CI refreshes from Cloudflare every day (scripts/fetch-wall-stats.mjs).
// FALLBACK is a real 24-hour window, used until that file loads or if it's missing.

export const PATHS = [
  {
    path: "/.env.bak",
    crime: "Theft of environment variables (backup edition)",
    sentence: "Read a file full of fake passwords",
    roast: "Asked for again and again, in case it changed between requests.",
  },
  {
    path: "/dev/.env",
    crime: "Snooping in the dev environment",
    sentence: "Told to touch grass",
    roast: "Development happens on a laptop, next to a cold coffee.",
  },
  {
    path: "/db.sqlite",
    crime: "Grand theft database",
    sentence: "Given a fake SQL session with one row",
    roast: "A whole database, downloadable with one click. If only.",
  },
  {
    path: "/.svn/wc.db",
    crime: "Unauthorised time travel to 2006",
    sentence: "Forced to read Subversion history",
    roast: "Subversion. In this economy.",
  },
  {
    path: "/log/production.log",
    crime: "Reading someone else's diary",
    sentence: "Found its own visit in the logs",
    roast: "Reading the logs to find out who's reading the logs. It's them. It's always them.",
  },
  {
    path: "/host.key",
    crime: "Lock picking",
    sentence: "Handed a private joke, in base64",
    roast: "Wanted the private key. Got a pun.",
  },
  {
    path: "/aws-config.json",
    crime: "Attempted cloud heist",
    sentence: "Billed $0.00, paid in exposure",
    roast: "Region: us-east-nowhere-1.",
  },
  {
    path: "/firebase-credentials.json",
    crime: "Credential fishing",
    sentence: "Sentenced to poetry",
    roast: "Didn't ask for a poem. Got one anyway.",
  },
];

/** Dec 15–16, 2026, from the Cloudflare report that started all this. */
export const FALLBACK = {
  generatedAt: null,
  totalRequests: 3550,
  visits: 34,
  clientErrors: 2760,
  noUserAgent: 102,
  busiestClientRequests: 1470,
  robots: 20,
  paths: {
    "/.env.bak": 62,
    "/dev/.env": 22,
    "/db.sqlite": 18,
    "/.svn/wc.db": 18,
    "/log/production.log": 18,
    "/host.key": 18,
    "/aws-config.json": 17,
    "/firebase-credentials.json": 17,
  },
};

const fmt = (n) => Number(n || 0).toLocaleString("en");
const times = (n) => (n === 1 ? "once" : `${fmt(n)} times`);

/** Turns a stats object (live or FALLBACK) into everything the page shows. */
export const buildWall = (stats) => {
  const hitsOf = (path) => stats.paths?.[path] ?? 0;
  const posters = PATHS.map((p) => ({ ...p, hits: hitsOf(p.path) })).sort((a, b) => b.hits - a.hits);
  const top = posters[0];
  const updated = stats.generatedAt
    ? new Date(stats.generatedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })
    : null;

  return {
    live: Boolean(stats.generatedAt),
    window: updated ? `Last 24 hours · updated ${updated}` : "One 24-hour window, December 2026",
    stats: [
      { value: fmt(stats.totalRequests), label: "requests" },
      { value: fmt(stats.visits), label: "actual visits" },
      { value: "0", label: "secrets found" },
      { value: "1", label: "very tired log file" },
    ],
    posters,
    headlines: [
      top.hits > 0 ? `Bots request ${top.path} ${times(top.hits)}, remain hopeful` : "Bots take the day off, scanners reportedly 'resting'",
      "Local scanner discovers poetry, does not enjoy it",
      "Experts confirm admin/admin still does not work here",
      `${fmt(stats.clientErrors)} requests met a locked door today`,
      `Mystery bots with no name send ${fmt(stats.noUserAgent)} requests, decline to comment`,
      "Markets: Secrets Index holds steady at 0",
      `Visits today: ${fmt(stats.visits)}. Bots: too many`,
      "Weather: cloudy, with a 100% chance of 404s",
    ],
    mentions: [
      { title: "Most polite", text: `/robots.txt, asked for ${times(stats.robots)}. Some bots still read the rules before breaking them.` },
      { title: "Best branding", text: "Scanners that name themselves after the CVE they're hunting. Bold. Wrong site, but bold." },
      { title: "Most mysterious", text: `${fmt(stats.noUserAgent)} requests with no user agent at all. Not even a name tag.` },
      { title: "Most dedicated", text: `One visitor sent ${fmt(stats.busiestClientRequests)} requests, then left without saying goodbye.` },
    ],
  };
};
