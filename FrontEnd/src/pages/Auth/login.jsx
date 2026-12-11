import React, { useState, useContext, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContextInstance";
import "./login.css";

const Login = () => {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const hasRedirected = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (hasRedirected.current) return;

    const token = localStorage.getItem("token");
    const role = auth?.user?.role;
    if (!token || !role) return;

    hasRedirected.current = true;
    navigate(role === "admin" ? "/dashboard" : "/dashboarduser", { replace: true });
  }, [auth?.user?.role, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!auth || !auth.login) {
      setError("Error interno: El sistema de autenticación no está listo.");
      return;
    }

    setLoading(true);
    try {
      const role = await auth.login(email, password);
      hasRedirected.current = true;
      navigate(role === "admin" ? "/dashboard" : "/dashboarduser", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Correo o contraseña incorrectos"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen-wrapper">
      <div className="login-container">
        <h2>Iniciar Sesión</h2>

        {error && <div className="alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="form-control mb-3"
            required
            autoFocus
          />

          <div className="password-input-wrapper mb-2">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-control password-input-field"
              required
            />
            <button
              type="button"
              className="toggle-password-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {showPassword ? (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                  <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              )}
            </button>
          </div>

          <div className="text-end mb-4">
            <Link to="/forgot-password" style={{ fontSize: "0.85rem", textDecoration: "none" }}>
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? "Ingresando..." : "Entrar"}
          </button>
        </form>

        <div className="login-footer" style={{ marginTop: "20px", textAlign: "center" }}>
          <p>¿No tienes cuenta? <Link to="/register">Regístrate aquí</Link></p>

          <p style={{ marginTop: "12px" }}>
            <Link to="/" className="text-decoration-none" style={{ fontSize: "0.9rem" }}>
              <i className="fas fa-arrow-left me-1"></i> Volver a la página principal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;