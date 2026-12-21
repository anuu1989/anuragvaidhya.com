import { useRef, useState } from "react";

/**
 * Selection state for a reference architecture diagram. On the stacked (narrow) layout,
 * selecting a node brings its detail panel into view.
 */
export function useArchSelection(initialId) {
  const [selectedId, setSelectedId] = useState(initialId);
  const detailRef = useRef(null);
  const select = (id) => {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 960px)").matches) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }));
    }
  };
  return { selectedId, select, detailRef };
}
