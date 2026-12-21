import React from "react";
import { RAG } from "../../data/work";
import { ArchNode, ArchDetail } from "./ArchParts";
import { useArchSelection } from "../../hooks/useArchSelection";
import "../../styles/agentic.css";

const LANES = [RAG.ingest, RAG.query];

const NODES = Object.fromEntries(
  LANES.flatMap((lane) =>
    lane.nodes.map((n, i) => [
      n.id,
      { ...n, tag: `${lane.id} ${i + 1}`, kind: `${lane.label} · step ${i + 1} of ${lane.nodes.length}` },
    ]),
  ),
);

const RagDiagram = () => {
  const { selectedId, select, detailRef } = useArchSelection("rag-retrieve");
  const nodeProps = (node) => ({ node, selected: selectedId === node.id, onSelect: select, className: "ag-node" });

  const lane = (l) => (
    <div className="ag-zone">
      <p className="zt-plane">{l.label}</p>
      <ol className="ag-row ag-flow" style={{ "--ag-cols": l.nodes.length }}>
        {l.nodes.map((n) => (
          <li key={n.id}>
            <ArchNode {...nodeProps(NODES[n.id])} />
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <div className="lz">
      <div className="lz-diagram ag-diagram card card-pad" role="group" aria-label="RAG pipeline diagram. Select a step to see details.">
        <span className="lz-fig" aria-hidden="true">FIG. 07 · RAG on Bedrock Knowledge Bases</span>
        {lane(RAG.ingest)}
        <p className="ag-down" aria-hidden="true">↕ same vector index, same embeddings model</p>
        {lane(RAG.query)}
      </div>

      <ArchDetail ref={detailRef} node={NODES[selectedId]} />
    </div>
  );
};

export default RagDiagram;
