// Deterministic banding from the real confidence number — not a separate
// model output, just a readable label for the same value shown elsewhere.
export function confidenceBand(confidence: number): "High" | "Moderate" | "Low" {
  if (confidence >= 0.85) return "High";
  if (confidence >= 0.65) return "Moderate";
  return "Low";
}
