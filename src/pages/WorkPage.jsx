import React from "react";
import PageHeader from "../components/PageHeader";
import LandingZoneDiagram from "../components/work/LandingZoneDiagram";
import ZeroTrustDiagram from "../components/work/ZeroTrustDiagram";
import DataPerimeterDiagram from "../components/work/DataPerimeterDiagram";
import DevSecOpsDiagram from "../components/work/DevSecOpsDiagram";

const WorkPage = () => (
  <div>
    <PageHeader
      kicker="~/work"
      title="Reference architectures"
      subtitle="Generic patterns I design and build: an AWS multi-account landing zone, the zero trust security architecture that runs on top of it, the data perimeter around the whole organisation, and the DevSecOps pipeline that delivers into it. None of them is any one employer's estate. Select a part of any diagram to see what it's for, the controls it usually carries, and where I've built it."
    />

    <section className="section-sm" aria-labelledby="landing-zone-title">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{"// fig. 02 · foundation"}</span>
          <h2 id="landing-zone-title" className="section-title">Anatomy of a landing zone</h2>
        </div>
        <LandingZoneDiagram />
      </div>
    </section>

    <section className="section-sm" aria-labelledby="zero-trust-title">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{"// fig. 03 · security architecture"}</span>
          <h2 id="zero-trust-title" className="section-title">Zero trust, request by request</h2>
          <p className="section-subtitle">
            Zero trust drops the idea of a trusted inside. Following NIST SP 800-207, a policy decision point judges every
            request on identity, device and context, and each hop on the way to the resource enforces that decision. The
            pillars follow the CISA Zero Trust Maturity Model.
          </p>
        </div>
        <ZeroTrustDiagram />
      </div>
    </section>

    <section className="section-sm" aria-labelledby="data-perimeter-title">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{"// fig. 04 · security perimeter"}</span>
          <h2 id="data-perimeter-title" className="section-title">A data perimeter around the AWS organisation</h2>
          <p className="section-subtitle">
            In the cloud, the perimeter is drawn with policy, not firewalls. AWS's data perimeter model puts three
            boundaries around an organisation: only trusted identities, only trusted resources, only expected networks.
            Each is enforced in two places, by service control policies, resource control policies and VPC endpoint
            policies, so no single misconfiguration opens it.
          </p>
        </div>
        <DataPerimeterDiagram />
      </div>
    </section>

    <section className="section-sm" aria-labelledby="devsecops-title">
      <div className="container">
        <div className="section-header">
          <span className="section-kicker">{"// fig. 05 · delivery"}</span>
          <h2 id="devsecops-title" className="section-title">A DevSecOps pipeline, security at every stage</h2>
          <p className="section-subtitle">
            Security isn't a review at the end. Each stage carries its own checks, the ones that matter most can stop a
            release, and what's found in production feeds the next plan. Where this site's own pipeline does the same,
            the details say so: it's all in the repository.
          </p>
        </div>
        <DevSecOpsDiagram />
      </div>
    </section>
  </div>
);

export default WorkPage;
