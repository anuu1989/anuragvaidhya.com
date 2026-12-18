// What secret scanners asked this site for in one 24-hour window (Dec 15–16, 2026),
// and the joke file each one got back (see public/). Shown on /wall-of-shame.

export const WINDOW = "One 24-hour window, December 2026";

export const STATS = [
  { value: "3,550", label: "requests" },
  { value: "34", label: "actual humans" },
  { value: "0", label: "secrets found" },
  { value: "1", label: "very tired log file" },
];

export const PATHS = [
  {
    path: "/.env.bak",
    hits: 62,
    crime: "Theft of environment variables (backup edition)",
    sentence: "Read a file full of fake passwords",
    roast: "Asked for 62 times, in case it changed between requests.",
  },
  {
    path: "/dev/.env",
    hits: 22,
    crime: "Snooping in the dev environment",
    sentence: "Told to touch grass",
    roast: "Development happens on a laptop, next to a cold coffee.",
  },
  {
    path: "/db.sqlite",
    hits: 18,
    crime: "Grand theft database",
    sentence: "Given a fake SQL session with one row",
    roast: "A whole database, downloadable with one click. If only.",
  },
  {
    path: "/.svn/wc.db",
    hits: 18,
    crime: "Unauthorised time travel to 2006",
    sentence: "Forced to read Subversion history",
    roast: "Subversion. In this economy.",
  },
  {
    path: "/log/production.log",
    hits: 18,
    crime: "Reading someone else's diary",
    sentence: "Found its own visit in the logs",
    roast: "Reading the logs to find out who's reading the logs. It's them. It's always them.",
  },
  {
    path: "/host.key",
    hits: 18,
    crime: "Lock picking",
    sentence: "Handed a private joke, in base64",
    roast: "Wanted the private key. Got a pun.",
  },
  {
    path: "/aws-config.json",
    hits: 17,
    crime: "Attempted cloud heist",
    sentence: "Billed $0.00, paid in exposure",
    roast: "Region: us-east-nowhere-1.",
  },
  {
    path: "/firebase-credentials.json",
    hits: 17,
    crime: "Credential fishing",
    sentence: "Sentenced to poetry",
    roast: "Didn't ask for a poem. Got one anyway.",
  },
];

export const HEADLINES = [
  "Bot requests /.env.bak for the 62nd time, remains hopeful",
  "Local scanner discovers poetry, does not enjoy it",
  "Experts confirm admin/admin still does not work here",
  "Subversion sighted in 2026, scientists baffled",
  "Mystery bot with no name sends 102 requests, declines to comment",
  "Markets: Secrets Index holds steady at 0",
  "Humans visiting today: 34. Bots: too many",
  "Weather: cloudy, with a 100% chance of 404s",
];

export const HONOURABLE_MENTIONS = [
  { title: "Most polite", text: "/robots.txt, asked for 20 times. Some bots still read the rules before breaking them." },
  { title: "Best branding", text: "A scanner that named itself after the CVE it was hunting. Bold. Wrong site, but bold." },
  { title: "Most mysterious", text: "102 requests with no user agent at all. Not even a name tag." },
  { title: "Most dedicated", text: "One visitor sent about 1,470 requests in a single burst, then left without saying goodbye." },
];
