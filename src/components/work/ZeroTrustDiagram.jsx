import React from "react";
import { ZERO_TRUST } from "../../data/work";
import { ArchNode, ArchDetail } from "./ArchParts";
import { useArchSelection } from "../../hooks/useArchSelection";
import "../../styles/zero-trust.css";

const NODES = {
  [ZERO_TRUST.pdp.id]: { ...ZERO_TRUST.pdp, kind: "Control plane" },
  ...Object.fromEntries(
    ZERO_TRUST.path.map((n, i) => [n.id, { ...n, kind: `Request path · checkpoint ${i + 1} of ${ZERO_TRUST.path.length}` }]),
  ),
  ...Object.fromEntries(ZERO_TRUST.foundations.map((n) => [n.id, { ...n, kind: "Foundation · applies to every checkpoint" }])),
};

const ZeroTrustDiagram = () => {
  const { selectedId, select, detailRef } = useArchSelection(ZERO_TRUST.pdp.id);
  const nodeProps = (node, className) => ({ node, selected: selectedId === node.id, onSelect: select, className });

  return (
    <div className="lz">
      <div className="lz-diagram zt-diagram card card-pad" role="group" aria-label="Zero trust architecture diagram. Select a part to see details.">
        <span className="lz-fig" aria-hidden="true">FIG. 03 · Zero trust architecture</span>

        <ul className="zt-principles" aria-label="Principles">
          {ZERO_TRUST.principles.map((p) => <li key={p}>{p}</li>)}
        </ul>

        <p className="zt-plane">Control plane</p>
        <div className="zt-pdp-row">
          <ArchNode {...nodeProps(ZERO_TRUST.pdp, "zt-pdp")} />
        </div>
        <p className="zt-decision" aria-hidden="true">allow · step up · deny ↓</p>

        <p className="zt-plane">
          Request path: <span className="zt-plane-ends">user or service → resource</span>, with enforcement at every hop
        </p>
        <ol className="zt-path">
          {ZERO_TRUST.path.map((n) => (
            <li key={n.id}>
              <ArchNode {...nodeProps(n, "zt-step")} />
            </li>
          ))}
        </ol>

        <p className="zt-plane">Foundations</p>
        <div className="zt-foundations">
          {ZERO_TRUST.foundations.map((n) => <ArchNode key={n.id} {...nodeProps(n, "zt-foundation")} />)}
        </div>
      </div>

      <ArchDetail ref={detailRef} node={NODES[selectedId]} />
    </div>
  );
};

export default ZeroTrustDiagram;
