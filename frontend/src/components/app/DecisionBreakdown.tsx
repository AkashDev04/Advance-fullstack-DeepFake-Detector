import { useState } from "react";
import type { AnalysisResult, ForensicsResult } from "../../types";
import { buildNarrative, buildIndicators } from "../../lib/decisionText";
import { CompareSlider } from "./CompareSlider";
import "./DecisionBreakdown.css";

interface Props {
  result: AnalysisResult | null;
  forensics: ForensicsResult | null;
  originalUrl?: string | null;
}

export function DecisionBreakdown({ result, forensics, originalUrl }: Props) {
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
                  {originalUrl ? (
                    <CompareSlider originalSrc={originalUrl} overlaySrc={`data:image/png;base64,${result.gradcamOverlayPngB64}`} />
                  ) : (
                    <img src={`data:image/png;base64,${result.gradcamOverlayPngB64}`} alt="Grad-CAM attention overlay" />
                  )}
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
