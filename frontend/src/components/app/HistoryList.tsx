import { Link } from "react-router-dom";
import type { AnalysisResult } from "../../types";
import { HistoryChart } from "./HistoryChart";
import "./HistoryList.css";

interface Props {
  items: AnalysisResult[];
  signedIn: boolean;
}

export function HistoryList({ items, signedIn }: Props) {
  return (
    <div className="history">
      <HistoryChart items={items} />
      <p className="history__title">{signedIn ? "Your saved analyses" : "This visit (not saved)"}</p>
      {!signedIn && (
        <p className="history__hint">
          Analyses without an account aren't stored. <Link to="/login">Log in</Link> to keep a private history.
        </p>
      )}
      {items.length === 0 ? (
        <p className="history__empty">
          {signedIn ? "Analyses you run while logged in are saved here." : "Analyses from this visit will show up here."}
        </p>
      ) : (
        items.map((item) => (
          <div className="history__row" key={item._id}>
            <span className="history__time">{new Date(item.createdAt).toLocaleTimeString()}</span>
            <span className="history__name">{item.filename}</span>
            <span className={`history__verdict history__verdict--${item.verdict.toLowerCase()}`}>{item.verdict}</span>
            <span className="history__confidence">{(item.confidence * 100).toFixed(0)}%</span>
          </div>
        ))
      )}
    </div>
  );
}
