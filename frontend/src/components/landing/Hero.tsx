import { Link } from "react-router-dom";
import { ScanPanel } from "./ScanPanel";
import "./Hero.css";

export function Hero() {
  return (
    <section className="hero">
      <div>
        <p className="hero__eyebrow">Media authenticity, explained</p>
        <h1 className="hero__title">See what the model sees.</h1>
        <p className="hero__lede">
          Upload an image and get a verdict you can actually interrogate — a trained neural
          classifier, a Grad-CAM map of what it looked at, and a clearly-labeled set of
          supplementary forensic signals. Built to show its work, not just a score.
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
            <span className="hero__stat-value">~102,800</span>
            <span className="hero__stat-label">TRAINING IMAGES, BALANCED</span>
          </div>
          <div>
            <span className="hero__stat-value">6</span>
            <span className="hero__stat-label">CONTINUAL-LEARNING PHASES</span>
          </div>
          <div>
            <span className="hero__stat-value">3</span>
            <span className="hero__stat-label">SUPPLEMENTARY SIGNALS</span>
          </div>
        </div>
      </div>
      <ScanPanel />
    </section>
  );
}
