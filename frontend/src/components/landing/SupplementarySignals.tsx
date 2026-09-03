import "./SupplementarySignals.css";

const SIGNALS = [
  {
    code: "ELA",
    title: "Error Level Analysis",
    body: "Re-compresses the image and maps where the error level jumps — a classic marker of localized editing.",
  },
  {
    code: "JPEG GHOST",
    title: "Double-Compression Check",
    body: "Re-saves the image at a range of qualities to look for regions that don't match the rest of the file's compression history.",
  },
  {
    code: "DCT",
    title: "Frequency Heatmap",
    body: "Maps high-frequency energy across 8×8 blocks, the way JPEG itself does — a lens on texture the eye can't see directly.",
  },
];

export function SupplementarySignals() {
  return (
    <section className="section">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">SUPPLEMENTARY SIGNALS</p>
          <h2 className="section__title">Three classical checks, kept in their lane</h2>
          <p className="section__lede">
            These run alongside the model, not inside it. They're useful context, and every
            one of them says so.
          </p>
        </div>
        <div className="signals__grid">
          {SIGNALS.map((s) => (
            <div className="signal-card panel" key={s.code}>
              <p className="signal-card__name">{s.code}</p>
              <h3 className="signal-card__title">{s.title}</h3>
              <p className="signal-card__body">{s.body}</p>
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
