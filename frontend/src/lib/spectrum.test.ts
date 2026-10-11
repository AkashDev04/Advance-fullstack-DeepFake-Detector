import { describe, it, expect } from "vitest";
import { spectrumGeometry } from "./spectrum";

describe("spectrumGeometry", () => {
  it("collapses the decision zone to a single line at the default threshold", () => {
    const g = spectrumGeometry(0.2, 0.5);
    expect(g.lo).toBeCloseTo(50);
    expect(g.hi).toBeCloseTo(50);
    expect(g.marker).toBeCloseTo(20);
  });

  it("opens an uncertain band for a stricter threshold", () => {
    const g = spectrumGeometry(0.5, 0.8);
    expect(g.lo).toBeCloseTo(20);
    expect(g.hi).toBeCloseTo(80);
  });

  it("clamps out-of-range scores instead of drawing off the track", () => {
    expect(spectrumGeometry(1.4, 0.5).marker).toBe(100);
    expect(spectrumGeometry(-0.2, 0.5).marker).toBe(0);
  });
});

import { verdictAt } from "./spectrum";
describe("verdictAt", () => {
  it("matches the ml-service rule at the default threshold", () => {
    expect(verdictAt(0.7, 0.5)).toBe("REAL");
    expect(verdictAt(0.3, 0.5)).toBe("FAKE");
  });
  it("reports UNCERTAIN when neither side clears a strict threshold", () => {
    expect(verdictAt(0.6, 0.8)).toBe("UNCERTAIN");
  });
  it("flips a REAL call once the bar is raised past its score", () => {
    expect(verdictAt(0.85, 0.8)).toBe("REAL");
    expect(verdictAt(0.85, 0.9)).toBe("UNCERTAIN");
  });
});
