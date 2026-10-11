import { useEffect, useMemo, useRef, useState } from "react";
import { AppNav } from "../components/app/AppNav";
import { UploadZone } from "../components/app/UploadZone";
import { ThresholdControl } from "../components/app/ThresholdControl";
import { VerdictPanel } from "../components/app/VerdictPanel";
import { DecisionBreakdown } from "../components/app/DecisionBreakdown";
import { EvidencePanel } from "../components/app/EvidencePanel";
import { ReportDownload } from "../components/app/ReportDownload";
import { TechnicalDetails } from "../components/app/TechnicalDetails";
import { HistoryList } from "../components/app/HistoryList";
import { QuotaExceeded } from "../components/app/QuotaExceeded";
import { SampleLinks } from "../components/app/SampleLinks";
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

  const [quota, setQuota] = useState<{ scope: "guest" | "user"; limit: number; resetAt: string } | null>(null);

  const [history, setHistory] = useState<AnalysisResult[]>([]);

  const verdictRef = useRef<HTMLDivElement>(null);
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // On narrow screens the verdict stacks below the form — bring it into view when it lands.
  const resultId = result?._id;
  useEffect(() => {
    if (!resultId || window.innerWidth > 900) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    verdictRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [resultId]);

  // Saved history only exists for logged-in users; anonymous visitors just
  // see what they analyzed in this page visit (kept in memory below).
  useEffect(() => {
    if (!isAuthenticated) {
      setHistory([]);
      return;
    }
    fetchHistory(10).then(setHistory).catch(() => {});
  }, [isAuthenticated]);

  // Sequential, not parallel: forensics must never fire once the daily
  // quota is exhausted, and the only reliable way to know that is to see
  // how the main analysis call actually resolved.
  async function handleAnalyze() {
    if (!file) return;
    setLoading(true);
    setError(null);
    setQuota(null);
    setForensics(null);
    setForensicsError(null);

    let analysis: AnalysisResult;
    try {
      analysis = await analyzeImage(file, threshold);
    } catch (err) {
      if (err instanceof ApiRequestError && err.quota) {
        setQuota(err.quota);
      } else {
        setError(err instanceof ApiRequestError ? err.message : "Could not reach the backend. Is it running on the configured port?");
      }
      setLoading(false);
      return;
    }

    setResult(analysis);
    if (isAuthenticated && analysis.saved === false) {
      // We hold a token but the server treated the request as anonymous:
      // the token expired or is invalid. Say so instead of silently not saving.
      logout();
      setError("Your session expired, so this analysis wasn't saved. Log in again to keep your history.");
    } else {
      setHistory((prev) => [analysis, ...prev].slice(0, 10));
    }
    setLoading(false);

    setForensicsLoading(true);
    try {
      setForensics(await runForensics(file));
    } catch (err) {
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
            <button type="button" className="btn btn--primary analyzer__submit" onClick={handleAnalyze} disabled={!file || loading}>
              {loading ? "Analyzing…" : result ? "Run again" : "Run analysis"}
            </button>
            {error && <p className="analyzer__error">{error}</p>}
            <ThresholdControl value={threshold} onChange={setThreshold} />
            <SampleLinks compact={Boolean(file)} />
          </div>

          <div ref={verdictRef} className="analyzer__verdict">
            {quota ? <QuotaExceeded scope={quota.scope} limit={quota.limit} resetAt={quota.resetAt} /> : <VerdictPanel result={result} loading={loading} />}
          </div>
        </div>

        {!quota && result && (
          <>
            <h2 className="analyzer__section-title">Analysis breakdown</h2>
            <div className="analyzer__results">
              <ReportDownload result={result} forensics={forensics} file={file} />
              <DecisionBreakdown result={result} forensics={forensics} forensicsLoading={forensicsLoading} originalUrl={previewUrl} />
              <EvidencePanel forensics={forensics} loading={forensicsLoading} error={forensicsError} />
              <TechnicalDetails result={result} forensics={forensics} />
            </div>
          </>
        )}
        <div id="session-history">
          <HistoryList items={history} signedIn={isAuthenticated} />
        </div>
      </div>
    </div>
  );
}
