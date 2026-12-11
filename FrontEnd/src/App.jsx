import React, { useEffect, useContext } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { AuthContext } from "./context/AuthContextInstance";

import Login from "./pages/Auth/login.jsx";
import Register from "./pages/Auth/Register.jsx";
import ForgotPassword from "./pages/Auth/ForgotPassword.jsx";
import Principal from "./pages/principal.jsx";
import Dashboard from "./pages/dashboard.jsx";
import Dashboarduser from "./pages/dashboarduser.jsx";
import VentasDashboard from "./pages/VentasDashboard.jsx";
import Clientes from "./pages/Clientes.jsx";
import DashboardReportes from "./pages/dashboardreportes.jsx";
import Productos from "./pages/Productos.jsx";
import Pedidos from "./pages/pedidos.jsx";
import VerificarPedido from "./pages/VerificarPedido.jsx";
import Devoluciones from "./pages/Devoluciones";
import InventarioPage from "./pages/Inventario.jsx";
import Citas from "./pages/Citas.jsx";
import Usuarios from "./pages/Usuarios.jsx";

import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./styles.css";

const TITULOS = {
  "/": "JacketsCorp",
  "/login": "Iniciar Sesion",
  "/register": "Registrarse",
  "/forgot-password": "Recuperar Contraseña",
  "/dashboard": "Dashboard",
  "/dashboarduser": "Dashboarduser",
  "/VentasDashboard": "VentasDashboard",
  "/Clientes": "Clientes",
  "/DashboardReportes": "DashboardReportes",
  "/Productos": "Productos",
  "/pedidos": "Pedidos",
  "/verificar-pedido": "Verificador de Pedidos",
  "/devoluciones": "Gestión de Devoluciones",
  "/inventario": "Gestión de Inventario",
  "/citas": "Agendamiento de Citas",
  "/usuarios": "Gestión de Usuarios",
};

function TitleManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITULOS[pathname] ?? "JacketsCorp";
  }, [pathname]);
  return null;
}

function resolveRoleFromStorage() {
  const token = localStorage.getItem("token");
  if (!token) return "";
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return String(payload?.role || "").trim().toLowerCase();
  } catch {
    return "";
  }
}

function ProtectedRoute({ children, allowedRole }) {
  const auth = useContext(AuthContext);
  const token = localStorage.getItem("token");
  const role = String(auth?.user?.role || resolveRoleFromStorage() || "")
    .trim()
    .toLowerCase();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRole && role && role !== allowedRole.toLowerCase()) {
    return <Navigate to={role === "admin" ? "/dashboard" : "/dashboarduser"} replace />;
  }

  return children;
}

export default function App() {
  return (
    <>
      <TitleManager />
      <Routes>
        <Route path="/" element={<Principal />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/Productos" element={<Productos />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute allowedRole="admin">
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboarduser"
          element={
            <ProtectedRoute allowedRole="user">
              <Dashboarduser />
            </ProtectedRoute>
          }
        />
        <Route
          path="/VentasDashboard"
          element={
            <ProtectedRoute allowedRole="admin">
              <VentasDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/Clientes"
          element={
            <ProtectedRoute allowedRole="admin">
              <Clientes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/DashboardReportes"
          element={
            <ProtectedRoute allowedRole="admin">
              <DashboardReportes />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pedidos"
          element={
            <ProtectedRoute>
              <Pedidos />
            </ProtectedRoute>
          }
        />
        <Route
          path="/verificar-pedido"
          element={
            <ProtectedRoute allowedRole="admin">
              <VerificarPedido />
            </ProtectedRoute>
          }
        />
        <Route
          path="/devoluciones"
          element={
            <ProtectedRoute>
              <Devoluciones />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventario"
          element={
            <ProtectedRoute>
              <InventarioPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/citas"
          element={
            <ProtectedRoute>
              <Citas />
            </ProtectedRoute>
          }
        />
        <Route
          path="/usuarios"
          element={
            <ProtectedRoute allowedRole="admin">
              <Usuarios />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}