// Easter egg hunt: which hidden secrets this visitor has found. Kept in this
// browser only (localStorage), so it's a per-visitor game, not a leaderboard.
import { toast } from "./toast";

// `hint` is shown first; `answer` only when the visitor asks for it.
export const EGGS = [
  {
    id: "konami",
    name: "Retro mode",
    hint: "Old-school gamers know the code. Or just ask for it by name.",
    answer: "Type retro anywhere on the page. Gamers can also press ↑ ↑ ↓ ↓ ← → ← → B A.",
    icon: "fas fa-terminal",
  },
  {
    id: "logo",
    name: "Logo whisperer",
    hint: "The logo likes attention.",
    answer: "Click the logo in the top-left corner 5 times quickly.",
    icon: "fas fa-star",
  },
  {
    id: "sudo",
    name: "Privilege escalation",
    hint: "Type like you own the place.",
    answer: "Type sudo anywhere on the page (not in a text box).",
    icon: "fas fa-shield-halved",
  },
  {
    id: "wall",
    name: "Wall of Shame",
    hint: "Bots have their own hall of fame here.",
    answer: "Visit the Wall of Shame.",
    to: "/wall-of-shame",
    icon: "fas fa-robot",
  },
  {
    id: "invader",
    name: "Server defender",
    hint: "There's a game hiding in retro mode.",
    answer: "Turn on retro mode, press ▶ Defend the server, and score 50 points.",
    icon: "fas fa-rocket",
  },
];

const KEY = "easter-eggs-found";
const EVENT = "app:easter-egg";

// Fallback for when storage is blocked (private windows, strict settings).
let memory = [];

export const getFound = () => {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(ids) ? ids.filter((id) => EGGS.some((s) => s.id === id)) : [];
  } catch {
    return memory;
  }
};

/** Marks an easter egg as found. Returns true (and announces it) only the first time. */
export const findEgg = (id) => {
  const egg = EGGS.find((s) => s.id === id);
  const found = getFound();
  if (!egg || found.includes(id)) return false;
  const next = [...found, id];
  memory = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Storage blocked: the find still counts for this page view. */
  }
  const done = next.length === EGGS.length;
  toast(
    done
      ? `All ${EGGS.length} secrets found! You're clearly thorough. The contact page is right there.`
      : `Secret found (${next.length}/${EGGS.length}): ${egg.name}`,
    { icon: done ? "fas fa-certificate" : egg.icon }
  );
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  return true;
};

export const resetEggs = () => {
  memory = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: [] }));
};

export const onEggsChange = (handler) => {
  const listener = (e) => handler(e.detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
