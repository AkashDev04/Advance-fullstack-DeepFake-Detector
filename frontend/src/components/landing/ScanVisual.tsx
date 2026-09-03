import { useEffect, useState } from "react";
import "./ScanPanel.css";

const STAGES = ["Media", "Analysis", "Evidence", "Verdict"];

// Ambient, non-interactive animation loop illustrating the pipeline on an
// abstract, non-identifiable silhouette. This is a UI demonstration, not a
// live result — it never shows a fabricated confidence number, and the
// verdict pill always resolves to a neutral placeholder state.
export function ScanVisual() {
  const [activeStage, setActiveStage] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setActiveStage((s) => (s + 1) % STAGES.length), 1375);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <div className="scan" role="img" aria-label="Animated illustration of the analysis pipeline">
        <div className="scan__frame">
          <svg viewBox="0 0 200 240" className="scan__silhouette" aria-hidden="true">
            <defs>
              <linearGradient id="specimen-gradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4fd1ff" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#8b7dfb" stopOpacity="0.16" />
              </linearGradient>
            </defs>
            <path
              className="scan__silhouette-fill"
              d="M100 10c-33 0-52 24-52 58 0 21 8 36 18 46-30 12-52 34-58 66-2 10 4 20 14 20h156c10 0 16-10 14-20-6-32-28-54-58-66 10-10 18-25 18-46 0-34-19-58-52-58z"
            />
          </svg>
        </div>
        <div className="scan__beam" aria-hidden="true" />
        <span className="scan__marker scan__marker--1" aria-hidden="true" />
        <span className="scan__marker scan__marker--2" aria-hidden="true" />
        <span className="scan__marker scan__marker--3" aria-hidden="true" />
        <div className="scan__verdict" aria-hidden="true">
          <span className="scan__verdict-dot" />
          <span className="scan__verdict-text">Pipeline preview — not a real result</span>
        </div>
      </div>
      <div className="pipeline-strip" aria-hidden="true">
        {STAGES.map((stage, i) => (
          <span key={stage} style={{ display: "contents" }}>
            <span className={`pipeline-strip__stage${i === activeStage ? " pipeline-strip__stage--active" : ""}`}>
              {stage}
            </span>
            {i < STAGES.length - 1 && <span className="pipeline-strip__arrow">→</span>}
          </span>
        ))}
      </div>
    </div>
  );
}
