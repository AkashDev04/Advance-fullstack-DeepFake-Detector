import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";
import type { AuthedRequest } from "../middleware/auth.js";

vi.mock("../models/Analysis.js", () => ({
  Analysis: { create: vi.fn(), find: vi.fn(), findById: vi.fn() },
}));
// analyses.ts now checks/increments a usage quota on every POST — without
// this mock, that hits a real (nonexistent) MongoDB connection and every
// POST test hangs until it times out. Defaults to a low count so the quota
// itself never blocks a test that isn't specifically testing the quota
// (that's usageLimit.test.ts's job).
vi.mock("../models/UsageCounter.js", () => ({
  // quota.ts's assertQuotaNotExceeded() calls findOne() (missing here before
  // this fix — caused every POST to 500, since calling undefined() on the
  // mock threw, and the error handler turned that into a 500, not a hang).
  UsageCounter: {
    findOne: vi.fn().mockResolvedValue(null),
    findOneAndUpdate: vi.fn().mockResolvedValue({ count: 0 }),
    updateOne: vi.fn().mockResolvedValue({}),
  },
}));
vi.mock("../models/SystemCounter.js", () => ({
  SystemCounter: {
    findOneAndUpdate: vi.fn().mockResolvedValue({ key: "failedInference", value: 1 }),
  },
}));

const { Analysis } = await import("../models/Analysis.js");
const { analysesRouter } = await import("./analyses.js");
const { errorHandler } = await import("../middleware/errorHandler.js");

// Real requests get req.userId from the attachUser middleware verifying a
// JWT — passing a userId here stands in for that without needing a token.
function buildApp(userId?: string) {
  const app = express();
  app.use(express.json());
  if (userId) {
    app.use((req: AuthedRequest, _res, next) => {
      req.userId = userId;
      next();
    });
  }
  app.use("/api/analyses", analysesRouter);
  app.use(errorHandler);
  return app;
}

const fakePrediction = {
  verdict: "REAL",
  real_score: 0.91,
  fake_score: 0.09,
  confidence: 0.91,
  risk: "NONE",
  threshold: 0.5,
  model_version: "test-model.pt",
  inference_ms: 42.1,
  gradcam_overlay_png_b64: "base64stub",
};

const VALID_ID = "64b7f0c2a1b2c3d4e5f60718";
const jpeg = () => ({ filename: "test.jpg", contentType: "image/jpeg" });

describe("POST /api/analyses", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("rejects a request with no file", async () => {
    const res = await request(buildApp()).post("/api/analyses");
    expect(res.status).toBe(400);
  });

  it("returns 502 when the ml-service call fails, without crashing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => "boom" }));
    const res = await request(buildApp("user-1")).post("/api/analyses").attach("file", Buffer.from([0xff, 0xd8, 0xff]), jpeg());
    expect(res.status).toBe(502);
  });

  it("returns a clear 502 when the ml-service is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
    const res = await request(buildApp("user-1")).post("/api/analyses").attach("file", Buffer.from([0xff, 0xd8, 0xff]), jpeg());
    expect(res.status).toBe(502);
    expect(res.body.error).toContain("ML service is unavailable");
  });

  it("anonymous: returns the full result but does NOT save it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => fakePrediction }));
    const res = await request(buildApp()).post("/api/analyses").attach("file", Buffer.from([0xff, 0xd8, 0xff]), jpeg());
    expect(res.status).toBe(200);
    expect(res.body.verdict).toBe("REAL");
    expect(res.body.saved).toBe(false);
    expect(res.body._id).toBeTruthy();
    expect(Analysis.create).not.toHaveBeenCalled();
  });

  it("logged in: proxies to the ml-service and saves the result under the user", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => fakePrediction }));
    (Analysis.create as ReturnType<typeof vi.fn>).mockResolvedValue({ _id: VALID_ID, ...fakePrediction });
    const res = await request(buildApp("user-1"))
      .post("/api/analyses?threshold=0.6")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), jpeg());
    expect(res.status).toBe(201);
    expect(Analysis.create).toHaveBeenCalledWith(
      expect.objectContaining({ user: "user-1", verdict: "REAL", realScore: 0.91, modelVersion: "test-model.pt" })
    );
  });
});

describe("GET /api/analyses", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns an empty list for an unauthenticated request, not everyone's data", async () => {
    const res = await request(buildApp()).get("/api/analyses");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ items: [], count: 0 });
    expect(Analysis.find).not.toHaveBeenCalled();
  });

  it("returns only the logged-in user's own analyses, scoped by user id", async () => {
    const limit = vi.fn().mockResolvedValue([{ _id: "1" }, { _id: "2" }]);
    const sort = vi.fn().mockReturnValue({ limit });
    (Analysis.find as ReturnType<typeof vi.fn>).mockReturnValue({ sort });
    const res = await request(buildApp("user-1")).get("/api/analyses?limit=2");
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(Analysis.find).toHaveBeenCalledWith({ user: "user-1" });
  });
});

describe("GET /api/analyses/:id", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 404 for an analysis that doesn't exist", async () => {
    (Analysis.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await request(buildApp("user-1")).get(`/api/analyses/${VALID_ID}`);
    expect(res.status).toBe(404);
  });

  it("returns 404 (not 403) for another user's analysis, so ids can't be probed", async () => {
    (Analysis.findById as ReturnType<typeof vi.fn>).mockResolvedValue({ _id: VALID_ID, user: "someone-else" });
    const res = await request(buildApp("user-1")).get(`/api/analyses/${VALID_ID}`);
    expect(res.status).toBe(404);
  });

  it("returns the analysis to its owner", async () => {
    (Analysis.findById as ReturnType<typeof vi.fn>).mockResolvedValue({ _id: VALID_ID, user: "user-1", verdict: "REAL" });
    const res = await request(buildApp("user-1")).get(`/api/analyses/${VALID_ID}`);
    expect(res.status).toBe(200);
    expect(res.body.verdict).toBe("REAL");
  });

  it("returns 404 for a malformed id instead of a 500 cast error", async () => {
    const res = await request(buildApp("user-1")).get("/api/analyses/not-an-object-id");
    expect(res.status).toBe(404);
    expect(Analysis.findById).not.toHaveBeenCalled();
  });
});
