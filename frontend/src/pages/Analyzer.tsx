import { useEffect, useMemo, useState } from "react";
import { AppNav } from "../components/app/AppNav";
import { UploadZone } from "../components/app/UploadZone";
import { ThresholdControl } from "../components/app/ThresholdControl";
import { VerdictPanel } from "../components/app/VerdictPanel";
import { DecisionBreakdown } from "../components/app/DecisionBreakdown";
import { EvidencePanel } from "../components/app/EvidencePanel";
import { ReportDownload } from "../components/app/ReportDownload";
import { TechnicalDetails } from "../components/app/TechnicalDetails";
import { HistoryList } from "../components/app/HistoryList";
import { useAuth } from "../context/AuthContext";
import { analyzeImage, runForensics, fetchHistory, ApiRequestError } from "../lib/api";
import type { AnalysisResult, ForensicsResult } from "../types";
import "./Analyzer.css";

export function Analyzer() {
  const { isAuthenticated, logout } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [threshold, setThreshold] = useState(0.5);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [forensics, setForensics] = useState<ForensicsResult | null>(null);
  const [forensicsLoading, setForensicsLoading] = useState(false);
  const [forensicsError, setForensicsError] = useState<string | null>(null);

  const [history, setHistory] = useState<AnalysisResult[]>([]);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Saved history only exists for logged-in users; anonymous visitors just
  // see what they analyzed in this page visit (kept in memory below).
  useEffect(() => {
    if (!isAuthenticated) {
      setHistory([]);
      return;
    }
    fetchHistory(10).then(setHistory).catch(() => {});
  }, [isAuthenticated]);

  // Both the main verdict and the supplementary signals (ELA/Ghost/DCT/
  // Metadata/Artifacts) run together, automatically, from one click of
  // "Run analysis" — no separate button for the signals, but nothing fires
  // just from picking a file either.
  async function handleAnalyze() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setForensicsLoading(true);
    setForensicsError(null);

    const analysisPromise = analyzeImage(file, threshold);
    const forensicsPromise = runForensics(file);

    const [analysisOutcome, forensicsOutcome] = await Promise.allSettled([analysisPromise, forensicsPromise]);

    if (analysisOutcome.status === "fulfilled") {
      const analysis = analysisOutcome.value;
      setResult(analysis);
      if (isAuthenticated && analysis.saved === false) {
        // We hold a token but the server treated the request as anonymous:
        // the token expired or is invalid. Say so instead of silently not saving.
        logout();
        setError("Your session expired, so this analysis wasn't saved. Log in again to keep your history.");
      } else {
        setHistory((prev) => [analysis, ...prev].slice(0, 10));
      }
    } else {
      const err = analysisOutcome.reason;
      setError(err instanceof ApiRequestError ? err.message : "Could not reach the backend. Is it running on the configured port?");
    }
    setLoading(false);

    if (forensicsOutcome.status === "fulfilled") {
      setForensics(forensicsOutcome.value);
    } else {
      const err = forensicsOutcome.reason;
      setForensicsError(err instanceof ApiRequestError ? err.message : "Could not run forensic signals");
    }
    setForensicsLoading(false);
  }

  return (
    <div>
      <AppNav />
      <div className="analyzer">
        <div className="analyzer__intro">
          <h1 className="analyzer__title">Analyzer</h1>
          <p className="analyzer__lede">
            Upload an image, then run the analysis — the verdict, the explanation, and every
            supplementary signal come back together in one pass.
          </p>
        </div>

        <div className="analyzer__grid">
          <div>
            <UploadZone
              file={file}
              previewUrl={previewUrl}
              onSelect={(f) => { setFile(f); setResult(null); setForensics(null); setError(null); }}
              onError={setError}
            />
            <ThresholdControl value={threshold} onChange={setThreshold} />
            <button type="button" className="btn btn--primary analyzer__submit" onClick={handleAnalyze} disabled={!file || loading}>
              {loading ? "Analyzing…" : "Run analysis"}
            </button>
            {error && <p className="analyzer__error">{error}</p>}
          </div>

          <VerdictPanel result={result} loading={loading} />
        </div>

        <ReportDownload result={result} forensics={forensics} file={file} />

        <DecisionBreakdown result={result} forensics={forensics} />
        <EvidencePanel forensics={forensics} loading={forensicsLoading} error={forensicsError} />
        <TechnicalDetails result={result} forensics={forensics} />
        <HistoryList items={history} signedIn={isAuthenticated} />
      </div>
    </div>
  );
}
