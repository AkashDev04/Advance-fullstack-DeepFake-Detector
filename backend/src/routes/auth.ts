import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/User.js";
import { env } from "../config/env.js";
import { ApiError } from "../middleware/errorHandler.js";

export const authRouter = Router();

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().trim().min(1).optional(),
});

function publicUser(user: { _id: unknown; email: string; name?: string | null; role?: string }) {
  const role = user.role === "admin" || env.adminEmails.includes(user.email) ? "admin" : "user";
  return { id: user._id, email: user.email, name: user.name, role };
}

authRouter.post("/register", async (req, res, next) => {
  try {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const { email, password, name } = parsed.data;

    const existing = await User.findOne({ email });
    if (existing) throw new ApiError(409, "Email already registered");

    const passwordHash = await bcrypt.hash(password, 12);
    const role = env.adminEmails.includes(email.toLowerCase()) ? "admin" : "user";
    const user = await User.create({ email, passwordHash, name, role });
    const token = jwt.sign({ sub: user._id.toString() }, env.jwtSecret, { expiresIn: "7d" });

    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req, res, next) => {
  try {
    const parsed = credentialsSchema.pick({ email: true, password: true }).safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
    const { email, password } = parsed.data;

    const user = await User.findOne({ email });
    if (!user) throw new ApiError(401, "Invalid email or password");
    if (user.disabled) throw new ApiError(403, "This account is disabled");
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new ApiError(401, "Invalid email or password");

    const token = jwt.sign({ sub: user._id.toString() }, env.jwtSecret, { expiresIn: "7d" });
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});
