import type { AnalysisResult } from "../../types";
import { HistoryChart } from "./HistoryChart";
import "./HistoryList.css";

interface Props {
  items: AnalysisResult[];
}

export function HistoryList({ items }: Props) {
  return (
    <div className="history">
      <HistoryChart items={items} />
      <p className="history__title">Session history</p>
      {items.length === 0 ? (
        <p className="history__empty">Analyses you run will show up here.</p>
      ) : (
        items.map((item) => (
          <div className="history__row" key={item._id}>
            <span className="history__time">{new Date(item.createdAt).toLocaleTimeString()}</span>
            <span className="history__name">{item.filename}</span>
            <span className={`history__verdict history__verdict--${item.verdict.toLowerCase()}`}>
              {item.verdict}
            </span>
            <span className="history__confidence">{(item.confidence * 100).toFixed(0)}%</span>
          </div>
        ))
      )}
    </div>
  );
}
