import { useState, useEffect, useCallback } from "react";
import "./pedidos.css";

/* ── CONFIGURACIÓN DE API ── */
const API_URL = "http://localhost:8000/api/pedidos";

const EMPTY_FORM = {
  nombre_producto: "", 
  talla: "", 
  color: "", 
  cantidad: 1,
  nombre_cliente: "", 
  telefono: "", 
  direccion: "", 
  estado: "Pendiente",
};

const STATUS_BADGE = {
  Entregado:   "badge-teal",
  "En proceso": "badge-blue",
  Pendiente:   "badge-gold",
  Cancelado:   "badge-red",
};

const STATUS_EMOJI = {
  Entregado:    "✅",
  "En proceso": "🔄",
  Pendiente:    "⏳",
  Cancelado:    "❌",
};

/* ══════════════════════════════════════════
   COMPONENTES AUXILIARES (UI)
══════════════════════════════════════════ */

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

/* ══════════════════════════════════════════
   MODAL DE FORMULARIO (CORREGIDO)
══════════════════════════════════════════ */

function FormModal({ open, editingId, form, onChange, onSave, onClose }) {
  // CRÍTICO: Si no está abierto, no devuelve nada al DOM.
  if (!open) return null;

  return (
    <div className="modal-overlay-fixed">
      <div className="modal-window">
        <div className="modal-header-dark">
          <h2>{editingId ? "✏️ Editar Pedido" : "➕ Nuevo Pedido"}</h2>
          <button className="close-btn-x" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body-scroll">
          <div className="form-grid-layout">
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
              <select value={form.talla || ""} onChange={(e) => onChange("talla", e.target.value)}>
                <option value="">Seleccionar</option>
                {["XS","S","M","L","XL","XXL"].map((t) => (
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
                value={form.cantidad || 1}
                onChange={(e) => onChange("cantidad", e.target.value)}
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
                type="text"
                placeholder="+57..."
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

            <div className="input-field">
              <label>Estado del Pedido</label>
              <select value={form.estado || "Pendiente"} onChange={(e) => onChange("estado", e.target.value)}>
                <option value="Pendiente">⏳ Pendiente</option>
                <option value="En proceso">🔄 En proceso</option>
                <option value="Entregado">✅ Entregado</option>
                <option value="Cancelado">❌ Cancelado</option>
              </select>
            </div>
          </div>
        </div>

        <div className="modal-footer-btns">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-save-action" onClick={onSave}>
            {editingId ? "Actualizar" : "Crear Pedido"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════
   COMPONENTE PRINCIPAL (LÓGICA ORIGINAL)
══════════════════════════════════════════ */

export default function Pedidos() {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [toasts, setToasts] = useState([]);

  const fetchPedidos = async () => {
    setLoading(true);
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      setPedidos(Array.isArray(data) ? data : []);
    } catch (err) {
      addToast("❌ Error al cargar datos", "#e8132a");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPedidos(); }, []);

  const addToast = useCallback((msg, color = "#12c4a2") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, msg, color }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  }, []);

  const handleInputChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({ ...p });
    setFormOpen(true);
  };

  const handleSave = async () => {
    const method = editingId ? "PUT" : "POST";
    const url = editingId ? `${API_URL}/${editingId}` : API_URL;

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (res.ok) {
        addToast(editingId ? "✅ Pedido actualizado" : "✅ Pedido creado");
        fetchPedidos();
        setFormOpen(false);
      }
    } catch (err) {
      addToast("❌ Error al procesar", "#e8132a");
    }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`${API_URL}/${deletingId}`, { method: "DELETE" });
      if (res.ok) {
        setPedidos(pedidos.filter(p => p.id !== deletingId));
        addToast("🗑️ Pedido eliminado correctamente", "#e8132a");
        setDeletingId(null);
      }
    } catch (err) {
      addToast("❌ Error al eliminar", "#e8132a");
    }
  };

  const filteredData = pedidos.filter(p => 
    p.nombre_producto?.toLowerCase().includes(query.toLowerCase()) ||
    p.nombre_cliente?.toLowerCase().includes(query.toLowerCase())
  );

  const stats = {
    total: pedidos.length,
    entregados: pedidos.filter(p => p.estado === "Entregado").length,
    pendientes: pedidos.filter(p => p.estado === "Pendiente" || p.estado === "En proceso").length,
    cancelados: pedidos.filter(p => p.estado === "Cancelado").length,
  };

  return (
    <div className="main-layout">
      {/* NAVEGACIÓN */}
      <nav className="navbar">
        <div className="brand">JACKETS<span>CORP</span></div>
        <div className="nav-menu">
          <button className="nav-link">Inicio</button>
          <button className="nav-link active">Pedidos</button>
          <button className="nav-link logout">Salir</button>
        </div>
      </nav>

      {/* CABECERA */}
      <header className="page-header">
        <h1>Gestión de Pedidos</h1>
        <p>Administra las ventas y entregas de tu negocio.</p>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="container">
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
              placeholder="Buscar por producto o cliente..."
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
                <th>Producto</th>
                <th>Talla</th>
                <th>Cliente</th>
                <th>Estado</th>
                <th style={{textAlign: 'center'}}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="loading-text">Cargando base de datos...</td></tr>
              ) : filteredData.map((p) => (
                <tr key={p.id}>
                  <td className="font-bold">{p.nombre_producto}</td>
                  <td><span className="talla-badge">{p.talla}</span></td>
                  <td>{p.nombre_cliente}</td>
                  <td>
                    <span className={`status-pill ${STATUS_BADGE[p.estado]}`}>
                      {STATUS_EMOJI[p.estado]} {p.estado}
                    </span>
                  </td>
                  <td>
                    <div className="action-btns">
                      <button className="edit-icon" onClick={() => startEdit(p)}>✏️</button>
                      <button className="delete-icon" onClick={() => setDeletingId(p.id)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      {/* COMPONENTE MODAL (EL QUE FALLABA) */}
      <FormModal
        open={formOpen}
        editingId={editingId}
        form={form}
        onChange={handleInputChange}
        onSave={handleSave}
        onClose={() => setFormOpen(false)}
      />

      {/* MODAL DE CONFIRMACIÓN DE ELIMINACIÓN */}
      {deletingId && (
        <div className="modal-overlay-fixed">
          <div className="confirm-box">
            <div className="warning-icon">⚠️</div>
            <h3>¿Estás seguro?</h3>
            <p>El pedido será eliminado permanentemente de JacketsCorp.</p>
            <div className="confirm-footer">
              <button className="btn-secondary" onClick={() => setDeletingId(null)}>Cancelar</button>
              <button className="btn-danger-action" onClick={handleDelete}>Eliminar ahora</button>
            </div>
          </div>
        </div>
      )}

      <Toast toasts={toasts} />
    </div>
  );
}