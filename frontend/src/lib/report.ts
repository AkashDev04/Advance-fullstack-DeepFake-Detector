import type { AnalysisResult, ForensicsResult } from "../types";
import { buildNarrative, buildIndicators } from "./decisionText";
import { confidenceBand } from "./confidence";
import { makeThumbnail } from "./thumbnail";

// A self-contained HTML report (no external assets) that prints cleanly to
// PDF from the browser: light theme on purpose, because browsers omit
// background colors when printing by default and a dark-theme page would
// print as pale text on white.
//
// SECURITY: this file is built from strings we did NOT author — the filename
// and the EXIF camera/software tags come straight from the uploaded image.
// Everything not produced by this file itself goes through escapeHtml(), and
// base64 payloads are restricted to the base64 alphabet, so a crafted image
// can't inject markup or script into a report someone later opens.

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

function safeB64(s: string): string {
  return s.replace(/[^A-Za-z0-9+/=]/g, "");
}

const SUBJECT_IMAGE_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

function evidenceCard(name: string, imgB64: string, elevated: boolean, stats: string, disclaimer: string): string {
  return `<div class="evidence-card">
    <img src="data:image/png;base64,${safeB64(imgB64)}" alt="${escapeHtml(name)} overlay" />
    <div class="name">${escapeHtml(name)} — ${elevated ? "Elevated" : "Normal"}</div>
    <div class="stats">${escapeHtml(stats)}</div>
    <p class="disclaimer">${escapeHtml(disclaimer)}</p>
  </div>`;
}

