import { describe, it, expect } from "vitest";
import { checkAgreement, agreementNote, type Check } from "./decisionText";

const checks = (stances: Check["stance"][]): Check[] => stances.map((stance, i) => ({ label: `c${i}`, stance, text: "" }));

describe("checkAgreement", () => {
  it("counts flagged heuristics as supporting a FAKE verdict", () => {
    const a = checkAgreement("FAKE", checks(["flags", "flags", "clear", "neutral"]));
    expect(a).toMatchObject({ decisive: true, supporting: 2, opposing: 1, neutral: 1, total: 4 });
  });

  it("counts clear heuristics as supporting a REAL verdict", () => {
    const a = checkAgreement("REAL", checks(["clear", "clear", "clear", "clear"]));
    expect(a.supporting).toBe(4);
    expect(a.opposing).toBe(0);
  });

  it("never claims agreement for an UNCERTAIN verdict", () => {
    const a = checkAgreement("UNCERTAIN", checks(["flags", "clear"]));
    expect(a.decisive).toBe(false);
    expect(a.supporting).toBe(0);
  });
});

describe("agreementNote", () => {
  it("explains why quiet heuristics don't contradict a synthetic call", () => {
    const a = checkAgreement("FAKE", checks(["clear", "clear", "clear", "neutral"]));
    expect(agreementNote("FAKE", a)).toMatch(/clean compression history/);
  });
});
