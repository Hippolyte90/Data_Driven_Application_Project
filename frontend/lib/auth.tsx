"use client";

/**
 * Minimal session handling, mirroring the former Streamlit app:
 * the backend /login only answers success/error (no token), so the signed-in
 * email is kept in sessionStorage and cleared on logout or when the tab closes.
 */
import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";

interface AuthValue {
  user: string | null;
  /** false during server rendering / before the browser session is read */
  ready: boolean;
  signIn: (email: string) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);
const STORAGE_KEY = "pet-user";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const notify = () => listeners.forEach((l) => l());
const getSnapshot = () => sessionStorage.getItem(STORAGE_KEY) ?? "";
const getServerSnapshot = () => null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const signIn = useCallback((email: string) => {
    sessionStorage.setItem(STORAGE_KEY, email);
    notify();
  }, []);

  const signOut = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    notify();
  }, []);

  return (
    <AuthContext.Provider value={{ user: snapshot || null, ready: snapshot !== null, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
