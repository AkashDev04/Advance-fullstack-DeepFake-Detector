import { Router } from "express";
import multer, { type FileFilterCallback } from "multer";
import type { Request } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { Analysis } from "../models/Analysis.js";
import { ApiError } from "../middleware/errorHandler.js";
import type { AuthedRequest } from "../middleware/auth.js";

export const analysesRouter = Router();

interface MlPredictionResponse {
  verdict: string;
  real_score: number;
  fake_score: number;
  confidence: number;
  risk: string;
  threshold: number;
  model_version: string;
  inference_ms: number;
  gradcam_overlay_png_b64?: string;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req: Request, file: Express.Multer.File, cb: FileFilterCallback) => {
    const ok = ["image/jpeg", "image/png", "image/webp", "image/bmp"].includes(file.mimetype);
    if (!ok) return cb(new ApiError(415, `Unsupported file type: ${file.mimetype}`) as unknown as Error);
    cb(null, true);
  },
});

const queryScehma = z.object({
  threshold: z.coerce.number().min(0.05).max(0.95).default(0.5),
});

// POST /api/analyses — proxy the upload to the ML service, persist the result.
// The Node layer owns validation, auth, and persistence; it never does inference itself.
analysesRouter.post("/", upload.single("file"), async (req: AuthedRequest, res, next) => {
  try {
    if (!req.file) throw new ApiError(400, "No file uploaded (field name must be 'file')");
    const { threshold } = queryScehma.parse(req.query);

    const forwardForm = new FormData();
    forwardForm.append(
      "file",
      new Blob([req.file.buffer], { type: req.file.mimetype }),
      req.file.originalname
    );

    const mlResponse = await fetch(
      `${env.mlServiceUrl}/predict?threshold=${threshold}&include_gradcam=true`,
      { method: "POST", body: forwardForm }
    );

    if (!mlResponse.ok) {
      const detail = await mlResponse.text();
      throw new ApiError(502, `ML service error (${mlResponse.status}): ${detail}`);
    }

    const prediction = (await mlResponse.json()) as MlPredictionResponse;

    const analysis = await Analysis.create({
      user: req.userId ?? undefined,
      filename: req.file.originalname,
      verdict: prediction.verdict,
      realScore: prediction.real_score,
      fakeScore: prediction.fake_score,
      confidence: prediction.confidence,
      risk: prediction.risk,
      threshold: prediction.threshold,
      modelVersion: prediction.model_version,
      inferenceMs: prediction.inference_ms,
      gradcamOverlayPngB64: prediction.gradcam_overlay_png_b64,
    });

    res.status(201).json(analysis);
  } catch (err) {
    next(err);
  }
});

// GET /api/analyses — paginated history, scoped to the caller if authenticated.
analysesRouter.get("/", async (req: AuthedRequest, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const filter = req.userId ? { user: req.userId } : {};
    const items = await Analysis.find(filter).sort({ createdAt: -1 }).limit(limit);
    res.json({ items, count: items.length });
  } catch (err) {
    next(err);
  }
});

analysesRouter.get("/:id", async (req, res, next) => {
  try {
    const item = await Analysis.findById(req.params.id);
    if (!item) throw new ApiError(404, "Analysis not found");
    res.json(item);
  } catch (err) {
    next(err);
  }
});
