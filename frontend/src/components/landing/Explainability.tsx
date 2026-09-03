import "./Explainability.css";

export function Explainability() {
  return (
    <section className="section">
      <div className="section__inner explain">
        <div>
          <p className="section__kicker">EXPLAINABILITY</p>
          <h2 className="section__title">Grad-CAM shows its attention, not a black box</h2>
          <p className="section__lede">
            Every prediction comes with a heatmap of the regions that most influenced it.
            It's a window into the model's attention — not proof of manipulation on its own.
          </p>
          <ul className="explain__list">
            <li>
              <strong>Region-level attention</strong>
              Computed from the last convolutional block, resized back onto your original
              image.
            </li>
            <li>
              <strong>Read alongside the verdict</strong>
              Attention on a face doesn't mean fake — it means that's where the model looked.
              Context still matters.
            </li>
            <li>
              <strong>Honest about its limits</strong>
              Grad-CAM explains the model's reasoning. It doesn't independently verify the
              image is authentic or manipulated.
            </li>
          </ul>
        </div>
        <div className="explain__visual" role="img" aria-label="Illustration of a Grad-CAM attention overlay">
          <div className="explain__visual-grid" aria-hidden="true" />
          <span className="explain__visual-label">GRAD-CAM · LAST CONV BLOCK</span>
        </div>
      </div>
    </section>
  );
}
