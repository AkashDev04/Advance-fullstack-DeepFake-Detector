import { Router } from "express";
import { env } from "../config/env.js";
import { ApiError } from "../middleware/errorHandler.js";

export const evaluationRouter = Router();

// Thin proxy, same pattern as forensics.ts — the frontend never calls the
// ml-service directly, even for something as low-stakes as a static PNG.
evaluationRouter.get("/", async (_req, res, next) => {
  try {
    let mlResponse: Response;
    try {
      mlResponse = await fetch(`${env.mlServiceUrl}/evaluation`);
    } catch {
      throw new ApiError(502, "ML service is unavailable. Start the ml-service and try again.");
    }
    if (mlResponse.status === 404) {
      const detail = await mlResponse.text();
      throw new ApiError(404, `No evaluation report yet: ${detail}`);
    }
    if (!mlResponse.ok) {
      throw new ApiError(502, `ML service error (${mlResponse.status})`);
    }
    const report = (await mlResponse.json()) as { images?: Record<string, unknown>; [key: string]: unknown };
    const images = report.images && typeof report.images === "object"
      ? Object.fromEntries(
          Object.entries(report.images).map(([key, value]) => [
            key,
            typeof value === "string" && value.startsWith("/evaluation/images/")
              ? `/api${value}`
              : value,
          ])
        )
      : {};
    res.json({ ...report, images });
  } catch (err) {
    next(err);
  }
});

evaluationRouter.get("/images/:filename", async (req, res, next) => {
  try {
    const { filename } = req.params;
    if (!/^[a-zA-Z0-9_-]+\.png$/.test(filename)) {
      throw new ApiError(400, "Invalid filename");
    }
    let mlResponse: Response;
    try {
      mlResponse = await fetch(`${env.mlServiceUrl}/evaluation/images/${filename}`);
    } catch {
      throw new ApiError(502, "ML service is unavailable. Start the ml-service and try again.");
    }
    if (!mlResponse.ok) {
      throw new ApiError(mlResponse.status === 404 ? 404 : 502, "Image not available");
    }
    res.set("Content-Type", "image/png");
    res.send(Buffer.from(await mlResponse.arrayBuffer()));
  } catch (err) {
    next(err);
  }
});
