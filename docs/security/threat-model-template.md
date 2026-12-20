# Threat model: <system name>

<!--
Copy this file to the repository root as THREAT_MODEL.md and fill it in.
Keep it short. A model that is current beats one that is complete.
Update it in the same pull request as any change that adds or changes:
an entry point, a data flow, a dependency that crosses a boundary,
a secret, a permission, or a trust boundary.
-->

Last reviewed: YYYY-MM-DD · Owner: <team or person>

## 1. What this system is

Two or three sentences: what it does, where it runs, who uses it, and what it does *not* do (for example "no server-side code").

## 2. Assets

What an attacker would want, or what would hurt if it broke.

| Asset | Why it matters | Where it lives |
|---|---|---|
| | | |

## 3. Entry points

Every place input arrives from outside your control: HTTP routes, queues, webhooks, file uploads, CLI flags in shared tooling, CI triggers, scheduled jobs, browser storage.

| Entry point | Who controls the input | Notes (auth, validation) |
|---|---|---|
| | | |

## 4. Trust boundaries

Numbered list. Each line names both sides and what enforces the boundary, for example "Public internet ↔ API (auth: OIDC, rate limit at the load balancer)". Include CI/CD: who can trigger workflows, and what tokens and secrets each workflow gets.

1.

## 5. Data flows

One bullet per important flow: source → processing → destination. Say where sensitive data (PII, secrets, tokens) moves, and whether it is stored.

-

## 6. Dependencies that cross a boundary

Runtime libraries, build tools, CI actions, infrastructure-as-code modules and external services. Say how each is pinned or verified.

-

## 7. Known risks and decisions

| # | Risk | Current control | Residual / decision |
|---|---|---|---|
| R1 | | | |

## 8. Out of scope

What this model intentionally doesn't cover, and where that is covered instead.
