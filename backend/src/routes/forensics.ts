import { Router } from "express";
import multer from "multer";
import { env } from "../config/env.js";
import { ApiError } from "../middleware/errorHandler.js";

export const forensicsRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024 } });

// Thin proxy to the ML service's classical-heuristic endpoint (ELA/Ghost/DCT).
// Not persisted — these are supplementary, on-demand signals, not the primary verdict.
forensicsRouter.post("/", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) throw new ApiError(400, "No file uploaded (field name must be 'file')");

    const forwardForm = new FormData();
    forwardForm.append("file", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname);

    const mlResponse = await fetch(`${env.mlServiceUrl}/forensics`, { method: "POST", body: forwardForm });
    if (!mlResponse.ok) {
      const detail = await mlResponse.text();
      throw new ApiError(502, `ML service error (${mlResponse.status}): ${detail}`);
    }
    res.json(await mlResponse.json());
  } catch (err) {
    next(err);
  }
});
