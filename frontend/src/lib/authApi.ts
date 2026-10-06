import { ApiRequestError } from "./api";
import type { ApiErrorShape } from "../types";

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  role?: "user" | "admin";
}

interface AuthResponse {
  token: string;
  user: AuthUser;
}

async function postAuth(path: string, body: unknown): Promise<AuthResponse> {
  const res = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const errBody = (await res.json()) as ApiErrorShape;
      if (errBody.error) message = errBody.error;
    } catch {
      // not JSON — keep default
    }
    throw new ApiRequestError(res.status, message);
  }
  return (await res.json()) as AuthResponse;
}

export const login = (email: string, password: string) => postAuth("login", { email, password });
export const register = (email: string, password: string, name?: string) => postAuth("register", { email, password, name });
