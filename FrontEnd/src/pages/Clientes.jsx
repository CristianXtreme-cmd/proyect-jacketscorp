import { useState, useEffect, useCallback, useContext, useMemo } from "react";
import "./Clientes.css";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextInstance";

const initials = (name = "") =>
  name
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "CL";

const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const EMPTY_FORM = { id: "", nombre: "", telefono: "", email: "", direccion: "" };

const API_BASE = "http://127.0.0.1:8000/api";
const API = `${API_BASE}/clientes`;

export default function ClientesPage() {
  const navigate = useNavigate();
  const auth = useContext(AuthContext);

  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [isAdmin, setIsAdmin] = useState(
    () => String(auth?.user?.role || "").toLowerCase() === "admin"
  );

  const dashboardRoute = useMemo(
    () => (isAdmin ? "/dashboard" : "/dashboarduser"),
    [isAdmin]
  );

  const handleRegresar = () => navigate(dashboardRoute);

  const authHeaders = useCallback(() => {
    const token = localStorage.getItem("token");
    return {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  const showToast = useCallback((msg, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/me`, {
        method: "GET",
        headers: authHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      const userObj = data?.user || data?.data || data;
      const role = String(userObj?.role || "").toLowerCase();
      setIsAdmin(role === "admin" || userObj?.is_admin === 1 || userObj?.tipo === "admin");
    } catch {
      setIsAdmin(false);
    }
  }, [authHeaders]);

  const fetchClientes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(API, {
        method: "GET",
        headers: authHeaders(),
      });
      if (res.status === 401) {
        showToast("⚠️ Sesión expirada. Vuelve a iniciar sesión.", "error");
        return;
      }
      if (!res.ok) throw new Error("Error al obtener clientes");
      const data = await res.json();
      setClientes(Array.isArray(data) ? data : data.data ?? []);
    } catch {
      setClientes([]);
      showToast("❌ Error al cargar clientes.", "error");
    } finally {
      setLoading(false);
    }
  }, [authHeaders, showToast]);

  useEffect(() => {
    fetchCurrentUser();
    fetchClientes();
  }, [fetchCurrentUser, fetchClientes]);

  async function createCliente(payload) {
    const res = await fetch(API, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) throw new Error("No autorizado");
    if (res.status === 422) throw { validation: data.errors };
    if (!res.ok) throw new Error("Error al crear");
    return data.data ?? data;
  }

  async function updateCliente(id, payload) {
    const res = await fetch(`${API}/${id}`, {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) throw new Error("No autorizado");
    if (res.status === 422) throw { validation: data.errors };
    if (res.status === 404) throw new Error("Cliente no encontrado");
    if (!res.ok) throw new Error("Error al actualizar");
    return data.data ?? data;
  }

  async function deleteCliente(id) {
    const res = await fetch(`${API}/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.status === 401 || res.status === 403) throw new Error("No autorizado");
    if (res.status === 404) throw new Error("Cliente no encontrado");
    if (!res.ok) throw new Error("Error al eliminar");
  }

  const filtered = clientes.filter(
    (c) =>
      (c.nombre ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (c.telefono ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (c.email ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (c.direccion ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalClientes = filtered.length;
  const conEmail = filtered.filter((c) => c.email).length;

  function validate() {
    const e = {};
    if (!form.nombre.trim()) e.nombre = "El nombre es obligatorio.";
    if (!form.telefono.trim()) e.telefono = "El teléfono es obligatorio.";
    if (!isValidEmail(form.email)) e.email = "Ingresa un email válido.";
    if (!form.direccion.trim()) e.direccion = "La dirección es obligatoria.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function applyBackendErrors(validationErrors = {}) {
    const e = {};
    if (validationErrors.nombre) e.nombre = validationErrors.nombre[0];
    if (validationErrors.telefono) e.telefono = validationErrors.telefono[0];
    if (validationErrors.email) e.email = validationErrors.email[0];
    if (validationErrors.direccion) e.direccion = validationErrors.direccion[0];
    setErrors(e);
  }

  function openNew() {
    if (!isAdmin) return;
    setForm(EMPTY_FORM);
    setErrors({});
    setModal("new");
  }

  function openEdit(c) {
    if (!isAdmin) return;
    setForm({
      id: c.id,
      nombre: c.nombre ?? "",
      telefono: c.telefono ?? "",
      email: c.email ?? "",
      direccion: c.direccion ?? "",
    });
    setErrors({});
    setModal("edit");
  }

  function closeModal() {
    setModal(null);
    setErrors({});
  }

  async function handleSave() {
    if (!isAdmin) return;
    if (!validate()) {
      showToast("Completa los campos correctamente.", "error");
      return;
    }

    const payload = {
      nombre: form.nombre.trim(),
      telefono: form.telefono.trim(),
      email: form.email.trim(),
      direccion: form.direccion.trim(),
    };

    try {
      if (modal === "new") {
        await createCliente(payload);
        showToast("✅ Cliente registrado correctamente.", "success");
      } else {
        await updateCliente(form.id, payload);
        showToast("✅ Cliente actualizado correctamente.", "success");
      }
      closeModal();
      fetchClientes();
    } catch (err) {
      if (err?.validation) {
        applyBackendErrors(err.validation);
        showToast("Corrige los errores indicados.", "error");
      } else if (err?.message === "No autorizado") {
        showToast("⚠️ No tienes permisos o tu sesión expiró.", "error");
      } else {
        showToast("❌ Error al guardar. Intenta de nuevo.", "error");
      }
    }
  }

  async function handleDelete() {
    if (!isAdmin || !confirm) return;
    try {
      await deleteCliente(confirm);
      showToast("🗑️ Cliente eliminado.", "error");
      setConfirm(null);
      fetchClientes();
    } catch (err) {
      if (err?.message === "No autorizado") {
        showToast("⚠️ No tienes permisos o tu sesión expiró.", "error");
      } else {
        showToast("❌ Error al eliminar.", "error");
      }
    }
  }

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  return (
    <div className="clientes-page">
      <nav className="clientes-navbar">
        <div className="clientes-navbar__logo">
          <span>JACKETS</span>
          <span>CORP</span>
        </div>
        <div className="clientes-navbar__links">
          <button className="clientes-btn-logout" onClick={handleRegresar}>
            ← Dashboard
          </button>
        </div>
      </nav>

      <div className="clientes-hero">
        <h1 className="clientes-hero__title">Gestión de Clientes</h1>
        <p className="clientes-hero__subtitle">
          {isAdmin
            ? "Módulo de registro y administración de clientes — "
            : "Directorio de consulta de clientes — "}
          <b>JacketsCorp</b>
        </p>
      </div>

      <main className="clientes-main">
        <div className="clientes-stats">
          <div className="clientes-stat-card">
            <span className="clientes-stat-card__label">Total Clientes</span>
            <span className="clientes-stat-card__value">{totalClientes}</span>
            <span className="clientes-stat-card__sub">registros en sistema</span>
            <span className="clientes-stat-card__live">Datos en tiempo real</span>
          </div>
          <div className="clientes-stat-card clientes-stat-card--red">
            <span className="clientes-stat-card__label">Registrados este Mes</span>
            <span className="clientes-stat-card__value">{totalClientes}</span>
            <span className="clientes-stat-card__sub">nuevos clientes</span>
          </div>
          <div className="clientes-stat-card clientes-stat-card--green">
            <span className="clientes-stat-card__label">Con Email</span>
            <span className="clientes-stat-card__value">{conEmail}</span>
            <span className="clientes-stat-card__sub">con correo registrado</span>
          </div>
        </div>

        <div className="clientes-toolbar">
          <h2 className="clientes-toolbar__title">👥 Registro de Clientes</h2>
          <div className="clientes-toolbar__right">
            <div className="clientes-search-wrap">
              <svg
                className="clientes-search-wrap__icon"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                className="clientes-search-wrap__input"
                placeholder="Buscar cliente..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {isAdmin && (
              <button className="clientes-btn clientes-btn--primary" onClick={openNew}>
                ＋ Nuevo Cliente
              </button>
            )}
          </div>
        </div>

        <div className="clientes-table-card">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Dirección</th>
                {isAdmin && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} style={{ textAlign: "center" }}>
                    <span className="clientes-spinner" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4}>
                    <div className="clientes-empty-state">
                      <svg
                        className="clientes-empty-state__icon"
                        width="52"
                        height="52"
                        fill="none"
                        stroke="#b0bcd4"
                        strokeWidth="1.4"
                        viewBox="0 0 24 24"
                      >
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      <p className="clientes-empty-state__title">No hay clientes registrados aún.</p>
                      {isAdmin && (
                        <span className="clientes-empty-state__sub">
                          Haz clic en <b>"＋ Nuevo Cliente"</b> para agregar el primero.
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id}>
                    <td data-label="Cliente">
                      <div className="clientes-cliente-info">
                        <div className="clientes-avatar">{initials(c.nombre)}</div>
                        <div>
                          <div className="clientes-cliente-info__nombre">{c.nombre}</div>
                          <div className="clientes-cliente-info__id">ID: {c.id}</div>
                        </div>
                      </div>
                    </td>
                    <td data-label="Teléfono">📞 {c.telefono}</td>
                    <td data-label="Email">✉️ {c.email}</td>
                    <td data-label="Dirección">📍 {c.direccion}</td>
                    {isAdmin && (
                      <td data-label="Acciones">
                        <div className="clientes-td-actions">
                          <button className="clientes-btn clientes-btn--edit" onClick={() => openEdit(c)}>
                            ✏️ Editar
                          </button>
                          <button className="clientes-btn clientes-btn--del" onClick={() => setConfirm(c.id)}>
                            🗑 Eliminar
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      <footer className="clientes-footer">
        <div className="clientes-footer__logo">
          Jackets <span>Corp</span>
        </div>
        <span>Tu tienda de chaquetas de confianza. Calidad y estilo en cada prenda.</span>
      </footer>

      {modal && isAdmin && (
        <div className="clientes-overlay" onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="clientes-modal">
            <div className="clientes-modal__header">
              <h3 className="clientes-modal__title">
                {modal === "new" ? "👤 Nuevo Cliente" : "✏️ Editar Cliente"}
              </h3>
              <button className="clientes-modal__close" onClick={closeModal}>✕</button>
            </div>

            <div className="clientes-modal__body">
              <div className="clientes-form-grid">
                {modal === "edit" && (
                  <div className="clientes-field clientes-field--full">
                    <label>ID de Cliente</label>
                    <input readOnly value={form.id} />
                  </div>
                )}

                <div className="clientes-field clientes-field--full">
                  <label>Nombre Completo</label>
                  <input
                    type="text"
                    placeholder="Ej: María García"
                    value={form.nombre}
                    className={errors.nombre ? "clientes-input-error" : ""}
                    onChange={(e) => setField("nombre", e.target.value)}
                  />
                  {errors.nombre && <span className="clientes-field__error">{errors.nombre}</span>}
                </div>

                <div className="clientes-field">
                  <label>Teléfono</label>
                  <input
                    type="tel"
                    placeholder="Ej: 3001234567"
                    value={form.telefono}
                    className={errors.telefono ? "clientes-input-error" : ""}
                    onChange={(e) => setField("telefono", e.target.value)}
                  />
                  {errors.telefono && <span className="clientes-field__error">{errors.telefono}</span>}
                </div>

                <div className="clientes-field">
                  <label>Email</label>
                  <input
                    type="email"
                    placeholder="Ej: maria@correo.com"
                    value={form.email}
                    className={errors.email ? "clientes-input-error" : ""}
                    onChange={(e) => setField("email", e.target.value)}
                  />
                  {errors.email && <span className="clientes-field__error">{errors.email}</span>}
                </div>

                <div className="clientes-field clientes-field--full">
                  <label>Dirección</label>
                  <input
                    type="text"
                    placeholder="Ej: Calle 123 #45-67, Bogotá"
                    value={form.direccion}
                    className={errors.direccion ? "clientes-input-error" : ""}
                    onChange={(e) => setField("direccion", e.target.value)}
                  />
                  {errors.direccion && <span className="clientes-field__error">{errors.direccion}</span>}
                </div>
              </div>
            </div>

            <div className="clientes-modal__footer">
              <button className="clientes-btn clientes-btn--secondary" onClick={closeModal}>
                Cancelar
              </button>
              <button className="clientes-btn clientes-btn--primary" onClick={handleSave}>
                {modal === "new" ? "Guardar Cliente" : "Actualizar Cliente"}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirm && isAdmin && (
        <div
          className="clientes-overlay clientes-overlay--top"
          onClick={(e) => e.target === e.currentTarget && setConfirm(null)}
        >
          <div className="clientes-confirm-box">
            <div className="clientes-confirm-box__icon">🗑️</div>
            <h4 className="clientes-confirm-box__title">¿Eliminar cliente?</h4>
            <p className="clientes-confirm-box__text">
              Esta acción no se puede deshacer. El cliente será eliminado permanentemente del sistema.
            </p>
            <div className="clientes-confirm-box__actions">
              <button className="clientes-btn clientes-btn--secondary" onClick={() => setConfirm(null)}>
                Cancelar
              </button>
              <button className="clientes-btn clientes-btn--danger" onClick={handleDelete}>
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="clientes-toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`clientes-toast clientes-toast--${t.type}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}