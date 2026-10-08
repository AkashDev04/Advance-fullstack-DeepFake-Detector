import { useEffect, useState } from "react";
import { confidenceBand } from "../../lib/confidence";
import { spectrumGeometry } from "../../lib/spectrum";
import { useCountUp } from "../../lib/useCountUp";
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

const COPY = {
  real: { word: "Authentic", line: "The classifier's score sits on the authentic side of your threshold." },
  fake: { word: "Likely manipulated", line: "The classifier's score sits on the synthetic side of your threshold." },
  uncertain: { word: "Uncertain", line: "Neither side cleared your threshold, so no call is being forced." },
} as const;

// Draw-in seal: ring + glyph. The glyph is the verdict at a glance.
const GLYPH = {
  real: "M22 34l8 8 16-18",
  fake: "M24 24l20 20M44 24L24 44",
  uncertain: "M27 27c0-7 14-7 14 0 0 6-7 6-7 13M34 48v.5",
} as const;

function VerdictReveal({ result }: { result: AnalysisResult }) {
  const cls = verdictClass(result.verdict);
  const copy = COPY[cls];
  const confidence = result.verdict === "FAKE" ? result.fakeScore : result.realScore;
  const shown = useCountUp(confidence * 100);
  const geo = spectrumGeometry(result.fakeScore, result.threshold);

  // Marker starts at the centre and glides to its real position once mounted.
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setArmed(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={`panel verdict-panel verdict-panel--${cls}`}>
      <div className="vr-top">
        <span className="vr-eyebrow">Authenticity result</span>
        <span className={`risk-pill risk-pill--${result.risk.toLowerCase()}`}>Risk: {result.risk}</span>
      </div>

      <div className="vr-hero">
        <svg className="vr-seal" viewBox="0 0 68 68" aria-hidden="true">
          <circle className="vr-seal__ring" cx="34" cy="34" r="30" />
          <path className="vr-seal__glyph" d={GLYPH[cls]} />
        </svg>
        <div className="vr-hero__text">
          <h2 className="vr-word">{copy.word}</h2>
          <p className="vr-line">{copy.line}</p>
        </div>
      </div>

      <div className="vr-conf">
        <span className="vr-conf__num">{shown.toFixed(1)}<small>%</small></span>
        <span className="vr-conf__label">confidence</span>
        <span className="vr-band">{confidenceBand(confidence)}</span>
      </div>

      <div className="vr-spectrum">
        <div className="vr-spectrum__labels">
          <span>Authentic</span>
          <span>Synthetic</span>
        </div>
        <div className="vr-spectrum__track">
          <span className="vr-spectrum__band" style={{ left: `${geo.lo}%`, width: `${Math.max(geo.hi - geo.lo, 0)}%` }} />
          <span className="vr-spectrum__tick" style={{ left: `${geo.lo}%` }} />
          {geo.hi - geo.lo > 0.5 && <span className="vr-spectrum__tick" style={{ left: `${geo.hi}%` }} />}
          <span className="vr-spectrum__marker" style={{ left: `${armed ? geo.marker : 50}%` }} />
        </div>
        <p className="vr-spectrum__caption">
          Synthetic score {(result.fakeScore * 100).toFixed(1)}% · threshold {result.threshold.toFixed(2)}
        </p>
      </div>

      <div className="vr-meta">
        <div className="vr-chip vr-chip--wide">
          <span>Model</span>
          <strong className="vr-chip__mono">{result.modelVersion}</strong>
        </div>
        <div className="vr-chip"><span>Inference</span><strong>{result.inferenceMs.toFixed(1)} ms</strong></div>
        <div className="vr-chip"><span>Threshold</span><strong>{result.threshold.toFixed(2)}</strong></div>
        <div className="vr-chip"><span>Analyzed</span><strong>{new Date(result.createdAt).toLocaleTimeString()}</strong></div>
      </div>
    </div>
  );
}

export function VerdictPanel({ result, loading }: Props) {
  if (loading) {
    return (
      <div className="panel verdict-panel">
        <div className="verdict-panel__empty">Running the classifier and building the attention map…</div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="panel verdict-panel">
        <div className="verdict-panel__empty">Upload an image to see a verdict, an explanation, and the evidence behind it.</div>
      </div>
    );
  }

  return <VerdictReveal key={result._id} result={result} />;
}
