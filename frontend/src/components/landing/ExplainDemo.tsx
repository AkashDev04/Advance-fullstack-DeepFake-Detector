import { useState, type CSSProperties } from "react";
import "./ExplainDemo.css";

const SILHOUETTE = "M100 10c-33 0-52 24-52 58 0 21 8 36 18 46-30 12-52 34-58 66-2 10 4 20 14 20h156c10 0 16-10 14-20-6-32-28-54-58-66 10-10 18-25 18-46 0-34-19-58-52-58z";

function Face({ heat }: { heat?: boolean }) {
  const id = heat ? "xd-heat" : "xd-plain";
  return (
    <svg viewBox="0 0 200 240" className="xdemo__svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}-skin`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b7a99" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#3b4560" stopOpacity="0.45" />
        </linearGradient>
        <radialGradient id={`${id}-blob`}>
          <stop offset="0%" stopColor="#ff4d3a" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#ffb02e" stopOpacity="0.8" />
          <stop offset="65%" stopColor="#5ee38a" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#3b6cf0" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}><path d={SILHOUETTE} /></clipPath>
      </defs>
      <rect width="200" height="240" fill="#0d1019" />
      <path d={SILHOUETTE} fill={`url(#${id}-skin)`} />
      {heat && (
        <>
          <rect width="200" height="240" fill="#1b2a8a" opacity="0.28" />
          <g clipPath={`url(#${id}-clip)`}>
            <circle cx="72" cy="92" r="40" fill={`url(#${id}-blob)`} />
            <circle cx="128" cy="92" r="40" fill={`url(#${id}-blob)`} />
            <circle cx="100" cy="134" r="48" fill={`url(#${id}-blob)`} />
            <circle cx="100" cy="44" r="26" fill={`url(#${id}-blob)`} opacity="0.7" />
          </g>
        </>
      )}
    </svg>
  );
}

// Interactive illustration of what the analyzer's attention slider does.
// Drawn art, not a real result — the caption says so.
export function ExplainDemo() {
  const [pos, setPos] = useState(52);
  return (
    <figure className="xdemo">
      <div className="xdemo__stage" style={{ "--pos": `${pos}%` } as CSSProperties}>
        <Face />
        <div className="xdemo__top"><Face heat /></div>
        <span className="xdemo__handle" aria-hidden="true" />
        <span className="xdemo__tag xdemo__tag--l">Original</span>
        <span className="xdemo__tag xdemo__tag--r">AI attention</span>
      </div>
      <input className="xdemo__range" type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Drag to compare an illustrative original and attention heatmap" />
      <figcaption className="xdemo__cap">Illustration — drag to compare. Real multi-layer heatmaps appear in the analyzer.</figcaption>
    </figure>
  );
}
