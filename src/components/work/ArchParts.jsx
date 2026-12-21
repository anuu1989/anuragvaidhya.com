import React, { forwardRef } from "react";
import { Link } from "react-router-dom";
import { resolveEvidence } from "../../data/work";
import "../../styles/landing-zone.css";

/** A selectable box in a reference architecture diagram. */
export const ArchNode = ({ node, selected, onSelect, className = "" }) => (
  <button
    type="button"
    className={`lz-node ${className} ${selected ? "selected" : ""}`}
    aria-pressed={selected}
    onClick={() => onSelect(node.id)}
  >
    <span className="lz-node-label">{node.label}</span>
    {node.sub && <span className="lz-node-sub">{node.sub}</span>}
    {node.tag && <span className="lz-node-tag">{node.tag}</span>}
  </button>
);

/** The side panel: what the selected part is for, its controls, and career evidence quoted verbatim. */
export const ArchDetail = forwardRef(({ node }, ref) => {
  const evidence = node.evidence.map(resolveEvidence).filter(Boolean);
  return (
    <aside ref={ref} className="lz-detail card card-pad" aria-live="polite">
      <span className="lz-kind">{node.kind}</span>
      <h3 className="lz-title">{node.label}</h3>
      <p className="lz-summary">{node.summary}</p>

      <h4 className="lz-sub">Typical controls</h4>
      <ul className="lz-controls">
        {node.controls.map((c) => <li key={c}>{c}</li>)}
      </ul>

      <h4 className="lz-sub">Where I've built this</h4>
      {evidence.length ? (
        <ul className="lz-evidence">
          {evidence.map((ev, i) => (
            <li key={`${ev.id}-${i}`}>
              <span className="lz-ev-co">
                {ev.company}
                {ev.current && <span className="lz-ev-now">now</span>}
              </span>
              <span className="lz-ev-text">{ev.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lz-empty">Standard pattern; not called out in a specific role.</p>
      )}
      {node.here && (
        <>
          <h4 className="lz-sub">On this site's own pipeline</h4>
          <p className="lz-here">{node.here}</p>
        </>
      )}
      <Link to="/experience" className="lz-more">Full career history →</Link>
    </aside>
  );
});
ArchDetail.displayName = "ArchDetail";
