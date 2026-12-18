import { useEffect, useRef } from "react";

export const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

const isTypingContext = () => {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

/** An easier way in: typing this word anywhere does the same as the code. */
export const MAGIC_WORD = "retro";

/**
 * Calls `onUnlock` each time the visitor types ↑ ↑ ↓ ↓ ← → ← → B A, or the
 * word "retro". Ignored while typing in a field.
 */
export const useKonami = (onUnlock) => {
  const callback = useRef(onUnlock);
  useEffect(() => {
    callback.current = onUnlock;
  }, [onUnlock]);

  useEffect(() => {
    let progress = 0;
    let typed = "";
    const handleKeyDown = (e) => {
      if (isTypingContext() || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (key.length === 1) {
        typed = (typed + key).slice(-MAGIC_WORD.length);
        if (typed === MAGIC_WORD) {
          typed = "";
          progress = 0;
          callback.current();
          return;
        }
      }

      if (key === KONAMI[progress]) {
        progress += 1;
        if (progress === KONAMI.length) {
          progress = 0;
          callback.current();
        }
      } else {
        // A wrong key can still be the start of a new attempt (e.g. ↑ ↑ ↑ ↓ ↓ …).
        progress = key === KONAMI[0] ? (progress >= 2 && KONAMI[progress - 1] === KONAMI[0] ? progress : 1) : 0;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
};
