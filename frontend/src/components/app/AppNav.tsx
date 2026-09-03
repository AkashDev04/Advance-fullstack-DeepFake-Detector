import { Link } from "react-router-dom";
import "../../styles/landing.css";

export function AppNav() {
  return (
    <nav className="landing__nav">
      <Link to="/" className="wordmark">
        <span className="wordmark__mark" aria-hidden="true" />
        Deepfake Forensics
      </Link>
      <Link to="/" className="btn btn--ghost">Back to overview</Link>
    </nav>
  );
}
