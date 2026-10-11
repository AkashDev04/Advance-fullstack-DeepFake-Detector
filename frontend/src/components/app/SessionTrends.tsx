import type { AnalysisResult } from "../../types";
import "./SessionTrends.css";

interface Props {
  items: AnalysisResult[]; // newest first
}

const W = 320, H = 130, PAD = 16;
const COLOR = { REAL: "var(--verdict-real)", FAKE: "var(--verdict-fake)", UNCERTAIN: "var(--verdict-amber)" } as const;

// Confidence over time as a line (not bars), plus the numbers that matter at a
// glance. Everything is computed from the saved results — no demo data.
export function SessionTrends({ items }: Props) {
  if (items.length === 0) return null;
  const ordered = [...items].reverse();
  const n = ordered.length;
  const avgConf = ordered.reduce((s, i) => s + i.confidence, 0) / n;
  const avgMs = ordered.reduce((s, i) => s + i.inferenceMs, 0) / n;
  const counts = { REAL: 0, FAKE: 0, UNCERTAIN: 0 };
  ordered.forEach((i) => { counts[i.verdict] += 1; });
  const last = ordered[n - 1];

  const pts = ordered.map((it, i) => {
    const conf = Math.min(1, Math.max(0.5, it.confidence));
    return { x: n === 1 ? W / 2 : PAD + (i * (W - PAD * 2)) / (n - 1), y: PAD + (1 - (conf - 0.5) / 0.5) * (H - PAD * 2), it };
  });
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[n - 1].x.toFixed(1)} ${H - PAD} L${pts[0].x.toFixed(1)} ${H - PAD} Z`;

  return (
    <div className="trends panel">
      <div className="trends__chart">
        <p className="trends__title">Session trends <span>confidence per analysis, oldest → newest</span></p>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Confidence across ${n} analyses`}>
          <defs>
            <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4fd1ff" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#4fd1ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((g) => (
            <line key={g} x1={PAD} x2={W - PAD} y1={PAD + g * (H - PAD * 2)} y2={PAD + g * (H - PAD * 2)} className="trends__grid" />
          ))}
          <text x={2} y={PAD + 3} className="trends__axis">100</text>
          <text x={4} y={H - PAD + 3} className="trends__axis">50</text>
          {n > 1 && <path d={area} fill="url(#trend-fill)" className="trends__area" />}
          {n > 1 && <path d={line} pathLength={1} className="trends__line" />}
          {pts.map((p, i) => (
            <circle key={p.it._id} cx={p.x} cy={p.y} r={5} fill={COLOR[p.it.verdict]} className="trends__dot" style={{ animationDelay: `${i * 70 + 300}ms` }}>
              <title>{`${p.it.filename} — ${p.it.verdict} ${(p.it.confidence * 100).toFixed(0)}%`}</title>
            </circle>
          ))}
        </svg>
      </div>

      <div className="trends__stats">
        <div className="trends__stat"><b className="tabular">{n}</b><span>{n === 1 ? "analysis" : "analyses"}</span></div>
        <div className="trends__stat"><b className="tabular">{(avgConf * 100).toFixed(0)}%</b><span>avg confidence</span></div>
        <div className="trends__stat"><b className="tabular">{avgMs.toFixed(0)}<small> ms</small></b><span>avg inference</span></div>
        <div className="trends__split" aria-label="Verdict split">
          <div className="trends__bar">
            {(["REAL", "FAKE", "UNCERTAIN"] as const).map((k) => counts[k] > 0 && <i key={k} style={{ flexGrow: counts[k], background: COLOR[k] }} />)}
          </div>
          <p>
            <span style={{ color: COLOR.REAL }}>{counts.REAL} authentic</span> · <span style={{ color: COLOR.FAKE }}>{counts.FAKE} manipulated</span>
            {counts.UNCERTAIN > 0 && <> · <span style={{ color: COLOR.UNCERTAIN }}>{counts.UNCERTAIN} uncertain</span></>}
          </p>
          <p className="trends__last">Latest: {last.verdict === "REAL" ? "Authentic" : last.verdict === "FAKE" ? "Manipulated" : "Uncertain"} · {(last.confidence * 100).toFixed(0)}%</p>
        </div>
      </div>
    </div>
  );
}
