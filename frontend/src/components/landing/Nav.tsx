import { Link } from "react-router-dom";
import { LogoMark } from "../common/LogoMark";
import "../../styles/landing.css";

export function Nav() {
  return (
    <nav className="landing__nav">
      <Link to="/" className="wordmark">
        <LogoMark size={30} />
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
