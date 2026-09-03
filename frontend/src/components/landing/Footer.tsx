import { Link } from "react-router-dom";
import "./Footer.css";

export function CtaBanner() {
  return (
    <section className="section cta-banner">
      <div className="cta-banner__inner">
        <h2 className="cta-banner__title">Run your first analysis in under a minute.</h2>
        <Link to="/app" className="btn btn--primary">
          Launch the analyzer
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <span className="footer__note">DEEPFAKE FORENSICS — RESEARCH / PORTFOLIO PROJECT</span>
        <span className="footer__note">EFFICIENTNET-B3 · GRAD-CAM · ELA · JPEG GHOST · DCT</span>
      </div>
    </footer>
  );
}
