import { Schema, model, type InferSchemaType } from "mongoose";

const analysisSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: false },
    filename: { type: String, required: true },
    verdict: { type: String, enum: ["REAL", "FAKE", "UNCERTAIN"], required: true },
    realScore: { type: Number, required: true },
    fakeScore: { type: Number, required: true },
    confidence: { type: Number, required: true },
    risk: { type: String, required: true },
    threshold: { type: Number, required: true },
    modelVersion: { type: String, required: true },
    inferenceMs: { type: Number, required: true },
    gradcamOverlayPngB64: { type: String, required: false },
  },
  { timestamps: true }
);

analysisSchema.index({ createdAt: -1 });

export type AnalysisDoc = InferSchemaType<typeof analysisSchema>;
export const Analysis = model("Analysis", analysisSchema);
