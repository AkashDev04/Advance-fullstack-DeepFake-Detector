import { RadialGauge } from "../common/RadialGauge";
import { confidenceBand } from "../../lib/confidence";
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

const GAUGE_COLOR: Record<string, string> = {
  real: "var(--verdict-real)",
  fake: "var(--verdict-fake)",
  uncertain: "var(--verdict-amber)",
};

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

  const cls = verdictClass(result.verdict);
  const label = result.verdict === "REAL" ? "Authentic" : result.verdict === "FAKE" ? "Likely manipulated" : "Uncertain";
  const gaugeValue = result.verdict === "FAKE" ? result.fakeScore : result.realScore;

  return (
    <div className="panel verdict-panel">
      <div className="verdict-head">
        <span className="verdict-head__label">Verdict</span>
        <span className={`risk-pill risk-pill--${result.risk.toLowerCase()}`}>Risk: {result.risk}</span>
      </div>

      <div className="verdict-climax">
        <RadialGauge value={gaugeValue} color={GAUGE_COLOR[cls]} label="confidence" />
        <div>
          <div className={`verdict-climax__label verdict-climax__label--${cls}`}>{label}</div>
          <p className="verdict-climax__sub">
            Confidence: {(gaugeValue * 100).toFixed(1)}% ({confidenceBand(gaugeValue)})
          </p>
          <p className="verdict-climax__sub">
            {result.filename} · analyzed at {new Date(result.createdAt).toLocaleTimeString()}
          </p>
        </div>
      </div>

      <div className="verdict-meta">
        <div className="verdict-meta__item">Model<strong>{result.modelVersion}</strong></div>
        <div className="verdict-meta__item">Inference time<strong>{result.inferenceMs.toFixed(1)} ms</strong></div>
        <div className="verdict-meta__item">Threshold<strong>{result.threshold.toFixed(2)}</strong></div>
        <div className="verdict-meta__item">Output type<strong>Single-sigmoid classifier</strong></div>
      </div>
    </div>
  );
}
