import { describe, expect, it } from "vitest";
import { findTriggers, addedDependencies } from "./threat-model-drift.mjs";

describe("threat model drift", () => {
  it("flags workflows, new public files and risky code", () => {
    const triggers = findTriggers([
      { filename: ".github/workflows/ci.yml", status: "modified" },
      { filename: "public/new.json", status: "added" },
      { filename: "public/robots.txt", status: "modified" },
      { filename: "src/components/Thing.jsx", status: "modified", patch: "+  fetch('https://api.example.com/x')\n-  old()" },
      { filename: "src/components/Thing.test.jsx", status: "modified", patch: "+ fetch('/x')" },
      { filename: "THREAT_MODEL.md", status: "modified" },
    ]);
    const files = triggers.map((t) => `${t.file}: ${t.reason}`);
    expect(files).toContain(".github/workflows/ci.yml: CI workflow changed (triggers, permissions, secrets)");
    expect(files).toContain("public/new.json: new publicly served file");
    expect(files).toContain("src/components/Thing.jsx: adds a network call");
    expect(files).toContain("src/components/Thing.jsx: adds a new external host");
    expect(files.some((f) => f.startsWith("public/robots.txt"))).toBe(false);
    expect(files.some((f) => f.includes(".test."))).toBe(false);
    expect(files.some((f) => f.startsWith("THREAT_MODEL.md"))).toBe(false);
  });

  it("ignores removed lines and our own domain", () => {
    const triggers = findTriggers([
      { filename: "src/a.js", status: "modified", patch: "-  fetch('/old')\n+  const url = 'https://www.anuragvaidhya.com/x'" },
    ]);
    expect(triggers).toEqual([]);
  });

  it("treats a lookalike of our domain as an external host", () => {
    const triggers = findTriggers([
      { filename: "src/a.js", status: "modified", patch: "+  const url = 'https://anuragvaidhya.com.evil.example/x'" },
    ]);
    expect(triggers.map((t) => t.reason)).toContain("adds a new external host");
  });

  it("finds new dependencies but not version bumps", () => {
    const base = { dependencies: { react: "^19.0.0" }, devDependencies: { vite: "^8.0.0" } };
    const head = { dependencies: { react: "^19.1.0", "left-pad": "1.0.0" }, devDependencies: { vite: "^8.0.0" } };
    expect(addedDependencies(base, head)).toEqual(["left-pad"]);
    expect(findTriggers([], { newDependencies: ["left-pad"] })[0].section).toBe("Dependencies");
  });
});
