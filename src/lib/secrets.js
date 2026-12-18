// Easter egg hunt: which hidden secrets this visitor has found. Kept in this
// browser only (localStorage), so it's a per-visitor game, not a leaderboard.
import { toast } from "./toast";

export const SECRETS = [
  { id: "konami", name: "Retro mode", hint: "Gamers of 1986 know the code.", icon: "fas fa-terminal" },
  { id: "logo", name: "Logo whisperer", hint: "Some logos like attention. Lots of it.", icon: "fas fa-star" },
  { id: "sudo", name: "Privilege escalation", hint: "Type like you own the place.", icon: "fas fa-shield-halved" },
  { id: "wall", name: "Wall of Shame", hint: "Bots have a hall of fame here. Well, of shame.", icon: "fas fa-robot" },
  { id: "invader", name: "Server defender", hint: "Score 100 in a game that only appears in retro mode.", icon: "fas fa-rocket" },
];

const KEY = "secrets-found";
const EVENT = "app:secret";

// Fallback for when storage is blocked (private windows, strict settings).
let memory = [];

export const getFound = () => {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(ids) ? ids.filter((id) => SECRETS.some((s) => s.id === id)) : [];
  } catch {
    return memory;
  }
};

/** Marks a secret as found. Returns true (and announces it) only the first time. */
export const findSecret = (id) => {
  const secret = SECRETS.find((s) => s.id === id);
  const found = getFound();
  if (!secret || found.includes(id)) return false;
  const next = [...found, id];
  memory = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* Storage blocked: the find still counts for this page view. */
  }
  const done = next.length === SECRETS.length;
  toast(
    done
      ? `All ${SECRETS.length} secrets found! You're clearly thorough. The contact page is right there.`
      : `Secret found (${next.length}/${SECRETS.length}): ${secret.name}`,
    { icon: done ? "fas fa-certificate" : secret.icon }
  );
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
  return true;
};

export const resetSecrets = () => {
  memory = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: [] }));
};

export const onSecretsChange = (handler) => {
  const listener = (e) => handler(e.detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
};
