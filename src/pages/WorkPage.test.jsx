import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WorkPage from "./WorkPage";
import { LANDING_ZONE, ZERO_TRUST, DATA_PERIMETER, DEVSECOPS, AGENTIC, RAG, resolveEvidence } from "../data/work";

const dpNodes = [...DATA_PERIMETER.perimeters, ...DATA_PERIMETER.policies, ...DATA_PERIMETER.objectives, ...DATA_PERIMETER.edge];
const dsNodes = [...DEVSECOPS.stages, ...DEVSECOPS.foundations];
const agNodes = [
  ...AGENTIC.zones.flatMap((z) => z.nodes),
  AGENTIC.endpoints,
  ...AGENTIC.services.nodes,
  ...AGENTIC.foundations,
];
const ragNodes = [...RAG.ingest.nodes, ...RAG.query.nodes];

const allNodes = [
  LANDING_ZONE.root,
  ...LANDING_ZONE.ous.flatMap((ou) => [ou, ...ou.accounts]),
  ZERO_TRUST.pdp,
  ...ZERO_TRUST.path,
  ...ZERO_TRUST.foundations,
  ...dpNodes,
  ...dsNodes,
  ...agNodes,
  ...ragNodes,
];

afterEach(cleanup);

const renderPage = () =>
  render(
    <MemoryRouter>
      <WorkPage />
    </MemoryRouter>,
  );

describe("Work page", () => {
  it("quotes a real career highlight for every evidence entry", () => {
    for (const node of allNodes) {
      for (const ev of node.evidence) {
        expect(resolveEvidence(ev), `${node.id}: "${ev.match}" in ${ev.exp}`).not.toBeNull();
      }
    }
  });

  it("gives every node in a diagram a unique id", () => {
    const lz = [LANDING_ZONE.root, ...LANDING_ZONE.ous.flatMap((ou) => [ou, ...ou.accounts])].map((n) => n.id);
    const zt = [ZERO_TRUST.pdp, ...ZERO_TRUST.path, ...ZERO_TRUST.foundations].map((n) => n.id);
    expect(new Set(lz).size).toBe(lz.length);
    expect(new Set(zt).size).toBe(zt.length);
    const dp = dpNodes.map((n) => n.id);
    expect(new Set(dp).size).toBe(dp.length);
    const ds = dsNodes.map((n) => n.id);
    expect(new Set(ds).size).toBe(ds.length);
    const ag = agNodes.map((n) => n.id);
    expect(new Set(ag).size).toBe(ag.length);
    const rag = ragNodes.map((n) => n.id);
    expect(new Set(rag).size).toBe(rag.length);
  });

  it("shows the RAG pipeline with ingestion and query lanes", () => {
    renderPage();
    const rag = screen.getByRole("group", { name: /rag pipeline diagram/i });
    const panel = rag.parentElement;
    expect(within(panel).getByRole("heading", { level: 3, name: "Retrieve" })).toBeInTheDocument();
    expect(within(panel).getByText(/Query · every agent request · step 2 of 4/)).toBeInTheDocument();

    fireEvent.click(within(rag).getByRole("button", { name: /^Titan embeddings/ }));
    expect(within(panel).getByText(/Ingestion · when documents change · step 3 of 4/)).toBeInTheDocument();
    expect(within(panel).getByText(/Bedrock Knowledge Bases, Titan embeddings, and OpenSearch Serverless/)).toBeInTheDocument();
  });

  it("walks the agentic platform request path in numbered steps", () => {
    const steps = agNodes.filter((n) => n.step).map((n) => n.step);
    expect(steps).toEqual(steps.map((_, i) => i + 1));

    renderPage();
    const ag = screen.getByRole("group", { name: /agentic ai platform diagram/i });
    const panel = ag.parentElement;
    expect(within(panel).getByRole("heading", { level: 3, name: "Lambda authoriser" })).toBeInTheDocument();
    expect(within(panel).getByText(new RegExp(`step 3 of ${steps.length}`))).toBeInTheDocument();

    fireEvent.click(within(ag).getByRole("button", { name: /^VPC endpoints/ }));
    expect(within(panel).getByRole("heading", { level: 3, name: "VPC endpoints" })).toBeInTheDocument();
    expect(within(ag).getByRole("button", { name: /^VPC endpoints/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows the DevSecOps pipeline with gates and this site's own controls", () => {
    renderPage();
    const ds = screen.getByRole("group", { name: /devsecops pipeline diagram/i });
    const panel = ds.parentElement;
    // Build is selected first: a gate, with what this site's pipeline does there.
    expect(within(panel).getByText(/Pipeline stage 3 of 7 · security gate/)).toBeInTheDocument();
    expect(within(panel).getByText(/CodeQL scans the code and the workflow files/)).toBeInTheDocument();
    const gated = within(ds).getAllByRole("button").filter((b) => within(b).queryByText("gate"));
    expect(gated).toHaveLength(DEVSECOPS.stages.filter((s) => s.gate).length);

    // A stage this site doesn't cover shows no "own pipeline" section.
    fireEvent.click(within(ds).getByRole("button", { name: /^Test/ }));
    expect(within(panel).queryByText("On this site's own pipeline")).toBeNull();
  });

  it("enforces each data perimeter with exactly two policy types, and each policy type covers two perimeters", () => {
    const { perimeters, policies, objectives } = DATA_PERIMETER;
    for (const p of perimeters) expect(objectives.filter((o) => o.perimeter === p.id)).toHaveLength(2);
    for (const p of policies) expect(objectives.filter((o) => o.policy === p.id)).toHaveLength(2);
    const pairs = objectives.map((o) => `${o.policy}|${o.perimeter}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("shows the data perimeter matrix and explains a cell", () => {
    renderPage();
    const dp = screen.getByRole("group", { name: /data perimeter diagram/i });
    expect(within(dp.parentElement).getByRole("heading", { level: 3, name: "Identity perimeter" })).toBeInTheDocument();

    fireEvent.click(within(dp).getByRole("button", { name: /My identities reach only trusted resources/ }));
    expect(within(dp.parentElement).getByText("Service control policies × Resource perimeter")).toBeInTheDocument();
    expect(within(dp.parentElement).getByText("Deny unless aws:ResourceOrgID matches")).toBeInTheDocument();
  });

  it("shows both diagrams, each with its own selection", () => {
    renderPage();
    const zt = screen.getByRole("group", { name: /zero trust architecture diagram/i });
    const lz = screen.getByRole("group", { name: /landing zone diagram/i });

    expect(screen.getByRole("heading", { level: 3, name: "Policy decision point" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Management account" })).toBeInTheDocument();

    fireEvent.click(within(zt).getByRole("button", { name: /^Network/ }));
    expect(screen.getByRole("heading", { level: 3, name: "Network" })).toBeInTheDocument();
    expect(screen.getByText(/checkpoint 3 of 5/i)).toBeInTheDocument();
    expect(within(zt).getByRole("button", { name: /^Network/ })).toHaveAttribute("aria-pressed", "true");
    // The landing zone keeps its own selection.
    expect(within(lz).getByRole("button", { name: /^Management account/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows quoted evidence for a foundation", () => {
    renderPage();
    const zt = screen.getByRole("group", { name: /zero trust architecture diagram/i });
    fireEvent.click(within(zt).getByRole("button", { name: /^Governance/ }));
    expect(within(zt.parentElement).getByText(/allow-list Service Control Policies across the AWS organisation/i)).toBeInTheDocument();
  });
});
