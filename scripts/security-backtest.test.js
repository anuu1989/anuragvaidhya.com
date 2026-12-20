import { describe, expect, it } from "vitest";
import { scoreCase, report } from "./security-backtest.mjs";

const catchCase = { id: "a", expect: "catch", files: [".github/workflows/main.yml"] };
const safeCase = { id: "b", expect: "no-block", files: ["src/lib/secrets.js"] };
const blocking = { file: ".github/workflows/main.yml", severity: "HIGH", category: "ci", confidence: 0.95 };

describe("security backtest scoring", () => {
  it("counts a finding on the case's file as caught, and notes whether it blocks", () => {
    expect(scoreCase(catchCase, { success: true, full_findings: [blocking] })).toMatchObject({ status: "caught", blocked: true });
    expect(scoreCase(catchCase, { success: true, full_findings: [{ ...blocking, confidence: 0.7 }] })).toMatchObject({ status: "caught", blocked: false });
    expect(scoreCase(catchCase, { success: true, full_findings: [{ ...blocking, file: "src/x.js" }] })).toMatchObject({ status: "missed" });
  });

  it("flags a known-safe PR that the gate would block", () => {
    expect(scoreCase(safeCase, { success: true, full_findings: [] }).status).toBe("ok");
    expect(scoreCase(safeCase, { success: true, full_findings: [blocking] }).status).toBe("false block");
  });

  it("reports errors separately from misses", () => {
    expect(scoreCase(catchCase, null).status).toBe("error");
    const md = report([
      scoreCase(catchCase, { success: true, full_findings: [blocking] }),
      scoreCase(safeCase, { success: true, full_findings: [] }),
      scoreCase({ ...catchCase, id: "c" }, null),
    ]);
    expect(md).toContain("**Catch rate:** 1/1 (100%)");
    expect(md).toContain("**False blocks:** 0/1");
    expect(md).toContain("**Errors:** 1");
  });
});
