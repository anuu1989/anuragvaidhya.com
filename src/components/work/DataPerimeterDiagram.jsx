import React from "react";
import { DATA_PERIMETER } from "../../data/work";
import { ArchNode, ArchDetail } from "./ArchParts";
import { useArchSelection } from "../../hooks/useArchSelection";
import "../../styles/data-perimeter.css";

const { perimeters, policies, objectives, edge } = DATA_PERIMETER;
const labelOf = (list, id) => list.find((x) => x.id === id).label;

const NODES = Object.fromEntries([
  ...perimeters.map((n) => [n.id, { ...n, kind: "Perimeter" }]),
  ...policies.map((n) => [n.id, { ...n, kind: "Policy type" }]),
  ...objectives.map((n) => [n.id, { ...n, kind: `${labelOf(policies, n.policy)} × ${labelOf(perimeters, n.perimeter)}` }]),
  ...edge.map((n) => [n.id, { ...n, kind: "Network edge" }]),
]);

const cellFor = (policyId, perimeterId) => objectives.find((o) => o.policy === policyId && o.perimeter === perimeterId);

const DataPerimeterDiagram = () => {
  const { selectedId, select, detailRef } = useArchSelection("dp-identity");
  const nodeProps = (node, className) => ({ node, selected: selectedId === node.id, onSelect: select, className });

  return (
    <div className="lz">
      <div className="lz-diagram dp-diagram card card-pad" role="group" aria-label="AWS data perimeter diagram. Select a perimeter, policy type or control objective to see details.">
        <span className="lz-fig" aria-hidden="true">FIG. 04 · AWS data perimeter</span>

        <div className="dp-matrix">
          <span className="dp-corner" aria-hidden="true">policy ↓ / perimeter →</span>
          {perimeters.map((p) => (
            <ArchNode key={p.id} {...nodeProps(p, "dp-col")} />
          ))}

          {policies.map((pol) => (
            <React.Fragment key={pol.id}>
              <ArchNode {...nodeProps(pol, "dp-row")} />
              {perimeters.map((per) => {
                const cell = cellFor(pol.id, per.id);
                return cell ? (
                  <ArchNode key={cell.id} {...nodeProps(cell, "dp-cell")} />
                ) : (
                  <span key={`${pol.id}-${per.id}`} className="dp-blank" aria-hidden="true">—</span>
                );
              })}
            </React.Fragment>
          ))}
        </div>

        <p className="zt-plane">In front of it: the network edge</p>
        <div className="dp-edge">
          {edge.map((n) => <ArchNode key={n.id} {...nodeProps(n, "dp-edge-node")} />)}
        </div>
      </div>

      <ArchDetail ref={detailRef} node={NODES[selectedId]} />
    </div>
  );
};

export default DataPerimeterDiagram;
