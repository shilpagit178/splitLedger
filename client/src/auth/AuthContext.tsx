import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, tokenStore, setUnauthorizedHandler } from "../api/client";
import type { User } from "../api/types";

type AuthResult = { token: string; user: User };
type Ctx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
};
const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  const logout = () => { tokenStore.clear(); setUser(null); qc.clear(); };

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    api<{ user: User }>("/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  const finish = ({ token, user }: AuthResult) => { tokenStore.set(token); setUser(user); };
  const login = async (email: string, password: string) =>
    finish(await api<AuthResult>("/auth/login", { method: "POST", body: { email, password } }));
  const signup = async (name: string, email: string, password: string) =>
    finish(await api<AuthResult>("/auth/signup", { method: "POST", body: { name, email, password } }));

  return <AuthContext.Provider value={{ user, loading, login, signup, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}