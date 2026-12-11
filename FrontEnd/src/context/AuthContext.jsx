import React, { useState, useEffect, useCallback } from "react";
import { login as loginService, logout as logoutService } from "../services/api";
import { AuthContext } from "./AuthContextInstance";

function decodeToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");

    if (token) {
      const decoded = decodeToken(token);
      if (decoded) {
        let parsedSaved = {};
        if (savedUser) {
          try {
            parsedSaved = JSON.parse(savedUser);
          } catch {
            parsedSaved = {};
          }
        }
        setUser({
          token,
          id: decoded.sub ?? decoded.id ?? parsedSaved.id ?? null,
          role: String(decoded.role ?? parsedSaved.role ?? "").trim().toLowerCase(),
          email: decoded.email ?? parsedSaved.email ?? "",
          name: decoded.name ?? parsedSaved.name ?? "",
        });
      } else {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setUser(null);
      }
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      const res = await loginService(email, password);
      if (!res || !res.token) throw new Error("No se recibió token del servidor");
      const decoded = decodeToken(res.token);
      const role = String(decoded?.role || "").trim().toLowerCase();
      if (!decoded) throw new Error("Token inválido recibido");
      if (!role) throw new Error("El token no contiene rol");

      localStorage.setItem("token", res.token);
      const nextUser = {
        token: res.token,
        id: decoded.sub ?? decoded.id ?? res.user?.id ?? null,
        role,
        email: decoded.email || res.user?.email || email,
        name: decoded.name || res.user?.name || "",
      };
      localStorage.setItem("user", JSON.stringify(nextUser));
      setUser(nextUser);
      return role;
    } catch (err) {
      const status = err.response?.status;
      const backendMessage = err.response?.data?.message || err.response?.data?.error;

      if (status === 403) {
        throw new Error(
          backendMessage ||
            "usuario desactivado pongase en contacto con un admin o tecnico en soporte"
        );
      }

      throw new Error(backendMessage || err.message || "Correo o contraseña incorrectos");
    }
  };

  const logout = useCallback(async () => {
    await logoutService();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};