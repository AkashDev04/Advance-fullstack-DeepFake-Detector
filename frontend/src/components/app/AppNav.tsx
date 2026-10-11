import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { LogoMark } from "../common/LogoMark";
import "../../styles/landing.css";

export function AppNav() {
  const { isAuthenticated, logout } = useAuth();

  return (
    <nav className="landing__nav">
      <Link to="/" className="wordmark">
        <LogoMark size={30} />
        Deepfake Forensics
      </Link>
      <div className="nav-actions">
        <Link to="/evaluation" className="btn btn--ghost">Evaluation</Link>
        {isAuthenticated && <Link to="/admin" className="btn btn--ghost">Admin</Link>}
        {isAuthenticated ? (
          <button type="button" className="btn btn--ghost" onClick={logout}>Log out</button>
        ) : (
          <Link to="/login" className="btn btn--ghost">Log in</Link>
        )}
        <Link to="/" className="btn btn--ghost">Back to overview</Link>
      </div>
    </nav>
  );
}
