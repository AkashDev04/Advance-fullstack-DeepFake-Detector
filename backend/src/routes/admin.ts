import { Router } from "express";
import { isValidObjectId, type HydratedDocument } from "mongoose";
import { z } from "zod";
import { requireAdmin } from "../middleware/auth.js";
import { ApiError } from "../middleware/errorHandler.js";
import { Analysis } from "../models/Analysis.js";
import { SystemCounter } from "../models/SystemCounter.js";
import { UsageCounter } from "../models/UsageCounter.js";
import { User, type UserDoc } from "../models/User.js";
import { quotaDateUtc, USER_DAILY_LIMIT } from "../lib/quota.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);

const quotaSchema = z.object({
  quotaLimit: z.number().int().min(0).max(100000).nullable().optional(),
  quotaUnlimited: z.boolean().optional(),
});

const statusSchema = z.object({
  disabled: z.boolean(),
});

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
}

async function serializeUser(user: HydratedDocument<UserDoc> | null) {
  if (!user) throw new ApiError(404, "User not found");
  const id = user._id.toString();
  const usage = await UsageCounter.findOne({ key: `user:${id}`, date: quotaDateUtc() });
  const analysisCount = await Analysis.countDocuments({ user: user._id });
  const email = user.get("email") as string;

  return {
    id,
    email,
    name: user.get("name") as string | undefined,
    role: (user.get("role") as "user" | "admin" | undefined) ?? "user",
    disabled: Boolean(user.get("disabled")),
    quotaLimit: (user.get("quotaLimit") as number | null | undefined) ?? USER_DAILY_LIMIT,
    quotaUnlimited: Boolean(user.get("quotaUnlimited")),
    quotaUsedToday: usage?.count ?? 0,
    analysisCount,
    lastSeenAt: user.get("lastSeenAt") as Date | undefined,
    createdAt: user.get("createdAt") as Date,
  };
}

adminRouter.get("/overview", async (_req, res, next) => {
  try {
    const today = startOfTodayUtc();
    const activeSince = new Date(Date.now() - 15 * 60 * 1000);

    const [
      totalUsers,
      totalAnalyses,
      analysesToday,
      activeUsers,
      verdictGroups,
      failedInference,
      latestAnalysis,
      modelVersions,
      recentAnalyses,
    ] = await Promise.all([
      User.countDocuments(),
      Analysis.countDocuments(),
      Analysis.countDocuments({ createdAt: { $gte: today } }),
      User.countDocuments({ lastSeenAt: { $gte: activeSince }, disabled: { $ne: true } }),
      Analysis.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$verdict", count: { $sum: 1 } } }]),
      SystemCounter.findOne({ key: "failedInference" }),
      Analysis.findOne().sort({ createdAt: -1 }).select("modelVersion inferenceMs createdAt"),
      Analysis.distinct("modelVersion"),
      Analysis.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate<{ user?: { email?: string; name?: string } }>("user", "email name"),
    ]);

    const distribution = { real: 0, fake: 0, uncertain: 0 };
    for (const group of verdictGroups) {
      if (group._id === "REAL") distribution.real = group.count;
      if (group._id === "FAKE") distribution.fake = group.count;
      if (group._id === "UNCERTAIN") distribution.uncertain = group.count;
    }

    res.json({
      totals: {
        totalUsers,
        totalAnalyses,
        analysesToday,
        activeUsers,
        failedInferenceCount: failedInference?.value ?? 0,
      },
      distribution,
      model: {
        currentVersion: latestAnalysis?.modelVersion ?? "unknown",
        versions: modelVersions,
        latestInferenceMs: latestAnalysis?.inferenceMs ?? null,
        lastUpdatedAt: latestAnalysis?.createdAt ?? null,
      },
      recentActivity: recentAnalyses.map((item) => ({
        id: item._id.toString(),
        type: "analysis",
        label: `${item.verdict} verdict for ${item.filename}`,
        userEmail: item.user && "email" in item.user ? item.user.email : undefined,
        createdAt: item.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get("/users", async (req, res, next) => {
  try {
    const search = String(req.query.search ?? "").trim();
    const filter = search
      ? {
          $or: [
            { email: { $regex: search, $options: "i" } },
            { name: { $regex: search, $options: "i" } },
          ],
        }
      : {};

    const users = await User.find(filter).sort({ createdAt: -1 }).limit(50);
    res.json({ items: await Promise.all(users.map((user) => serializeUser(user))) });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/users/:id/quota", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) throw new ApiError(404, "User not found");
    const parsed = quotaSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);

    const update: { quotaLimit?: number | null; quotaUnlimited?: boolean } = {};
    if ("quotaLimit" in parsed.data) update.quotaLimit = parsed.data.quotaLimit ?? null;
    if ("quotaUnlimited" in parsed.data) update.quotaUnlimited = parsed.data.quotaUnlimited;

    const user = await User.findByIdAndUpdate(req.params.id, update, { new: true });
    res.json(await serializeUser(user));
  } catch (err) {
    next(err);
  }
});

adminRouter.post("/users/:id/reset-quota", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) throw new ApiError(404, "User not found");
    await UsageCounter.deleteOne({ key: `user:${req.params.id}`, date: quotaDateUtc() });
    const user = await User.findById(req.params.id);
    res.json(await serializeUser(user));
  } catch (err) {
    next(err);
  }
});

adminRouter.patch("/users/:id/status", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) throw new ApiError(404, "User not found");
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);

    const user = await User.findByIdAndUpdate(req.params.id, { disabled: parsed.data.disabled }, { new: true });
    res.json(await serializeUser(user));
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/users/:id/history", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) throw new ApiError(404, "User not found");
    const result = await Analysis.deleteMany({ user: req.params.id });
    res.json({ deletedCount: result.deletedCount ?? 0 });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete("/analyses/:id", async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) throw new ApiError(404, "Analysis not found");
    const deleted = await Analysis.findByIdAndDelete(req.params.id);
    if (!deleted) throw new ApiError(404, "Analysis not found");
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
