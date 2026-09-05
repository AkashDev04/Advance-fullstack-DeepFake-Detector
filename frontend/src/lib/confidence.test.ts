import { describe, it, expect } from "vitest";
import { confidenceBand } from "./confidence";

describe("confidenceBand", () => {
  it("bands high confidence correctly", () => {
    expect(confidenceBand(0.95)).toBe("High");
    expect(confidenceBand(0.85)).toBe("High");
  });

  it("bands moderate confidence correctly", () => {
    expect(confidenceBand(0.84)).toBe("Moderate");
    expect(confidenceBand(0.65)).toBe("Moderate");
  });

  it("bands low confidence correctly", () => {
    expect(confidenceBand(0.64)).toBe("Low");
    expect(confidenceBand(0.1)).toBe("Low");
  });
});
