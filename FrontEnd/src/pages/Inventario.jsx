import { useState, useEffect, useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextInstance";
import "./inventario.css";

const API_BASE = "http://127.0.0.1:8000/api";
const API_URL = `${API_BASE}/inventarios`;

const TIPOS_PRENDA = [
  "Beisbolera",
  "Rompevientos",
  "Impermeable",
  "Invierno",
  "Saco con capota",
  "Saco sin capota",
];

const computeStatusFromValues = (cantidad, stockMinimo) => {
  const cant = Number(cantidad) || 0;
  const min = Number(stockMinimo) || 0;
  if (cant <= 0) return "Agotado";
  if (cant <= min) return "Stock Bajo";
  return "Disponible";
};

const detectTipoPrenda = (item) => {
  if (item?.tipo_prenda && String(item.tipo_prenda).trim()) {
    return String(item.tipo_prenda).trim();
  }
  const blob = `${item?.nombre || ""} ${item?.descripcion || ""} ${
    item?.categoria || ""
  }`.toLowerCase();
  if (blob.includes("saco") && blob.includes("sin capota")) return "Saco sin capota";
  if (blob.includes("saco")) return "Saco con capota";
  if (blob.includes("rompe")) return "Rompevientos";
  if (blob.includes("impermeable")) return "Impermeable";
  if (blob.includes("invierno")) return "Invierno";
  return "Beisbolera";
};

const resolveStockWeb = (inv, match) => {
  const invQty = Number(inv?.cantidad ?? inv?.stock ?? NaN);
  const prodQty = Number(match?.stock ?? match?.cantidad ?? NaN);
  if (!Number.isNaN(invQty) && invQty > 0) return invQty;
  if (!Number.isNaN(prodQty) && prodQty > 0) return prodQty;
  if (!Number.isNaN(invQty)) return invQty;
  if (!Number.isNaN(prodQty)) return prodQty;
  return 0;
};

const EMPTY_FORM = {
  id_producto: "",
  nombre: "",
  tipo_prenda: "Beisbolera",
  categoria: "Hombre",
  talla: "M",
  color: "Negro",
  cantidad: 0,
  stock_minimo: 5,
  estado: "Agotado",
  precio: "",
};

const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const getStockStatus = (item) =>
  computeStatusFromValues(item?.cantidad, item?.stock_minimo);

const detectAdminFromStorage = () => {
  try {
    const rawUser = localStorage.getItem("user");
    if (!rawUser) return false;
    const parsed = JSON.parse(rawUser);
    const u = parsed?.user || parsed?.data || parsed;
    const role = String(u?.role || "").toLowerCase();
    return role === "admin" || u?.is_admin === 1 || u?.is_admin === true;
  } catch {
    return false;
  }
};

export default function InventarioPage() {
  const navigate = useNavigate();
  const auth = useContext(AuthContext);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filterEstado, setFilterEstado] = useState("Todos");
  const [isAdmin, setIsAdmin] = useState(detectAdminFromStorage);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [deletingId, setDeletingId] = useState(null);
  const [toasts, setToasts] = useState([]);

  const dashboardRoute = useMemo(() => {
    const ctxRole = String(auth?.user?.role || "").toLowerCase();
    if (ctxRole === "admin" || isAdmin) return "/dashboard";
    return "/dashboarduser";
  }, [auth?.user?.role, isAdmin]);

  const getHeaders = useCallback((extra = {}) => {
    const token = localStorage.getItem("token");
    return {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  }, []);

  const addToast = useCallback((msg, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/me`, { headers: getHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      const userObj = data?.user || data?.data || data;
      const role = String(userObj?.role || "").toLowerCase();
      setIsAdmin(
        role === "admin" || userObj?.is_admin === 1 || userObj?.is_admin === true
      );
    } catch {
      // Mantiene el valor detectado desde localStorage si /me falla
    }
  }, [getHeaders]);

  const fetchInventario = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, prodRes] = await Promise.all([
        fetch(API_URL, { headers: getHeaders() }),
        fetch(`${API_BASE}/products`, { headers: getHeaders() }).catch(() => null),
      ]);

      if (invRes.status === 404) {
        setItems([]);
        return;
      }
      if (!invRes.ok) throw new Error("Error al cargar inventario");

      const invData = await invRes.json();
      const invList = Array.isArray(invData) ? invData : invData.data ?? [];

      let prodList = [];
      if (prodRes && prodRes.ok) {
        const prodData = await prodRes.json().catch(() => []);
        prodList = Array.isArray(prodData) ? prodData : prodData.data ?? [];
      }

      const merged = invList.map((inv) => {
        const match = prodList.find(
          (p) =>
            String(p.id ?? p.id_producto ?? "") ===
              String(inv.id_producto ?? inv.product_id ?? "") ||
            (inv.nombre &&
              String(p.nombre || "").trim().toLowerCase() ===
                String(inv.nombre).trim().toLowerCase())
        );
        const resolvedQty = resolveStockWeb(inv, match);
        return {
          ...match,
          ...inv,
          tipo_prenda: inv.tipo_prenda || match?.tipo_prenda || "",
          categoria: inv.categoria || match?.categoria || match?.linea || "General",
          talla: inv.talla || match?.talla || "—",
          color: inv.color || match?.color || "—",
          cantidad: resolvedQty,
          stock: resolvedQty,
        };
      });

      setItems(merged);
    } catch {
      setItems([]);
      addToast("❌ Error al cargar el inventario", "error");
    } finally {
      setLoading(false);
    }
  }, [addToast, getHeaders]);

  useEffect(() => {
    fetchUser();
    fetchInventario();
  }, [fetchUser, fetchInventario]);

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "cantidad" || key === "stock_minimo") {
        next.estado = computeStatusFromValues(next.cantidad, next.stock_minimo);
      }
      return next;
    });
  };

  const validate = () => {
    const e = {};
    if (!String(form.id_producto).trim() || Number(form.id_producto) <= 0) {
      e.id_producto = "Ingresa un ID de producto válido.";
    }
    if (!form.nombre.trim()) {
      e.nombre = "El nombre del ítem es obligatorio.";
    }
    if (form.cantidad === "" || Number(form.cantidad) < 0) {
      e.cantidad = "La cantidad no puede ser negativa.";
    }
    if (form.stock_minimo === "" || Number(form.stock_minimo) < 0) {
      e.stock_minimo = "El stock mínimo no puede ser negativo.";
    }
    if (form.precio === "" || Number(form.precio) < 0) {
      e.precio = "Ingresa un precio válido.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const openCreate = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      estado: computeStatusFromValues(EMPTY_FORM.cantidad, EMPTY_FORM.stock_minimo),
    });
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (item) => {
    if (!isAdmin) return;
    const id = item.id_inventario ?? item.id;
    const cant = item.cantidad ?? 0;
    const min = item.stock_minimo ?? 5;
    setEditingId(id);
    setForm({
      id_producto: item.id_producto ?? "",
      nombre: item.nombre ?? "",
      tipo_prenda: detectTipoPrenda(item),
      categoria: item.categoria || "Hombre",
      talla: item.talla || "M",
      color: item.color || "Negro",
      cantidad: cant,
      stock_minimo: min,
      estado: computeStatusFromValues(cant, min),
      precio: item.precio ?? "",
    });
    setErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!validate()) {
      addToast("Revisa los campos del formulario.", "error");
      return;
    }

    const cantNum = Number(form.cantidad);
    const minNum = Number(form.stock_minimo);
    const autoEstado = computeStatusFromValues(cantNum, minNum);

    const payload = {
      id_producto: Number(form.id_producto),
      nombre: form.nombre.trim(),
      tipo_prenda: form.tipo_prenda,
      categoria: form.categoria,
      talla: form.talla,
      color: form.color.trim() || "Estándar",
      cantidad: cantNum,
      stock: cantNum,
      stock_minimo: minNum,
      estado: autoEstado,
      precio: Number(form.precio),
    };

    const url = editingId ? `${API_URL}/${editingId}` : API_URL;
    const method = editingId ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: getHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        addToast(
          editingId
            ? `✅ Inventario actualizado · Estado: ${autoEstado}`
            : `✅ Registro agregado · Estado: ${autoEstado}`
        );
        setModalOpen(false);
        fetchInventario();
      } else if (res.status === 422 && data.errors) {
        const mapped = {};
        Object.entries(data.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : v;
        });
        setErrors(mapped);
        addToast("Corrige los datos indicados.", "error");
      } else {
        addToast(data.message || "❌ No se pudo guardar el registro", "error");
      }
    } catch {
      addToast("❌ Error de conexión con el servidor", "error");
    }
  };

  const handleDelete = async () => {
    if (!isAdmin || !deletingId) return;
    try {
      const res = await fetch(`${API_URL}/${deletingId}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        addToast("🗑️ Registro eliminado del inventario", "error");
        setDeletingId(null);
        fetchInventario();
      } else {
        addToast(data.message || "❌ No se pudo eliminar", "error");
      }
    } catch {
      addToast("❌ Error al eliminar", "error");
    }
  };

  const handleLogout = async () => {
    if (auth?.logout) {
      await auth.logout();
    } else {
      try {
        const token = localStorage.getItem("token");
        if (token) {
          await fetch(`${API_BASE}/logout`, {
            method: "POST",
            headers: getHeaders(),
          }).catch(() => {});
        }
      } finally {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
      }
    }
    navigate("/login", { replace: true });
  };

  const filteredItems = items.filter((item) => {
    const estadoItem = getStockStatus(item);
    const matchesEstado = filterEstado === "Todos" || estadoItem === filterEstado;
    const q = query.toLowerCase();
    const tipo = detectTipoPrenda(item).toLowerCase();
    const matchesQuery =
      (item.nombre || "").toLowerCase().includes(q) ||
      tipo.includes(q) ||
      String(item.color || "").toLowerCase().includes(q) ||
      String(item.id_producto || "").includes(q) ||
      String(item.id_inventario ?? item.id ?? "").includes(q);
    return matchesEstado && matchesQuery;
  });

  const stats = {
    totalReferencias: items.length,
    unidadesTotales: items.reduce((acc, i) => acc + (Number(i.cantidad) || 0), 0),
    stockBajo: items.filter((i) => getStockStatus(i) === "Stock Bajo").length,
    agotados: items.filter((i) => getStockStatus(i) === "Agotado").length,
  };

  return (
    <div className="inv-page">
      <nav className="inv-navbar">
        <div className="inv-logo">
          JACKETS<span>CORP</span>
        </div>
        <div className="inv-nav-actions">
          <button className="inv-nav-btn" onClick={() => navigate(dashboardRoute)}>
            ← Dashboard
          </button>
          <button className="inv-nav-btn" onClick={() => navigate("/")}>
            Página Principal
          </button>
          <button className="inv-nav-btn inv-nav-btn--logout" onClick={handleLogout}>
            Salir
          </button>
        </div>
      </nav>

      <header className="inv-hero">
        <div className="inv-hero__inner">
          <div>
            <h1>Gestión de Inventario y Stock</h1>
            <p>
              {isAdmin
                ? "Controla existencias, tipo de prenda, stock mínimo, precios y disponibilidad de JacketsCorp en Bogotá."
                : "Consulta el stock disponible y el estado del inventario de JacketsCorp."}
            </p>
          </div>
          {isAdmin && (
            <button className="inv-btn inv-btn--primary" onClick={openCreate}>
              ＋ Nuevo Registro
            </button>
          )}
        </div>
      </header>

      <main className="inv-main">
        <section className="inv-stats">
          <div className="inv-stat">
            <span className="inv-stat__label">Referencias</span>
            <strong className="inv-stat__num">{stats.totalReferencias}</strong>
            <span className="inv-stat__sub">ítems registrados</span>
          </div>
          <div className="inv-stat inv-stat--blue">
            <span className="inv-stat__label">Unidades en Stock</span>
            <strong className="inv-stat__num">{stats.unidadesTotales}</strong>
            <span className="inv-stat__sub">existencias totales</span>
          </div>
          <div className="inv-stat inv-stat--gold">
            <span className="inv-stat__label">Stock Bajo</span>
            <strong className="inv-stat__num">{stats.stockBajo}</strong>
            <span className="inv-stat__sub">cerca o en el mínimo</span>
          </div>
          <div className="inv-stat inv-stat--red">
            <span className="inv-stat__label">Agotados</span>
            <strong className="inv-stat__num">{stats.agotados}</strong>
            <span className="inv-stat__sub">sin unidades disponibles</span>
          </div>
        </section>

        <section className="inv-toolbar">
          <div className="inv-filters">
            {["Todos", "Disponible", "Stock Bajo", "Agotado"].map((est) => (
              <button
                key={est}
                type="button"
                className={`inv-chip ${filterEstado === est ? "is-active" : ""}`}
                onClick={() => setFilterEstado(est)}
              >
                {est}
              </button>
            ))}
          </div>

          <input
            type="text"
            className="inv-search"
            placeholder="Buscar por nombre, tipo de prenda o ID..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </section>

        <section className="inv-table-wrap">
          <table className="inv-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Producto / Ítem</th>
                <th>Tipo Prenda</th>
                <th>Talla / Color</th>
                <th>Stock</th>
                <th>Mínimo</th>
                <th>Precio</th>
                <th>Estado</th>
                {isAdmin && <th style={{ textAlign: "center" }}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="inv-empty">
                    Cargando inventario...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="inv-empty">
                    No hay registros de inventario que coincidan.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const id = item.id_inventario ?? item.id;
                  const estado = getStockStatus(item);
                  const tipoPrendaLabel = detectTipoPrenda(item);
                  const badgeClass =
                    estado === "Agotado"
                      ? "badge--red"
                      : estado === "Stock Bajo"
                      ? "badge--gold"
                      : "badge--green";

                  return (
                    <tr key={id}>
                      <td>#{id}</td>
                      <td className="inv-bold">{item.nombre}</td>
                      <td>{tipoPrendaLabel}</td>
                      <td>
                        {item.talla || "—"} · {item.color || "—"}
                      </td>
                      <td className="inv-bold">{item.cantidad}</td>
                      <td>{item.stock_minimo}</td>
                      <td>{formatCOP(item.precio)}</td>
                      <td>
                        <span className={`inv-badge ${badgeClass}`}>{estado}</span>
                      </td>
                      {isAdmin && (
                        <td>
                          <div className="inv-actions">
                            <button
                              type="button"
                              className="inv-btn inv-btn--edit"
                              onClick={() => openEdit(item)}
                            >
                              ✏️ Editar
                            </button>
                            <button
                              type="button"
                              className="inv-btn inv-btn--del"
                              onClick={() => setDeletingId(id)}
                            >
                              🗑️ Eliminar
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      </main>

      {modalOpen && isAdmin && (
        <div
          className="inv-overlay"
          onClick={(e) => e.target === e.currentTarget && setModalOpen(false)}
        >
          <div className="inv-modal">
            <div className="inv-modal__header">
              <h3>
                {editingId
                  ? `✏️ Editar Inventario #${editingId}`
                  : "➕ Nuevo Registro de Stock"}
              </h3>
              <button
                type="button"
                className="inv-modal__close"
                onClick={() => setModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="inv-modal__body">
                <div className="inv-grid">
                  <div className="inv-field">
                    <label>ID de Producto</label>
                    <input
                      type="number"
                      min="1"
                      value={form.id_producto}
                      onChange={(e) => setField("id_producto", e.target.value)}
                    />
                    {errors.id_producto && (
                      <span className="inv-error">{errors.id_producto}</span>
                    )}
                  </div>

                  <div className="inv-field">
                    <label>Precio Unitario</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.precio}
                      onChange={(e) => setField("precio", e.target.value)}
                    />
                    {errors.precio && <span className="inv-error">{errors.precio}</span>}
                  </div>

                  <div className="inv-field inv-field--full">
                    <label>Nombre del Producto / Referencia</label>
                    <input
                      type="text"
                      placeholder="Ej. Saco con Capota Negro"
                      value={form.nombre}
                      onChange={(e) => setField("nombre", e.target.value)}
                    />
                    {errors.nombre && <span className="inv-error">{errors.nombre}</span>}
                  </div>

                  <div className="inv-field">
                    <label>Tipo de Prenda</label>
                    <select
                      value={form.tipo_prenda}
                      onChange={(e) => setField("tipo_prenda", e.target.value)}
                    >
                      {TIPOS_PRENDA.map((tp) => (
                        <option key={tp} value={tp}>
                          {tp}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="inv-field">
                    <label>Línea</label>
                    <select
                      value={form.categoria}
                      onChange={(e) => setField("categoria", e.target.value)}
                    >
                      <option value="Hombre">Hombre</option>
                      <option value="Mujer">Mujer</option>
                      <option value="Unisex">Unisex</option>
                    </select>
                  </div>

                  <div className="inv-field">
                    <label>Talla</label>
                    <select
                      value={form.talla}
                      onChange={(e) => setField("talla", e.target.value)}
                    >
                      {["XS", "S", "M", "L", "XL", "XXL"].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="inv-field">
                    <label>Color</label>
                    <input
                      type="text"
                      value={form.color}
                      onChange={(e) => setField("color", e.target.value)}
                    />
                  </div>

                  <div className="inv-field">
                    <label>Cantidad (Stock Actual)</label>
                    <input
                      type="number"
                      min="0"
                      value={form.cantidad}
                      onChange={(e) => setField("cantidad", e.target.value)}
                    />
                    {errors.cantidad && (
                      <span className="inv-error">{errors.cantidad}</span>
                    )}
                  </div>

                  <div className="inv-field">
                    <label>Stock Mínimo</label>
                    <input
                      type="number"
                      min="0"
                      value={form.stock_minimo}
                      onChange={(e) => setField("stock_minimo", e.target.value)}
                    />
                    {errors.stock_minimo && (
                      <span className="inv-error">{errors.stock_minimo}</span>
                    )}
                  </div>

                  <div className="inv-field inv-field--full">
                    <label>Estado (Automático según Stock y Mínimo)</label>
                    <input
                      type="text"
                      readOnly
                      value={computeStatusFromValues(form.cantidad, form.stock_minimo)}
                      className="input-disabled"
                    />
                  </div>
                </div>
              </div>

              <div className="inv-modal__footer">
                <button
                  type="button"
                  className="inv-btn inv-btn--secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="inv-btn inv-btn--primary">
                  {editingId ? "Guardar Cambios" : "Crear Registro"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingId && isAdmin && (
        <div
          className="inv-overlay"
          onClick={(e) => e.target === e.currentTarget && setDeletingId(null)}
        >
          <div className="inv-confirm">
            <h3>¿Eliminar registro #{deletingId}?</h3>
            <p>Esta acción eliminará el ítem del inventario de forma permanente.</p>
            <div className="inv-confirm__actions">
              <button
                type="button"
                className="inv-btn inv-btn--secondary"
                onClick={() => setDeletingId(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="inv-btn inv-btn--del"
                onClick={handleDelete}
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="inv-toast-wrap">
        {toasts.map((t) => (
          <div key={t.id} className={`inv-toast inv-toast--${t.type}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}