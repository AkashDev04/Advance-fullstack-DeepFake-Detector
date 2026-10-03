import type { AnalysisResult, ForensicsResult, ApiErrorShape, EvaluationReport } from "../types";
import { authHeaders } from "./authToken";

export class ApiRequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function parseErrorOrThrow(res: Response): Promise<never> {
  let message = `Request failed with status ${res.status}`;
  try {
    const body = (await res.json()) as ApiErrorShape;
    if (body.error) message = body.error;
  } catch {
    // response wasn't JSON — keep the default message
  }
  throw new ApiRequestError(res.status, message);
}

export async function analyzeImage(file: File, threshold: number): Promise<AnalysisResult> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/analyses?threshold=${threshold}`, { method: "POST", body: form, headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as AnalysisResult;
}

export async function runForensics(file: File): Promise<ForensicsResult> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/forensics", { method: "POST", body: form, headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as ForensicsResult;
}

export async function fetchHistory(limit = 10): Promise<AnalysisResult[]> {
  const res = await fetch(`/api/analyses?limit=${limit}`, { headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  const body = (await res.json()) as { items: AnalysisResult[] };
  return body.items;
}

export async function fetchEvaluation(): Promise<EvaluationReport> {
  const res = await fetch("/api/evaluation");
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as EvaluationReport;
}
