import React, { useState, useEffect, useMemo } from "react";
import { AuthContext } from "./AuthContextInstance";
import { login as loginService, logout as logoutService } from "../services/api";

const decodeToken = (token) => {
  try {
    const payload = token.split(".")[1];
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      const decoded = decodeToken(token);
      if (decoded) {
        setUser({ token, role: decoded.role, email: decoded.email });
      } else {
        localStorage.removeItem("token");
      }
    }
  }, []);

  const login = async (email, password) => {
    const res = await loginService(email, password);
    if (!res || !res.token) throw new Error("No se recibió token del servidor");
    const decoded = decodeToken(res.token);
    if (!decoded) throw new Error("Token inválido recibido");
    if (!decoded.role) throw new Error("El token no contiene rol");
    localStorage.setItem("token", res.token);
    setUser({ token: res.token, role: decoded.role, email: decoded.email });
    return decoded.role;
  };

  const logout = async () => {
    try {
      await logoutService();
    } catch (error) {
      console.error("Error en logout:", error);
    } finally {
      localStorage.removeItem("token");
      setUser(null);
    }
  };

  const value = useMemo(
    () => ({ user, setUser, login, logout }),
    [user]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};