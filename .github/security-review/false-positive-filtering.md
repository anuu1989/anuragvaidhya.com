<!--
Repository precedents. security-review-kit adds these after its default
false-positive rules (1-17); where one conflicts with a default, this one wins.
Number new precedents from 22.
-->
18. The files under `public/` named `.env.bak`, `dev/.env`, `aws-config.json`, `firebase-credentials.json`, `host.key`, `log/production.log`, `db.sqlite` and `.svn/wc.db` are deliberate joke decoys for secret scanners, and contain fake values. Exclude "hardcoded secret" findings on them. KEEP a finding if a value in them matches a real credential format (for example `AKIA`, `ghp_`, `sk-`, `xox`, or a real PEM private key body).
19. The web3forms `access_key` in the contact form is public by design. It only routes form submissions to the owner's inbox.
20. Easter-egg progress, game high scores and UI preferences in `localStorage` are not sensitive data.
21. This is a static site with no server-side code we own. Server-side vulnerability classes (SQL injection, SSRF, deserialization) only apply to scripts that run in CI, such as `scripts/*.mjs`.
