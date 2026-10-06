import type { AnalysisResult, ForensicsResult, ApiErrorShape, EvaluationReport, AdminOverview, AdminUser } from "../types";
import { authHeaders } from "./authToken";

export class ApiRequestError extends Error {
  /** Present only for 429 quota responses — see backend/src/lib/quota.ts. */
  quota?: { code: "QUOTA_EXCEEDED"; scope: "guest" | "user"; limit: number; resetAt: string };

  constructor(public status: number, message: string, quota?: ApiRequestError["quota"]) {
    super(message);
    this.quota = quota;
  }
}

async function parseErrorOrThrow(res: Response): Promise<never> {
  let message = `Request failed with status ${res.status}`;
  let quota: ApiRequestError["quota"];
  try {
    const body = (await res.json()) as ApiErrorShape & Partial<NonNullable<ApiRequestError["quota"]>>;
    if (body.error) message = body.error;
    if (body.code === "QUOTA_EXCEEDED") {
      quota = { code: "QUOTA_EXCEEDED", scope: body.scope!, limit: body.limit!, resetAt: body.resetAt! };
    }
  } catch {
    // response wasn't JSON — keep the default message
  }
  throw new ApiRequestError(res.status, message, quota);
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

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const res = await fetch("/api/admin/overview", { headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as AdminOverview;
}

export async function fetchAdminUsers(search = ""): Promise<AdminUser[]> {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  const res = await fetch(`/api/admin/users${params.toString() ? `?${params}` : ""}`, { headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  const body = (await res.json()) as { items: AdminUser[] };
  return body.items;
}

export async function updateAdminUserQuota(
  userId: string,
  quota: { quotaLimit?: number | null; quotaUnlimited?: boolean }
): Promise<AdminUser> {
  const res = await fetch(`/api/admin/users/${userId}/quota`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(quota),
  });
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as AdminUser;
}

export async function resetAdminUserQuota(userId: string): Promise<AdminUser> {
  const res = await fetch(`/api/admin/users/${userId}/reset-quota`, { method: "POST", headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as AdminUser;
}

export async function updateAdminUserStatus(userId: string, disabled: boolean): Promise<AdminUser> {
  const res = await fetch(`/api/admin/users/${userId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ disabled }),
  });
  if (!res.ok) return parseErrorOrThrow(res);
  return (await res.json()) as AdminUser;
}

export async function deleteAdminUserHistory(userId: string): Promise<number> {
  const res = await fetch(`/api/admin/users/${userId}/history`, { method: "DELETE", headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
  const body = (await res.json()) as { deletedCount: number };
  return body.deletedCount;
}

export async function deleteAdminAnalysis(analysisId: string): Promise<void> {
  const res = await fetch(`/api/admin/analyses/${analysisId}`, { method: "DELETE", headers: authHeaders() });
  if (!res.ok) return parseErrorOrThrow(res);
}
