/* Deterministic randomness: the same seed string always gives the same sequence. */

export const hashString = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** mulberry32: returns a function producing numbers in [0, 1). */
export const seededRandom = (seed) => {
  let a = typeof seed === "string" ? hashString(seed) : seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const bookingNumber = (seed) => `BOT-${1000 + (hashString(seed) % 9000)}`;
