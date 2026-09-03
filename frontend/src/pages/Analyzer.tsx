import { useEffect, useMemo, useState } from "react";
import { AppNav } from "../components/app/AppNav";
import { UploadZone } from "../components/app/UploadZone";
import { ThresholdControl } from "../components/app/ThresholdControl";
import { VerdictPanel } from "../components/app/VerdictPanel";
import { ForensicsPanel } from "../components/app/ForensicsPanel";
import { HistoryList } from "../components/app/HistoryList";
import { analyzeImage, fetchHistory, ApiRequestError } from "../lib/api";
import type { AnalysisResult } from "../types";
import "./Analyzer.css";

export function Analyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [threshold, setThreshold] = useState(0.5);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    fetchHistory(10)
      .then(setHistory)
      .catch(() => {
        /* history is a convenience, not critical — fail silently */
      });
  }, []);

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
        err instanceof ApiRequestError
          ? err.message
          : "Could not reach the backend. Is it running on the configured port?"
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
            Upload an image to get a verdict, a Grad-CAM attention map, and — on request —
            three supplementary forensic signals.
          </p>
        </div>

        <div className="analyzer__grid">
          <div>
            <UploadZone
              file={file}
              previewUrl={previewUrl}
              onSelect={(f) => {
                setFile(f);
                setResult(null);
                setError(null);
              }}
              onClear={() => {
                setFile(null);
                setResult(null);
              }}
              onError={setError}
            />
            <ThresholdControl value={threshold} onChange={setThreshold} />
            <button
              type="button"
              className="btn btn--primary analyzer__submit"
              onClick={handleAnalyze}
              disabled={!file || loading}
            >
              {loading ? "Analyzing…" : "Run analysis"}
            </button>
            {error && <p className="analyzer__error">{error}</p>}
            <ForensicsPanel file={file} />
          </div>

          <VerdictPanel result={result} loading={loading} />
        </div>

        <HistoryList items={history} />
      </div>
    </div>
  );
}
