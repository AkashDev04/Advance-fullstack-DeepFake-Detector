import "./HowItWorks.css";

const STEPS = [
  {
    n: "01",
    title: "Upload",
    body: "A single image, up to 15MB. JPG, PNG, WEBP, or BMP.",
  },
  {
    n: "02",
    title: "Neural verdict",
    body: "An EfficientNet-B3 classifier, trained across six continual-learning phases, scores real vs. fake with a risk band relative to your chosen sensitivity.",
  },
  {
    n: "03",
    title: "Explain the verdict",
    body: "Grad-CAM shows which regions drove the model's decision, alongside clearly-labeled classical forensic signals for extra context.",
  },
];

export function HowItWorks() {
  return (
    <section className="section" id="how-it-works">
      <div className="section__inner">
        <div className="section__head">
          <p className="section__kicker">HOW IT WORKS</p>
          <h2 className="section__title">Three stages, each one visible</h2>
          <p className="section__lede">
            Nothing happens off-screen. Every stage of the pipeline is something you can see
            the output of, not just the result at the end.
          </p>
        </div>
        <div className="pipeline">
          {STEPS.map((step) => (
            <div className="pipeline__step" key={step.n}>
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
