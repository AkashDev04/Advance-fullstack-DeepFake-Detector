import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";
import { evaluationRouter } from "./evaluation.js";
import { errorHandler } from "../middleware/errorHandler.js";

function buildApp() {
  const app = express();
  app.use("/api/evaluation", evaluationRouter);
  app.use(errorHandler);
  return app;
}

describe("GET /api/evaluation", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns 404 with a clear message when no report exists yet", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404, text: async () => "not found" }));
    const res = await request(buildApp()).get("/api/evaluation");
    expect(res.status).toBe(404);
  });

  it("proxies the real report on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          n_samples: 312,
          accuracy: 0.951,
          images: { confusion_matrix: "/evaluation/images/confusion_matrix.png" },
        }),
      })
    );
    const res = await request(buildApp()).get("/api/evaluation");
    expect(res.status).toBe(200);
    expect(res.body.n_samples).toBe(312);
    expect(res.body.images.confusion_matrix).toBe("/api/evaluation/images/confusion_matrix.png");
  });
});

describe("GET /api/evaluation/images/:filename", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("rejects a filename that isn't a plain .png (blocks path traversal)", async () => {
    const res = await request(buildApp()).get("/api/evaluation/images/..%2F..%2Fetc%2Fpasswd");
    expect(res.status).toBe(400);
  });

  it("streams a valid image through", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer })
    );
    const res = await request(buildApp()).get("/api/evaluation/images/confusion_matrix.png");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("image/png");
  });
});
