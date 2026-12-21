import React from "react";
import { LANDING_ZONE } from "../../data/work";
import { ArchNode, ArchDetail } from "./ArchParts";
import { useArchSelection } from "../../hooks/useArchSelection";

const buildNodes = () => {
  const map = { [LANDING_ZONE.root.id]: { ...LANDING_ZONE.root, kind: "Organisation root" } };
  LANDING_ZONE.ous.forEach((ou) => {
    map[ou.id] = { ...ou, kind: "Organisational unit" };
    ou.accounts.forEach((a) => {
      map[a.id] = { ...a, kind: `Account · ${ou.label}` };
    });
  });
  return map;
};
const NODES = buildNodes();

const LandingZoneDiagram = () => {
  const { selectedId, select, detailRef } = useArchSelection(LANDING_ZONE.root.id);

  return (
    <div className="lz">
      <div className="lz-diagram card card-pad" role="group" aria-label="Landing zone diagram. Select a layer to see details.">
        <span className="lz-fig" aria-hidden="true">FIG. 02 · Reference architecture</span>
        <div className="lz-root-row">
          <ArchNode node={LANDING_ZONE.root} selected={selectedId === LANDING_ZONE.root.id} onSelect={select} className="lz-root" />
        </div>
        <div className="lz-ous">
          {LANDING_ZONE.ous.map((ou) => (
            <div key={ou.id} className={`lz-ou ${selectedId === ou.id ? "selected" : ""}`}>
              <ArchNode node={ou} selected={selectedId === ou.id} onSelect={select} className="lz-ou-head" />
              <div className="lz-accounts">
                {ou.accounts.map((a) => (
                  <ArchNode key={a.id} node={a} selected={selectedId === a.id} onSelect={select} className="lz-account" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <ArchDetail ref={detailRef} node={NODES[selectedId]} />
    </div>
  );
};

export default LandingZoneDiagram;
