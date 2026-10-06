import { Schema, model, type InferSchemaType } from "mongoose";

const systemCounterSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export type SystemCounterDoc = InferSchemaType<typeof systemCounterSchema>;
export const SystemCounter = model("SystemCounter", systemCounterSchema);
