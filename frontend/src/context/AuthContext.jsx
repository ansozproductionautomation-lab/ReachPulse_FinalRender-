import { createContext, useContext, useEffect, useState, useCallback } from "react";

import { API_BASE } from "../lib/apiBase";
import { canAccess } from "../lib/permissions";

const TOKEN_KEY = "reachpulse_token";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

async function request(path, options = {}, token) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error("Could not reach the server. Check that the backend is running.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || data.message || `Request failed (HTTP ${res.status}).`);
  return data;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return setLoading(false);
    request("/api/auth/me", {}, token)
      .then((d) => setUser(d.user))
      .catch(logout)
      .finally(() => setLoading(false));
  }, [logout]);

  const authenticate = async (path, body) => {
    const data = await request(path, { method: "POST", body: JSON.stringify(body) });
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
  };

  const value = {
    user,
    isAdmin: user?.role === "admin",
    can: (page) => canAccess(user, page),
    loading,
    token: () => localStorage.getItem(TOKEN_KEY),
    login: (email, password) => authenticate("/api/auth/login", { email, password }),
    // Only works for the very first admin. After that the server refuses it.
    setupAdmin: (name, email, password) => authenticate("/api/auth/signup", { name, email, password }),
    checkSetup: () => request("/api/auth/setup-status").then((d) => d.needsSetup),
    // Call any logged-in API route, e.g. authFetch("/api/users").
    authFetch: (path, options) => request(path, options, localStorage.getItem(TOKEN_KEY)),
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}