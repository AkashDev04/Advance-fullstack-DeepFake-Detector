import "./ThresholdControl.css";

interface Props {
  value: number;
  onChange: (value: number) => void;
}

export function ThresholdControl({ value, onChange }: Props) {
  const mode = value < 0.5 ? "SENSITIVE" : value > 0.5 ? "CONSERVATIVE" : "BALANCED";
  return (
    <div className="threshold">
      <div className="threshold__head">
        <label htmlFor="threshold-slider">Detection threshold</label>
        <span className="threshold__value">
          {value.toFixed(2)} · {mode.charAt(0) + mode.slice(1).toLowerCase()}
        </span>
      </div>
      <input
        id="threshold-slider"
        type="range"
        min={0.05}
        max={0.95}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
