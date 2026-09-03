import "./Limitations.css";

const ITEMS = [
  {
    label: "SINGLE IMAGES ONLY",
    text: "Video, batch analysis, and audio deepfakes aren't handled yet.",
  },
  {
    label: "NO PUBLISHED ACCURACY",
    text: "Formal precision/recall numbers on a held-out test set aren't published yet — that's an active part of the roadmap, not a claim we're making today.",
  },
  {
    label: "A SIGNAL, NOT A VERDICT OF RECORD",
    text: "Treat this as one strong input to a human decision, not a final ruling on authenticity.",
  },
];

export function Limitations() {
  return (
    <section className="section">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">LIMITATIONS</p>
          <h2 className="section__title">What this doesn't do — on purpose, stated plainly</h2>
        </div>
        <div className="limitations">
          {ITEMS.map((item) => (
            <div className="limitations__row" key={item.label}>
              <span className="limitations__label">{item.label}</span>
              <p className="limitations__text">{item.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
