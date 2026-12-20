import { describe, expect, it } from "vitest";
import { triage, requiresCheck, isCurrent } from "./security-metrics.mjs";

const comment = (category, humanReactions) => ({
  body: `🤖 **Security Issue: thing**\n\n**Severity:** HIGH\n**Category:** ${category}\n`,
  // The bot's own 👍/👎 seed reactions, which must not count.
  reactions: { "+1": 1, "-1": 1 },
  humanReactions,
  html_url: "https://example.test/c",
});

describe("security metrics", () => {
  it("reads true/false positives from reactions and ignores other comments", () => {
    const { rows, byCategory } = triage([
      comment("xss", { "+1": 1, "-1": 0 }),
      comment("xss", { "+1": 0, "-1": 2 }),
      comment("ci", { "+1": 1, "-1": 1 }),
      comment("ci", {}),
      { body: "Looks good to me", reactions: { "+1": 3 } },
    ]);
    expect(rows).toHaveLength(4);
    expect(byCategory.xss).toEqual({ tp: 1, fp: 1, other: 0 });
    expect(byCategory.ci).toEqual({ tp: 0, fp: 0, other: 2 });
  });

  it("finds the required check in rulesets or classic protection", () => {
    const rules = [{ type: "required_status_checks", parameters: { required_status_checks: [{ context: "Security review" }] } }];
    expect(requiresCheck(rules)).toBe(true);
    expect(requiresCheck([], ["Build", "Security review"])).toBe(true);
    expect(requiresCheck([{ type: "pull_request" }], ["Build"])).toBe(false);
    expect(requiresCheck(null)).toBe(false);
  });

  it("treats a threat model older than 90 days as stale", () => {
    const today = new Date("2026-12-20");
    expect(isCurrent("2026-10-01T00:00:00Z", today)).toBe(true);
    expect(isCurrent("2026-08-01T00:00:00Z", today)).toBe(false);
    expect(isCurrent(undefined, today)).toBe(false);
  });
});
