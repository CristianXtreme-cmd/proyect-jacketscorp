import React, { useState, useEffect, useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import { AuthContext } from "../context/AuthContextInstance";

const API_BASE = "http://127.0.0.1:8000/api";

const getAuthHeaders = () => {
  const token =
    localStorage.getItem("token") ||
    localStorage.getItem("auth_token") ||
    localStorage.getItem("access_token") ||
    "";
  const cleanToken = token.replace(/^Bearer\s+/i, "").trim();
  return {
    Accept: "application/json",
    ...(cleanToken ? { Authorization: `Bearer ${cleanToken}` } : {}),
  };
};

const readCurrentUser = (authUser) => {
  if (authUser && (authUser.id || authUser.email || authUser.name || authUser.role)) {
    return authUser;
  }
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.user || parsed?.data || parsed;
  } catch {
    return null;
  }
};

const belongsToUser = (record, user) => {
  if (!user) return false;
  const role = String(user?.role || "").trim().toLowerCase();
  if (role === "admin") return true;

  const userId = user?.id ?? user?.id_usuario;
  const recordUserId = record?.user_id ?? record?.id_usuario ?? record?.usuario_id;
  if (userId != null && recordUserId != null && String(userId) === String(recordUserId)) {
    return true;
  }

  const userEmail = String(user?.email || "").trim().toLowerCase();
  const recordEmail = String(
    record?.email_cliente || record?.cliente_email || record?.email || ""
  )
    .trim()
    .toLowerCase();
  if (userEmail && recordEmail && userEmail === recordEmail) {
    return true;
  }

  const userName = String(user?.name || user?.nombre || "").trim().toLowerCase();
  const recordName = String(
    record?.nombre_cliente || record?.cliente_nombre || record?.cliente || ""
  )
    .trim()
    .toLowerCase();
  if (userName && recordName && userName === recordName) {
    return true;
  }

  return false;
};

const formatCOP = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const normalizeEstado = (estadoRaw) => {
  const lower = String(estadoRaw || "Pendiente").trim().toLowerCase();
  if (lower.startsWith("aprob") || lower.startsWith("acept")) return "Aprobada";
  if (lower.startsWith("rechaz")) return "Rechazada";
  return "Pendiente";
};

