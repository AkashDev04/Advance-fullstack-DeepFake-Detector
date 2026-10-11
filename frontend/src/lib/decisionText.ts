import type { AnalysisResult, ForensicsResult } from "../types";
import { confidenceBand } from "./confidence";

export interface Indicator {
  text: string;
  elevated: boolean;
}

// Shared by the on-screen "why" panel and the downloadable report — one
// place, so the two can't quietly drift into saying different things about
// the same analysis. Every sentence is templated from fields the backend
// actually returned; nothing here is invented after the fact.
export function buildNarrative(r: AnalysisResult): string {
  const pct = (r.confidence * 100).toFixed(1);
  const band = confidenceBand(r.confidence);
  const bandNote =
    r.verdict === "UNCERTAIN"
      ? `Neither score cleared your ${r.threshold.toFixed(2)} threshold, so the model is reporting this as uncertain rather than forcing a call.`
      : `That cleared your ${r.threshold.toFixed(2)} sensitivity threshold, landing in the ${r.risk} risk band.`;
  const verdictWord = r.verdict === "REAL" ? "authentic" : r.verdict === "FAKE" ? "manipulated" : "inconclusive";
  return `The classifier scored this image ${pct}% ${verdictWord} — ${band} confidence. ${bandNote} That number alone is the model's opinion; the attention map and indicators below are what actually back it up.`;
}

// Indicators are built ONLY from fields the APIs actually returned (the
// elevated/normal flags and real numbers from ELA/Ghost/DCT/metadata).
// Nothing here describes specific visual artifacts (skin smoothing, eye
// retouching, etc.) unless a real measurement supports it — this project
// doesn't have a detector for those specific claims, so it doesn't make them.
export function buildIndicators(forensics: ForensicsResult | null): Indicator[] {
  if (!forensics) return [];
  const items: Indicator[] = [];

  items.push({
    elevated: forensics.ela.elevated,
    text: forensics.ela.elevated
      ? `Elevated recompression error (ELA mean ${forensics.ela.mean_error.toFixed(1)}) — parts of the image may have a different edit history than the rest.`
      : "Recompression error (ELA) is within the normal range across the image.",
  });

  items.push({
    elevated: forensics.jpeg_ghost.elevated,
    text: forensics.jpeg_ghost.elevated
      ? `Inconsistent compression history detected (JPEG Ghost score ${forensics.jpeg_ghost.ghost_score.toFixed(1)}), suggesting part of the image may have been saved at a different quality than the rest.`
      : "Compression history (JPEG Ghost) looks consistent across the image.",
  });

  items.push({
    elevated: forensics.dct.elevated,
    text: forensics.dct.elevated
      ? `Elevated high-frequency energy (DCT ${forensics.dct.high_freq_energy.toFixed(3)}) — a pattern sometimes associated with GAN-generated texture.`
      : "Frequency-domain texture (DCT) looks typical of a camera-captured image.",
  });

  if (!forensics.metadata.has_exif) {
    items.push({ elevated: false, text: "No EXIF metadata was present — common for screenshots, downloads, and messaging apps, not on its own a sign of manipulation." });
  } else if (forensics.metadata.likely_ai_or_edited_signature) {
    items.push({ elevated: true, text: `Metadata software tag "${forensics.metadata.software_tag}" is associated with AI generation or heavy editing tools.` });
  } else {
    items.push({ elevated: false, text: `EXIF metadata present${forensics.metadata.camera_make ? ` (camera: ${forensics.metadata.camera_make} ${forensics.metadata.camera_model ?? ""})`.trim() : ""}, with no AI-generation software tag found.` });
  }

  return items;
}

// ───── supplementary-check ledger: how each heuristic lines up with the verdict ─────
export type Stance = "flags" | "clear" | "neutral";
export interface Check {
  label: string;
  stance: Stance;
  text: string;
}

const CHECK_LABELS = ["Error level (ELA)", "JPEG ghost", "Frequency (DCT)", "Metadata"] as const;

// Index-aligned with buildIndicators(): ELA, Ghost, DCT, Metadata. "neutral"
// is reserved for "had nothing to say" (no EXIF), which is not evidence either way.
export function buildChecks(forensics: ForensicsResult | null): Check[] {
  if (!forensics) return [];
  const ind = buildIndicators(forensics);
  const stances: Stance[] = [
    forensics.ela.elevated ? "flags" : "clear",
    forensics.jpeg_ghost.elevated ? "flags" : "clear",
    forensics.dct.elevated ? "flags" : "clear",
    !forensics.metadata.has_exif ? "neutral" : forensics.metadata.likely_ai_or_edited_signature ? "flags" : "clear",
  ];
  return CHECK_LABELS.map((label, i) => ({ label, stance: stances[i], text: ind[i].text }));
}

export interface Agreement {
  decisive: boolean;
  supporting: number;
  opposing: number;
  neutral: number;
  total: number;
}

export function checkAgreement(verdict: AnalysisResult["verdict"], checks: Check[]): Agreement {
  const want: Stance | null = verdict === "FAKE" ? "flags" : verdict === "REAL" ? "clear" : null;
  const neutral = checks.filter((c) => c.stance === "neutral").length;
  if (!want) return { decisive: false, supporting: 0, opposing: 0, neutral, total: checks.length };
  return {
    decisive: true,
    supporting: checks.filter((c) => c.stance === want).length,
    opposing: checks.filter((c) => c.stance !== "neutral" && c.stance !== want).length,
    neutral,
    total: checks.length,
  };
}

// Plain-language reading of the pattern. Hedged on purpose: these are
// heuristics, and the strongest pattern worth explaining is the common one —
// a fully generated face has no edit history for ELA/Ghost to find.
export function agreementNote(verdict: AnalysisResult["verdict"], a: Agreement): string {
  if (!a.decisive) return "With no firm verdict, treat the checks below as leads to follow rather than a tally.";
  if (verdict === "FAKE") {
    return a.supporting === 0
      ? "Fully AI-generated faces often carry a clean compression history, so quiet heuristics don't contradict a synthetic call — the classifier and its attention map carry this verdict."
      : "Independent checks pointing the same way add weight to the call, though each remains a heuristic.";
  }
  return a.opposing > 0
    ? "A flagged heuristic on an authentic call usually means the file was re-saved or edited after capture — worth a look, not proof of a fake."
    : "Nothing in the supplementary checks disputes the classifier.";
}
