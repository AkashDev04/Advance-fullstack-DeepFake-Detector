import "./SampleLinks.css";

// Links only — no images are bundled or hosted here. The classifier is
// trained on frontal portraits, so these point at the kind of input it is
// actually reliable on.
const REAL_URL = "https://www.google.com/search?q=raw+headshot+portrait+photo&udm=2";
const FAKE_URL = "https://www.google.com/search?q=stylegan3+generated+face&udm=2";

export function SampleLinks({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="samples samples--compact">
        Need test portraits?{" "}
        <a href={REAL_URL} target="_blank" rel="noopener noreferrer">Real headshots ↗</a>
        {" · "}
        <a href={FAKE_URL} target="_blank" rel="noopener noreferrer">AI-generated faces ↗</a>
      </p>
    );
  }
  return (
    <div className="samples">
      <p className="samples__title">No portrait handy? Grab test samples</p>
      <div className="samples__row">
        <a className="btn btn--ghost samples__btn samples__btn--real" href={REAL_URL} target="_blank" rel="noopener noreferrer">
          Real headshots ↗
        </a>
        <a className="btn btn--ghost samples__btn samples__btn--fake" href={FAKE_URL} target="_blank" rel="noopener noreferrer">
          AI-generated faces ↗
        </a>
      </div>
      <p className="samples__hint">
        Opens image search in a new tab — save an image, then drop it above. The model is trained on frontal
        portraits, so headshots give the most reliable results. For more generated faces try{" "}
        <a href="https://thispersondoesnotexist.com" target="_blank" rel="noopener noreferrer">thispersondoesnotexist.com</a>.
        Search results can be mislabeled, so treat them as demo inputs, not ground truth.
      </p>
    </div>
  );
}
