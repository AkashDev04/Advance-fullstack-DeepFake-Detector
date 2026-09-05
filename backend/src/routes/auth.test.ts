import { describe, it, expect, vi, beforeEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../models/User.js", () => ({
  User: { findOne: vi.fn(), create: vi.fn() },
}));

const { User } = await import("../models/User.js");
const { authRouter } = await import("./auth.js");
const { errorHandler } = await import("../middleware/errorHandler.js");

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter);
  app.use(errorHandler);
  return app;
}

describe("POST /api/auth/register", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects a password under 8 characters", async () => {
    const res = await request(buildApp()).post("/api/auth/register").send({ email: "a@b.com", password: "short" });
    expect(res.status).toBe(400);
  });

  it("rejects an invalid email", async () => {
    const res = await request(buildApp()).post("/api/auth/register").send({ email: "not-an-email", password: "longenough" });
    expect(res.status).toBe(400);
  });

  it("returns 409 when the email is already registered", async () => {
    (User.findOne as ReturnType<typeof vi.fn>).mockResolvedValue({ _id: "existing" });
    const res = await request(buildApp()).post("/api/auth/register").send({ email: "taken@b.com", password: "longenough" });
    expect(res.status).toBe(409);
  });

  it("creates a user and returns a token on success", async () => {
    (User.findOne as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    (User.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      _id: { toString: () => "new-user-id" },
      email: "new@b.com",
      name: "New User",
    });
    const res = await request(buildApp()).post("/api/auth/register").send({ email: "new@b.com", password: "longenough", name: "New User" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("new@b.com");
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 for an email that doesn't exist, without revealing that", async () => {
    (User.findOne as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const res = await request(buildApp()).post("/api/auth/login").send({ email: "nobody@b.com", password: "longenough" });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password");
  });
});
