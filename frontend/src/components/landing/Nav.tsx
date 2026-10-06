import { Link } from "react-router-dom";
import "../../styles/landing.css";

export function Nav() {
  return (
    <nav className="landing__nav">
      <Link to="/" className="wordmark">
        <span className="wordmark__mark" aria-hidden="true" />
        Deepfake Forensics
      </Link>
      <div className="nav-actions">
        <Link to="/evaluation" className="btn btn--ghost">
          Evaluation dashboard
        </Link>
        <Link to="/app" className="btn btn--primary">
          Launch analyzer
        </Link>
      </div>
    </nav>
  );
}
