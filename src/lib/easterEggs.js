// Easter egg hunt: which hidden secrets this visitor has found. Kept in this
// browser only (localStorage), so it's a per-visitor game, not a leaderboard.
import { toast } from "./toast";

export const EGGS = [
  { id: "konami", name: "Retro mode", hint: "Gamers of 1986 know the code.", icon: "fas fa-terminal" },
  { id: "logo", name: "Logo whisperer", hint: "Some logos like attention. Lots of it.", icon: "fas fa-star" },
  { id: "sudo", name: "Privilege escalation", hint: "Type like you own the place.", icon: "fas fa-shield-halved" },
  { id: "wall", name: "Wall of Shame", hint: "Bots have a hall of fame here. Well, of shame.", icon: "fas fa-robot" },
  { id: "invader", name: "Server defender", hint: "Score 100 in a game that only appears in retro mode.", icon: "fas fa-rocket" },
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
