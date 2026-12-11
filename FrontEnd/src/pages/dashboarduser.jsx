import React, { useState, useEffect, useCallback, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextInstance";
import "./Dashboarduser.css";

const RAW_API_URL =
  import.meta.env.VITE_API_URL || "https://proyect-jacketscorp.onrender.com";

const API_BASE = `${RAW_API_URL.trim().replace(/\/+$/, "").replace(/\/api$/i, "")}/api`;

const getStoredToken = () => {
  const keys = ["token", "auth_token", "access_token", "jwt", "bearer_token"];
  for (const k of keys) {
    const v = localStorage.getItem(k);
    if (v && typeof v === "string" && v.trim() !== "") {
      return v.replace(/^Bearer\s+/i, "").trim();
    }
  }
  return "";
};

const Dashboarduser = () => {
  const [usuario, setUsuario] = useState(null);
  const [misPedidos, setMisPedidos] = useState([]);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);

  const cargarDatosUsuario = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    setLoading(true);
    const headers = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };

    try {
      const meRes = await fetch(`${API_BASE}/me`, { headers });
      if (!meRes.ok) {
        if (meRes.status === 401) {
          ["token", "auth_token", "access_token", "jwt", "bearer_token", "user"].forEach((k) =>
            localStorage.removeItem(k)
          );
          navigate("/login", { replace: true });
        }
        return;
      }

      const meData = await meRes.json();
      const userObj = meData?.user || meData?.data || meData;

      // Si es administrador, redirigir a su panel exclusivo de admin
      if (String(userObj?.role || "").toLowerCase() === "admin") {
        navigate("/dashboard", { replace: true });
        return;
      }

      setUsuario(userObj || null);

      // Cargar únicamente los pedidos de este usuario
      const pedidosRes = await fetch(`${API_BASE}/pedidos`, { headers });
      if (pedidosRes.ok) {
        const pedidosData = await pedidosRes.json();
        const lista = Array.isArray(pedidosData) ? pedidosData : pedidosData?.data ?? [];
        const propios = Array.isArray(lista)
          ? lista.filter((p) => !p.user_id || !userObj?.id || Number(p.user_id) === Number(userObj.id))
          : [];
        setMisPedidos(propios);
      }
    } catch {
      setMisPedidos([]);
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    let active = true;
    if (active) {
      cargarDatosUsuario();
    }
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    if (logout) await logout();
    ["token", "auth_token", "access_token", "jwt", "bearer_token", "user"].forEach((k) =>
      localStorage.removeItem(k)
    );
    navigate("/login", { replace: true });
  };

  const nombreUsuario = usuario?.name || usuario?.nombre || "Cliente";
  const correoUsuario = usuario?.email || usuario?.correo || "";
  const totalPedidos = misPedidos.length;
  const pedidosActivos = misPedidos.filter(
    (p) => p.estado === "Pendiente" || p.estado === "En proceso"
  ).length;
  const pedidosEntregados = misPedidos.filter((p) => p.estado === "Entregado").length;

  const navLinks = [
    { name: "Página Principal", icon: "fa-store", route: "/" },
    { name: "Productos", icon: "fa-tshirt", route: "/Productos" },
    { name: "Mis pedidos", icon: "fa-box", route: "/pedidos" },
    { name: "Devoluciones", icon: "fa-undo", route: "/devoluciones" },
    { name: "Agendar Cita", icon: "fa-calendar-check", route: "/citas" },
  ];

  const actionCards = [
    { title: "Ir a Principal", icon: "fa-store", color: "text-danger", route: "/" },
    { title: "Ver Chaquetas", icon: "fa-tshirt", color: "text-primary", route: "/Productos" },
    { title: "Mis Pedidos", icon: "fa-clipboard-list", color: "text-info", route: "/pedidos" },
    { title: "Devoluciones", icon: "fa-undo", color: "text-warning", route: "/devoluciones" },
    { title: "Agendar Cita", icon: "fa-calendar-check", color: "text-success", route: "/citas" },
  ];

  return (
    <div className="dashboard-container">
      {/* NAVBAR EXCLUSIVO USUARIO */}
      <nav
        style={{
          position: "sticky",
          top: 0,
          zIndex: 1000,
          backgroundColor: "#ffffff",
          borderBottom: "3px solid #d9534f",
          boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
          padding: "10px 20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%"
        }}
      >
        <div
          className="container"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            maxWidth: "100%",
            margin: 0,
            padding: 0,
            flexWrap: "wrap",
            gap: "12px"
          }}
        >
          <span
            style={{
              fontWeight: 800,
              color: "#003366",
              fontSize: "1.5rem",
              cursor: "pointer",
              textTransform: "uppercase"
            }}
            onClick={() => navigate("/")}
            title="Ir a Página Principal"
          >
            Jackets<span style={{ color: "#d9534f" }}>Corp</span>
          </span>

          <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
            <ul
              style={{
                listStyle: "none",
                display: "flex",
                gap: "18px",
                margin: 0,
                padding: 0,
                alignItems: "center",
                flexWrap: "wrap"
              }}
            >
              {navLinks.map((link, index) => (
                <li key={index}>
                  <a
                    href="#!"
                    style={{
                      textDecoration: "none",
                      color: link.route === "/" ? "#003366" : "#555",
                      fontWeight: link.route === "/" ? "bold" : "normal",
                      fontSize: "0.98rem"
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(link.route);
                    }}
                  >
                    <i className={`fas ${link.icon} me-1`}></i> {link.name}
                  </a>
                </li>
              ))}
            </ul>

            <button
              onClick={handleLogout}
              style={{
                backgroundColor: "transparent",
                border: "1px solid #d9534f",
                color: "#d9534f",
                padding: "5px 15px",
                borderRadius: "4px",
                cursor: "pointer",
                fontWeight: "bold"
              }}
            >
              <i className="fas fa-power-off me-1"></i> Salir
            </button>
          </div>
        </div>
      </nav>

      {/* HEADER PERSONALIZADO */}
      <header className="dashboard-header text-start">
        <div className="container d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <h1 className="display-6 fw-bold mb-1">
              ¡Hola, {loading ? "..." : nombreUsuario}!
            </h1>
            <p className="lead mb-0">
              {correoUsuario ? `${correoUsuario} · ` : ""}
              Tu cuenta personal en JacketsCorp
            </p>
          </div>
          <button
            type="button"
            className="btn btn-light fw-bold px-3 py-2"
            style={{ color: "#003366", borderRadius: "8px" }}
            onClick={() => navigate("/")}
          >
            <i className="fas fa-store me-2"></i>Ir a Página Principal
          </button>
        </div>
      </header>

      {/* MAIN */}
      <main className="container my-4">
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card card-custom welcome-card p-4 h-100">
              <h3 className="text-primary">
                <i className="fas fa-store me-2"></i> Explorar Tienda
              </h3>
              <p className="text-muted">
                Vuelve a la página principal para agregar chaquetas a tu bolsa, generar tu código de registro o hacer seguimiento de tus compras.
              </p>
              <div className="d-flex flex-wrap gap-2 mt-auto pt-3">
                <button
                  className="btn btn-corp"
                  onClick={() => navigate("/")}
                >
                  <i className="fas fa-home me-1"></i> Ir a Página Principal
                </button>
                <button
                  className="btn btn-outline-primary"
                  onClick={() => navigate("/pedidos")}
                >
                  Ver Mis Pedidos
                </button>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card card-custom text-center p-4 h-100 d-flex flex-column justify-content-center">
              <p className="text-muted fw-bold mb-1">Mis Pedidos Realizados</p>
              <div className="stats-number">{loading ? "..." : totalPedidos}</div>
              <p className="text-success small fw-bold mb-0">
                {loading
                  ? "Actualizando..."
                  : `${pedidosActivos} activos · ${pedidosEntregados} entregados`}
              </p>
            </div>
          </div>
        </div>

        {/* PROCESOS Y CÓDIGOS DEL USUARIO */}
        <div className="card card-custom p-4 mt-4">
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h5 className="fw-bold mb-0">Mis Pedidos y Códigos de Registro</h5>
            <button
              type="button"
              className="btn btn-sm btn-link text-decoration-none fw-bold"
              onClick={() => navigate("/pedidos")}
            >
              Gestionar todos →
            </button>
          </div>

          {loading ? (
            <p className="text-muted small mb-0">Cargando tu historial...</p>
          ) : misPedidos.length === 0 ? (
            <p className="text-muted small mb-0">
              Aún no tienes pedidos en tu cuenta. Ve a la{" "}
              <a
                href="#!"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/");
                }}
              >
                Página Principal
              </a>{" "}
              para realizar tu primer pedido.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Código Registro</th>
                    <th>Producto</th>
                    <th>Talla</th>
                    <th>Cantidad</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {misPedidos.slice(0, 5).map((p) => (
                    <tr key={p.id}>
                      <td className="fw-bold text-primary">
                        {p.codigo_registro || `JC-2026-${String(p.id).padStart(4, "0")}`}
                      </td>
                      <td>{p.nombre_producto}</td>
                      <td>{p.talla || "-"}</td>
                      <td>{p.cantidad || 1}</td>
                      <td>
                        <span className="badge bg-secondary-subtle text-dark border">
                          {p.estado || "Pendiente"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ATAJOS RÁPIDOS */}
        <div className="row text-center mt-5 mb-5">
          <div className="col-12 text-start">
            <h4 className="mb-4 fw-bold border-bottom pb-2">Atajos Rápidos</h4>
          </div>
          {actionCards.map((action, index) => (
            <div className="col-lg-3 col-md-6 col-12 mb-4" key={index}>
              <div
                className="card card-custom p-3 h-100 shortcut-card"
                style={{ cursor: "pointer" }}
                onClick={() => action.route && navigate(action.route)}
              >
                <div className={`action-icon ${action.color} mb-2`}>
                  <i className={`fas ${action.icon} fa-2x`}></i>
                </div>
                <h6 className="fw-bold mb-0">{action.title}</h6>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* FOOTER */}
      <footer className="main-footer">
        <div className="container text-start">
          <div className="row g-4">
            <div className="col-lg-4">
              <div className="footer-brand">
                <i className="fas fa-tshirt"></i> Jackets Corp
              </div>
              <p>Tu tienda de chaquetas de confianza. Calidad garantizada en cada costura.</p>
              <div className="social-bar mt-4">
                <a href="#!"><i className="fab fa-facebook-f"></i></a>
                <a href="#!"><i className="fab fa-instagram"></i></a>
                <a href="#!"><i className="fab fa-whatsapp"></i></a>
              </div>
            </div>

            <div className="col-md-4 col-lg-2">
              <h5 className="footer-title">Tienda</h5>
              <ul className="footer-links">
                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate("/"); }}>Página Principal</a></li>
                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate("/Productos"); }}>Chaquetas</a></li>
                <li><a href="#!">Novedades</a></li>
              </ul>
            </div>

            <div className="col-md-4 col-lg-2">
              <h5 className="footer-title">Ayuda</h5>
              <ul className="footer-links">
                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate("/pedidos"); }}>Seguimiento</a></li>
                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate("/devoluciones"); }}>Devoluciones</a></li>
                <li><a href="#!">PQR</a></li>
              </ul>
            </div>

            <div className="col-md-4 col-lg-4">
              <h5 className="footer-title">Contacto</h5>
              <ul className="contact-info list-unstyled">
                <li><i className="fas fa-phone"></i> +57 300 123 4567</li>
                <li><i className="fas fa-envelope"></i> contacto@jacketscorp.com</li>
                <li><i className="fas fa-map-marker-alt"></i> Bogotá, Colombia</li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom text-center">
            © 2026 JacketsCorp - Panel de Usuario
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Dashboarduser;
