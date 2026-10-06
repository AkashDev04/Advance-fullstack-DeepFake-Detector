import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

export interface AuthedRequest extends Request {
  userId?: string;
  user?: {
    id: string;
    email: string;
    role: "user" | "admin";
    quotaLimit?: number | null;
    quotaUnlimited?: boolean;
  };
}

// Auth is optional-by-default here: analyses can be created anonymously
// (matches the original single-user Streamlit tool), but if a valid
// Bearer token is present we attach the user so history can be scoped
// to them. requireAuth() below is for routes that must have a user.
export async function attachUser(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), env.jwtSecret) as { sub: string };
      const user = await User.findById(payload.sub).select("email role disabled quotaLimit quotaUnlimited");
      if (user && !user.disabled) {
        const role = user.role === "admin" || env.adminEmails.includes(user.email) ? "admin" : "user";
        req.userId = user._id.toString();
        req.user = {
          id: user._id.toString(),
          email: user.email,
          role,
          quotaLimit: user.quotaLimit,
          quotaUnlimited: user.quotaUnlimited,
        };
        void User.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } }).catch(() => undefined);
      }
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

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.userId) return res.status(401).json({ error: "Authentication required" });
  if (req.user?.role !== "admin") return res.status(403).json({ error: "Admin access required" });
  next();
}
