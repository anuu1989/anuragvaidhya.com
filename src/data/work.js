/*
  Work: the landing-zone reference diagram.

  Everything here is grounded in EXPERIENCES (profile.js). Evidence entries point at an
  experience id plus a phrase that appears in one of its highlights; the UI quotes that
  highlight verbatim, so nothing is shown that the career history doesn't already say.
*/
import { EXPERIENCES } from "./profile";

const byId = Object.fromEntries(EXPERIENCES.map((e) => [e.id, e]));

/** Resolve `{ exp, match }` to the highlight (or description) that contains `match`. */
export const resolveEvidence = ({ exp, match }) => {
  const e = byId[exp];
  if (!e) return null;
  const re = new RegExp(match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const text = e.highlights.find((h) => re.test(h)) || (re.test(e.description) ? e.description : null);
  return text ? { id: e.id, company: e.company, duration: e.duration, current: !e.end, text } : null;
};

/*
  Landing zone: a generic AWS multi-account layout. Labelled in the UI as a reference
  architecture, not any one employer's estate.
*/
export const LANDING_ZONE = {
  root: {
    id: "management",
    label: "Management account",
    sub: "AWS Organizations",
    summary:
      "The root of the organisation. It owns consolidated billing and the organisation-wide guardrails, and runs no workloads of its own.",
    controls: ["Service Control Policies (allow-list)", "Consolidated billing", "Delegated administration", "Account vending"],
    evidence: [
      { exp: "auspost", match: "Service Control Policies" },
      { exp: "accenture", match: "multi-account Cloud Landing Zones" },
      { exp: "cognizant", match: "Cloud Landing Zones" },
    ],
  },
  ous: [
    {
      id: "security",
      label: "Security OU",
      summary: "Accounts that security owns. Workload teams can't change them, and every other account reports into them.",
      controls: ["Organisation-wide audit trail", "Immutable log storage", "CSPM findings aggregated centrally"],
      evidence: [
        { exp: "accenture", match: "CSPM" },
        { exp: "cognizant", match: "CSPM" },
      ],
      accounts: [
        {
          id: "log-archive",
          label: "Log archive",
          summary: "A central, write-once destination for audit and access logs from every account.",
          controls: ["Org-wide audit logging", "Retention and object lock", "Read-only access for investigations"],
          evidence: [{ exp: "accenture", match: "audit logging" }],
        },
        {
          id: "audit",
          label: "Audit / security tooling",
          summary: "Delegated admin for posture management: benchmarks, findings and automated remediation.",
          controls: ["CIS benchmark checks", "Automated remediation", "SIEM integration"],
          evidence: [
            { exp: "accenture", match: "CIS benchmark" },
            { exp: "cognizant", match: "SIEM" },
          ],
        },
      ],
    },
    {
      id: "infrastructure",
      label: "Infrastructure OU",
      summary: "Shared platform capabilities: connectivity, and the services teams consume instead of building their own.",
      controls: ["Hub-and-spoke networking", "Centralised IAM", "Self-service within guardrails"],
      evidence: [{ exp: "cognizant", match: "self-service" }],
      accounts: [
        {
          id: "network",
          label: "Network hub",
          summary: "Transit Gateway hub with segmented routing between environments and controlled egress.",
          controls: ["Transit Gateway", "Network segmentation", "Inspected egress"],
          evidence: [
            { exp: "accenture", match: "Transit Gateway" },
            { exp: "cognizant", match: "network segmentation" },
          ],
        },
        {
          id: "shared-services",
          label: "Shared services",
          summary: "Pre-approved building blocks offered as products, plus organisation-wide backup policy.",
          controls: ["Service Catalog products", "Tag-based AWS Backup plans", "New-service onboarding"],
          evidence: [
            { exp: "auspost", match: "Service Catalog" },
            { exp: "auspost", match: "AWS Backup" },
          ],
        },
      ],
    },
    {
      id: "workloads",
      label: "Workloads OU",
      summary: "Application accounts, split by environment so that production gets the strictest policies.",
      controls: ["Environment-scoped SCPs", "Policy-as-code in pipelines", "Signed, scanned artefacts only"],
      evidence: [
        { exp: "accenture", match: "Sentinel" },
        { exp: "accenture", match: "supply chain" },
      ],
      accounts: [
        {
          id: "prod",
          label: "Production",
          summary: "Deployed only by pipelines. Humans get break-glass access, not standing access.",
          controls: ["Pipeline-only deploys", "Least-privilege roles", "Guardrails in the request path"],
          evidence: [{ exp: "thoughtworks", match: "AI security in the request path" }],
        },
        {
          id: "nonprod",
          label: "Non-production",
          summary: "Dev and test accounts that mirror production's guardrails with looser quotas.",
          controls: ["Same modules as prod", "Ephemeral environments", "Cost guardrails"],
          evidence: [{ exp: "accenture", match: "Modular Terraform" }],
        },
      ],
    },
    {
      id: "sandbox",
      label: "Sandbox OU",
      summary: "Room to experiment, with hard limits on spend and no route into production networks.",
      controls: ["Budget alerts and caps", "No peering to prod", "Auto-expiry"],
      evidence: [{ exp: "accenture", match: "cost guardrails" }],
      accounts: [
        {
          id: "experiments",
          label: "Experiments",
          summary: "Short-lived accounts for proofs of concept, cleaned up automatically.",
          controls: ["Time-boxed", "Isolated networking"],
          evidence: [],
        },
      ],
    },
  ],
};

/*
  Zero trust: a generic security architecture in the shape of NIST SP 800-207 (a policy
  decision point plus enforcement at every hop) and the CISA Zero Trust Maturity Model
  pillars. Like the landing zone, it's a reference pattern, not any one employer's estate,
  and every evidence entry quotes a career highlight verbatim.
*/
export const ZERO_TRUST = {
  principles: ["Verify explicitly", "Least privilege", "Assume breach"],
  pdp: {
    id: "pdp",
    label: "Policy decision point",
    sub: "Allow, step up or deny",
    summary:
      "Every request is decided here, not by where it comes from. The policy engine weighs who is asking, the health of their device or workload, the sensitivity of the resource and live risk signals, then tells each enforcement point what to do, for every request and session.",
    controls: ["Policy as code", "Context-aware access", "Short-lived, scoped credentials", "Continuous re-evaluation"],
    evidence: [
      { exp: "cognizant", match: "zero-trust IAM" },
      { exp: "accenture", match: "Sentinel" },
      { exp: "thoughtworks", match: "Lambda authoriser" },
    ],
  },
  path: [
    {
      id: "identity",
      label: "Identity",
      sub: "Who is asking?",
      summary:
        "Every user and service has a strong, verifiable identity, and access is granted to that identity rather than to a network location.",
      controls: ["SSO with phishing-resistant MFA", "Federated workload identity", "No long-lived keys", "Just-in-time privilege"],
      evidence: [
        { exp: "cognizant", match: "centralised IAM" },
        { exp: "thoughtworks", match: "Lambda authoriser" },
      ],
    },
    {
      id: "device",
      label: "Device & workload",
      sub: "Is it healthy?",
      summary:
        "Access depends on the state of whatever is asking: a managed, patched laptop, or a workload built from a signed and scanned image.",
      controls: ["Device posture checks", "Signed, scanned images only", "SBOM for every build", "Admission policies at runtime"],
      evidence: [{ exp: "accenture", match: "image signing" }],
    },
    {
      id: "network",
      label: "Network",
      sub: "Can it even reach it?",
      summary:
        "The network is treated as hostile. Segments are small, service-to-service traffic is authenticated and encrypted, and nothing is reachable just because it is \"inside\".",
      controls: ["Micro-segmentation", "Service mesh mTLS", "Private endpoints by default", "Inspected egress"],
      evidence: [
        { exp: "cognizant", match: "network segmentation" },
        { exp: "cognizant", match: "Istio service mesh" },
        { exp: "cognizant", match: "network access models" },
      ],
    },
    {
      id: "application",
      label: "Application",
      sub: "Is this call allowed?",
      summary:
        "Each application authorises every call itself, behind an edge that filters abuse before it reaches the code. Security testing happens before the code ships, not after.",
      controls: ["WAF and API gateway at the edge", "Per-request authorisation", "SAST, DAST and SCA in CI/CD", "Guardrails on AI inputs and outputs"],
      evidence: [
        { exp: "thoughtworks", match: "Bedrock Guardrails" },
        { exp: "accenture", match: "SAST, DAST" },
      ],
    },
    {
      id: "data",
      label: "Data",
      sub: "What can it read?",
      summary:
        "Protection travels with the data. It is classified, encrypted and backed up, and every access is logged, so getting past one layer doesn't expose it.",
      controls: ["Classification and tagging", "Encryption with managed keys", "Secrets in a vault, never in code", "Immutable backups"],
      evidence: [
        { exp: "cognizant", match: "secrets" },
        { exp: "auspost", match: "AWS Backup" },
      ],
    },
  ],
  foundations: [
    {
      id: "visibility",
      label: "Visibility & analytics",
      sub: "See everything",
      summary:
        "Every decision and request is logged centrally and fed back to the policy engine, so access changes when behaviour or posture does.",
      controls: ["Central, immutable audit logs", "SIEM correlation", "Anomaly detection", "Posture management (CSPM)"],
      evidence: [
        { exp: "cognizant", match: "SIEM" },
        { exp: "accenture", match: "audit logging" },
        { exp: "accenture", match: "CSPM" },
      ],
    },
    {
      id: "automation",
      label: "Automation & orchestration",
      sub: "Respond as code",
      summary:
        "Policies and responses are code. Pipelines apply the guardrails, and findings trigger remediation without waiting for a ticket.",
      controls: ["Compliance as code", "Automated remediation", "Self-service within guardrails"],
      evidence: [
        { exp: "cognizant", match: "compliance-as-code" },
        { exp: "cognizant", match: "self-service" },
      ],
    },
    {
      id: "governance",
      label: "Governance",
      sub: "Rules nobody can bypass",
      summary:
        "Organisation-wide rules that no single account or team can switch off, mapped to the frameworks auditors ask about, with exceptions that expire.",
      controls: ["Allow-list Service Control Policies", "Mapped to NIST and ISO 27001", "Time-boxed exceptions"],
      evidence: [
        { exp: "auspost", match: "allow-list Service Control Policies" },
        { exp: "cognizant", match: "ISO 27001" },
      ],
    },
  ],
};

/*
  Data perimeter: AWS's model for a security perimeter around an organisation, as set out
  in AWS's data perimeter guidance. Three perimeters (identity, resource, network), each
  enforced by two of three policy types (SCPs on identities, RCPs on resources, VPC
  endpoint policies on networks). The edge entries cover the network controls in front of
  it. A generic pattern; evidence quotes career highlights verbatim, as above.
*/
export const DATA_PERIMETER = {
  perimeters: [
    {
      id: "dp-identity",
      label: "Identity perimeter",
      sub: "Trusted identities only",
      summary:
        "Only identities from my organisation, and AWS services acting on its behalf, can reach my resources or use my networks. A leaked bucket policy or a confused cross-account role can't let a stranger in.",
      controls: ["aws:PrincipalOrgID", "aws:PrincipalIsAWSService", "aws:SourceOrgID"],
      evidence: [{ exp: "cognizant", match: "zero-trust IAM" }],
    },
    {
      id: "dp-resource",
      label: "Resource perimeter",
      sub: "Trusted resources only",
      summary:
        "My identities and networks can only reach resources my organisation owns. Stolen credentials can't copy data into an attacker's bucket, because that bucket is outside the perimeter.",
      controls: ["aws:ResourceOrgID", "aws:ResourceAccount", "Exceptions for AWS-owned resources"],
      evidence: [],
    },
    {
      id: "dp-network",
      label: "Network perimeter",
      sub: "Expected networks only",
      summary:
        "My identities and resources are only usable from my corporate IP ranges and VPCs, so credentials that leak off the network stop working.",
      controls: ["aws:SourceIp", "aws:SourceVpc", "aws:SourceVpce", "aws:ViaAWSService"],
      evidence: [{ exp: "cognizant", match: "network access models" }],
    },
  ],
  policies: [
    {
      id: "dp-scp",
      label: "Service control policies",
      sub: "Applied to my identities",
      summary:
        "SCPs set the maximum permissions for every principal in the organisation's accounts. For the data perimeter they cap where my identities can go: which resources, and from which networks.",
      controls: ["Attached to OUs and accounts", "Deny-based guardrails", "Can't be overridden inside an account"],
      evidence: [{ exp: "auspost", match: "allow-list Service Control Policies" }],
    },
    {
      id: "dp-rcp",
      label: "Resource control policies",
      sub: "Applied to my resources",
      summary:
        "RCPs set the maximum permissions on resources across the organisation, whatever an individual resource policy says. They work on supported services such as S3, STS, KMS, SQS and Secrets Manager.",
      controls: ["Organisation-wide resource guardrails", "Override permissive resource policies", "Supported services only"],
      evidence: [],
    },
    {
      id: "dp-vpce",
      label: "VPC endpoint policies",
      sub: "Applied to my networks",
      summary:
        "Traffic to AWS APIs leaves my VPCs through VPC endpoints, and each endpoint's policy decides who and what can be reached through it.",
      controls: ["Gateway and interface endpoints", "No route to public AWS endpoints", "Policy per endpoint"],
      evidence: [],
    },
  ],
  objectives: [
    {
      id: "dp-scp-resource",
      policy: "dp-scp",
      perimeter: "dp-resource",
      label: "My identities reach only trusted resources",
      sub: "aws:ResourceOrgID",
      summary:
        "An SCP denies requests to resources outside my organisation, so a compromised role can't write to an attacker's bucket or queue.",
      controls: ["Deny unless aws:ResourceOrgID matches", "Allow-list AWS-owned resources (e.g. public AMIs)", "Exempt service-linked roles"],
      evidence: [{ exp: "auspost", match: "allow-list Service Control Policies" }],
    },
    {
      id: "dp-scp-network",
      policy: "dp-scp",
      perimeter: "dp-network",
      label: "My identities work only from expected networks",
      sub: "aws:SourceIp · aws:SourceVpc",
      summary:
        "An SCP denies requests made from outside my corporate IP ranges and VPCs, so access keys copied off a laptop or instance are useless elsewhere.",
      controls: ["Deny unless aws:SourceIp or aws:SourceVpc match", "aws:ViaAWSService for calls made by AWS services", "Exempt service roles"],
      evidence: [{ exp: "cognizant", match: "network access models" }],
    },
    {
      id: "dp-rcp-identity",
      policy: "dp-rcp",
      perimeter: "dp-identity",
      label: "Only trusted identities use my resources",
      sub: "aws:PrincipalOrgID",
      summary:
        "An RCP denies access by principals outside my organisation, even if someone attaches an overly generous bucket or key policy.",
      controls: ["Deny unless aws:PrincipalOrgID matches", "aws:PrincipalIsAWSService exception", "aws:SourceOrgID for service principals"],
      evidence: [],
    },
    {
      id: "dp-rcp-network",
      policy: "dp-rcp",
      perimeter: "dp-network",
      label: "My resources are reachable only from expected networks",
      sub: "aws:SourceIp · aws:SourceVpce",
      summary:
        "An RCP denies requests to my resources that don't come from my VPC endpoints or IP ranges, so a valid identity on the wrong network still gets nothing.",
      controls: ["Deny unless aws:SourceVpce or aws:SourceIp match", "Exceptions for AWS services acting for me"],
      evidence: [],
    },
    {
      id: "dp-vpce-identity",
      policy: "dp-vpce",
      perimeter: "dp-identity",
      label: "Only trusted identities use my network",
      sub: "aws:PrincipalOrgID",
      summary:
        "Endpoint policies allow requests only from my organisation's principals, so an attacker's credentials used inside my VPC can't reach AWS through it.",
      controls: ["Endpoint policy with aws:PrincipalOrgID", "Applies to every request through the endpoint"],
      evidence: [],
    },
    {
      id: "dp-vpce-resource",
      policy: "dp-vpce",
      perimeter: "dp-resource",
      label: "My network reaches only trusted resources",
      sub: "aws:ResourceOrgID",
      summary:
        "Endpoint policies allow requests only to my organisation's resources, closing the classic exfiltration path of copying data to an outside bucket from inside the VPC.",
      controls: ["Endpoint policy with aws:ResourceOrgID", "Exceptions for AWS-owned resources"],
      evidence: [],
    },
  ],
  edge: [
    {
      id: "edge-protection",
      label: "Edge protection",
      sub: "CloudFront · WAF · Shield",
      summary:
        "Public entry points sit behind a CDN and web application firewall, with DDoS protection, so abuse is filtered before it reaches anything in a VPC.",
      controls: ["AWS WAF managed and rate rules", "Shield DDoS protection", "Origins not directly reachable"],
      evidence: [
        { exp: "thoughtworks", match: "WAF" },
        { exp: "thoughtworks", match: "layered ingress" },
      ],
    },
    {
      id: "edge-private",
      label: "Private connectivity",
      sub: "PrivateLink · Transit Gateway",
      summary:
        "Workloads talk to each other and to AWS over private paths. Workload VPCs have no internet gateway of their own, and environments are segmented at the hub.",
      controls: ["VPC endpoints and PrivateLink", "Hub-and-spoke routing", "Segmented route tables"],
      evidence: [
        { exp: "accenture", match: "Transit Gateway" },
        { exp: "cognizant", match: "network segmentation" },
      ],
    },
    {
      id: "edge-egress",
      label: "Inspected egress",
      sub: "Network Firewall · DNS Firewall",
      summary:
        "Outbound traffic leaves through a central, inspected path with domain allow-lists, so malware can't call home and data can't leave quietly.",
      controls: ["AWS Network Firewall", "Route 53 Resolver DNS Firewall", "Centralised NAT"],
      evidence: [],
    },
  ],
};

/*
  DevSecOps pipeline: security built into every stage, from design to operations. Stages
  marked `gate` usually block promotion on high-severity findings. `here` describes what
  this site's own pipeline does at that stage (see .github/workflows), so it can be checked
  in the repository. Evidence quotes career highlights verbatim, as above.
*/
export const DEVSECOPS = {
  stages: [
    {
      id: "ds-plan",
      label: "Plan & design",
      sub: "Threat model",
      summary:
        "Security starts before any code. Each significant change gets a lightweight threat model, and security requirements become acceptance criteria rather than a late review.",
      controls: ["Threat modelling", "Security requirements in stories", "Secure design review"],
      evidence: [{ exp: "accenture", match: "security-by-default culture" }],
      here: "THREAT_MODEL.md, with a check on every pull request that drafts an update when a change affects it.",
    },
    {
      id: "ds-code",
      label: "Code",
      sub: "Pre-commit · review",
      summary:
        "Problems are cheapest to fix in the editor. Secrets and risky patterns are caught before they are committed, and every change is reviewed with security in mind.",
      controls: ["Pre-commit secret scanning", "IDE linting and SAST", "Peer and AI security review"],
      evidence: [],
      here: "An AI security review comments on every pull request, judged against the threat model.",
    },
    {
      id: "ds-build",
      label: "Build",
      sub: "SAST · SCA · IaC scan",
      gate: true,
      summary:
        "The pipeline scans first-party code, open-source dependencies and infrastructure code, and records exactly what went into the build.",
      controls: ["SAST", "SCA and licence checks", "IaC scanning", "SBOM generation"],
      evidence: [{ exp: "accenture", match: "SAST, DAST" }],
      here: "CodeQL scans the code and the workflow files, dependency review checks new packages, and npm audit blocks known-vulnerable shipped dependencies.",
    },
    {
      id: "ds-test",
      label: "Test",
      sub: "DAST · image scan",
      gate: true,
      summary:
        "The running application is probed the way an outsider would, and container images are scanned for vulnerable packages before anything is promoted.",
      controls: ["DAST", "Container image scanning", "Security unit tests"],
      evidence: [{ exp: "accenture", match: "SAST, DAST" }],
    },
    {
      id: "ds-release",
      label: "Release",
      sub: "Sign · attest",
      gate: true,
      summary:
        "Only artefacts the pipeline built and signed can be released. Provenance records how, and from what, each one was built.",
      controls: ["Artefact and image signing", "Build provenance (SLSA)", "Pinned, verified dependencies"],
      evidence: [{ exp: "accenture", match: "image signing" }],
      here: "Every GitHub Action is pinned to a commit SHA, and npm audit signatures verifies package signatures.",
    },
    {
      id: "ds-deploy",
      label: "Deploy",
      sub: "Policy as code",
      gate: true,
      summary:
        "Infrastructure changes and deployments pass policy checks before they apply, and pipelines deploy with short-lived credentials instead of stored keys.",
      controls: ["Policy as code (Sentinel, OPA)", "Admission control for signed images", "Short-lived OIDC credentials", "Pipeline-only access to production"],
      evidence: [{ exp: "accenture", match: "Sentinel" }],
      here: "Deploys only from master after every check passes, using a one-off OIDC token. No deploy key is stored anywhere.",
    },
    {
      id: "ds-operate",
      label: "Operate & monitor",
      sub: "CSPM · SIEM",
      summary:
        "Once live, posture and behaviour are watched continuously. Drift and attacks are detected, and remediated automatically where that's safe.",
      controls: ["CSPM with automated remediation", "Runtime threat detection", "SIEM and alerting"],
      evidence: [
        { exp: "accenture", match: "CSPM" },
        { exp: "cognizant", match: "SIEM" },
      ],
      here: "Cloudflare sits in front of the site, and the day's scanner probes are published on the Wall of Shame.",
    },
  ],
  foundations: [
    {
      id: "ds-supply-chain",
      label: "Software supply chain",
      sub: "Trust what you ship",
      summary:
        "Integrity from source to production: every dependency is known, every artefact is signed, and updates arrive as reviewable changes rather than surprises.",
      controls: ["SBOMs", "Signed artefacts", "Automated dependency updates"],
      evidence: [{ exp: "accenture", match: "supply chain" }],
      here: "Dependabot opens weekly update pull requests for npm packages and GitHub Actions.",
    },
    {
      id: "ds-policy",
      label: "Policy as code",
      sub: "Same rules everywhere",
      summary:
        "Security rules are versioned code, applied the same way in every pipeline, with exceptions that are recorded, approved and expire.",
      controls: ["Versioned policies", "Time-boxed exceptions", "Same checks locally and in CI"],
      evidence: [{ exp: "cognizant", match: "compliance-as-code" }],
      here: "Security review exceptions need a separate, approved change and expire within 90 days.",
    },
    {
      id: "ds-culture",
      label: "Culture & ownership",
      sub: "Security by default",
      summary:
        "Teams own the security of what they ship. Tooling gives fast, specific feedback, and security engineers act as enablers rather than a gate at the end.",
      controls: ["Security champions", "Runbooks and on-call", "Blameless reviews"],
      evidence: [{ exp: "accenture", match: "security-by-default culture" }],
    },
  ],
};
