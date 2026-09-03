import { Link } from "react-router-dom";
import "../../styles/landing.css";

export function Nav() {
  return (
    <nav className="landing__nav">
      <Link to="/" className="wordmark">
        <span className="wordmark__dot" aria-hidden="true" />
        DEEPFAKE FORENSICS
      </Link>
      <Link to="/app" className="btn btn--primary">
        Launch app
      </Link>
    </nav>
  );
}
