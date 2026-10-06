import { Schema, model, type InferSchemaType } from "mongoose";

// Tracks how many analyses a given anonymous IP or logged-in user has run
// TODAY. One doc per (key, date) pair — a new day means a new doc, which is
// what makes "resets every 24h" true without any cron job: the old day's
// doc just stops being the one that gets matched, and a TTL index cleans it
// up two days later so the collection doesn't grow forever.
const usageCounterSchema = new Schema(
  {
    key: { type: String, required: true }, // "ip:1.2.3.4" or "user:<id>"
    date: { type: String, required: true }, // "YYYY-MM-DD", UTC
    count: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now, expires: "2d" },
  },
  { timestamps: false }
);

usageCounterSchema.index({ key: 1, date: 1 }, { unique: true });

export type UsageCounterDoc = InferSchemaType<typeof usageCounterSchema>;
export const UsageCounter = model("UsageCounter", usageCounterSchema);
