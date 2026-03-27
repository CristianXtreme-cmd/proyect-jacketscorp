import { useState, useEffect } from "react";
import "./Clientes.css";
import { useNavigate } from "react-router-dom";

/* ─────────────────────────────────────────
   HELPERS
───────────────────────────────────────── */
const initials = name =>
  name.trim().split(" ").slice(0, 2).map(w => w[0]).join("").toUpperCase();

const isValidEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const EMPTY_FORM = { id: "", nombre: "", telefono: "", email: "", direccion: "" };

/* ─────────────────────────────────────────
   COMPONENTE PRINCIPAL
───────────────────────────────────────── */
export default function ClientesPage() {

  /* ── Navigate ── */
  const navigate = useNavigate();
  const handleRegresar = () => navigate(-1);

  /* ── Estado ── */
  const [clientes, setClientes] = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [search,   setSearch]   = useState("");
  const [modal,    setModal]    = useState(null);
  const [confirm,  setConfirm]  = useState(null);
  const [toasts,   setToasts]   = useState([]);
  const [form,     setForm]     = useState(EMPTY_FORM);
  const [errors,   setErrors]   = useState({});

  /* ── URL base ── */
  const API = "http://127.0.0.1:8000/api/clientes";

  function authHeaders() {
    const token = localStorage.getItem("token");
    return {
      "Content-Type": "application/json",
      ...(token ? { "Authorization": `Bearer ${token}` } : {}),
    };
  }

  async function fetchClientes() {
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
  }

  async function createCliente(payload) {
    const res = await fetch(API, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.status === 401) throw new Error("No autorizado");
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
    const data = await res.json();
    if (res.status === 401) throw new Error("No autorizado");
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
    if (res.status === 401) throw new Error("No autorizado");
    if (res.status === 404) throw new Error("Cliente no encontrado");
    if (!res.ok) throw new Error("Error al eliminar");
  }

  useEffect(() => { fetchClientes(); }, []);

  const filtered = clientes.filter(c =>
    (c.nombre    ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (c.telefono  ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (c.email     ?? "").toLowerCase().includes(search.toLowerCase()) ||
    (c.direccion ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const totalClientes = filtered.length;
  const conEmail      = filtered.filter(c => c.email).length;

  function validate() {
    const e = {};
    if (!form.nombre.trim())       e.nombre    = "El nombre es obligatorio.";
    if (!form.telefono.trim())     e.telefono  = "El teléfono es obligatorio.";
    if (!isValidEmail(form.email)) e.email     = "Ingresa un email válido.";
    if (!form.direccion.trim())    e.direccion = "La dirección es obligatoria.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function applyBackendErrors(validationErrors) {
    const e = {};
    if (validationErrors.nombre)    e.nombre    = validationErrors.nombre[0];
    if (validationErrors.telefono)  e.telefono  = validationErrors.telefono[0];
    if (validationErrors.email)     e.email     = validationErrors.email[0];
    if (validationErrors.direccion) e.direccion = validationErrors.direccion[0];
    setErrors(e);
  }

  function openNew() {
    setForm(EMPTY_FORM);
    setErrors({});
    setModal("new");
  }

  function openEdit(c) {
    setForm({
      id:        c.id,
      nombre:    c.nombre    ?? "",
      telefono:  c.telefono  ?? "",
      email:     c.email     ?? "",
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
    if (!validate()) {
      showToast("Completa los campos correctamente.", "error");
      return;
    }

    const payload = {
      nombre:    form.nombre.trim(),
      telefono:  form.telefono.trim(),
      email:     form.email.trim(),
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
        showToast("⚠️ Sesión expirada. Vuelve a iniciar sesión.", "error");
      } else {
        showToast("❌ Error al guardar. Intenta de nuevo.", "error");
      }
    }
  }

  async function handleDelete() {
    try {
      await deleteCliente(confirm);
      showToast("🗑️ Cliente eliminado.", "error");
      setConfirm(null);
      fetchClientes();
    } catch (err) {
      if (err?.message === "No autorizado") {
        showToast("⚠️ Sesión expirada. Vuelve a iniciar sesión.", "error");
      } else {
        showToast("❌ Error al eliminar.", "error");
      }
    }
  }

  function showToast(msg, type = "success") {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  }

  const setField = (key, val) => setForm(f => ({ ...f, [key]: val }));

  /* ─────────────────────────────────────────
     RENDER
  ───────────────────────────────────────── */
  return (
    <div className="clientes-page">

      {/* ── NAVBAR ── */}
      <nav className="clientes-navbar">
        <div className="clientes-navbar__logo">
          <span>JACKETS</span><span>CORP</span>
        </div>
        <div className="clientes-navbar__links">
          <button className="clientes-btn-logout" onClick={handleRegresar}>
            ⏻ Regresar
          </button>
        </div>
      </nav>

      {/* ── HERO ── */}
      <div className="clientes-hero">
        <h1 className="clientes-hero__title">Gestión de Clientes</h1>
        <p className="clientes-hero__subtitle">
          Módulo de registro y administración de clientes — <b>JacketsCorp</b>
        </p>
      </div>

      {/* ── MAIN ── */}
      <main className="clientes-main">

        {/* Stats */}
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

        {/* Toolbar */}
        <div className="clientes-toolbar">
          <h2 className="clientes-toolbar__title">👥 Registro de Clientes</h2>
          <div className="clientes-toolbar__right">
            <div className="clientes-search-wrap">
              <svg className="clientes-search-wrap__icon" width="14" height="14" fill="none"
                   stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <input
                className="clientes-search-wrap__input"
                placeholder="Buscar cliente..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <button className="clientes-btn clientes-btn--primary" onClick={openNew}>
              ＋ Nuevo Cliente
            </button>
          </div>
        </div>

        {/* Tabla */}
        <div className="clientes-table-card">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Dirección</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center" }}>
                    <span className="clientes-spinner" />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="clientes-empty-state">
                      <svg className="clientes-empty-state__icon" width="52" height="52"
                           fill="none" stroke="#b0bcd4" strokeWidth="1.4" viewBox="0 0 24 24">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      <p className="clientes-empty-state__title">No hay clientes registrados aún.</p>
                      <span className="clientes-empty-state__sub">
                        Haz clic en <b>"＋ Nuevo Cliente"</b> para agregar el primero.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(c => (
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </main>

      {/* ── FOOTER ── */}
      <footer className="clientes-footer">
        <div className="clientes-footer__logo">Jackets <span>Corp</span></div>
        <span>Tu tienda de chaquetas de confianza. Calidad y estilo en cada prenda.</span>
      </footer>

      {/* ── MODAL Agregar / Editar ── */}
      {modal && (
        <div
          className="clientes-overlay"
          onClick={e => e.target === e.currentTarget && closeModal()}
        >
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
                    onChange={e => setField("nombre", e.target.value)}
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
                    onChange={e => setField("telefono", e.target.value)}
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
                    onChange={e => setField("email", e.target.value)}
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
                    onChange={e => setField("direccion", e.target.value)}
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

      {/* ── MODAL Confirmar eliminación ── */}
      {confirm && (
        <div
          className="clientes-overlay clientes-overlay--top"
          onClick={e => e.target === e.currentTarget && setConfirm(null)}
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

      {/* ── TOASTS ── */}
      <div className="clientes-toast-wrap">
        {toasts.map(t => (
          <div key={t.id} className={`clientes-toast clientes-toast--${t.type}`}>
            {t.msg}
          </div>
        ))}
      </div>

    </div>
  );
}