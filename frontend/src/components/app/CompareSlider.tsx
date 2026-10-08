import { useState, type CSSProperties } from "react";
import "./CompareSlider.css";

interface Props {
  originalSrc: string;
  overlaySrc: string;
}

// Drag to wipe between the original upload and the Grad-CAM overlay —
// the heatmap is meant to be read against the image it came from.
export function CompareSlider({ originalSrc, overlaySrc }: Props) {
  const [pos, setPos] = useState(50);
  return (
    <div className="compare">
      <div className="compare__stage" style={{ "--pos": `${pos}%` } as CSSProperties}>
        <img className="compare__img" src={originalSrc} alt="Original upload" draggable={false} />
        <img className="compare__img compare__img--top" src={overlaySrc} alt="Grad-CAM attention overlay" draggable={false} />
        <span className="compare__handle" aria-hidden="true" />
        <span className="compare__tag compare__tag--left">Original</span>
        <span className="compare__tag compare__tag--right">AI attention</span>
      </div>
      <input
        className="compare__range"
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Compare the original image with the AI attention heatmap"
      />
    </div>
  );
}
