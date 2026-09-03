import "./ScanPanel.css";

const STAGES = ["01 UPLOAD", "02 PREPROCESS · 224×224", "03 EFFICIENTNET-B3 INFERENCE", "04 GRAD-CAM ATTENTION"];

// Abstract, non-identifiable silhouette — this is a UI demo of the pipeline,
// not a real analysis, so it never shows a fabricated confidence number.
export function ScanPanel() {
  return (
    <div className="scan-panel" role="img" aria-label="Illustration of the analysis pipeline scanning a specimen image">
      <div className="scan-panel__grid" aria-hidden="true" />
      <span className="scan-panel__corner scan-panel__corner--tl" aria-hidden="true" />
      <span className="scan-panel__corner scan-panel__corner--tr" aria-hidden="true" />
      <span className="scan-panel__corner scan-panel__corner--bl" aria-hidden="true" />
      <span className="scan-panel__corner scan-panel__corner--br" aria-hidden="true" />

      <span className="scan-panel__tag">
        <span className="scan-panel__tag-dot" aria-hidden="true" />
        PIPELINE PREVIEW
      </span>

      <div className="scan-panel__frame">
        <svg viewBox="0 0 200 240" className="scan-panel__silhouette" aria-hidden="true">
          <defs>
            <linearGradient id="specimen-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#2be6a6" stopOpacity="0.12" />
            </linearGradient>
          </defs>
          <path
            className="scan-panel__silhouette-fill"
            d="M100 10c-33 0-52 24-52 58 0 21 8 36 18 46-30 12-52 34-58 66-2 10 4 20 14 20h156c10 0 16-10 14-20-6-32-28-54-58-66 10-10 18-25 18-46 0-34-19-58-52-58z"
          />
        </svg>
      </div>

      <div className="scan-panel__line" aria-hidden="true" />

      <div className="scan-panel__telemetry" aria-hidden="true">
        {STAGES.map((stage) => (
          <div className="scan-panel__telemetry-row" key={stage}>
            <span>{"//"}</span>
            <span>{stage}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
