import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { assertQuotaNotExceeded } from "../lib/quota.js";
import { ApiError } from "../middleware/errorHandler.js";
import type { AuthedRequest } from "../middleware/auth.js";

export const forensicsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// Thin proxy to the ML service's classical-heuristic endpoint (ELA/Ghost/DCT).
// Not persisted — these are supplementary, on-demand signals, not the primary
// verdict. Doesn't consume quota itself, but IS blocked by it: once someone's
// daily analyses are used up, supplementary evidence shouldn't be viewable
// either — there's no fresh verdict for it to support.
forensicsRouter.post("/", upload.single("file"), async (req: AuthedRequest, res, next) => {
  try {
    if (!req.file) throw new ApiError(400, "No file uploaded (field name must be 'file')");
    await assertQuotaNotExceeded(req);

    const forwardForm = new FormData();
    forwardForm.append("file", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);

    let mlResponse: Response;
    try {
      mlResponse = await fetch(`${env.mlServiceUrl}/forensics`, { method: "POST", body: forwardForm });
    } catch {
      throw new ApiError(502, "ML service is unavailable. Start the ml-service and try again.");
    }
    if (!mlResponse.ok) {
      const detail = await mlResponse.text();
      throw new ApiError(502, `ML service error (${mlResponse.status}): ${detail}`);
    }
    res.json(await mlResponse.json());
  } catch (err) {
    next(err);
  }
});