export default function Devoluciones() {
  const navigate = useNavigate();
  const auth = useContext(AuthContext);

  const [fetchedUser, setFetchedUser] = useState(null);
  const currentUser = useMemo(() => {
    const base = readCurrentUser(auth?.user);
    if (!fetchedUser) return base;
    return { ...(base || {}), ...fetchedUser };
  }, [auth?.user, fetchedUser]);

  const isAdmin = useMemo(
    () => String(currentUser?.role || "").trim().toLowerCase() === "admin",
    [currentUser?.role]
  );

  const [ventas, setVentas] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [productos, setProductos] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [selectedVentaId, setSelectedVentaId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingEstado, setEditingEstado] = useState("Pendiente");
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const productoNombreById = useMemo(() => {
    const map = new Map();
    inventarios.forEach((inv) => {
      const nombre = inv?.nombre || inv?.nombre_producto;
      if (!nombre) return;
      if (inv?.id_producto != null) map.set(String(inv.id_producto), nombre);
      if (inv?.id_inventario != null) map.set(String(inv.id_inventario), nombre);
      if (inv?.id != null) map.set(String(inv.id), nombre);
    });
    productos.forEach((prod) => {
      const nombre = prod?.nombre || prod?.nombre_producto;
      if (!nombre) return;
      if (prod?.id != null && !map.has(String(prod.id))) {
        map.set(String(prod.id), nombre);
      }
      if (prod?.id_producto != null && !map.has(String(prod.id_producto))) {
        map.set(String(prod.id_producto), nombre);
      }
    });
    pedidos.forEach((ped) => {
      const nombre = ped?.nombre_producto || ped?.producto;
      if (!nombre) return;
      if (ped?.id_producto != null && !map.has(String(ped.id_producto))) {
        map.set(String(ped.id_producto), nombre);
      }
    });
    return map;
  }, [inventarios, productos, pedidos]);

  const getVentaProductoNombre = useCallback(
    (venta) => {
      if (!venta) return "Producto JacketsCorp";
      const directo =
        venta?.nombre_producto ||
        venta?.producto ||
        venta?.producto_nombre ||
        venta?.item_nombre;
      if (directo && String(directo).trim()) return String(directo).trim();

      if (Array.isArray(venta?.detalles) && venta.detalles.length > 0) {
        const nombresDetalle = venta.detalles
          .map(
            (det) =>
              det?.nombre_producto ||
              det?.producto?.nombre ||
              det?.nombre ||
              (det?.id_producto != null ? productoNombreById.get(String(det.id_producto)) : null)
          )
          .filter(Boolean);
        if (nombresDetalle.length > 0) {
          return Array.from(new Set(nombresDetalle)).join(", ");
        }
      }

      if (venta?.id_producto != null && productoNombreById.has(String(venta.id_producto))) {
        return productoNombreById.get(String(venta.id_producto));
      }

      if (venta?.id_pedido != null) {
        const pedMatch = pedidos.find((p) => String(p.id) === String(venta.id_pedido));
        if (pedMatch?.nombre_producto || pedMatch?.producto) {
          return pedMatch.nombre_producto || pedMatch.producto;
        }
      }

      return "Producto JacketsCorp";
    },
    [productoNombreById, pedidos]
  );

  const getDevolucionProductoNombre = useCallback(
    (dev) => {
      const directo =
        dev?.nombre_producto ||
        dev?.producto ||
        dev?.producto_nombre ||
        dev?.venta?.nombre_producto;
      if (directo && String(directo).trim()) return String(directo).trim();

      const ventaRef = dev?.venta_id ?? dev?.id_venta;
      if (ventaRef != null) {
        const ventaMatch = ventas.find((v) => String(v.id) === String(ventaRef));
        if (ventaMatch) {
          return getVentaProductoNombre(ventaMatch);
        }
      }

      return "Producto JacketsCorp";
    },
    [ventas, getVentaProductoNombre]
  );

  const fetchMe = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/me`, { headers: getAuthHeaders() });
      const userObj = res.data?.user || res.data?.data || res.data;
      if (userObj && typeof userObj === "object") {
        setFetchedUser(userObj);
      }
    } catch {
      // Si /me falla, se mantiene el usuario del contexto o storage
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const config = { headers: getAuthHeaders() };
      const role = String(currentUser?.role || "").trim().toLowerCase();
      const adminMode = role === "admin";

      const [ventasRes, devRes, invRes, prodRes, pedRes] = await Promise.all([
        axios.get(`${API_BASE}/ventas`, config).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/devoluciones`, config).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/inventarios`, config).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/products`, config).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/pedidos`, config).catch(() => ({ data: [] })),
      ]);

      const rawVentas = Array.isArray(ventasRes.data)
        ? ventasRes.data
        : ventasRes.data?.data || [];

      const userVentas = adminMode
        ? rawVentas
        : rawVentas.filter((v) => belongsToUser(v, currentUser));
      setVentas(userVentas);

      const rawDevs = Array.isArray(devRes.data)
        ? devRes.data
        : devRes.data?.data || [];

      const scopedDevs = adminMode
        ? rawDevs
        : rawDevs.filter((d) => {
            if (belongsToUser(d, currentUser)) return true;
            const ventaId = d?.venta_id ?? d?.id_venta;
            return userVentas.some((uv) => String(uv.id) === String(ventaId));
          });
      setDevoluciones(scopedDevs);

      setInventarios(
        Array.isArray(invRes.data) ? invRes.data : invRes.data?.data || []
      );
      setProductos(
        Array.isArray(prodRes.data) ? prodRes.data : prodRes.data?.data || []
      );
      setPedidos(
        Array.isArray(pedRes.data) ? pedRes.data : pedRes.data?.data || []
      );
    } catch (error) {
      console.error("Error cargando devoluciones:", error);
      setVentas([]);
      setDevoluciones([]);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedVenta = useMemo(
    () => ventas.find((v) => String(v.id) === String(selectedVentaId)) || null,
    [ventas, selectedVentaId]
  );

  const selectedVentaProducto = useMemo(
    () => getVentaProductoNombre(selectedVenta),
    [selectedVenta, getVentaProductoNombre]
  );

  const dashboardRoute = useMemo(() => (isAdmin ? "/dashboard" : "/dashboarduser"), [isAdmin]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isAdmin) return;

    if (!selectedVentaId) {
      Swal.fire("Atención", "Selecciona una de tus ventas para solicitar la devolución.", "warning");
      return;
    }
    if (!motivo.trim()) {
      Swal.fire("Atención", "Indica el motivo de la devolución.", "warning");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        venta_id: Number(selectedVentaId),
        id_venta: Number(selectedVentaId),
        user_id: currentUser?.id ?? null,
        nombre_producto: selectedVentaProducto,
        motivo: motivo.trim(),
      };

      await axios.post(`${API_BASE}/devoluciones`, payload, { headers: getAuthHeaders() });
      Swal.fire("¡Enviada!", "Tu solicitud de devolución fue registrada.", "success");
      setSelectedVentaId("");
      setMotivo("");
      await loadData();
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "No se pudo registrar la solicitud de devolución.";
      Swal.fire("Error", msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (devolucion) => {
    if (!isAdmin) return;
    setEditingId(devolucion.id);
    setEditingEstado(normalizeEstado(devolucion.estado));
  };

  const handleCancelEdit = () => {
    setEditingId(null);
  };

  const handleSaveEstado = async (devolucionId) => {
    if (!isAdmin) return;
    const estadoNormalizado = normalizeEstado(editingEstado);
    setUpdatingId(devolucionId);
    try {
      await axios.patch(
        `${API_BASE}/devoluciones/${devolucionId}/estado`,
        { estado: estadoNormalizado },
        { headers: getAuthHeaders() }
      );
      setDevoluciones((prev) =>
        prev.map((d) => (d.id === devolucionId ? { ...d, estado: estadoNormalizado } : d))
      );
      setEditingId(null);
      Swal.fire(
        "Actualizado",
        `La devolución #${devolucionId} ahora está en estado ${estadoNormalizado}.`,
        "success"
      );
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "No se pudo actualizar el estado de la devolución.";
      Swal.fire("Error", msg, "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (devolucionId) => {
    if (!isAdmin) return;

    const confirm = await Swal.fire({
      title: "¿Eliminar devolución?",
      text: `Se eliminará la solicitud de devolución #${devolucionId}.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
    });

    if (!confirm.isConfirmed) return;

    setDeletingId(devolucionId);
    try {
      await axios.delete(`${API_BASE}/devoluciones/${devolucionId}`, {
        headers: getAuthHeaders(),
      });
      setDevoluciones((prev) => prev.filter((d) => d.id !== devolucionId));
      if (editingId === devolucionId) {
        setEditingId(null);
      }
      Swal.fire("Eliminada", `La devolución #${devolucionId} fue eliminada.`, "success");
    } catch (error) {
      const msg =
        error.response?.data?.message ||
        "No se pudo eliminar la devolución (verifica si la ruta DELETE está registrada en el backend).";
      Swal.fire("Error", msg, "error");
    } finally {
      setDeletingId(null);
    }
  };

  const renderBadgeEstado = (estadoRaw) => {
    const estado = normalizeEstado(estadoRaw);
    let bg = "#fef3c7";
    let color = "#92400e";
    if (estado === "Aprobada") {
      bg = "#dcfce7";
      color = "#166534";
    } else if (estado === "Rechazada") {
      bg = "#fee2e2";
      color = "#991b1b";
    }
    return (
      <span
        style={{
          backgroundColor: bg,
          color,
          padding: "4px 10px",
          borderRadius: 999,
          fontSize: "0.8rem",
          fontWeight: 700,
          display: "inline-block",
        }}
      >
        {estado}
      </span>
    );
  };

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "#f4f6f9", paddingBottom: 48 }}>
      <nav
        style={{
          backgroundColor: "#ffffff",
          borderBottom: "1px solid #e2e8f0",
          padding: "14px 28px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 800, fontSize: "1.25rem" }}>
          <span>📦</span>
          <span>{isAdmin ? "Gestión de Devoluciones" : "Mis Solicitudes de Devolución"}</span>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <button
            type="button"
            onClick={() => navigate("/")}
            style={{ background: "none", border: "none", color: "#2563eb", fontWeight: 600, cursor: "pointer" }}
          >
            🛍️ Página Principal
          </button>
          <button
            type="button"
            onClick={() => navigate(dashboardRoute)}
            style={{ background: "none", border: "none", color: "#334155", fontWeight: 600, cursor: "pointer" }}
          >
            ← Volver al Dashboard
          </button>
        </div>
      </nav>

      <main style={{ maxWidth: 1120, margin: "28px auto", padding: "0 16px", display: "flex", flexDirection: "column", gap: 24 }}>
        {!isAdmin && (
          <section
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 12,
              padding: 24,
              boxShadow: "0 4px 16px rgba(15, 23, 42, 0.06)",
            }}
          >
            <h2 style={{ marginTop: 0, marginBottom: 18, fontSize: "1.35rem" }}>
              Solicitar una Devolución
            </h2>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
                  Selecciona tu Venta
                </label>
                <select
                  value={selectedVentaId}
                  onChange={(e) => setSelectedVentaId(e.target.value)}
                  disabled={loading || submitting}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    fontSize: "0.95rem",
                    backgroundColor: "#ffffff",
                  }}
                >
                  <option value="">
                    {loading
                      ? "-- Cargando tus ventas --"
                      : ventas.length === 0
                      ? "-- No tienes ventas registradas --"
                      : "-- Selecciona una venta --"}
                  </option>
                  {ventas.map((v) => {
                    const fechaCorta = String(v.fecha || "").slice(0, 10);
                    const prodNombre = getVentaProductoNombre(v);
                    return (
                      <option key={v.id} value={v.id}>
                        Venta #{v.id} — {prodNombre} — Total: {formatCOP(v.total)} (Fecha: {fechaCorta || "N/A"})
                      </option>
                    );
                  })}
                </select>
              </div>

              {selectedVenta && (
                <div
                  style={{
                    backgroundColor: "#f8fafc",
                    border: "1px solid #cbd5e1",
                    borderRadius: 10,
                    padding: 16,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 12,
                      paddingBottom: 10,
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <strong>Detalle completo de la Venta #{selectedVenta.id}</strong>
                    <span style={{ fontWeight: 700, color: "#0f172a" }}>
                      Total: {formatCOP(selectedVenta.total)}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                      gap: 12,
                      fontSize: "0.9rem",
                    }}
                  >
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>ID de Venta</span>
                      <strong>#{selectedVenta.id}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>Producto</span>
                      <strong>{selectedVentaProducto}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>Fecha y Hora</span>
                      <strong>{selectedVenta.fecha || "No registrada"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>Método de Pago</span>
                      <strong style={{ textTransform: "capitalize" }}>
                        {selectedVenta.metodo_pago || "No especificado"}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>Cliente</span>
                      <strong>{selectedVenta.nombre_cliente || currentUser?.name || "Cliente"}</strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>Teléfono Registrado</span>
                      <strong>
                        {selectedVenta.telefono_cliente ||
                          selectedVenta.numero_cliente ||
                          selectedVenta.telefono ||
                          "No registrado"}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: "#64748b", display: "block" }}>Correo</span>
                      <strong>{selectedVenta.email_cliente || currentUser?.email || "No registrado"}</strong>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
                  Motivo de la devolución
                </label>
                <textarea
                  rows={3}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Describe el motivo de tu devolución (talla, defecto, inconformidad, etc.)"
                  disabled={submitting}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    fontSize: "0.95rem",
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading || submitting || ventas.length === 0}
                style={{
                  width: "100%",
                  padding: "12px 16px",
                  borderRadius: 8,
                  border: "none",
                  backgroundColor: "#0d6efd",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "1rem",
                  cursor: ventas.length === 0 ? "not-allowed" : "pointer",
                }}
              >
                {submitting ? "Enviando solicitud..." : "Enviar Solicitud"}
              </button>
            </form>
          </section>
        )}

        <section
          style={{
            backgroundColor: "#ffffff",
            borderRadius: 12,
            padding: 24,
            boxShadow: "0 4px 16px rgba(15, 23, 42, 0.06)",
          }}
        >
          <h2 style={{ marginTop: 0, marginBottom: 16, fontSize: "1.25rem" }}>
            {isAdmin ? "Solicitudes de Devolución" : "Historial de Solicitudes"}
          </h2>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "#111827", color: "#ffffff", textAlign: "left" }}>
                  <th style={{ padding: "10px 14px" }}>ID</th>
                  <th style={{ padding: "10px 14px" }}>Venta ID</th>
                  <th style={{ padding: "10px 14px" }}>Producto</th>
                  {isAdmin && <th style={{ padding: "10px 14px" }}>Usuario</th>}
                  <th style={{ padding: "10px 14px" }}>Motivo</th>
                  <th style={{ padding: "10px 14px" }}>Estado</th>
                  <th style={{ padding: "10px 14px" }}>Fecha</th>
                  {isAdmin && <th style={{ padding: "10px 14px" }}>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 6} style={{ padding: 16, textAlign: "center" }}>
                      Cargando devoluciones...
                    </td>
                  </tr>
                ) : devoluciones.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 6} style={{ padding: 16, textAlign: "center", color: "#64748b" }}>
                      {isAdmin
                        ? "No hay solicitudes de devolución registradas."
                        : "No tienes solicitudes de devolución registradas."}
                    </td>
                  </tr>
                ) : (
                  devoluciones.map((d) => {
                    const ventaRef = d.venta_id ?? d.id_venta ?? "—";
                    const productoNombre = getDevolucionProductoNombre(d);
                    const fechaRef = String(d.created_at || d.fecha || "").slice(0, 10) || "—";
                    const estadoActual = normalizeEstado(d.estado);
                    const usuarioNombre =
                      d.user?.name ||
                      d.user?.nombre ||
                      d.user?.email ||
                      (d.user_id ? `Usuario #${d.user_id}` : "—");
                    const isEditing = editingId === d.id;

                    return (
                      <tr key={d.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                        <td style={{ padding: "10px 14px" }}>#{d.id}</td>
                        <td style={{ padding: "10px 14px" }}>#{ventaRef}</td>
                        <td style={{ padding: "10px 14px", fontWeight: 600 }}>{productoNombre}</td>
                        {isAdmin && <td style={{ padding: "10px 14px" }}>{usuarioNombre}</td>}
                        <td style={{ padding: "10px 14px" }}>{d.motivo}</td>
                        <td style={{ padding: "10px 14px" }}>{renderBadgeEstado(estadoActual)}</td>
                        <td style={{ padding: "10px 14px" }}>{fechaRef}</td>
                        {isAdmin && (
                          <td style={{ padding: "10px 14px" }}>
                            {isEditing ? (
                              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                                <select
                                  value={editingEstado}
                                  onChange={(e) => setEditingEstado(e.target.value)}
                                  disabled={updatingId === d.id}
                                  style={{
                                    padding: "5px 8px",
                                    borderRadius: 6,
                                    border: "1px solid #94a3b8",
                                    backgroundColor: "#ffffff",
                                    fontSize: "0.82rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  <option value="Pendiente">Pendiente</option>
                                  <option value="Aprobada">Aprobada</option>
                                  <option value="Rechazada">Rechazada</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={updatingId === d.id}
                                  onClick={() => handleSaveEstado(d.id)}
                                  style={{
                                    padding: "5px 10px",
                                    borderRadius: 6,
                                    border: "none",
                                    backgroundColor: "#16a34a",
                                    color: "#ffffff",
                                    fontWeight: 600,
                                    fontSize: "0.8rem",
                                    cursor: updatingId === d.id ? "not-allowed" : "pointer",
                                  }}
                                >
                                  {updatingId === d.id ? "Guardando..." : "Guardar"}
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingId === d.id}
                                  onClick={handleCancelEdit}
                                  style={{
                                    padding: "5px 10px",
                                    borderRadius: 6,
                                    border: "1px solid #cbd5e1",
                                    backgroundColor: "#f8fafc",
                                    color: "#334155",
                                    fontWeight: 600,
                                    fontSize: "0.8rem",
                                    cursor: updatingId === d.id ? "not-allowed" : "pointer",
                                  }}
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  disabled={deletingId === d.id}
                                  onClick={() => handleStartEdit(d)}
                                  style={{
                                    padding: "5px 10px",
                                    borderRadius: 6,
                                    border: "1px solid #2563eb",
                                    backgroundColor: "#eff6ff",
                                    color: "#1d4ed8",
                                    fontWeight: 600,
                                    fontSize: "0.8rem",
                                    cursor: deletingId === d.id ? "not-allowed" : "pointer",
                                  }}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === d.id}
                                  onClick={() => handleDelete(d.id)}
                                  style={{
                                    padding: "5px 10px",
                                    borderRadius: 6,
                                    border: "1px solid #dc2626",
                                    backgroundColor: "#fef2f2",
                                    color: "#b91c1c",
                                    fontWeight: 600,
                                    fontSize: "0.8rem",
                                    cursor: deletingId === d.id ? "not-allowed" : "pointer",
                                  }}
                                >
                                  {deletingId === d.id ? "Eliminando..." : "Eliminar"}
                                </button>
                              </div>
                            )}
                          </td>
                        )}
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
