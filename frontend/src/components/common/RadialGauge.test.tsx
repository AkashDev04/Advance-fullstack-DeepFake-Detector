import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { RadialGauge } from "./RadialGauge";

describe("RadialGauge", () => {
  it("renders the value as a rounded percentage", () => {
    render(<RadialGauge value={0.942} color="#34e7a8" label="confidence" />);
    expect(screen.getByText("94%")).toBeInTheDocument();
    expect(screen.getByText("confidence")).toBeInTheDocument();
  });

  it("clamps out-of-range values instead of drawing a broken circle", () => {
    render(<RadialGauge value={1.5} color="#34e7a8" label="confidence" />);
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
