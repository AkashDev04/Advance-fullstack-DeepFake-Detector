import { Link } from "react-router-dom";
import { AppNav } from "../components/app/AppNav";
import { LogoMark } from "../components/common/LogoMark";
import "./NotFound.css";

export function NotFound() {
  return (
    <div>
      <AppNav />
      <main className="notfound">
        <LogoMark size={96} animated />
        <h1>Nothing to analyze here</h1>
        <p>That page doesn't exist. The analyzer and the evaluation report are one click away.</p>
        <div className="notfound__actions">
          <Link to="/app" className="btn btn--primary">Open the analyzer</Link>
          <Link to="/" className="btn btn--ghost">Back to overview</Link>
        </div>
      </main>
    </div>
  );
}
