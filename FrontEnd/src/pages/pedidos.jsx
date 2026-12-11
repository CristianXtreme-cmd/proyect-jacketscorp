import { useState, useEffect, useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextInstance";
import "./pedidos.css";

const API_BASE = "http://127.0.0.1:8000/api";
const API_URL = `${API_BASE}/pedidos`;
const INVENTARIO_URL = `${API_BASE}/inventarios`;

const EMPTY_FORM = {
  id_producto: "",
  nombre_producto: "",
  talla: "",
  color: "",
  cantidad: "1",
  nombre_cliente: "",
  telefono: "",
  direccion: "",
  estado: "Pendiente",
};

const ESTADOS_ADMIN = ["Pendiente", "En proceso", "Entregado", "Cancelado"];

const STATUS_BADGE = {
  Entregado:    "badge-teal",
  "En proceso": "badge-blue",
  Pendiente:    "badge-gold",
  Cancelado:    "badge-red",
};

const STATUS_EMOJI = {
  Entregado:    "✅",
  "En proceso": "🔄",
  Pendiente:    "⏳",
  Cancelado:    "❌",
};

const getPedidoCode = (p) =>
  p?.codigo_registro || `JC-2026-${String(p?.id || 0).padStart(4, "0")}`;

function Toast({ toasts }) {
  return (
    <div className="toast-wrap">
      {toasts.map((t) => (
        <div key={t.id} className="toast" style={{ borderLeftColor: t.color }}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

function StatCard({ icon, iconClass, num, label }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${iconClass}`}>{icon}</div>
      <div>
        <div className="stat-num">{num}</div>
        <div className="stat-lbl">{label}</div>
      </div>
    </div>
  );
}

function FormModal({
  open,
  editingId,
  form,
  isAdmin,
  inventarios,
  onChange,
  onSelectInventario,
  onSave,
  onClose,
}) {
  if (!open) return null;

  return (
    <div className="modal-overlay-fixed">
      <div className="modal-window">
        <div className="modal-header-dark">
          <h2>{editingId ? "✏️ Editar Pedido" : "➕ Nuevo Pedido"}</h2>
          <button type="button" className="close-btn-x" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body-scroll">
          <div className="form-grid-layout">
            {!editingId && inventarios.length > 0 && (
              <div className="input-field full-width">
                <label>Seleccionar desde Inventario (descuenta stock automáticamente)</label>
                <select
                  value={form.id_producto || ""}
                  onChange={(e) => onSelectInventario(e.target.value)}
                >
                  <option value="">-- Escribir producto manualmente --</option>
                  {inventarios.map((item) => {
                    const prodId = item.id_producto ?? item.id_inventario;
                    return (
                      <option
                        key={item.id_inventario ?? prodId}
                        value={prodId}
                        disabled={(Number(item.cantidad) || 0) <= 0}
                      >
                        {item.nombre} — Stock: {item.cantidad}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="input-field">
              <label>Nombre del Producto</label>
              <input
                type="text"
                placeholder="Ej. Chaqueta Cuero"
                value={form.nombre_producto || ""}
                onChange={(e) => onChange("nombre_producto", e.target.value)}
              />
            </div>

            <div className="input-field">
              <label>Talla</label>
              <select
                value={form.talla || ""}
                onChange={(e) => onChange("talla", e.target.value)}
              >
                <option value="">Seleccionar</option>
                {["XS", "S", "M", "L", "XL", "XXL"].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="input-field">
              <label>Color</label>
              <input
                type="text"
                placeholder="Negro, Café..."
                value={form.color || ""}
                onChange={(e) => onChange("color", e.target.value)}
              />
            </div>

            <div className="input-field">
              <label>Cantidad</label>
              <input
                type="number"
                min="1"
                step="1"
                value={form.cantidad ?? "1"}
                onChange={(e) => {
                  const digitsOnly = String(e.target.value || "").replace(/[^0-9]/g, "");
                  onChange("cantidad", digitsOnly);
                }}
              />
            </div>

            <div className="input-field">
              <label>Nombre del Cliente</label>
              <input
                type="text"
                placeholder="Nombre completo"
                value={form.nombre_cliente || ""}
                onChange={(e) => onChange("nombre_cliente", e.target.value)}
              />
            </div>

            <div className="input-field">
              <label>Teléfono</label>
              <input
                type="tel"
                placeholder="+57 300 000 0000"
                value={form.telefono || ""}
                onChange={(e) => onChange("telefono", e.target.value)}
              />
            </div>

            <div className="input-field full-width">
              <label>Dirección de Envío</label>
              <input
                type="text"
                placeholder="Dirección exacta"
                value={form.direccion || ""}
                onChange={(e) => onChange("direccion", e.target.value)}
              />
            </div>

            {isAdmin && (
              <div className="input-field">
                <label>Estado del Pedido</label>
                <select
                  value={form.estado || "Pendiente"}
                  onChange={(e) => onChange("estado", e.target.value)}
                >
                  {ESTADOS_ADMIN.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_EMOJI[st] || "⏳"} {st}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer-btns">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-save-action" onClick={onSave}>
            {editingId ? "Actualizar" : "Crear Pedido"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Pedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [cancelingId, setCancelingId] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);

  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);

  const dashboardRoute = useMemo(
    () => (isAdmin ? "/dashboard" : "/dashboarduser"),
    [isAdmin]
  );

  const getAuthHeaders = useCallback((extra = {}) => {
    const token = localStorage.getItem("token");
    return {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  }, []);

  const addToast = useCallback((msg, color = "#12c4a2") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, color }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  const handleCopyCode = (codigo) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(codigo).then(() => {
        addToast(`📋 Código ${codigo} copiado`, "#3b82f6");
      });
    }
  };

  const fetchCurrentUser = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/me`, { headers: getAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      const userObj = data?.user || data?.data || data;
      setIsAdmin(String(userObj?.role || "").toLowerCase() === "admin");
      setCurrentUserId(userObj?.id ?? null);
    } catch {
      setIsAdmin(false);
      setCurrentUserId(null);
    }
  }, [getAuthHeaders]);

  const fetchPedidos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(API_URL, { headers: getAuthHeaders() });
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.data ?? [];
      setPedidos(Array.isArray(list) ? list : []);
    } catch {
      addToast("❌ Error al cargar datos", "#e8132a");
    } finally {
      setLoading(false);
    }
  }, [addToast, getAuthHeaders]);

  const fetchInventarios = useCallback(async () => {
    try {
      const res = await fetch(INVENTARIO_URL, { headers: getAuthHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      setInventarios(Array.isArray(data) ? data : data.data ?? []);
    } catch {
      setInventarios([]);
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    fetchCurrentUser();
    fetchPedidos();
    fetchInventarios();
  }, [fetchCurrentUser, fetchPedidos, fetchInventarios]);

  const handleInputChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectInventario = (selectedId) => {
    if (!selectedId) {
      setForm((prev) => ({ ...prev, id_producto: "" }));
      return;
    }
    const found = inventarios.find(
      (i) => String(i.id_producto ?? i.id_inventario) === String(selectedId)
    );
    if (found) {
      setForm((prev) => ({
        ...prev,
        id_producto: found.id_producto ?? found.id_inventario,
        nombre_producto: found.nombre || prev.nombre_producto,
      }));
    }
  };

  const startCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, estado: "Pendiente" });
    fetchInventarios();
    setFormOpen(true);
  };

  const startEdit = (p) => {
    if (!isAdmin) return;
    setEditingId(p.id);
    setForm({
      ...EMPTY_FORM,
      ...p,
      cantidad: String(p.cantidad ?? 1),
      telefono: String(p.telefono ?? ""),
      estado: p.estado || "Pendiente",
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `${API_URL}/${editingId}` : API_URL;
    const cantNum = Math.max(1, Number(form.cantidad) || 1);
    const basePayload = isAdmin ? form : { ...form, estado: "Pendiente" };

    const payload = {
      ...basePayload,
      cantidad: cantNum,
      telefono: String(basePayload.telefono || "").trim(),
      ...(basePayload.id_producto ? { id_producto: Number(basePayload.id_producto) } : {}),
    };

    try {
      const res = await fetch(url, {
        method,
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        const codigoCreado = data?.codigo_registro || data?.data?.codigo_registro;
        addToast(
          editingId
            ? "✅ Pedido actualizado"
            : codigoCreado
              ? `✅ Pedido creado · Código: ${codigoCreado}`
              : "✅ Pedido creado y stock descontado"
        );
        await Promise.all([fetchPedidos(), fetchInventarios()]);
        setFormOpen(false);
      } else {
        const firstValidationError = data.errors
          ? Object.values(data.errors).flat()[0]
          : null;
        addToast(
          firstValidationError || data.message || "❌ No se pudo guardar el pedido",
          "#e8132a"
        );
      }
    } catch {
      addToast("❌ Error al procesar", "#e8132a");
    }
  };

  const handleCancelPedido = async () => {
    if (!cancelingId) return;
    try {
      const res = await fetch(`${API_URL}/${cancelingId}/cancelar`, {
        method: "PATCH",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        addToast("🚫 Pedido cancelado y stock repuesto", "#f59e0b");
        setCancelingId(null);
        await Promise.all([fetchPedidos(), fetchInventarios()]);
      } else {
        addToast(data.message || "❌ No se pudo cancelar el pedido", "#e8132a");
      }
    } catch {
      addToast("❌ Error al cancelar el pedido", "#e8132a");
    }
  };

  const handleDelete = async () => {
    if (!isAdmin || !deletingId) return;
    try {
      const res = await fetch(`${API_URL}/${deletingId}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setPedidos((prev) => prev.filter((p) => p.id !== deletingId));
        addToast("🗑️ Pedido eliminado correctamente", "#e8132a");
        setDeletingId(null);
      } else {
        addToast("❌ No tienes permisos para eliminar", "#e8132a");
      }
    } catch {
      addToast("❌ Error al eliminar", "#e8132a");
    }
  };

  const handleLogout = async () => {
    if (logout) await logout();
    navigate("/login", { replace: true });
  };

  const scopedPedidos = useMemo(() => {
    if (isAdmin) return pedidos;
    if (currentUserId == null) return [];
    return pedidos.filter(
      (p) => p.user_id != null && Number(p.user_id) === Number(currentUserId)
    );
  }, [pedidos, isAdmin, currentUserId]);

  const filteredData = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedPedidos.filter((p) => {
      if (!q) return true;
      const codigo = getPedidoCode(p).toLowerCase();
      return (
        codigo.includes(q) ||
        p.nombre_producto?.toLowerCase().includes(q) ||
        p.nombre_cliente?.toLowerCase().includes(q)
      );
    });
  }, [scopedPedidos, query]);

  const stats = useMemo(
    () => ({
      total: scopedPedidos.length,
      entregados: scopedPedidos.filter((p) => p.estado === "Entregado").length,
      pendientes: scopedPedidos.filter(
        (p) => p.estado === "Pendiente" || p.estado === "En proceso"
      ).length,
      cancelados: scopedPedidos.filter((p) => p.estado === "Cancelado").length,
    }),
    [scopedPedidos]
  );

  return (
    <div className="pedidos-page main-layout">
      <nav className="pedidos-navbar">
        <div className="brand">JACKETS<span>CORP</span></div>
        <div className="nav-menu">
          <button className="nav-link" onClick={() => navigate(dashboardRoute)}>Inicio</button>
          <button className="nav-link" onClick={() => navigate("/")}>Página Principal</button>
          <button className="nav-link active">Pedidos</button>
          <button className="nav-link logout" onClick={handleLogout}>Salir</button>
        </div>
      </nav>

      <header className="page-header">
        <div className="header-row">
          <div>
            <h1>{isAdmin ? "Gestión de Pedidos" : "Mis Pedidos"}</h1>
            <p>
              {isAdmin
                ? "Administra las ventas, estados y entregas de JacketsCorp."
                : "Solicita nuevos pedidos, revisa su código de registro o cancela los que estén pendientes."}
            </p>
          </div>
          <button className="btn-back-dashboard" onClick={() => navigate(dashboardRoute)}>
            ← Volver al Dashboard
          </button>
        </div>
      </header>

      <main className="pedidos-container">
        <div className="stats-grid">
          <StatCard icon="📦" iconClass="bg-blue" num={stats.total} label="Total Pedidos" />
          <StatCard icon="✅" iconClass="bg-teal" num={stats.entregados} label="Entregados" />
          <StatCard icon="⏳" iconClass="bg-gold" num={stats.pendientes} label="En espera" />
          <StatCard icon="❌" iconClass="bg-red" num={stats.cancelados} label="Cancelados" />
        </div>

        <div className="actions-bar">
          <div className="search-box">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Buscar por código, producto o cliente..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button className="btn-add" onClick={startCreate}>➕ Crear Nuevo Pedido</button>
        </div>

        <div className="table-wrapper">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Producto</th>
                <th>Talla</th>
                <th>Cliente</th>
                <th>Estado</th>
                <th style={{ textAlign: "center" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="loading-text">Cargando base de datos...</td>
                </tr>
              ) : filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="loading-text">No hay pedidos registrados.</td>
                </tr>
              ) : (
                filteredData.map((p) => {
                  const estadoActual = p.estado || "Pendiente";
                  const puedeCancelar =
                    estadoActual !== "Entregado" && estadoActual !== "Cancelado";
                  const codigo = getPedidoCode(p);

                  return (
                    <tr key={p.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(codigo)}
                          title="Copiar código de registro"
                          style={{
                            background: "#e0f2fe",
                            color: "#0369a1",
                            border: "1px solid #bae6fd",
                            fontWeight: 700,
                            fontSize: "0.78rem",
                            padding: "5px 9px",
                            borderRadius: 6,
                            cursor: "pointer"
                          }}
                        >
                          {codigo}
                        </button>
                      </td>
                      <td className="font-bold">{p.nombre_producto}</td>
                      <td><span className="talla-badge">{p.talla || "-"}</span></td>
                      <td>{p.nombre_cliente}</td>
                      <td>
                        <span
                          className={`status-pill ${
                            STATUS_BADGE[estadoActual] || "badge-gold"
                          }`}
                        >
                          {STATUS_EMOJI[estadoActual] || "⏳"} {estadoActual}
                        </span>
                      </td>
                      <td>
                        <div className="action-btns">
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                className="edit-icon"
                                onClick={() => startEdit(p)}
                              >
                                ✏️
                              </button>
                              <button
                                type="button"
                                className="delete-icon"
                                onClick={() => setDeletingId(p.id)}
                              >
                                🗑️
                              </button>
                            </>
                          )}
                          {!isAdmin && puedeCancelar && (
                            <button
                              type="button"
                              className="btn-cancel-pedido"
                              onClick={() => setCancelingId(p.id)}
                            >
                              Cancelar
                            </button>
                          )}
                          {!isAdmin && !puedeCancelar && (
                            <span className="text-muted-action">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>

      <FormModal
        open={formOpen}
        editingId={editingId}
        form={form}
        isAdmin={isAdmin}
        inventarios={inventarios}
        onChange={handleInputChange}
        onSelectInventario={handleSelectInventario}
        onSave={handleSave}
        onClose={() => setFormOpen(false)}
      />

      {cancelingId && (
        <div className="modal-overlay-fixed">
          <div className="confirm-box">
            <div className="warning-icon">🚫</div>
            <h3>¿Cancelar este pedido?</h3>
            <p>El estado del pedido cambiará a Cancelado y se repondrá el stock.</p>
            <div className="confirm-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCancelingId(null)}
              >
                Volver
              </button>
              <button
                type="button"
                className="btn btn-danger-action"
                onClick={handleCancelPedido}
              >
                Sí, cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingId && isAdmin && (
        <div className="modal-overlay-fixed">
          <div className="confirm-box">
            <div className="warning-icon">⚠️</div>
            <h3>¿Estás seguro?</h3>
            <p>El pedido será eliminado permanentemente de JacketsCorp.</p>
            <div className="confirm-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDeletingId(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger-action"
                onClick={handleDelete}
              >
                Eliminar ahora
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}