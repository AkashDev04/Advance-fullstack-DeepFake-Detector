import "./RadialGauge.css";

interface Props {
  value: number; // 0..1
  size?: number;
  strokeWidth?: number;
  color: string;
  label: string;
}

export function RadialGauge({ value, size = 148, strokeWidth = 10, color, label }: Props) {
  const clamped = Math.min(Math.max(value, 0), 1);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped);

  return (
    <div className="radial-gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle
          className="radial-gauge__track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          className="radial-gauge__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="radial-gauge__center">
        <span className="radial-gauge__value" style={{ color }}>
          {Math.round(clamped * 100)}%
        </span>
        <span className="radial-gauge__label">{label}</span>
      </div>
    </div>
  );
}
