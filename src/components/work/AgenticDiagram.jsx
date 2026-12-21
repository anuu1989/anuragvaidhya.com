import React from "react";
import { AGENTIC } from "../../data/work";
import { ArchNode, ArchDetail } from "./ArchParts";
import { useArchSelection } from "../../hooks/useArchSelection";
import "../../styles/agentic.css";

const { zones, endpoints, services, foundations } = AGENTIC;
const STEPS = [...zones.flatMap((z) => z.nodes), endpoints, ...services.nodes].filter((n) => n.step).length;

const withMeta = (n, where) => ({
  ...n,
  tag: n.step ? `step ${n.step}` : undefined,
  kind: n.step ? `Request path · step ${n.step} of ${STEPS} · ${where}` : where,
});

const NODES = Object.fromEntries([
  ...zones.flatMap((z) => z.nodes.map((n) => [n.id, withMeta(n, z.label)])),
  [endpoints.id, withMeta(endpoints, "Between the VPC and AWS services")],
  ...services.nodes.map((n) => [n.id, withMeta(n, services.label)]),
  ...foundations.map((n) => [n.id, { ...n, kind: "Foundation · applies to every layer" }]),
]);

const Zone = ({ zone, nodeProps, arrows = true }) => (
  <div className="ag-zone">
    <p className="zt-plane">{zone.label}</p>
    <ol className={`ag-row ${arrows ? "ag-flow" : ""}`} style={{ "--ag-cols": zone.nodes.length }}>
      {zone.nodes.map((n) => (
        <li key={n.id}>
          <ArchNode {...nodeProps(NODES[n.id], "ag-node")} />
        </li>
      ))}
    </ol>
  </div>
);

const AgenticDiagram = () => {
  const { selectedId, select, detailRef } = useArchSelection("ag-authoriser");
  const nodeProps = (node, className) => ({ node, selected: selectedId === node.id, onSelect: select, className });

  return (
    <div className="lz">
      <div className="lz-diagram ag-diagram card card-pad" role="group" aria-label="Agentic AI platform diagram. Select a component to see details.">
        <span className="lz-fig" aria-hidden="true">FIG. 06 · Agentic AI platform on AWS</span>

        <p className="ag-caller">user, webhook or AWS workload</p>
        <p className="ag-down" aria-hidden="true">↓</p>

        <Zone zone={zones[0]} nodeProps={nodeProps} />
        <p className="ag-down" aria-hidden="true">↓ authorised requests only</p>

        {/* Identity, Gateway and Memory are services the runtime calls, not steps after it, so no arrows. */}
        <Zone zone={zones[1]} nodeProps={nodeProps} arrows={false} />
        <p className="ag-down" aria-hidden="true">↓</p>

        <ArchNode {...nodeProps(NODES[endpoints.id], "ag-node ag-vpce")} />
        <p className="ag-down" aria-hidden="true">↓ PrivateLink</p>

        <Zone zone={services} nodeProps={nodeProps} />

        <p className="zt-plane">Foundations</p>
        <div className="ag-foundations">
          {foundations.map((n) => <ArchNode key={n.id} {...nodeProps(NODES[n.id], "ag-foundation")} />)}
        </div>
      </div>

      <ArchDetail ref={detailRef} node={NODES[selectedId]} />
    </div>
  );
};

export default AgenticDiagram;
