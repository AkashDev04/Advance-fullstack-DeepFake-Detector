import "./HowItWorks.css";

const STEPS = [
  {
    n: "1",
    title: "Upload",
    body: "A single image, up to 15MB. JPG, PNG, WEBP, or BMP — dragged in or picked from disk.",
  },
  {
    n: "2",
    title: "Neural verdict",
    body: "An EfficientNet-B3 classifier, trained across six continual-learning phases on a balanced ~102,800-image set, scores real vs. fake with a risk band relative to your chosen sensitivity.",
  },
  {
    n: "3",
    title: "Evidence, not just an answer",
    body: "Grad-CAM shows which regions drove the decision. Three classical forensic checks add context alongside it — each one labeled honestly as a heuristic, not proof.",
  },
];

export function HowItWorks() {
  return (
    <section className="section" id="how-it-works">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">How it works</p>
          <h2 className="section__title">Three stages, each one visible</h2>
          <p className="section__lede">
            Nothing happens off-screen. Every stage of the pipeline produces something you can
            look at, not just a result at the end.
          </p>
        </div>
        <div className="pipeline">
          {STEPS.map((step) => (
            <div className="pipeline__step" key={step.n} style={{ "--i": Number(step.n) - 1 } as React.CSSProperties}>
              <span className="pipeline__number">{step.n}</span>
              <h3 className="pipeline__title">{step.title}</h3>
              <p className="pipeline__body">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
