"use client";
import { createContext, useContext } from "react";

export type SessionUser = { id: string; name: string; role: "ADMIN" | "CUSTOMER" } | null;
const AuthContext = createContext<SessionUser>(null);

export function AuthProvider({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>;
}
export const useSessionUser = () => useContext(AuthContext);
