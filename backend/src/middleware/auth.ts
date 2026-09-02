import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export interface AuthedRequest extends Request {
  userId?: string;
}

// Auth is optional-by-default here: analyses can be created anonymously
// (matches the original single-user Streamlit tool), but if a valid
// Bearer token is present we attach the user so history can be scoped
// to them. requireAuth() below is for routes that must have a user.
export function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), env.jwtSecret) as { sub: string };
      req.userId = payload.sub;
    } catch {
      // invalid/expired token: proceed unauthenticated rather than hard-failing every request
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.userId) return res.status(401).json({ error: "Authentication required" });
  next();
}
