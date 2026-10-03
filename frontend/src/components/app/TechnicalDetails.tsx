import type { AnalysisResult, ForensicsResult } from "../../types";
import "./TechnicalDetails.css";

interface Props {
  result: AnalysisResult | null;
  forensics: ForensicsResult | null;
}

export function TechnicalDetails({ result, forensics }: Props) {
  if (!result) return null;

  return (
    <div className="panel tech-details">
      <p className="tech-details__heading">Technical details</p>
      <div className="tech-details__grid">
        <div className="tech-details__item">Model architecture<strong>EfficientNet-B3</strong></div>
        <div className="tech-details__item">Model version<strong>{result.modelVersion}</strong></div>
        <div className="tech-details__item">Output type<strong>Single-sigmoid classifier</strong></div>
        <div className="tech-details__item">Input resolution<strong>224 × 224, ImageNet-normalized</strong></div>
        <div className="tech-details__item">Detection threshold<strong>{result.threshold.toFixed(2)}</strong></div>
        <div className="tech-details__item">Processing time<strong>{result.inferenceMs.toFixed(1)} ms</strong></div>
        <div className="tech-details__item">Analyzed at<strong>{new Date(result.createdAt).toLocaleString()}</strong></div>
        {forensics && (
          <>
            <div className="tech-details__item">ELA mean / max / std error<strong>{forensics.ela.mean_error.toFixed(2)} / {forensics.ela.max_error.toFixed(2)} / {forensics.ela.std_error.toFixed(2)}</strong></div>
            <div className="tech-details__item">JPEG Ghost score / est. quality<strong>{forensics.jpeg_ghost.ghost_score.toFixed(2)} / Q{forensics.jpeg_ghost.estimated_quality}</strong></div>
            <div className="tech-details__item">DCT high-frequency energy<strong>{forensics.dct.high_freq_energy.toFixed(4)}</strong></div>
            <div className="tech-details__item">EXIF present<strong>{forensics.metadata.has_exif ? "Yes" : "No"}</strong></div>
          </>
        )}
      </div>
    </div>
  );
}
