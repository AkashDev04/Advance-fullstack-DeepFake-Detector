import { Link } from "react-router-dom";
import { ScanVisual } from "./ScanVisual";
import { PORTRAIT_ACCURACY_LABEL } from "../../config/projectFacts";
import "./Hero.css";

export function Hero() {
  return (
    <section className="hero">
      <div>
        <p className="hero__eyebrow">Media → Analysis → Evidence → Verdict</p>
        <h1 className="hero__title">
          See <span className="hero__title-accent">why</span>, not just what.
        </h1>
        <p className="hero__lede">
          Most detectors hand you a percentage and ask you to trust it. This one shows the
          attention map, the compression evidence, and the reasoning behind every verdict —
          so you can actually check its work.
        </p>
        <div className="hero__actions">
          <Link to="/app" className="btn btn--primary">
            Launch the analyzer
          </Link>
          <a href="#how-it-works" className="btn btn--ghost">
            See how it works
          </a>
        </div>
        <div className="hero__stats">
          <div>
            <span className="hero__stat-value">{PORTRAIT_ACCURACY_LABEL}</span>
            <span className="hero__stat-label">Accuracy on 307 held-out portrait images</span>
          </div>
          <div>
            <span className="hero__stat-value">~102,800</span>
            <span className="hero__stat-label">Training images, balanced</span>
          </div>
          <div>
            <span className="hero__stat-value">6</span>
            <span className="hero__stat-label">Continual-learning phases</span>
          </div>
          <div>
            <span className="hero__stat-value">4</span>
            <span className="hero__stat-label">Signals feeding every verdict</span>
          </div>
        </div>
      </div>
      <ScanVisual />
    </section>
  );
}
