import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import swaggerUi from "swagger-ui-express";
import "dotenv/config";

import { env } from "./config/env.js";
import { connectDB } from "./lib/db.js";
import { openApiSpec } from "./lib/openapi.js";
import { attachUser } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRouter } from "./routes/auth.js";
import { analysesRouter } from "./routes/analyses.js";
import { forensicsRouter } from "./routes/forensics.js";
import { evaluationRouter } from "./routes/evaluation.js";
import { adminRouter } from "./routes/admin.js";

const app = express();
// Required so req.ip reflects the real client IP, not the nginx/Docker
// proxy's — the anonymous usage counter (routes/analyses.ts) is keyed by
// this and would otherwise bucket every anonymous user under one IP.
app.set("trust proxy", true);

app.use(helmet());
app.use(cors({ origin: env.corsOrigin }));
app.use(morgan("dev"));
app.use(express.json({ limit: "1mb" }));
app.use(attachUser);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", service: "backend", timestamp: new Date().toISOString() });
});

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));
app.use("/api/auth", authRouter);
app.use("/api/analyses", analysesRouter);
app.use("/api/forensics", forensicsRouter);
app.use("/api/evaluation", evaluationRouter);
app.use("/api/admin", adminRouter);

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use(errorHandler);

async function start() {
  await connectDB();
  app.listen(env.port, () => console.log(`Backend gateway listening on :${env.port}`));
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
