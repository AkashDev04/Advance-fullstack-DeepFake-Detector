import { createContext, useContext, useState, useCallback, type PropsWithChildren } from "react";
import { getToken, setToken as persistToken, clearToken } from "../lib/authToken";
import { login as loginRequest, register as registerRequest, type AuthUser } from "../lib/authApi";

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

// User info isn't persisted separately from the token — on a hard refresh
// with an existing token, we know a session exists (isAuthenticated) but
// re-derive `user` lazily is out of scope here; the token itself is what
// every API call actually needs, and it survives refresh via localStorage.
export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getToken()));

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginRequest(email, password);
    persistToken(res.token);
    setUser(res.user);
    setHasToken(true);
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    const res = await registerRequest(email, password, name);
    persistToken(res.token);
    setUser(res.user);
    setHasToken(true);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setHasToken(false);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: hasToken, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// The hook intentionally lives next to its provider (one small module).
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside an AuthProvider");
  return ctx;
}
