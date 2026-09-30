import { PORTRAIT_ACCURACY_LABEL } from "../../config/projectFacts";
import "./Limitations.css";

const ITEMS = [
  { label: "Single images only", text: "Video, batch analysis, and audio deepfakes aren't handled yet — one image at a time." },
  {
    label: "Trained primarily on portraits",
    text: `The classifier was trained on a balanced real/fake portrait dataset, achieving ${PORTRAIT_ACCURACY_LABEL} accuracy on that portrait test set. Accuracy on non-portrait images (landscapes, objects, screenshots) hasn't been separately measured — for the most reliable results, analyze portrait / headshot photos.`,
  },
  {
    label: "A signal, not a verdict of record",
    text: "Treat this as one strong input to a human decision, not a final ruling on authenticity.",
  },
];

export function Limitations() {
  return (
    <section className="section">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">Limitations</p>
          <h2 className="section__title">What this doesn't do — stated plainly, on purpose</h2>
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
