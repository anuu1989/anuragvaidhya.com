import React from "react";
import { DEVSECOPS } from "../../data/work";
import { ArchNode, ArchDetail } from "./ArchParts";
import { useArchSelection } from "../../hooks/useArchSelection";
import "../../styles/devsecops.css";

const { stages, foundations } = DEVSECOPS;
const INNER = stages.slice(0, 4);
const OUTER = stages.slice(4);

const NODES = Object.fromEntries([
  ...stages.map((n, i) => [
    n.id,
    { ...n, tag: n.gate ? "gate" : undefined, kind: `Pipeline stage ${i + 1} of ${stages.length}${n.gate ? " · security gate" : ""}` },
  ]),
  ...foundations.map((n) => [n.id, { ...n, kind: "Foundation · applies to every stage" }]),
]);

const Stages = ({ list, nodeProps }) => (
  <ol className="ds-stages">
    {list.map((n) => (
      <li key={n.id}>
        <ArchNode {...nodeProps(NODES[n.id], "ds-stage")} />
      </li>
    ))}
  </ol>
);

const DevSecOpsDiagram = () => {
  const { selectedId, select, detailRef } = useArchSelection("ds-build");
  const nodeProps = (node, className) => ({ node, selected: selectedId === node.id, onSelect: select, className });

  return (
    <div className="lz">
      <div className="lz-diagram ds-diagram card card-pad" role="group" aria-label="DevSecOps pipeline diagram. Select a stage or foundation to see details.">
        <span className="lz-fig" aria-hidden="true">FIG. 05 · DevSecOps pipeline</span>

        <p className="ds-legend">
          <span className="ds-legend-gate">gate</span> blocks promotion on high-severity findings
        </p>

        <p className="zt-plane">Build it: code to artefact</p>
        <Stages list={INNER} nodeProps={nodeProps} />

        <p className="zt-plane">Run it: artefact to production</p>
        <Stages list={OUTER} nodeProps={nodeProps} />

        <p className="ds-loop">↺ findings in production feed the next plan</p>

        <p className="zt-plane">Foundations</p>
        <div className="ds-foundations">
          {foundations.map((n) => <ArchNode key={n.id} {...nodeProps(n, "ds-foundation")} />)}
        </div>
      </div>

      <ArchDetail ref={detailRef} node={NODES[selectedId]} />
    </div>
  );
};

export default DevSecOpsDiagram;
