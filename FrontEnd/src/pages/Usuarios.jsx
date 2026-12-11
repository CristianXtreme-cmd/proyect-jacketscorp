import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { getUsers, updateUserStatus, registerAdminUser } from "../services/api";
import "./Usuarios.css";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export default function Usuarios() {
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0 });
  const [lastSync, setLastSync] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [showAdminForm, setShowAdminForm] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [adminForm, setAdminForm] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });

  const fetchUsers = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setFeedback({ type: "", text: "" });

    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== "all") params.status = statusFilter;

      const data = await getUsers(params);
      setUsers(data.users || []);
      setSummary(data.summary || { total: 0, active: 0, inactive: 0 });
      setLastSync(data.refreshed_at || new Date().toLocaleString());
    } catch (err) {
      setFeedback({
        type: "danger",
        text: err.response?.data?.message || err.message || "No se pudieron cargar los usuarios.",
      });
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchUsers(true);
    }, ONE_DAY_MS);

    return () => clearInterval(interval);
  }, [fetchUsers]);

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });

    if (adminForm.password !== adminForm.password_confirmation) {
      setFeedback({
        type: "danger",
        text: "Las contraseñas no coinciden.",
      });
      return;
    }

    setCreatingAdmin(true);
    try {
      const res = await registerAdminUser(adminForm);
      setFeedback({
        type: "success",
        text: res.message || "Administrador registrado correctamente.",
      });
      setAdminForm({
        name: "",
        email: "",
        password: "",
        password_confirmation: "",
      });
      setShowPassword(false);
      setShowPasswordConfirm(false);
      setShowAdminForm(false);
      await fetchUsers();
    } catch (err) {
      const validationMsg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(" ")
        : null;
      setFeedback({
        type: "danger",
        text:
          validationMsg ||
          err.response?.data?.message ||
          err.message ||
          "No se pudo registrar el administrador.",
      });
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleToggleStatus = async (targetUser) => {
    const nextActive = !targetUser.is_active;
    setUpdatingId(targetUser.id);
    setFeedback({ type: "", text: "" });

    try {
      const res = await updateUserStatus(targetUser.id, nextActive);
      const updatedUser = res.user;

      setUsers((prev) => {
        const nextList = prev.map((u) =>
          u.id === targetUser.id ? { ...u, ...updatedUser } : u
        );
        setSummary({
          total: nextList.length,
          active: nextList.filter((u) => u.is_active).length,
          inactive: nextList.filter((u) => !u.is_active).length,
        });
        return nextList;
      });

      setFeedback({
        type: "success",
        text: res.message || `Usuario ${nextActive ? "activado" : "desactivado"}.`,
      });
    } catch (err) {
      setFeedback({
        type: "danger",
        text: err.response?.data?.message || err.message || "No se pudo cambiar el estado del usuario.",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="usuarios-layout">
      <header className="usuarios-header">
        <div className="usuarios-container usuarios-header-inner">
          <div>
            <h1 className="usuarios-title">Gestión de Usuarios</h1>
            <p className="usuarios-subtitle">
              Actualización diaria programada · Última sincronización: {lastSync || "—"}
            </p>
          </div>
          <div className="usuarios-actions-top">
            <button
              type="button"
              className="btn-usuarios-create-admin"
              onClick={() => setShowAdminForm((prev) => !prev)}
            >
              <i className="fas fa-user-shield me-1"></i>{" "}
              {showAdminForm ? "Cerrar Registro Admin" : "Registrar Admin"}
            </button>
            <button
              type="button"
              className="btn-usuarios-refresh"
              onClick={() => fetchUsers()}
              disabled={loading}
            >
              <i className="fas fa-sync-alt me-1"></i> Actualizar
            </button>
            <Link to="/dashboard" className="btn-usuarios-back">
              <i className="fas fa-arrow-left"></i> Volver al Panel
            </Link>
          </div>
        </div>
      </header>

      <main className="usuarios-container">
        {showAdminForm && (
          <section className="usuarios-admin-form-card">
            <h2 className="usuarios-admin-form-title">Registrar Nuevo Administrador</h2>
            <form onSubmit={handleCreateAdmin}>
              <div className="usuarios-admin-form-grid">
                <input
                  type="text"
                  className="usuarios-input"
                  placeholder="Nombre completo"
                  value={adminForm.name}
                  onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                  required
                />
                <input
                  type="email"
                  className="usuarios-input"
                  placeholder="Correo electrónico"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  required
                />

                <div className="usuarios-password-wrapper">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="usuarios-input"
                    placeholder="Contraseña (mín. 8 caracteres)"
                    value={adminForm.password}
                    onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    className="btn-toggle-pass-admin"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? "Ocultar" : "Ver"}
                  </button>
                </div>

                <div className="usuarios-password-wrapper">
                  <input
                    type={showPasswordConfirm ? "text" : "password"}
                    className="usuarios-input"
                    placeholder="Confirmar contraseña"
                    value={adminForm.password_confirmation}
                    onChange={(e) =>
                      setAdminForm({ ...adminForm, password_confirmation: e.target.value })
                    }
                    required
                  />
                  <button
                    type="button"
                    className="btn-toggle-pass-admin"
                    onClick={() => setShowPasswordConfirm((prev) => !prev)}
                  >
                    {showPasswordConfirm ? "Ocultar" : "Ver"}
                  </button>
                </div>
              </div>
              <div className="usuarios-admin-form-actions">
                <button
                  type="button"
                  className="btn-cancel-admin"
                  onClick={() => setShowAdminForm(false)}
                  disabled={creatingAdmin}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-save-admin" disabled={creatingAdmin}>
                  {creatingAdmin ? "Registrando..." : "Guardar Administrador"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="usuarios-summary-grid">
          <div className="usuarios-stat-card">
            <div className="usuarios-stat-label">Total usuarios</div>
            <div className="usuarios-stat-value">{summary.total}</div>
          </div>
          <div className="usuarios-stat-card usuarios-stat-card--active">
            <div className="usuarios-stat-label">Activos</div>
            <div className="usuarios-stat-value usuarios-stat-value--active">
              {summary.active}
            </div>
          </div>
          <div className="usuarios-stat-card usuarios-stat-card--inactive">
            <div className="usuarios-stat-label">Inactivos</div>
            <div className="usuarios-stat-value usuarios-stat-value--inactive">
              {summary.inactive}
            </div>
          </div>
        </section>

        <section className="usuarios-filters-bar">
          <input
            type="text"
            className="usuarios-input"
            placeholder="Buscar por nombre o correo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="usuarios-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">Todos los estados</option>
            <option value="active">Solo activos</option>
            <option value="inactive">Solo inactivos</option>
          </select>
        </section>

        {feedback.text && (
          <div className={`alert alert-${feedback.type}`} role="alert">
            {feedback.text}
          </div>
        )}

        <section className="usuarios-table-card">
          <div className="usuarios-table-responsive">
            <table className="usuarios-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Registro</th>
                  <th className="text-end">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      Cargando usuarios...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      No se encontraron usuarios.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isActive = Boolean(u.is_active);
                    const isBusy = updatingId === u.id;

                    return (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td>{u.name}</td>
                        <td>{u.email}</td>
                        <td>
                          <span className="role-badge">{u.role}</span>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              isActive ? "status-badge--active" : "status-badge--inactive"
                            }`}
                          >
                            {isActive ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        <td>
                          {u.created_at
                            ? new Date(u.created_at).toLocaleDateString()
                            : "—"}
                        </td>
                        <td className="text-end">
                          {isActive ? (
                            <button
                              type="button"
                              className="btn-toggle-status btn-toggle-status--deactivate"
                              disabled={isBusy}
                              onClick={() => handleToggleStatus(u)}
                            >
                              {isBusy ? "Actualizando..." : "Desactivar"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-toggle-status btn-toggle-status--activate"
                              disabled={isBusy}
                              onClick={() => handleToggleStatus(u)}
                            >
                              {isBusy ? "Actualizando..." : "Activar"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}