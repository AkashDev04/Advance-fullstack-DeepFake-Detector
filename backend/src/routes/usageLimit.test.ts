import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../models/Analysis.js", () => ({ Analysis: { create: vi.fn() } }));
vi.mock("../lib/quota.js", () => ({
  GUEST_DAILY_LIMIT: 3,
  USER_DAILY_LIMIT: 10,
  assertQuotaNotExceeded: vi.fn(),
  reserveQuota: vi.fn(),
}));

const quota = await import("../lib/quota.js");
const { ApiError } = await import("../middleware/errorHandler.js");
const { analysesRouter } = await import("./analyses.js");
const { forensicsRouter } = await import("./forensics.js");
const { errorHandler } = await import("../middleware/errorHandler.js");

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/analyses", analysesRouter);
  app.use("/api/forensics", forensicsRouter);
  app.use(errorHandler);
  return app;
}

function quotaError() {
  const err = new ApiError(429, "You've used today's 3 free analyses.");
  err.details = { code: "QUOTA_EXCEEDED", scope: "guest", limit: 3, resetAt: "2026-01-01T00:00:00.000Z" };
  return err;
}

describe("daily usage limits", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("rejects an anonymous request that already hit today's limit, with structured details", async () => {
    (quota.assertQuotaNotExceeded as ReturnType<typeof vi.fn>).mockRejectedValue(quotaError());
    const res = await request(buildApp())
      .post("/api/analyses")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "t.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("QUOTA_EXCEEDED");
    expect(res.body.scope).toBe("guest");
    expect(res.body.resetAt).toBeTruthy();
  });

  it("never calls the (expensive) ml-service if the pre-check already fails", async () => {
    (quota.assertQuotaNotExceeded as ReturnType<typeof vi.fn>).mockRejectedValue(quotaError());
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    await request(buildApp())
      .post("/api/analyses")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "t.jpg", contentType: "image/jpeg" });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("allows a request under the limit and reserves quota only after ml-service success", async () => {
    (quota.assertQuotaNotExceeded as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
    (quota.reserveQuota as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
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
    expect(quota.reserveQuota).toHaveBeenCalledOnce();
  });

  it("blocks /api/forensics once quota is exceeded, without consuming any", async () => {
    (quota.assertQuotaNotExceeded as ReturnType<typeof vi.fn>).mockRejectedValue(quotaError());
    const res = await request(buildApp())
      .post("/api/forensics")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "t.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(429);
    expect(quota.reserveQuota).not.toHaveBeenCalled();
  });
});
