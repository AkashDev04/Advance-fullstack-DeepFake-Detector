import { useEffect, useState } from "react";
import "./ScanVisual.css";

const STAGES = ["Media", "Analysis", "Evidence", "Verdict"];
const CHIPS = ["ELA", "JPEG Ghost", "DCT", "EXIF"];
const SILHOUETTE = "M100 10c-33 0-52 24-52 58 0 21 8 36 18 46-30 12-52 34-58 66-2 10 4 20 14 20h156c10 0 16-10 14-20-6-32-28-54-58-66 10-10 18-25 18-46 0-34-19-58-52-58z";

// Ambient, non-interactive loop of the real pipeline order on an abstract,
// non-identifiable silhouette: media arrives, the scan + attention map build,
// the four evidence checks light up, a verdict slot resolves. It is an
// illustration — it never shows a score, and the verdict pill says so.
export function ScanVisual() {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setStage((s) => (s + 1) % STAGES.length), 2200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="scanv">
      <div className="scanv__frame" data-stage={stage} role="img" aria-label="Animated illustration of the analysis pipeline: media, analysis, evidence, verdict">
        <div className="scanv__grid" aria-hidden="true" />
        <svg viewBox="0 0 200 240" className="scanv__svg" aria-hidden="true">
          <defs>
            <linearGradient id="scanv-skin" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4fd1ff" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#8b7dfb" stopOpacity="0.18" />
            </linearGradient>
            <radialGradient id="scanv-heat">
              <stop offset="0%" stopColor="#ff4d3a" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#ffb02e" stopOpacity="0.75" />
              <stop offset="65%" stopColor="#5ee38a" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#3b6cf0" stopOpacity="0" />
            </radialGradient>
            <clipPath id="scanv-clip"><path d={SILHOUETTE} /></clipPath>
          </defs>
          <path d={SILHOUETTE} fill="url(#scanv-skin)" />
          <g clipPath="url(#scanv-clip)" className="scanv__heat">
            <circle cx="72" cy="92" r="38" fill="url(#scanv-heat)" />
            <circle cx="128" cy="92" r="38" fill="url(#scanv-heat)" />
            <circle cx="100" cy="132" r="46" fill="url(#scanv-heat)" />
            <circle cx="100" cy="46" r="26" fill="url(#scanv-heat)" opacity="0.7" />
          </g>
          <path d={SILHOUETTE} fill="none" stroke="rgba(234,242,251,0.28)" strokeWidth="1.2" />
        </svg>

        <div className="scanv__beam" aria-hidden="true" />
        {CHIPS.map((chip, i) => (
          <span key={chip} className={`scanv__chip scanv__chip--${i}`} style={{ transitionDelay: `${i * 90}ms` }} aria-hidden="true">
            <i />{chip}
          </span>
        ))}
        <div className="scanv__verdict" aria-hidden="true">
          <span className="scanv__verdict-dot" />
          Pipeline preview — not a real result
        </div>
      </div>

      <ol className="scanv__steps" aria-hidden="true">
        {STAGES.map((name, i) => (
          <li key={name} className={`scanv__step${i === stage ? " is-active" : ""}${i < stage ? " is-done" : ""}`}>
            <span className="scanv__step-bar" />
            {name}
          </li>
        ))}
      </ol>
    </div>
  );
}
