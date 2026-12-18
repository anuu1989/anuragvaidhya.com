import { useEffect, useRef } from "react";

export const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

const isTypingContext = () => {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

/** Calls `onUnlock` each time the visitor types ↑ ↑ ↓ ↓ ← → ← → B A (ignored while typing in a field). */
export const useKonami = (onUnlock) => {
  const callback = useRef(onUnlock);
  useEffect(() => {
    callback.current = onUnlock;
  }, [onUnlock]);

  useEffect(() => {
    let progress = 0;
    const handleKeyDown = (e) => {
      if (isTypingContext() || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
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
