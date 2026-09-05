import { describe, it, expect, vi } from "vitest";
import type { Response } from "express";
import { ApiError, errorHandler } from "./errorHandler.js";

function mockRes() {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res as Response;
}

describe("errorHandler", () => {
  it("uses the ApiError's own status and message", () => {
    const res = mockRes();
    errorHandler(new ApiError(404, "Analysis not found"), {} as never, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Analysis not found" });
  });

  it("falls back to a generic 500 for anything that isn't an ApiError", () => {
    const res = mockRes();
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    errorHandler(new Error("unexpected"), {} as never, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal server error" });
    consoleSpy.mockRestore();
  });

  it("never leaks the internal error message for non-ApiError errors", () => {
    const res = mockRes();
    vi.spyOn(console, "error").mockImplementation(() => {});
    errorHandler(new Error("database password is hunter2"), {} as never, res, vi.fn());
    const jsonArg = (res.json as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(JSON.stringify(jsonArg)).not.toContain("hunter2");
  });
});
