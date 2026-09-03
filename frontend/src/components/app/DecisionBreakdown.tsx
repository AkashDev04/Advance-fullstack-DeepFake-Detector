import { useState } from "react";
import type { AnalysisResult, ForensicsResult } from "../../types";
import { confidenceBand } from "../../lib/confidence";
import "./DecisionBreakdown.css";

interface Props {
  result: AnalysisResult | null;
  forensics: ForensicsResult | null;
}

// Every sentence here is templated from fields the backend actually returned
// (verdict, scores, risk, threshold) — nothing here is invented after the fact.
function buildNarrative(r: AnalysisResult): string {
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
function buildIndicators(forensics: ForensicsResult | null): { text: string; elevated: boolean }[] {
  if (!forensics) return [];
  const items: { text: string; elevated: boolean }[] = [];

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

export function DecisionBreakdown({ result, forensics }: Props) {
  const [showGradcam, setShowGradcam] = useState(true);
  if (!result) return null;

  const indicators = buildIndicators(forensics);

  return (
    <div className="panel why">
      <p className="why__intro">Detailed AI analysis</p>
      <h2 className="why__title">Why this verdict</h2>
      <p className="why__narrative">{buildNarrative(result)}</p>

      <div className="why__split">
        <div className="why__bars">
          <div>
            <div className="why__bar-head"><span>Authentic signal</span><span>{(result.realScore * 100).toFixed(1)}%</span></div>
            <div className="why__bar-track"><div className="why__bar-fill why__bar-fill--real" style={{ width: `${result.realScore * 100}%` }} /></div>
          </div>
          <div>
            <div className="why__bar-head"><span>Synthetic signal</span><span>{(result.fakeScore * 100).toFixed(1)}%</span></div>
            <div className="why__bar-track"><div className="why__bar-fill why__bar-fill--fake" style={{ width: `${result.fakeScore * 100}%` }} /></div>
          </div>
        </div>

        <div>
          {result.gradcamOverlayPngB64 ? (
            <div className="why__gradcam-toggle">
              <button type="button" className="btn btn--ghost" onClick={() => setShowGradcam((s) => !s)}>
                {showGradcam ? "Hide" : "Show"} AI detection heatmap
              </button>
              {showGradcam && (
                <div className="why__gradcam-image">
                  <img src={`data:image/png;base64,${result.gradcamOverlayPngB64}`} alt="Grad-CAM attention overlay" />
                </div>
              )}
              <p className="why__gradcam-caption">
                Warmer regions influenced the model's decision most. This shows where it looked —
                it doesn't independently prove manipulation.
              </p>
            </div>
          ) : (
            <p className="why__gradcam-caption">Grad-CAM overlay wasn't returned for this analysis.</p>
          )}
        </div>
      </div>

      <div className="why__indicators">
        <p className="why__indicators-title">Key indicators considered</p>
        {indicators.length === 0 ? (
          <p className="why__indicators-empty">Run the supplementary signals above to see the individual indicators behind this verdict.</p>
        ) : (
          <ul className="why__indicators-list">
            {indicators.map((item) => (
              <li key={item.text}>
                <span className={`why__indicators-dot why__indicators-dot--${item.elevated ? "elevated" : "normal"}`} />
                {item.text}
              </li>
            ))}
          </ul>
        )}
        <p className="why__indicators-note">
          Each indicator is a real measurement from this image, not a generic description. None of them alone
          proves manipulation — they're weighed together with the model's own verdict above.
        </p>
      </div>
    </div>
  );
}
