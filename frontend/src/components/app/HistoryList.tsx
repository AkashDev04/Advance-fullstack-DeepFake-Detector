import { Link } from "react-router-dom";
import type { AnalysisResult } from "../../types";
import { SessionTrends } from "./SessionTrends";
import "./HistoryList.css";

interface Props {
  items: AnalysisResult[];
  signedIn: boolean;
}

const WORD = { REAL: "Authentic", FAKE: "Manipulated", UNCERTAIN: "Uncertain" } as const;

export function HistoryList({ items, signedIn }: Props) {
  return (
    <div className="history">
      <SessionTrends items={items} />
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
        <div className="history__list">
          {items.map((item, i) => {
            const pct = Math.round(item.confidence * 100);
            const v = item.verdict.toLowerCase();
            return (
              <div className="history__row" key={item._id} style={{ "--i": i } as React.CSSProperties}>
                <span className={`history__dot history__dot--${v}`} />
                <span className="history__main">
                  <span className="history__name">{item.filename}</span>
                  <span className="history__time">{new Date(item.createdAt).toLocaleTimeString()}</span>
                </span>
                <span className={`history__verdict history__verdict--${v}`}>{WORD[item.verdict]}</span>
                <span className="history__conf">
                  <i><b style={{ width: `${pct}%` }} className={`history__fill history__fill--${v}`} /></i>
                  <span className="tabular">{pct}%</span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
