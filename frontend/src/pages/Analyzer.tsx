import { useEffect, useMemo, useState } from "react";
import { AppNav } from "../components/app/AppNav";
import { UploadZone } from "../components/app/UploadZone";
import { ThresholdControl } from "../components/app/ThresholdControl";
import { VerdictPanel } from "../components/app/VerdictPanel";
import { DecisionBreakdown } from "../components/app/DecisionBreakdown";
import { EvidencePanel } from "../components/app/EvidencePanel";
import { HistoryList } from "../components/app/HistoryList";
import { analyzeImage, runForensics, fetchHistory, ApiRequestError } from "../lib/api";
import type { AnalysisResult, ForensicsResult } from "../types";
import "./Analyzer.css";

export function Analyzer() {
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

  useEffect(() => {
    fetchHistory(10).then(setHistory).catch(() => {});
  }, []);

  // Supplementary signals don't depend on the threshold slider, so they run
  // automatically the moment an image is selected or replaced — no button.
  useEffect(() => {
    if (!file) {
      setForensics(null);
      return;
    }
    let cancelled = false;
    setForensicsLoading(true);
    setForensicsError(null);
    runForensics(file)
      .then((r) => { if (!cancelled) setForensics(r); })
      .catch((err) => {
        if (!cancelled) setForensicsError(err instanceof ApiRequestError ? err.message : "Could not run forensic signals");
      })
      .finally(() => { if (!cancelled) setForensicsLoading(false); });
    return () => { cancelled = true; };
  }, [file]);

  async function handleAnalyze() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const analysis = await analyzeImage(file, threshold);
      setResult(analysis);
      setHistory((prev) => [analysis, ...prev].slice(0, 10));
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : "Could not reach the backend. Is it running on the configured port?"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <AppNav />
      <div className="analyzer">
        <div className="analyzer__intro">
          <h1 className="analyzer__title">Analyzer</h1>
          <p className="analyzer__lede">
            Upload an image for a verdict, a plain-language explanation of why the model
            reached it, and the supplementary forensic signals it ran automatically.
          </p>
        </div>

        <div className="analyzer__grid">
          <div>
            <UploadZone
              file={file}
              previewUrl={previewUrl}
              onSelect={(f) => { setFile(f); setResult(null); setError(null); }}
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

        <DecisionBreakdown result={result} forensics={forensics} />
        <EvidencePanel forensics={forensics} loading={forensicsLoading} error={forensicsError} />
        <HistoryList items={history} />
      </div>
    </div>
  );
}
