import "./TechStrip.css";

const STACK = [
  "React + TypeScript",
  "Node.js + Express",
  "MongoDB",
  "Python + FastAPI",
  "PyTorch · EfficientNet-B3",
  "Grad-CAM",
  "Docker",
];

export function TechStrip() {
  return (
    <section className="section">
      <div className="section__inner">
        <div className="section__head" style={{ marginBottom: 28 }}>
          <p className="section__kicker">UNDER THE HOOD</p>
          <h2 className="section__title">Three services, one clear job each</h2>
          <p className="section__lede">
            A React client, a Node API that owns auth and persistence, and a Python service
            that owns inference — nothing shared that doesn't need to be.
          </p>
        </div>
        <div className="tech-strip">
          {STACK.map((t) => (
            <span className="tech-strip__item" key={t}>
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
