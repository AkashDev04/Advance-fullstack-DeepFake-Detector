import { useState } from "react";
import type { AnalysisResult, ForensicsResult } from "../../types";
import { downloadReport, printReportAsPdf } from "../../lib/report";
import { useAuth } from "../../context/AuthContext";
import "./ReportDownload.css";

interface Props {
  result: AnalysisResult | null;
  forensics: ForensicsResult | null;
  file: File | null;
}

// Report download is a login-gated perk, same reasoning as the usage
// limit: it's free to generate (pure client-side), but gating it gives
// logged-in users something tangible beyond "more analyses" and keeps
// the feature list legible. This is a UX gate, not a security boundary —
// the data is already in the browser either way, nothing server-side
// enforces it.
export function ReportDownload({ result, forensics, file }: Props) {
  const { isAuthenticated } = useAuth();
  const [busy, setBusy] = useState<"html" | "pdf" | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  if (!result) return null;

  if (!isAuthenticated) {
    return (
      <div className="report-download report-download--locked">
        <span className="report-download__hint">Log in to download the forensic report (HTML or PDF).</span>
      </div>
    );
  }

  async function handleDownloadHtml() {
    if (!result) return;
    setBusy("html");
    try {
      await downloadReport(result, forensics, file);
    } finally {
      setBusy(null);
    }
  }

  async function handleDownloadPdf() {
    if (!result) return;
    setBusy("pdf");
    setPdfError(null);
    try {
      await printReportAsPdf(result, forensics, file);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not open the print dialog.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="report-download">
      <div className="report-download__actions">
        <button type="button" className="btn btn--ghost" onClick={handleDownloadHtml} disabled={busy !== null}>
          {busy === "html" ? "Preparing…" : "Download report (HTML)"}
        </button>
        <button type="button" className="btn btn--ghost" onClick={handleDownloadPdf} disabled={busy !== null}>
          {busy === "pdf" ? "Opening print dialog…" : "Download as PDF"}
        </button>
      </div>
      {pdfError && <span className="report-download__hint">{pdfError}</span>}
      <span className="report-download__hint">
        {forensics
          ? "Includes the verdict, Grad-CAM, all supplementary evidence and its disclaimers. PDF opens your browser's print dialog — choose \"Save as PDF\" as the destination."
          : "Supplementary evidence isn't available for this analysis, so the report will say it wasn't run."}
      </span>
    </div>
  );
}
