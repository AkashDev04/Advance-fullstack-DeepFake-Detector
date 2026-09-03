import { useState } from "react";
import type { AnalysisResult } from "../../types";
import "./VerdictPanel.css";

interface Props {
  result: AnalysisResult | null;
  loading: boolean;
}

function verdictClass(v: AnalysisResult["verdict"]) {
  if (v === "REAL") return "real";
  if (v === "FAKE") return "fake";
  return "uncertain";
}

export function VerdictPanel({ result, loading }: Props) {
  const [showGradcam, setShowGradcam] = useState(true);

  if (loading) {
    return (
      <div className="panel verdict-panel">
        <div className="verdict-panel__empty">ANALYZING…</div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="panel verdict-panel">
        <div className="verdict-panel__empty">UPLOAD AN IMAGE TO SEE A VERDICT</div>
      </div>
    );
  }

  const cls = verdictClass(result.verdict);
  const label = result.verdict === "REAL" ? "AUTHENTIC" : result.verdict === "FAKE" ? "SYNTHETIC" : "UNCERTAIN";

  return (
    <div className="panel verdict-panel">
      <div className="verdict-head">
        <span className="verdict-head__label">VERDICT</span>
        <span className={`risk-pill risk-pill--${result.risk.toLowerCase()}`}>RISK: {result.risk}</span>
      </div>
      <div className={`verdict-badge verdict-badge--${cls}`}>{label}</div>

      <div className="score-bar">
        <div className="score-bar__head">
          <span>AUTHENTIC SIGNAL</span>
          <span>{(result.realScore * 100).toFixed(1)}%</span>
        </div>
        <div className="score-bar__track">
          <div className="score-bar__fill score-bar__fill--real" style={{ width: `${result.realScore * 100}%` }} />
        </div>
      </div>

      <div className="score-bar">
        <div className="score-bar__head">
          <span>SYNTHETIC SIGNAL</span>
          <span>{(result.fakeScore * 100).toFixed(1)}%</span>
        </div>
        <div className="score-bar__track">
          <div className="score-bar__fill score-bar__fill--fake" style={{ width: `${result.fakeScore * 100}%` }} />
        </div>
      </div>

      <div className="verdict-meta">
        <div className="verdict-meta__item">
          MODEL
          <strong>{result.modelVersion}</strong>
        </div>
        <div className="verdict-meta__item">
          INFERENCE TIME
          <strong>{result.inferenceMs.toFixed(1)} ms</strong>
        </div>
        <div className="verdict-meta__item">
          THRESHOLD
          <strong>{result.threshold.toFixed(2)}</strong>
        </div>
        <div className="verdict-meta__item">
          ANALYZED
          <strong>{new Date(result.createdAt).toLocaleTimeString()}</strong>
        </div>
      </div>

      {result.gradcamOverlayPngB64 && (
        <div className="gradcam-toggle">
          <button type="button" className="btn btn--ghost" onClick={() => setShowGradcam((s) => !s)}>
            {showGradcam ? "Hide" : "Show"} Grad-CAM attention map
          </button>
          {showGradcam && (
            <div className="gradcam-image">
              <img src={`data:image/png;base64,${result.gradcamOverlayPngB64}`} alt="Grad-CAM attention overlay" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
