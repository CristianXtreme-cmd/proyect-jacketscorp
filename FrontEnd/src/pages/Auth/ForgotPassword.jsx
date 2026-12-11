import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { forgotPassword, resetPassword } from "../../services/api";
import Swal from "sweetalert2";
import "./login.css"; // Reutilizamos los estilos del login para que tengan el mismo fondo degradado

export default function ForgotPassword() {
  const [step, setStep] = useState(1); // Paso 1: Pedir email, Paso 2: Ingresar token y nueva clave
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Paso 1: Enviar correo para solicitar token
  const handleSendEmail = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      Swal.fire("Atención", "Ingresa un correo electrónico válido", "warning");
      return;
    }

    setEmail(cleanEmail);
    setLoading(true);
    try {
      const res = await forgotPassword(cleanEmail);
      Swal.fire(
        "¡Enviado!",
        res?.message || "Te enviamos el token de recuperación a tu correo electrónico.",
        "success"
      );
      setStep(2); // Avanzamos al formulario del token y nueva contraseña
    } catch (error) {
      Swal.fire(
        "Error",
        error.response?.data?.message || "No se pudo procesar la solicitud",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Paso 2: Enviar el token y la nueva contraseña para actualizarla
  const handleReset = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();

    if (password !== passwordConfirmation) {
      Swal.fire("Atención", "Las contraseñas no coinciden", "warning");
      return;
    }

    setLoading(true);
    try {
      const res = await resetPassword({
        email: cleanEmail,
        token: cleanToken,
        password,
        password_confirmation: passwordConfirmation,
      });
      Swal.fire("¡Éxito!", res?.message || "Contraseña restablecida correctamente.", "success");
      navigate("/login");
    } catch (error) {
      Swal.fire(
        "Error",
        error.response?.data?.message || "Token inválido o expirado",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-screen-wrapper">
      <div className="login-container">
        <h2>Recuperar Contraseña</h2>

        {step === 1 ? (
          <form onSubmit={handleSendEmail}>
            <div className="mb-3">
              <label className="form-label text-muted" style={{ fontSize: "0.9rem" }}>
                Correo electrónico
              </label>
              <input
                type="email"
                className="form-control mb-3"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="Ingresa tu correo registrado"
              />
            </div>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Enviando al correo..." : "Enviar token al correo"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset}>
            <div className="mb-3">
              <label className="form-label text-muted" style={{ fontSize: "0.9rem" }}>
                Token de recuperación
              </label>
              <input
                type="text"
                className="form-control mb-2"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
                placeholder="Pega el token recibido en tu correo"
              />
              <small className="text-muted d-block mb-3" style={{ fontSize: "0.8rem" }}>
                Revisa tu bandeja de entrada o spam en <b>{email}</b>.
              </small>
            </div>

            <div className="mb-3">
              <label className="form-label text-muted" style={{ fontSize: "0.9rem" }}>
                Nueva contraseña
              </label>
              <div className="input-group">
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Mínimo 6 caracteres"
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
            </div>

            <div className="mb-4">
              <label className="form-label text-muted" style={{ fontSize: "0.9rem" }}>
                Confirmar contraseña
              </label>
              <div className="input-group">
                <input
                  type={showPasswordConfirmation ? "text" : "password"}
                  className="form-control"
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  required
                  placeholder="Repite la contraseña"
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPasswordConfirmation((prev) => !prev)}
                  aria-label={showPasswordConfirmation ? "Ocultar confirmación" : "Mostrar confirmación"}
                  title={showPasswordConfirmation ? "Ocultar confirmación" : "Mostrar confirmación"}
                >
                  {showPasswordConfirmation ? "🙈" : "👁️"}
                </button>
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? "Actualizando..." : "Restablecer contraseña"}
            </button>

            <button
              type="button"
              className="btn btn-link w-100 mt-2 text-decoration-none"
              disabled={loading}
              onClick={() => setStep(1)}
            >
              Cambiar correo o reenviar token
            </button>
          </form>
        )}

        <div className="login-footer" style={{ marginTop: "20px", textAlign: "center" }}>
          <p>
            <Link to="/login" className="text-decoration-none">Volver al Iniciar Sesión</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
