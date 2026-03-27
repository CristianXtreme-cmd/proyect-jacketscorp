import React, { useState, useContext, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { AuthContext } from "../../context/AuthContextInstance";
import "./Login.css";

const Login = () => {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const hasRedirected = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname);
    window.history.pushState(null, "", window.location.pathname);

    const blockNavigation = () => {
      window.history.pushState(null, "", window.location.pathname);
    };

    window.addEventListener("popstate", blockNavigation);
    return () => window.removeEventListener("popstate", blockNavigation);
  }, []);

  // ✅ Solo redirige una vez, usando ref como guardia
  useEffect(() => {
    if (hasRedirected.current) return;
    const role = auth?.user?.role;
    if (!role) return;

    hasRedirected.current = true;
    navigate(role === "admin" ? "/dashboard" : "/dashboarduser", { replace: true });
  }); // ← sin array de dependencias para que detecte el cambio, pero el ref lo frena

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
      setError(err.message || "Correo o contraseña incorrectos");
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
          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="form-control mb-4"
            required
          />
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? "Ingresando..." : "Entrar"}
          </button>
        </form>
        <div className="login-footer" style={{ marginTop: "20px", textAlign: "center" }}>
          <p>¿No tienes cuenta? <Link to="/register">Regístrate aquí</Link></p>
          <p><Link to="/forgot-password">¿Olvidaste tu contraseña?</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Login;