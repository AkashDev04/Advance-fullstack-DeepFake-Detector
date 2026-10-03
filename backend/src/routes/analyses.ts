import { randomUUID } from "node:crypto";
import { isValidObjectId } from "mongoose";
import { Router } from "express";
import multer, { type FileFilterCallback } from "multer";
import type { Request } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { Analysis } from "../models/Analysis.js";
import { UsageCounter } from "../models/UsageCounter.js";
import { ApiError } from "../middleware/errorHandler.js";
import type { AuthedRequest } from "../middleware/auth.js";

// Free-tier cost control: every analysis is a real ML inference call.
// 5 lifetime analyses per anonymous IP, 10 per logged-in account.
// Keyed by IP for anonymous — requires `app.set("trust proxy", ...)` in
// index.ts to see the real client IP behind nginx/Docker, not the proxy's.
const ANONYMOUS_LIMIT = 5;
const AUTHENTICATED_LIMIT = 10;

async function checkAndReserveUsage(req: AuthedRequest): Promise<void> {
  const key = req.userId ? `user:${req.userId}` : `ip:${req.ip}`;
  const limit = req.userId ? AUTHENTICATED_LIMIT : ANONYMOUS_LIMIT;
  const counter = await UsageCounter.findOneAndUpdate({ key }, { $setOnInsert: { count: 0 } }, { upsert: true, new: true });
  if (counter.count >= limit) {
    throw new ApiError(
      429,
      req.userId
        ? `You've used all ${AUTHENTICATED_LIMIT} of your analyses. Thanks for trying the project!`
        : `You've used your ${ANONYMOUS_LIMIT} free analyses. Log in for ${AUTHENTICATED_LIMIT} more.`
    );
  }
}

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

const querySchema = z.object({
  threshold: z.coerce.number().min(0.05).max(0.95).default(0.5),
});

// POST /api/analyses — proxy the upload to the ML service, persist the result.
// The Node layer owns validation, auth, and persistence; it never does inference itself.
analysesRouter.post("/", upload.single("file"), async (req: AuthedRequest, res, next) => {
  try {
    if (!req.file) throw new ApiError(400, "No file uploaded (field name must be 'file')");
    const { threshold } = querySchema.parse(req.query);
    await checkAndReserveUsage(req);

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

    // Only counts against the quota once the (expensive) ml-service call
    // actually succeeded — a bad upload that never reaches the model
    // shouldn't burn someone's free analyses.
    const usageKey = req.userId ? `user:${req.userId}` : `ip:${req.ip}`;
    await UsageCounter.updateOne({ key: usageKey }, { $inc: { count: 1 } });

    const fields = {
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
    };

    // Anonymous analyses work fully but are NOT persisted: with history
    // scoped to a user, a saved row with no owner could never be read back
    // by anyone — it would just be unbounded storage (each row carries a
    // base64 Grad-CAM image). `saved: false` tells the client so it can
    // say "log in to keep your history" instead of pretending it was kept.
    if (!req.userId) {
      return res.status(200).json({ _id: randomUUID(), ...fields, createdAt: new Date().toISOString(), saved: false });
    }

    const analysis = await Analysis.create({ user: req.userId, ...fields });
    res.status(201).json(analysis);
  } catch (err) {
    next(err);
  }
});

// GET /api/analyses — paginated history, scoped to the caller if authenticated.
// History is a private feature: anonymous requests (no valid Bearer token)
// get an empty list rather than everyone's combined analyses. Anonymous
// analysis itself still works fully — only the persisted history view
// requires being logged in. Without this, `filter = {}` would return every
// user's (and every anonymous session's) analyses to anyone who asks.
analysesRouter.get("/", async (req: AuthedRequest, res, next) => {
  try {
    if (!req.userId) {
      return res.json({ items: [], count: 0 });
    }
    const limit = Math.min(Number(req.query.limit ?? 20), 100);
    const items = await Analysis.find({ user: req.userId }).sort({ createdAt: -1 }).limit(limit);
    res.json({ items, count: items.length });
  } catch (err) {
    next(err);
  }
});

analysesRouter.get("/:id", async (req: AuthedRequest, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) throw new ApiError(404, "Analysis not found");
    const item = await Analysis.findById(req.params.id);
    // Someone else's analysis gets the same 404 as a missing one, so ids
    // can't be probed to learn which ones exist.
    if (!item || !req.userId || String(item.user) !== req.userId) throw new ApiError(404, "Analysis not found");
    res.json(item);
  } catch (err) {
    next(err);
  }
});
