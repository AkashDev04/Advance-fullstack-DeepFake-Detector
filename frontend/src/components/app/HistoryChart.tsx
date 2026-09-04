import type { AnalysisResult } from "../../types";
import "./HistoryChart.css";

interface Props {
  items: AnalysisResult[];
}

function barClass(v: AnalysisResult["verdict"]) {
  if (v === "REAL") return "real";
  if (v === "FAKE") return "fake";
  return "uncertain";
}

// Oldest-to-newest, left-to-right — a quick visual read of confidence trend
// across the session, not just a list. Plain SVG-free CSS bars, no charting
// library needed for something this simple.
export function HistoryChart({ items }: Props) {
  if (items.length < 2) return null;
  const ordered = [...items].reverse();

  return (
    <div className="history-chart">
      <p className="history-chart__title">Session confidence trend</p>
      <div className="history-chart__bars">
        {ordered.map((item) => (
          <div className="history-chart__bar-wrap" key={item._id}>
            <div
              className={`history-chart__bar history-chart__bar--${barClass(item.verdict)}`}
              style={{ height: `${Math.max(6, item.confidence * 100)}%` }}
              title={`${item.verdict} · ${(item.confidence * 100).toFixed(0)}%`}
            />
            <span className="history-chart__label">{(item.confidence * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
