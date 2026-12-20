import { describe, expect, it } from "vitest";
import { evaluate, exceptionProblem, summary, DEFAULTS } from "./security-gate.mjs";

const today = new Date("2026-12-20");
const high = { file: ".github/workflows/ci.yml", line: 12, severity: "HIGH", category: "ci_secret_exposure", description: "x", confidence: 0.95, _filter_metadata: { confidence_score: 9 } };
const exception = { file: high.file, category: high.category, reason: "Accepted for the migration", approved_by: "maintainer", approved_on: "2026-12-01", expires: "2027-01-15" };

describe("security gate", () => {
  it("blocks only high-confidence HIGH findings", () => {
    const results = {
      findings: [
        high,
        { ...high, confidence: 0.85 },
        { ...high, _filter_metadata: { confidence_score: 7 } },
        { ...high, severity: "MEDIUM" },
      ],
    };
    const out = evaluate(results, [], DEFAULTS, today);
    expect(out.blocking).toHaveLength(1);
    expect(out.info).toHaveLength(3);
  });

  it("treats a finding with no filter score as fully confident", () => {
    const { _filter_metadata, ...unfiltered } = high;
    expect(_filter_metadata).toBeDefined();
    expect(evaluate({ findings: [unfiltered] }, [], DEFAULTS, today).blocking).toHaveLength(1);
  });

  it("lets a valid exception through and records who approved it", () => {
    const out = evaluate({ findings: [high] }, [exception], DEFAULTS, today);
    expect(out.blocking).toHaveLength(0);
    expect(out.excepted[0].exception.approved_by).toBe("maintainer");
    expect(summary(out, "required")).toContain("Accepted for the migration");
  });

  it("ignores expired, over-long or incomplete exceptions", () => {
    expect(exceptionProblem({ ...exception, expires: "2026-12-10" }, today)).toMatch(/expired/);
    expect(exceptionProblem({ ...exception, expires: "2027-06-01" }, today)).toMatch(/more than 90 days/);
    expect(exceptionProblem({ ...exception, approved_by: "" }, today)).toMatch(/approved_by/);
    const out = evaluate({ findings: [high] }, [{ ...exception, expires: "2026-12-10" }], DEFAULTS, today);
    expect(out.blocking).toHaveLength(1);
    expect(out.invalidExceptions).toHaveLength(1);
  });

  it("escapes backslashes and pipes so table cells can't break out", () => {
    const out = evaluate({ findings: [{ ...high, description: "a \\| b" }] }, [], DEFAULTS, today);
    expect(summary(out, "advisory")).toContain("a \\\\\\| b");
  });

  it("does not block when the review itself failed", () => {
    const out = evaluate({ error: "timeout" }, [], DEFAULTS, today);
    expect(out.blocking).toHaveLength(0);
    expect(summary(out, "required")).toContain("didn't complete");
  });
});
