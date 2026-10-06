import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./QuotaExceeded.css";

interface Props {
  scope: "guest" | "user";
  limit: number;
  resetAt: string;
}

function useCountdown(resetAt: string) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    const tick = () => {
      const ms = Math.max(0, new Date(resetAt).getTime() - Date.now());
      const h = Math.floor(ms / 3_600_000);
      const m = Math.floor((ms % 3_600_000) / 60_000);
      setLabel(`${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`);
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [resetAt]);
  return label;
}

export function QuotaExceeded({ scope, limit, resetAt }: Props) {
  const countdown = useCountdown(resetAt);

  if (scope === "guest") {
    return (
      <div className="panel quota-card">
        <h3 className="quota-card__title">You've used today's {limit} free analyses.</h3>
        <p style={{ color: "var(--text-secondary)", marginBottom: 20 }}>Create a free account to get:</p>
        <ul className="quota-card__perks">
          <li>10 analyses/day</li>
          <li>Analysis history</li>
          <li>Detailed forensic report</li>
          <li>Grad-CAM visualization</li>
        </ul>
        <div className="quota-card__actions">
          <Link to="/login" className="btn btn--primary">Create Free Account</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="panel quota-card">
      <h3 className="quota-card__title">You've used all {limit} free analyses for today.</h3>
      <p style={{ color: "var(--text-secondary)", marginBottom: 6 }}>Your quota resets in:</p>
      <div className="quota-card__countdown">{countdown}</div>
      <div className="quota-card__actions">
        <a href="#session-history" className="btn btn--ghost">View History</a>
        <span className="btn btn--ghost" aria-disabled="true" style={{ opacity: 0.6, cursor: "default" }}>
          Come Back Tomorrow
        </span>
      </div>
    </div>
  );
}
