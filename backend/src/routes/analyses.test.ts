import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../models/Analysis.js", () => ({
  Analysis: { create: vi.fn(), find: vi.fn(), findById: vi.fn() },
}));

const { Analysis } = await import("../models/Analysis.js");
const { analysesRouter } = await import("./analyses.js");
const { errorHandler } = await import("../middleware/errorHandler.js");

function buildApp() {
  const app = express();
  app.use(express.json());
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

describe("POST /api/analyses", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("rejects a request with no file", async () => {
    const res = await request(buildApp()).post("/api/analyses");
    expect(res.status).toBe(400);
  });

  it("returns 502 when the ml-service call fails, without crashing", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500, text: async () => "boom" }));
    const res = await request(buildApp())
      .post("/api/analyses")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "test.jpg", contentType: "image/jpeg" });
    expect(res.status).toBe(502);
  });

  it("proxies to the ml-service and persists the result on success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => fakePrediction }));
    (Analysis.create as ReturnType<typeof vi.fn>).mockResolvedValue({ _id: "abc123", ...fakePrediction });

    const res = await request(buildApp())
      .post("/api/analyses?threshold=0.6")
      .attach("file", Buffer.from([0xff, 0xd8, 0xff]), { filename: "test.jpg", contentType: "image/jpeg" });

    expect(res.status).toBe(201);
    expect(Analysis.create).toHaveBeenCalledWith(
      expect.objectContaining({ verdict: "REAL", realScore: 0.91, modelVersion: "test-model.pt" })
    );
  });
});

describe("GET /api/analyses", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns the paginated list from the query chain", async () => {
    const limit = vi.fn().mockResolvedValue([{ _id: "1" }, { _id: "2" }]);
    const sort = vi.fn().mockReturnValue({ limit });
    (Analysis.find as ReturnType<typeof vi.fn>).mockReturnValue({ sort });

    const res = await request(buildApp()).get("/api/analyses?limit=2");
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
  });
});

describe("GET /api/analyses/:id", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 404 for an analysis that doesn't exist", async () => {
    (Analysis.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await request(buildApp()).get("/api/analyses/doesnotexist");
    expect(res.status).toBe(404);
  });
});
