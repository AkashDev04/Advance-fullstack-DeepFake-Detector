import { useState } from "react";
import type { AnalysisResult, ForensicsResult } from "../../types";
import { downloadReport } from "../../lib/report";
import "./ReportDownload.css";

interface Props {
  result: AnalysisResult | null;
  forensics: ForensicsResult | null;
  file: File | null;
}

export function ReportDownload({ result, forensics, file }: Props) {
  const [busy, setBusy] = useState(false);
  if (!result) return null;

  async function handleDownload() {
    if (!result) return;
    setBusy(true);
    try {
      await downloadReport(result, forensics, file);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="report-download">
      <button type="button" className="btn btn--ghost" onClick={handleDownload} disabled={busy}>
        {busy ? "Preparing report…" : "Download forensic report"}
      </button>
      <span className="report-download__hint">
        {forensics
          ? "Includes the verdict, Grad-CAM, all supplementary evidence and its disclaimers. Open the file and use Print → Save as PDF."
          : "Supplementary evidence isn't available for this analysis, so the report will say it wasn't run."}
      </span>
    </div>
  );
}
