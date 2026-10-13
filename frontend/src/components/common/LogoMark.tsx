import { useId } from "react";
import "./LogoMark.css";

interface Props {
  size?: number;
  /** Rotating scan ring + sweep. Off for tiny inline uses where motion is noise. */
  animated?: boolean;
  className?: string;
}

// The product mark: a forensic lens. Outer ring = the media under inspection,
// tick ring = measurement, sweeping arc = the scan, hexagon + iris = the
// classifier looking. One SVG, so the nav mark and the huge backdrop are the
// same logo at different scales.
export function LogoMark({ size = 28, animated = false, className = "" }: Props) {
  const uid = useId().replace(/:/g, "");
  const grad = `lm-grad-${uid}`;
  const sweep = `lm-sweep-${uid}`;
  return (
    <svg
      className={`logo-mark${animated ? " logo-mark--animated" : ""} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4fd1ff" />
          <stop offset="100%" stopColor="#8b7dfb" />
        </linearGradient>
        <linearGradient id={sweep} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#4fd1ff" stopOpacity="0" />
          <stop offset="100%" stopColor="#4fd1ff" stopOpacity="1" />
        </linearGradient>
      </defs>
      <circle className="logo-mark__outer-ring" cx="100" cy="100" r="94" fill="none" stroke={`url(#${grad})`} strokeWidth="3" />
      <g className="logo-mark__ticks">
        <circle className="logo-mark__tick-ring" cx="100" cy="100" r="82" fill="none" stroke={`url(#${grad})`} strokeWidth="2" strokeDasharray="1.5 9" strokeLinecap="round" opacity="0.8" />
      </g>
      <g className="logo-mark__sweep">
        <path className="logo-mark__sweep-fill" d="M100 100 L100 18 A82 82 0 0 1 171 59 Z" fill={`url(#${sweep})`} opacity="0.35" />
        <path className="logo-mark__sweep-line" d="M100 18 A82 82 0 0 1 171 59" fill="none" stroke="#4fd1ff" strokeWidth="3" strokeLinecap="round" />
      </g>
      <polygon className="logo-mark__hexagon" points="100,52 141,76 141,124 100,148 59,124 59,76" fill="none" stroke={`url(#${grad})`} strokeWidth="3.5" strokeLinejoin="round" />
      <circle className="logo-mark__iris" cx="100" cy="100" r="22" fill={`url(#${grad})`} />
      <circle className="logo-mark__core" cx="100" cy="100" r="8" fill="#08090d" />
      <path className="logo-mark__cardinal-ticks" d="M100 8v14M100 178v14M8 100h14M178 100h14" stroke="#4fd1ff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

// One big, fixed, slow-turning copy of the mark behind every page. Pure CSS
// transform animation (compositor-only), pointer-events off, hidden from
// assistive tech — atmosphere, not content.
export function BackdropLogo() {
  return (
    <div className="backdrop-logo" aria-hidden="true">
      <LogoMark size={1000} animated />
    </div>
  );
}
