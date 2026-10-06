import type { Request, Response, NextFunction } from "express";

export class ApiError extends Error {
  /** Optional structured extras (e.g. quota info) merged into the JSON body
   * alongside `error` — the message stays human-readable, this is for the
   * frontend to branch on without string-matching the message text. */
  details?: Record<string, unknown>;
  constructor(public status: number, message: string) {
    super(message);
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, ...err.details });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
}
