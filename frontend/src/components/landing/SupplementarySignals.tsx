import "./SupplementarySignals.css";

const SIGNALS = [
  {
    code: "ELA",
    title: "Error Level Analysis",
    body: "Re-compresses the image and maps where the error level jumps between regions — a classic marker of localized editing, since edited patches often carry a different compression history than the rest of the frame.",
    markPct: 30,
  },
  {
    code: "JPEG Ghost",
    title: "Double-Compression Check",
    body: "Re-saves the image across a range of quality levels to find the one that best matches the original — then flags regions whose compression doesn't fit that estimate.",
    markPct: 55,
  },
  {
    code: "DCT",
    title: "Frequency Heatmap",
    body: "Maps high-frequency energy across 8×8 pixel blocks, the way JPEG itself encodes an image — a lens on texture and detail the eye can't inspect directly.",
    markPct: 42,
  },
  {
    code: "Metadata",
    title: "EXIF Inspection",
    body: "Checks whether the file still carries camera EXIF data, and whether its software tag matches known AI-generation or heavy-editing tools. Absence alone proves nothing — plenty of genuine photos lose EXIF in transit.",
    markPct: 20,
  },
];

export function SupplementarySignals() {
  return (
    <section className="section">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">Supplementary signals</p>
          <h2 className="section__title">Four classical checks, kept in their lane</h2>
          <p className="section__lede">
            These run alongside the neural model, not inside it. In the analyzer, each one
            renders its own visual evidence and its own honesty disclaimer — never merged
            into a single opaque score.
          </p>
        </div>
        <div className="signals__grid">
          {SIGNALS.map((s) => (
            <div className="signal-card panel" key={s.code}>
              <p className="signal-card__name">{s.code}</p>
              <h3 className="signal-card__title">{s.title}</h3>
              <p className="signal-card__body">{s.body}</p>
              <div className="signal-card__scale" aria-hidden="true">
                <span className="signal-card__scale-track">
                  <span className="signal-card__scale-mark" style={{ left: `${s.markPct}%` }} />
                </span>
              </div>
              <span className="signal-card__scale-label">Illustrative scale — real readings appear in the analyzer</span>
              <p className="signal-card__disclaimer">
                Heuristic signal, not validated against a labeled dataset. Shown for context,
                never merged into the model's confidence score.
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
