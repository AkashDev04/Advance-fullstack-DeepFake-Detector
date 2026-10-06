import "dotenv/config";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required("MONGODB_URI", "mongodb://localhost:27017/deepfake_forensics"),
  jwtSecret: required("JWT_SECRET", "dev_only_change_me"),
  mlServiceUrl: required("ML_SERVICE_URL", "http://localhost:8000"),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  adminEmails: (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
};

