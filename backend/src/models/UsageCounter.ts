import { Schema, model, type InferSchemaType } from "mongoose";

// Tracks how many analyses a given anonymous IP or logged-in user has run,
// lifetime. One doc per key, incremented only after a successful (not a
// failed-validation) analysis — see routes/analyses.ts.
const usageCounterSchema = new Schema(
  {
    key: { type: String, required: true, unique: true }, // "ip:1.2.3.4" or "user:<id>"
    count: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type UsageCounterDoc = InferSchemaType<typeof usageCounterSchema>;
export const UsageCounter = model("UsageCounter", usageCounterSchema);
