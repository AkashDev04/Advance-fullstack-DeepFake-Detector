import { useState } from "react";
import type { ForensicsResult } from "../../types";
import { runForensics, ApiRequestError } from "../../lib/api";
import "./ForensicsPanel.css";

interface Props {
  file: File | null;
}

export function ForensicsPanel({ file }: Props) {
  const [result, setResult] = useState<ForensicsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      setResult(await runForensics(file));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not run forensic signals");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="forensics">
      <div className="forensics__head">
        <p className="forensics__title">SUPPLEMENTARY FORENSIC SIGNALS</p>
        <button type="button" className="btn btn--ghost" onClick={handleRun} disabled={!file || loading}>
          {loading ? "Running…" : "Run ELA / Ghost / DCT"}
        </button>
      </div>

      {error && <p className="forensic-card__disclaimer">{error}</p>}

      {result && (
        <div className="forensics__grid">
          <ForensicCard
            name="ELA"
            img={result.ela.overlay_png_b64}
            elevated={result.ela.elevated}
            disclaimer={result.ela.disclaimer}
          />
          <ForensicCard
            name="JPEG GHOST"
            img={result.jpeg_ghost.overlay_png_b64}
            elevated={result.jpeg_ghost.elevated}
            disclaimer={result.jpeg_ghost.disclaimer}
          />
          <ForensicCard
            name="DCT"
            img={result.dct.overlay_png_b64}
            elevated={result.dct.elevated}
            disclaimer={result.dct.disclaimer}
          />
        </div>
      )}
    </div>
  );
}

function ForensicCard({
  name,
  img,
  elevated,
  disclaimer,
}: {
  name: string;
  img: string;
  elevated: boolean;
  disclaimer: string;
}) {
  return (
    <div className="panel forensic-card">
      <img src={`data:image/png;base64,${img}`} alt={`${name} overlay`} />
      <p className="forensic-card__name">{name}</p>
      <p className={`forensic-card__status forensic-card__status--${elevated ? "elevated" : "normal"}`}>
        {elevated ? "ELEVATED" : "WITHIN NORMAL RANGE"}
      </p>
      <p className="forensic-card__disclaimer">{disclaimer}</p>
    </div>
  );
}
