import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../models/Analysis.js", () => ({ Analysis: { create: vi.fn() } }));
vi.mock("../models/UsageCounter.js", () => ({ UsageCounter: { findOneAndUpdate: vi.fn(), updateOne: vi.fn() } }));

const { UsageCounter } = await import("../models/UsageCounter.js");
const { analysesRouter } = await import("./analyses.js");
const { errorHandler } = await import("../middleware/errorHandler.js");

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/analyses", analysesRouter);
  app.use(errorHandler);
  return app;
}

describe("anonymous/authenticated usage limits", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("rejects an anonymous request that has already used its 5 free analyses", async () => {
    (UsageCounter.findOneAndUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 5 });
    const res = await request(buildApp())
      .post("/api/analyses")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "t.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(429);
    expect(res.body.error).toContain("free");
  });

  it("allows an anonymous request under the limit, and increments on success", async () => {
    (UsageCounter.findOneAndUpdate as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 2 });
    (UsageCounter.updateOne as ReturnType<typeof vi.fn>).mockResolvedValue({});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          verdict: "REAL", real_score: 0.9, fake_score: 0.1, confidence: 0.9,
          risk: "NONE", threshold: 0.5, model_version: "test.pt", inference_ms: 10,
        }),
      })
    );
    const res = await request(buildApp())
      .post("/api/analyses")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "t.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(200);
    expect(UsageCounter.updateOne).toHaveBeenCalledWith({ key: expect.stringContaining("ip:") }, { $inc: { count: 1 } });
  });
});