export function buildReportHtml(
  result: AnalysisResult,
  forensics: ForensicsResult | null,
  subjectImage?: string | null
): string {
  const indicators = buildIndicators(forensics);
  const narrative = buildNarrative(result);
  const shownScore = result.verdict === "FAKE" ? result.fakeScore : result.realScore;
  const verdictLabel = result.verdict === "REAL" ? "Authentic" : result.verdict === "FAKE" ? "Likely Manipulated" : "Uncertain";
  const verdictColor = result.verdict === "REAL" ? "#0a8f62" : result.verdict === "FAKE" ? "#c81e45" : "#b7791f";
  const generatedAt = new Date().toLocaleString();
  const subject = subjectImage && SUBJECT_IMAGE_PATTERN.test(subjectImage) ? subjectImage : null;

  const evidenceSection = forensics
    ? `<div class="section">
      <h2>Supplementary forensic evidence</h2>
      <div class="evidence-grid">
        ${evidenceCard("ELA", forensics.ela.overlay_png_b64, forensics.ela.elevated, `Mean error ${forensics.ela.mean_error.toFixed(2)} · std ${forensics.ela.std_error.toFixed(2)} · max ${forensics.ela.max_error.toFixed(1)}`, forensics.ela.disclaimer)}
        ${evidenceCard("JPEG Ghost", forensics.jpeg_ghost.overlay_png_b64, forensics.jpeg_ghost.elevated, `Ghost score ${forensics.jpeg_ghost.ghost_score.toFixed(2)} · estimated original quality Q${forensics.jpeg_ghost.estimated_quality}`, forensics.jpeg_ghost.disclaimer)}
        ${evidenceCard("DCT frequency", forensics.dct.overlay_png_b64, forensics.dct.elevated, `High-frequency energy ${forensics.dct.high_freq_energy.toFixed(4)}`, forensics.dct.disclaimer)}
      </div>
      <div class="meta-card">
        <strong>Metadata (EXIF)</strong><br />
        EXIF present: ${forensics.metadata.has_exif ? "Yes" : "No"}
        ${forensics.metadata.camera_make || forensics.metadata.camera_model ? ` · Camera: ${escapeHtml(`${forensics.metadata.camera_make ?? ""} ${forensics.metadata.camera_model ?? ""}`.trim())}` : ""}
        ${forensics.metadata.software_tag ? ` · Software tag: ${escapeHtml(forensics.metadata.software_tag)}` : ""}
        <p class="disclaimer">${escapeHtml(forensics.metadata.disclaimer)}</p>
      </div>
      <div class="meta-card">
        <strong>Artifact breakdown (raw pixel statistics)</strong><br />
        Skin/texture variance ${forensics.artifacts.skin_smoothness.toFixed(1)} ·
        Color-channel variance ${forensics.artifacts.color_channel_variance.toFixed(2)} ·
        Edge sharpness ${forensics.artifacts.edge_sharpness.toFixed(1)}
        <p class="disclaimer">${escapeHtml(forensics.artifacts.disclaimer)}</p>
      </div>
    </div>`
    : `<div class="section"><h2>Supplementary forensic evidence</h2><p class="disclaimer">Not run for this analysis.</p></div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Deepfake Forensics Report — ${escapeHtml(result.filename)}</title>
<style>
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: -apple-system, "Inter", "Segoe UI", sans-serif; background: #fff; color: #111827; margin: 0; padding: 40px; max-width: 900px; margin-inline: auto; line-height: 1.55; }
  .header { border-bottom: 2px solid #111827; padding-bottom: 16px; margin-bottom: 24px; }
  .header h1 { font-size: 1.5rem; margin: 0 0 4px; }
  .header .meta { color: #5b6478; font-size: 0.85rem; }
  .subject { max-width: 280px; max-height: 280px; border-radius: 8px; margin-top: 14px; border: 1px solid #d9dde7; }
  .verdict-box { border: 2px solid ${verdictColor}; border-radius: 12px; padding: 22px; text-align: center; margin: 22px 0; }
  .verdict-box .label { font-size: 1.8rem; font-weight: 700; color: ${verdictColor}; }
  .verdict-box .conf { color: #374151; margin-top: 6px; }
  .section { margin: 26px 0; }
  .section h2 { font-size: 1rem; border-bottom: 1px solid #d9dde7; padding-bottom: 6px; }
  .narrative { color: #374151; }
  .indicators { list-style: none; padding: 0; }
  .indicators li { padding: 7px 0; border-bottom: 1px solid #eef0f5; font-size: 0.9rem; }
  .evidence-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .evidence-grid img { width: 100%; border-radius: 6px; }
  .evidence-card, .meta-card { background: #f6f7fb; border: 1px solid #d9dde7; border-radius: 8px; padding: 12px; break-inside: avoid; }
  .meta-card { margin-top: 10px; font-size: 0.85rem; }
  .evidence-card .name { font-weight: 600; margin: 8px 0 2px; font-size: 0.85rem; }
  .stats { font-size: 0.78rem; color: #374151; }
  .disclaimer { color: #5b6478; font-size: 0.76rem; margin: 6px 0 0; }
  .gradcam img { max-width: 380px; border-radius: 8px; }
  table.tech { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
  table.tech td { padding: 6px 0; border-bottom: 1px solid #eef0f5; }
  table.tech td:first-child { color: #5b6478; width: 40%; }
  .footer { margin-top: 32px; border-top: 1px solid #d9dde7; padding-top: 12px; font-size: 0.72rem; color: #6b7280; }
  @media print { body { padding: 0; } .verdict-box, .gradcam { break-inside: avoid; } }
</style>
</head>
<body>
  <div class="header">
    <h1>Deepfake Forensics — Analysis Report</h1>
    <div class="meta">Report ${escapeHtml(result._id)} · Generated ${escapeHtml(generatedAt)} · Subject: ${escapeHtml(result.filename)}</div>
    ${subject ? `<img class="subject" src="${subject}" alt="Analyzed image" />` : ""}
  </div>

  <div class="verdict-box">
    <div class="label">${verdictLabel}</div>
    <div class="conf">Confidence ${(shownScore * 100).toFixed(1)}% (${confidenceBand(shownScore)}) · Risk ${escapeHtml(result.risk)} · Threshold ${result.threshold.toFixed(2)}</div>
  </div>

  <div class="section">
    <h2>Why this verdict</h2>
    <p class="narrative">${escapeHtml(narrative)}</p>
    ${result.gradcamOverlayPngB64 ? `<div class="gradcam"><img src="data:image/png;base64,${safeB64(result.gradcamOverlayPngB64)}" alt="Grad-CAM attention overlay" /><p class="disclaimer">Grad-CAM attention map: warmer regions influenced the model's decision most. It shows where the model looked; it is not independent proof of manipulation.</p></div>` : ""}
    <ul class="indicators">
      ${indicators.map((i) => `<li>${i.elevated ? "⚠" : "✓"} ${escapeHtml(i.text)}</li>`).join("")}
    </ul>
  </div>

  ${evidenceSection}

  <div class="section">
    <h2>Technical details</h2>
    <table class="tech">
      <tr><td>Model architecture</td><td>EfficientNet-B3 (single-sigmoid classifier)</td></tr>
      <tr><td>Model version</td><td>${escapeHtml(result.modelVersion)}</td></tr>
      <tr><td>Input resolution</td><td>224 × 224, ImageNet-normalized</td></tr>
      <tr><td>Detection threshold</td><td>${result.threshold.toFixed(2)}</td></tr>
      <tr><td>Processing time</td><td>${result.inferenceMs.toFixed(1)} ms</td></tr>
      <tr><td>Analyzed at</td><td>${escapeHtml(new Date(result.createdAt).toLocaleString())}</td></tr>
    </table>
  </div>

  <div class="section">
    <h2>Limitations</h2>
    <p class="disclaimer">
      Single image only. The classifier was trained primarily on portrait images; accuracy on
      non-portrait content has not been separately measured. ELA, JPEG Ghost and DCT are
      classical heuristics that have not been independently validated against a labeled dataset,
      and are shown as context, never merged into the model's confidence. This report is one
      input to a human decision, not a verdict of record.
    </p>
  </div>

  <div class="footer">Generated in the browser from this analysis's own returned data — nothing in this report is re-computed or estimated at export time.</div>
</body>
</html>`;
}

export async function downloadReport(
  result: AnalysisResult,
  forensics: ForensicsResult | null,
  file?: File | null
): Promise<void> {
  const subject = file ? await makeThumbnail(file) : null;
  const html = buildReportHtml(result, forensics, subject);
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `deepfake-forensics-report-${result._id}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// A real PDF-generation library (jsPDF, Puppeteer, etc.) would be a new
// dependency for comparatively little gain here — the browser's own
// print-to-PDF is already a real PDF, just one click further. Opens the
// same report in a new tab and triggers print() once it's rendered.
export async function printReportAsPdf(
  result: AnalysisResult,
  forensics: ForensicsResult | null,
  file?: File | null
): Promise<void> {
  const subject = file ? await makeThumbnail(file) : null;
  const html = buildReportHtml(result, forensics, subject);
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    throw new Error("Pop-up blocked — allow pop-ups for this site to print the report as a PDF.");
  }
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.onload = () => printWindow.print();
}
