// App.jsx
import React, { useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Login from "./pages/Auth/login.jsx";
import Principal from "./pages/principal.jsx";    
import Dashboard from "./pages/dashboard.jsx";   // ✅ Aquí va el import
import Dashboarduser from "./pages/dashboarduser.jsx";
import GestionProductos from "./pages/GestionProductos.jsx";
import VentasDashboard from "./pages/VentasDashboard.jsx";
import Clientes from "./pages/Clientes.jsx";
import DashboardReportes from "./pages/dashboardreportes.jsx";
import Productos from "./pages/Productos.jsx";
import Pedidos from "./pages/pedidos.jsx";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./styles.css";

const TITULOS = {
  "/": "JacketsCorp",
  "/login": "Iniciar Sesion",
  "/dashboard": "Dashboard",
  "/dashboarduser": "Dashboarduser",
  "/GestionProductos": "GestionProductos",
  "/VentasDashboard": "VentasDashboard",
  "/Clientes": "Clientes",
  "/DashboardReportes": "DashboardReportes",
  "/Productos": "Productos",
  "/pedidos": "Pedidos",
};

function TitleManager() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITULOS[pathname] ?? "JacketsCorp";
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <TitleManager />
      <Routes>
        <Route path="/" element={<Principal />} />         
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<Dashboard />} />   {/* ✅ Aquí lo usas */}
        <Route path="/dashboarduser" element={<Dashboarduser />} />   {/* ✅ Aquí lo usas */}
        <Route path="/GestionProductos" element={<GestionProductos />} />   {/* ✅ Aquí lo usas */}
        <Route path="/VentasDashboard" element={<VentasDashboard/>}/>
        <Route path="/Clientes" element={<Clientes/>}/>{/* ✅ Aquí lo usas */}
        <Route path="/DashboardReportes" element={<DashboardReportes/>}/>{/* ✅ Aquí lo usas */}
        <Route path="/Productos" element={<Productos/>}/>{/* ✅ Aquí lo usas */}
        <Route path="/pedidos" element={<Pedidos/>}/>{/* ✅ Aquí lo usas */}
      </Routes>
    </>
  );
}