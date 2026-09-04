import type { ForensicsResult } from "../../types";
import "./EvidencePanel.css";

interface Props {
  forensics: ForensicsResult | null;
  loading: boolean;
  error: string | null;
}

// Display scale (not a claim): each meter's max is 2x the same elevation
// threshold the ml-service uses internally (see ml-service/app/forensics.py),
// with a marker at the threshold itself. The number and the elevated/normal
// flag are both real values returned by the API — only the bar's visual
// range is a frontend rendering choice.
const SCALES = {
  ela: { max: 24, threshold: 12 },
  ghost: { max: 16, threshold: 8 },
  dct: { max: 0.5, threshold: 0.25 },
};

function Meter({ label, value, max, threshold, unit = "" }: { label: string; value: number; max: number; threshold: number; unit?: string }) {
  const pct = Math.min(100, (value / max) * 100);
  const thresholdPct = Math.min(100, (threshold / max) * 100);
  return (
    <div className="evidence-meter">
      <div className="evidence-meter__head">
        <span>{label}</span>
        <span>{value.toFixed(2)}{unit}</span>
      </div>
      <div className="evidence-meter__track">
        <div className="evidence-meter__fill" style={{ width: `${pct}%` }} />
        <div className="evidence-meter__threshold" style={{ left: `${thresholdPct}%` }} />
      </div>
    </div>
  );
}

export function EvidencePanel({ forensics, loading, error }: Props) {
  return (
    <div className="evidence">
      <div className="evidence__head">
        <p className="evidence__title">Supplementary forensic evidence</p>
        {loading && <span className="evidence__loading">Running ELA / Ghost / DCT / metadata…</span>}
      </div>

      {error && <p className="evidence__error">{error}</p>}

      {forensics && (
        <div className="evidence__grid">
          <div className="panel evidence-card">
            <img src={`data:image/png;base64,${forensics.ela.overlay_png_b64}`} alt="ELA overlay" />
            <div className="evidence-card__head">
              <p className="evidence-card__name">ELA</p>
              <span className={`evidence-card__status evidence-card__status--${forensics.ela.elevated ? "elevated" : "normal"}`}>
                {forensics.ela.elevated ? "Elevated" : "Normal"}
              </span>
            </div>
            <Meter label="Mean error" value={forensics.ela.mean_error} max={SCALES.ela.max} threshold={SCALES.ela.threshold} />
            <p className="evidence-card__disclaimer">{forensics.ela.disclaimer}</p>
          </div>

          <div className="panel evidence-card">
            <img src={`data:image/png;base64,${forensics.jpeg_ghost.overlay_png_b64}`} alt="JPEG Ghost overlay" />
            <div className="evidence-card__head">
              <p className="evidence-card__name">JPEG Ghost</p>
              <span className={`evidence-card__status evidence-card__status--${forensics.jpeg_ghost.elevated ? "elevated" : "normal"}`}>
                {forensics.jpeg_ghost.elevated ? "Elevated" : "Normal"}
              </span>
            </div>
            <Meter label="Ghost score" value={forensics.jpeg_ghost.ghost_score} max={SCALES.ghost.max} threshold={SCALES.ghost.threshold} />
            <p className="evidence-card__disclaimer">
              Estimated original quality: Q{forensics.jpeg_ghost.estimated_quality}. {forensics.jpeg_ghost.disclaimer}
            </p>
          </div>

          <div className="panel evidence-card">
            <img src={`data:image/png;base64,${forensics.dct.overlay_png_b64}`} alt="DCT frequency overlay" />
            <div className="evidence-card__head">
              <p className="evidence-card__name">DCT</p>
              <span className={`evidence-card__status evidence-card__status--${forensics.dct.elevated ? "elevated" : "normal"}`}>
                {forensics.dct.elevated ? "Elevated" : "Normal"}
              </span>
            </div>
            <Meter label="High-freq energy" value={forensics.dct.high_freq_energy} max={SCALES.dct.max} threshold={SCALES.dct.threshold} />
            <p className="evidence-card__disclaimer">{forensics.dct.disclaimer}</p>
          </div>

          <div className="panel evidence-card">
            <div className="evidence-card__head">
              <p className="evidence-card__name">Metadata</p>
              <span className={`evidence-card__status evidence-card__status--${forensics.metadata.likely_ai_or_edited_signature ? "elevated" : "normal"}`}>
                {forensics.metadata.has_exif ? (forensics.metadata.likely_ai_or_edited_signature ? "Flagged" : "Present") : "Absent"}
              </span>
            </div>
            <div className="evidence-card__meta-list">
              <div><span>EXIF present</span><span>{forensics.metadata.has_exif ? "Yes" : "No"}</span></div>
              <div><span>Camera</span><span>{forensics.metadata.camera_make || forensics.metadata.camera_model ? `${forensics.metadata.camera_make ?? ""} ${forensics.metadata.camera_model ?? ""}`.trim() : "—"}</span></div>
              <div><span>Software tag</span><span>{forensics.metadata.software_tag ?? "—"}</span></div>
            </div>
            <p className="evidence-card__disclaimer">{forensics.metadata.disclaimer}</p>
          </div>

          <div className="panel evidence-card">
            <div className="evidence-card__head">
              <p className="evidence-card__name">Artifact breakdown</p>
            </div>
            <div className="evidence-card__meta-list">
              <div><span>Skin/texture variance</span><span>{forensics.artifacts.skin_smoothness.toFixed(1)}</span></div>
              <div><span>Color channel variance</span><span>{forensics.artifacts.color_channel_variance.toFixed(2)}</span></div>
              <div><span>Edge sharpness</span><span>{forensics.artifacts.edge_sharpness.toFixed(1)}</span></div>
            </div>
            <p className="evidence-card__disclaimer">{forensics.artifacts.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}
