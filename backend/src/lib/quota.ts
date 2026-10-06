import { UsageCounter } from "../models/UsageCounter.js";
import { ApiError } from "../middleware/errorHandler.js";
import type { AuthedRequest } from "../middleware/auth.js";

// Free-tier cost control: every analysis is a real ML inference call.
// 3/day for anonymous (by IP), 10/day for logged-in accounts. Resets at
// UTC midnight. Keyed by IP for anonymous — requires `app.set("trust
// proxy", ...)` in index.ts to see the real client IP behind nginx/Docker.
export const GUEST_DAILY_LIMIT = 3;
export const USER_DAILY_LIMIT = 10;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
}

function nextResetUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
}

function quotaKey(req: AuthedRequest): { key: string; limit: number; scope: "guest" | "user"; unlimited: boolean } {
  if (req.userId) {
    return {
      key: `user:${req.userId}`,
      limit: req.user?.quotaLimit ?? USER_DAILY_LIMIT,
      scope: "user",
      unlimited: Boolean(req.user?.quotaUnlimited),
    };
  }
  return { key: `ip:${req.ip}`, limit: GUEST_DAILY_LIMIT, scope: "guest", unlimited: false };
}

function quotaExceededError(scope: "guest" | "user", limit: number): ApiError {
  const resetAt = nextResetUtc().toISOString();
  const err = new ApiError(
    429,
    scope === "guest" ? `You've used today's ${limit} free analyses.` : `You've used all ${limit} free analyses for today.`
  );
  err.details = { code: "QUOTA_EXCEEDED", scope, limit, resetAt };
  return err;
}

/** Read-only check — used by routes (like /forensics) that shouldn't run
 * at all once quota is exhausted, but don't themselves count against it. */
export async function assertQuotaNotExceeded(req: AuthedRequest): Promise<void> {
  const { key, limit, scope, unlimited } = quotaKey(req);
  if (unlimited) return;
  const counter = await UsageCounter.findOne({ key, date: todayUtc() });
  if (counter && counter.count >= limit) throw quotaExceededError(scope, limit);
}

/** Reserves one unit of quota. Call only after the expensive ml-service
 * call has already succeeded — a failed upload shouldn't burn someone's
 * free analyses. */
export async function reserveQuota(req: AuthedRequest): Promise<void> {
  const { key, limit, scope, unlimited } = quotaKey(req);
  if (unlimited) return;
  const date = todayUtc();
  const counter = await UsageCounter.findOneAndUpdate({ key, date }, { $setOnInsert: { count: 0 } }, { upsert: true, new: true });
  if (counter.count >= limit) throw quotaExceededError(scope, limit);
  await UsageCounter.updateOne({ key, date }, { $inc: { count: 1 } });
}

export function quotaDateUtc(): string {
  return todayUtc();
}
