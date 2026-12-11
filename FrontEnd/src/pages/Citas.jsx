import React, { useState, useEffect, useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { AuthContext } from "../context/AuthContextInstance";
import "./Citas.css";

const API_BASE = "http://127.0.0.1:8000/api";
const CITAS_URL = `${API_BASE}/citas`;

const HORARIOS_DISPONIBLES = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
];

const SERVICIOS_LISTA = [
  "Asesoría y toma de medidas",
  "Prueba o entrega de chaqueta",
  "Ajuste o revisión de garantía",
  "Consulta personalizada de catálogo",
];

const ESTADOS_CITA = ["Pendiente", "Confirmada", "Completada", "Cancelada"];
const MODALIDADES_LISTA = ["Presencial", "Virtual"];

const getTodayDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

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

const readStoredUser = (authUser) => {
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

const belongsToUser = (cita, user) => {
  if (!user) return false;
  const role = String(user?.role || "").trim().toLowerCase();
  if (role === "admin") return true;

  const userId = user?.id ?? user?.id_usuario;
  const citaUserId = cita?.user_id ?? cita?.id_usuario ?? cita?.usuario_id;
  if (userId != null && citaUserId != null && String(userId) === String(citaUserId)) {
    return true;
  }

  return false;
};

const normalizeEstado = (estadoRaw) => {
  const lower = String(estadoRaw || "Pendiente").trim().toLowerCase();
  if (lower.startsWith("confirm")) return "Confirmada";
  if (lower.startsWith("complet")) return "Completada";
  if (lower.startsWith("cancel")) return "Cancelada";
  return "Pendiente";
};

const getEstadoBadgeClass = (estadoRaw) => {
  const estado = normalizeEstado(estadoRaw);
  if (estado === "Confirmada") return "cita-badge--confirmada";
  if (estado === "Completada") return "cita-badge--completada";
  if (estado === "Cancelada") return "cita-badge--cancelada";
  return "cita-badge--pendiente";
};

export default function Citas() {
  const navigate = useNavigate();
  const auth = useContext(AuthContext);

  const [fetchedUser, setFetchedUser] = useState(null);
  const currentUser = useMemo(() => {
    const base = readStoredUser(auth?.user);
    if (!fetchedUser) return base;
    return { ...(base || {}), ...fetchedUser };
  }, [auth?.user, fetchedUser]);

  const isAdmin = useMemo(
    () => String(currentUser?.role || "").trim().toLowerCase() === "admin",
    [currentUser?.role]
  );

  const dashboardRoute = useMemo(() => (isAdmin ? "/dashboard" : "/dashboarduser"), [isAdmin]);

  const [citas, setCitas] = useState([]);
  const [misPedidos, setMisPedidos] = useState([]);
  const [horasOcupadas, setHorasOcupadas] = useState([]);
  const [horasOcupadasEdicion, setHorasOcupadasEdicion] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filtros exclusivos del administrador
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [filtroModalidad, setFiltroModalidad] = useState("Todas");
  const [filtroFecha, setFiltroFecha] = useState("");

  const [form, setForm] = useState({
    pedido_id: "",
    nombre_cliente: "",
    telefono: "",
    email: "",
    tipo_servicio: SERVICIOS_LISTA[0],
    modalidad: "Presencial",
    fecha: getTodayDateStr(),
    hora: "",
    notas: "",
  });

  // Edición Admin (estado + notas_admin)
  const [editingId, setEditingId] = useState(null);
  const [editingEstado, setEditingEstado] = useState("Pendiente");
  const [editingNotasAdmin, setEditingNotasAdmin] = useState("");

  // Edición Usuario normal (pedido_id, servicio, modalidad, fecha, hora, notas)
  const [editingUserCitaId, setEditingUserCitaId] = useState(null);
  const [userEditForm, setUserEditForm] = useState({
    pedido_id: "",
    tipo_servicio: SERVICIOS_LISTA[0],
    modalidad: "Presencial",
    fecha: getTodayDateStr(),
    hora: "",
    notas: "",
  });

  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (currentUser) {
      setForm((prev) => ({
        ...prev,
        nombre_cliente: prev.nombre_cliente || currentUser.name || currentUser.nombre || "",
        email: prev.email || currentUser.email || "",
      }));
    }
  }, [currentUser]);

  const fetchMe = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/me`, { headers: getAuthHeaders() });
      const userObj = res.data?.user || res.data?.data || res.data;
      if (userObj && typeof userObj === "object") {
        setFetchedUser(userObj);
      }
    } catch {
      // Mantiene usuario actual si /me no responde
    }
  }, []);

  const fetchPedidosUsuario = useCallback(async () => {
    if (isAdmin) {
      setMisPedidos([]);
      return;
    }
    try {
      const res = await axios.get(`${API_BASE}/pedidos`, { headers: getAuthHeaders() });
      const raw = Array.isArray(res.data) ? res.data : res.data?.data || [];
      const userId = currentUser?.id ?? currentUser?.id_usuario;
      const propios = Array.isArray(raw)
        ? raw.filter((p) => !p.user_id || !userId || Number(p.user_id) === Number(userId))
        : [];
      setMisPedidos(propios);
    } catch {
      setMisPedidos([]);
    }
  }, [isAdmin, currentUser]);

  const fetchCitas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(CITAS_URL, { headers: getAuthHeaders() });
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      const safeList = Array.isArray(list) ? list : [];

      const scopedList = isAdmin
        ? safeList
        : safeList.filter((item) => belongsToUser(item, currentUser));

      setCitas(scopedList);
    } catch {
      setCitas([]);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, currentUser]);

  const fetchHorasOcupadas = useCallback(async (fechaStr, excludeId = null) => {
    if (!fechaStr) return [];
    try {
      const params = { fecha: fechaStr };
      if (excludeId != null) params.exclude_id = excludeId;

      const res = await axios.get(`${CITAS_URL}/horas-ocupadas`, {
        params,
        headers: getAuthHeaders(),
      });
      return Array.isArray(res.data?.horas_ocupadas) ? res.data.horas_ocupadas : [];
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    fetchCitas();
    fetchPedidosUsuario();
  }, [fetchCitas, fetchPedidosUsuario]);

  useEffect(() => {
    if (!isAdmin && form.fecha) {
      fetchHorasOcupadas(form.fecha).then(setHorasOcupadas);
    }
  }, [isAdmin, form.fecha, fetchHorasOcupadas]);

  useEffect(() => {
    if (!isAdmin && editingUserCitaId && userEditForm.fecha) {
      fetchHorasOcupadas(userEditForm.fecha, editingUserCitaId).then(setHorasOcupadasEdicion);
    } else {
      setHorasOcupadasEdicion([]);
    }
  }, [isAdmin, editingUserCitaId, userEditForm.fecha, fetchHorasOcupadas]);

  const pedidosById = useMemo(() => {
    const map = new Map();
    misPedidos.forEach((p) => map.set(String(p.id), p));
    return map;
  }, [misPedidos]);

  const getPedidoLabel = useCallback(
    (cita) => {
      if (cita?.pedido?.codigo_registro) {
        return cita.pedido.codigo_registro;
      }
      if (cita?.pedido_id) {
        const encontrado = pedidosById.get(String(cita.pedido_id));
        if (encontrado?.codigo_registro) return encontrado.codigo_registro;
        return `Pedido #${cita.pedido_id}`;
      }
      return "—";
    },
    [pedidosById]
  );

  const handleFieldChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "fecha") {
        next.hora = "";
      }
      return next;
    });
  };

  const handleCreateCita = async (e) => {
    e.preventDefault();
    if (isAdmin) return;

    if (!form.nombre_cliente.trim() || !form.telefono.trim()) {
      Swal.fire("Atención", "Completa tu nombre y teléfono de contacto.", "warning");
      return;
    }
    if (!form.fecha || !form.hora) {
      Swal.fire("Atención", "Selecciona una fecha y una hora disponible.", "warning");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        pedido_id: form.pedido_id ? Number(form.pedido_id) : null,
        nombre_cliente: form.nombre_cliente.trim(),
        telefono: form.telefono.trim(),
        email: form.email.trim() || null,
        tipo_servicio: form.tipo_servicio,
        modalidad: form.modalidad,
        fecha: form.fecha,
        hora: form.hora,
        notas: form.notas.trim() || null,
        estado: "Pendiente",
      };

      const res = await axios.post(CITAS_URL, payload, { headers: getAuthHeaders() });
      const codigo = res.data?.data?.codigo_cita;

      Swal.fire(
        "¡Cita agendada!",
        codigo
          ? `Tu cita quedó registrada en estado Pendiente con el código ${codigo}.`
          : "Tu cita fue agendada en estado Pendiente.",
        "success"
      );

      setForm((prev) => ({
        ...prev,
        pedido_id: "",
        hora: "",
        notas: "",
      }));

      const [_, ocupadas] = await Promise.all([
        fetchCitas(),
        fetchHorasOcupadas(form.fecha),
      ]);
      setHorasOcupadas(ocupadas);
    } catch (error) {
      const firstValidation = error.response?.data?.errors
        ? Object.values(error.response.data.errors).flat()[0]
        : null;
      const msg = firstValidation || error.response?.data?.message || "No se pudo agendar la cita.";
      Swal.fire("Error", msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartUserEdit = (cita) => {
    if (isAdmin) return;
    setEditingUserCitaId(cita.id);
    setUserEditForm({
      pedido_id: cita.pedido_id ? String(cita.pedido_id) : "",
      tipo_servicio: cita.tipo_servicio || SERVICIOS_LISTA[0],
      modalidad: cita.modalidad || "Presencial",
      fecha: String(cita.fecha || "").slice(0, 10) || getTodayDateStr(),
      hora: cita.hora || "",
      notas: cita.notas || "",
    });
  };

  const handleCancelUserEdit = () => {
    setEditingUserCitaId(null);
    setHorasOcupadasEdicion([]);
  };

  const handleSaveUserEdit = async (citaId) => {
    if (isAdmin) return;
    if (!userEditForm.fecha || !userEditForm.hora) {
      Swal.fire("Atención", "Indica fecha y hora para actualizar tu cita.", "warning");
      return;
    }

    setUpdatingId(citaId);
    try {
      await axios.put(
        `${CITAS_URL}/${citaId}`,
        {
          pedido_id: userEditForm.pedido_id ? Number(userEditForm.pedido_id) : null,
          tipo_servicio: userEditForm.tipo_servicio,
          modalidad: userEditForm.modalidad,
          fecha: userEditForm.fecha,
          hora: userEditForm.hora,
          notas: userEditForm.notas.trim() || null,
        },
        { headers: getAuthHeaders() }
      );

      setEditingUserCitaId(null);
      setHorasOcupadasEdicion([]);
      Swal.fire("Actualizada", "Los datos de tu cita fueron actualizados.", "success");
      const [_, ocupadas] = await Promise.all([
        fetchCitas(),
        fetchHorasOcupadas(form.fecha),
      ]);
      setHorasOcupadas(ocupadas);
    } catch (error) {
      const firstValidation = error.response?.data?.errors
        ? Object.values(error.response.data.errors).flat()[0]
        : null;
      const msg = firstValidation || error.response?.data?.message || "No se pudo actualizar tu cita.";
      Swal.fire("Error", msg, "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCancelarCita = async (citaId) => {
    const confirm = await Swal.fire({
      title: "¿Cancelar esta cita?",
      text: "La cita cambiará a estado Cancelada.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, cancelar",
      cancelButtonText: "Volver",
      confirmButtonColor: "#dc2626",
    });

    if (!confirm.isConfirmed) return;

    setUpdatingId(citaId);
    try {
      await axios.patch(`${CITAS_URL}/${citaId}/cancelar`, {}, { headers: getAuthHeaders() });
      Swal.fire("Cancelada", "La cita ha sido cancelada.", "success");
      const [_, ocupadas] = await Promise.all([
        fetchCitas(),
        fetchHorasOcupadas(form.fecha),
      ]);
      setHorasOcupadas(ocupadas);
    } catch (error) {
      const msg = error.response?.data?.message || "No se pudo cancelar la cita.";
      Swal.fire("Error", msg, "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStartEdit = (cita) => {
    if (!isAdmin) return;
    setEditingId(cita.id);
    setEditingEstado(normalizeEstado(cita.estado));
    setEditingNotasAdmin(cita.notas_admin || "");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingNotasAdmin("");
  };

  const handleSaveEstado = async (citaId) => {
    if (!isAdmin) return;
    const estadoNormalizado = normalizeEstado(editingEstado);
    setUpdatingId(citaId);
    try {
      await axios.patch(
        `${CITAS_URL}/${citaId}/estado`,
        {
          estado: estadoNormalizado,
          notas_admin: editingNotasAdmin.trim() || null,
        },
        { headers: getAuthHeaders() }
      );

      setCitas((prev) =>
        prev.map((c) =>
          c.id === citaId
            ? { ...c, estado: estadoNormalizado, notas_admin: editingNotasAdmin.trim() || null }
            : c
        )
      );
      setEditingId(null);
      Swal.fire("Actualizada", `La cita #${citaId} quedó en estado ${estadoNormalizado}.`, "success");
    } catch (error) {
      const msg = error.response?.data?.message || "No se pudo actualizar la cita.";
      Swal.fire("Error", msg, "error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteCita = async (citaId) => {
    if (!isAdmin) return;

    const confirm = await Swal.fire({
      title: "¿Eliminar cita?",
      text: `Se eliminará permanentemente la cita #${citaId}.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#dc2626",
    });

    if (!confirm.isConfirmed) return;

    setDeletingId(citaId);
    try {
      await axios.delete(`${CITAS_URL}/${citaId}`, { headers: getAuthHeaders() });
      setCitas((prev) => prev.filter((c) => c.id !== citaId));
      if (editingId === citaId) setEditingId(null);
      Swal.fire("Eliminada", `La cita #${citaId} fue eliminada.`, "success");
    } catch (error) {
      const msg = error.response?.data?.message || "No se pudo eliminar la cita.";
      Swal.fire("Error", msg, "error");
    } finally {
      setDeletingId(null);
    }
  };

  const handleLogout = async () => {
    if (auth?.logout) {
      await auth.logout();
    } else {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    navigate("/login", { replace: true });
  };

  const filteredCitas = useMemo(() => {
    if (!isAdmin) return citas;

    const q = search.trim().toLowerCase();
    return citas.filter((c) => {
      const estadoNorm = normalizeEstado(c.estado);
      const matchesEstado = filtroEstado === "Todos" || estadoNorm === filtroEstado;
      if (!matchesEstado) return false;

      const modalidadActual = c.modalidad || "Presencial";
      const matchesModalidad = filtroModalidad === "Todas" || modalidadActual === filtroModalidad;
      if (!matchesModalidad) return false;

      const fechaCorta = String(c.fecha || "").slice(0, 10);
      const matchesFecha = !filtroFecha || fechaCorta === filtroFecha;
      if (!matchesFecha) return false;

      if (!q) return true;

      const pedidoRef = getPedidoLabel(c).toLowerCase();
      return (
        String(c.codigo_cita || "").toLowerCase().includes(q) ||
        String(c.nombre_cliente || "").toLowerCase().includes(q) ||
        String(c.tipo_servicio || "").toLowerCase().includes(q) ||
        fechaCorta.includes(q) ||
        String(c.telefono || "").toLowerCase().includes(q) ||
        pedidoRef.includes(q)
      );
    });
  }, [citas, isAdmin, filtroEstado, filtroModalidad, filtroFecha, search, getPedidoLabel]);

  const handleResetAdminFilters = () => {
    setSearch("");
    setFiltroEstado("Todos");
    setFiltroModalidad("Todas");
    setFiltroFecha("");
  };

  const handleExportAgendaPDF = () => {
    if (!isAdmin) return;

    const doc = new jsPDF();
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 28, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text("AGENDA DE CITAS — JACKETSCORP", 14, 13);
    doc.setFontSize(8.5);
    doc.text(
      `Emitido: ${new Date().toLocaleDateString("es-CO")} ${new Date().toLocaleTimeString("es-CO")} | Registros: ${filteredCitas.length}`,
      14,
      21
    );

    autoTable(doc, {
      startY: 34,
      head: [["Código", "Cliente", "Pedido", "Servicio", "Modalidad", "Fecha / Hora", "Estado"]],
      body: filteredCitas.length
        ? filteredCitas.map((c) => [
            c.codigo_cita || `CT-${c.id}`,
            c.nombre_cliente || "—",
            getPedidoLabel(c),
            c.tipo_servicio || "—",
            c.modalidad || "Presencial",
            `${String(c.fecha || "").slice(0, 10)} ${c.hora || ""}`.trim(),
            normalizeEstado(c.estado),
          ])
        : [["—", "Sin citas para los filtros seleccionados", "—", "—", "—", "—", "—"]],
      theme: "striped",
      headStyles: { fillColor: [15, 23, 42], fontSize: 8 },
      styles: { fontSize: 7.8 },
    });

    doc.save(`Agenda_Citas_JacketsCorp_${Date.now()}.pdf`);
  };

  const stats = useMemo(() => {
    const hoy = getTodayDateStr();
    return {
      total: citas.length,
      hoy: citas.filter((c) => String(c.fecha || "").slice(0, 10) === hoy).length,
      pendientes: citas.filter((c) => normalizeEstado(c.estado) === "Pendiente").length,
      confirmadas: citas.filter((c) => normalizeEstado(c.estado) === "Confirmada").length,
    };
  }, [citas]);

  return (
    <div className="citas-page">
      <nav className="citas-navbar">
        <div className="citas-brand">
          JACKETS<span>CORP</span>
        </div>
        <div className="citas-nav-links">
          <button type="button" className="citas-nav-btn" onClick={() => navigate(dashboardRoute)}>
            ← Dashboard
          </button>
          <button type="button" className="citas-nav-btn" onClick={() => navigate("/")}>
            Página Principal
          </button>
          <button type="button" className="citas-nav-btn citas-nav-btn--logout" onClick={handleLogout}>
            Salir
          </button>
        </div>
      </nav>

      <header className="citas-hero">
        <h1>{isAdmin ? "Agenda y Gestión de Citas" : "Agendar Cita"}</h1>
        <p>
          {isAdmin
            ? "Organiza citas de clientes, filtra agenda, exporta en PDF y gestiona estados en JacketsCorp."
            : "Reserva asesoría, toma de medidas, prueba o revisión de pedido en JacketsCorp."}
        </p>
      </header>

      <main className="citas-container">
        {isAdmin && (
          <section className="citas-stats">
            <div className="citas-stat-card">
              <span className="citas-stat-label">Total Citas</span>
              <strong className="citas-stat-num">{stats.total}</strong>
            </div>
            <div className="citas-stat-card citas-stat-card--blue">
              <span className="citas-stat-label">Citas Hoy</span>
              <strong className="citas-stat-num">{stats.hoy}</strong>
            </div>
            <div className="citas-stat-card citas-stat-card--gold">
              <span className="citas-stat-label">Pendientes</span>
              <strong className="citas-stat-num">{stats.pendientes}</strong>
            </div>
            <div className="citas-stat-card citas-stat-card--green">
              <span className="citas-stat-label">Confirmadas</span>
              <strong className="citas-stat-num">{stats.confirmadas}</strong>
            </div>
          </section>
        )}

        {!isAdmin && (
          <section className="citas-card">
            <h2 className="citas-card-title">📅 Nueva Solicitud de Cita</h2>

            <form onSubmit={handleCreateCita} className="citas-form">
              <div className="citas-grid">
                <div className="citas-field">
                  <label>Nombre Completo</label>
                  <input
                    type="text"
                    required
                    placeholder="Tu nombre completo"
                    value={form.nombre_cliente}
                    onChange={(e) => handleFieldChange("nombre_cliente", e.target.value)}
                  />
                </div>

                <div className="citas-field">
                  <label>Teléfono de Contacto</label>
                  <input
                    type="tel"
                    required
                    placeholder="Ej. +57 300 123 4567"
                    value={form.telefono}
                    onChange={(e) => handleFieldChange("telefono", e.target.value)}
                  />
                </div>

                <div className="citas-field">
                  <label>Correo Electrónico</label>
                  <input
                    type="email"
                    placeholder="correo@ejemplo.com"
                    value={form.email}
                    onChange={(e) => handleFieldChange("email", e.target.value)}
                  />
                </div>

                <div className="citas-field">
                  <label>Tipo de Servicio</label>
                  <select
                    value={form.tipo_servicio}
                    onChange={(e) => handleFieldChange("tipo_servicio", e.target.value)}
                  >
                    {SERVICIOS_LISTA.map((srv) => (
                      <option key={srv} value={srv}>
                        {srv}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="citas-field">
                  <label>Pedido Asociado (opcional)</label>
                  <select
                    value={form.pedido_id}
                    onChange={(e) => handleFieldChange("pedido_id", e.target.value)}
                  >
                    <option value="">-- Sin pedido asociado --</option>
                    {misPedidos.map((p) => {
                      const cod = p.codigo_registro || `Pedido #${p.id}`;
                      const prod = p.nombre_producto ? ` · ${p.nombre_producto}` : "";
                      return (
                        <option key={p.id} value={p.id}>
                          {cod}
                          {prod}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="citas-field">
                  <label>Modalidad</label>
                  <select
                    value={form.modalidad}
                    onChange={(e) => handleFieldChange("modalidad", e.target.value)}
                  >
                    {MODALIDADES_LISTA.map((mod) => (
                      <option key={mod} value={mod}>
                        {mod}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="citas-field">
                  <label>Fecha</label>
                  <input
                    type="date"
                    required
                    min={getTodayDateStr()}
                    value={form.fecha}
                    onChange={(e) => handleFieldChange("fecha", e.target.value)}
                  />
                </div>

                <div className="citas-field citas-field--full">
                  <label>Bloque Horario Disponible ({form.fecha})</label>
                  <div className="citas-slots">
                    {HORARIOS_DISPONIBLES.map((slot) => {
                      const ocupada = horasOcupadas.includes(slot);
                      const seleccionada = form.hora === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={ocupada || submitting}
                          onClick={() => handleFieldChange("hora", slot)}
                          className={`citas-slot-btn ${seleccionada ? "is-selected" : ""} ${
                            ocupada ? "is-busy" : ""
                          }`}
                        >
                          {slot} {ocupada ? "(Ocupado)" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="citas-field citas-field--full">
                  <label>Notas adicionales (opcional)</label>
                  <textarea
                    rows={2}
                    placeholder="Indica talla de referencia, modelo de chaqueta o detalle de tu pedido..."
                    value={form.notas}
                    onChange={(e) => handleFieldChange("notas", e.target.value)}
                  />
                </div>
              </div>

              <div className="citas-form-footer">
                <button type="submit" className="citas-btn citas-btn--primary" disabled={submitting}>
                  {submitting ? "Agendando..." : "Confirmar Cita"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="citas-card">
          <div className="citas-toolbar">
            <h2 className="citas-card-title" style={{ marginBottom: 0 }}>
              {isAdmin ? "Todas las Citas Programadas" : "Mis Citas"}
            </h2>

            {isAdmin && (
              <div className="citas-filters-group">
                <select
                  className="citas-filter-select"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                >
                  <option value="Todos">Todos los estados</option>
                  {ESTADOS_CITA.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <select
                  className="citas-filter-select"
                  value={filtroModalidad}
                  onChange={(e) => setFiltroModalidad(e.target.value)}
                >
                  <option value="Todas">Todas las modalidades</option>
                  {MODALIDADES_LISTA.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  className="citas-filter-select"
                  value={filtroFecha}
                  onChange={(e) => setFiltroFecha(e.target.value)}
                  title="Filtrar por fecha"
                />

                <input
                  type="text"
                  className="citas-search-input"
                  placeholder="Buscar código, cliente, pedido o servicio..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />

                {(search || filtroEstado !== "Todos" || filtroModalidad !== "Todas" || filtroFecha) && (
                  <button
                    type="button"
                    className="citas-btn citas-btn--cancel-sm"
                    onClick={handleResetAdminFilters}
                  >
                    Limpiar
                  </button>
                )}

                <button
                  type="button"
                  className="citas-btn citas-btn--export"
                  onClick={handleExportAgendaPDF}
                >
                  Exportar PDF
                </button>
              </div>
            )}
          </div>

          <div className="citas-table-wrap">
            <table className="citas-table">
              <thead>
                <tr>
                  <th>Código</th>
                  {isAdmin && <th>Cliente</th>}
                  <th>Pedido</th>
                  <th>Servicio</th>
                  <th>Modalidad</th>
                  <th>Fecha y Hora</th>
                  <th>Estado</th>
                  <th>Notas</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={isAdmin ? 9 : 8} className="citas-empty">
                      Cargando citas...
                    </td>
                  </tr>
                ) : filteredCitas.length === 0 ? (
                  <tr>
                    <td colSpan={isAdmin ? 9 : 8} className="citas-empty">
                      {isAdmin
                        ? "No hay citas registradas que coincidan con los filtros."
                        : "Aún no tienes citas agendadas."}
                    </td>
                  </tr>
                ) : (
                  filteredCitas.map((c) => {
                    const estadoActual = normalizeEstado(c.estado);
                    const fechaCorta = String(c.fecha || "").slice(0, 10);
                    const puedeModificarUser =
                      !isAdmin && estadoActual !== "Completada" && estadoActual !== "Cancelada";
                    const isAdminEditing = isAdmin && editingId === c.id;
                    const isUserEditing = !isAdmin && editingUserCitaId === c.id;

                    return (
                      <tr key={c.id}>
                        <td className="citas-code">{c.codigo_cita || `CT-${c.id}`}</td>
                        {isAdmin && (
                          <td>
                            <div className="citas-client-name">{c.nombre_cliente}</div>
                            <div className="citas-client-sub">{c.telefono}</div>
                          </td>
                        )}
                        <td>
                          {isUserEditing ? (
                            <select
                              className="citas-inline-input"
                              value={userEditForm.pedido_id}
                              onChange={(e) =>
                                setUserEditForm((prev) => ({ ...prev, pedido_id: e.target.value }))
                              }
                            >
                              <option value="">Sin pedido</option>
                              {misPedidos.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.codigo_registro || `Pedido #${p.id}`}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="citas-pedido-tag">{getPedidoLabel(c)}</span>
                          )}
                        </td>
                        <td>
                          {isUserEditing ? (
                            <select
                              className="citas-inline-input"
                              value={userEditForm.tipo_servicio}
                              onChange={(e) =>
                                setUserEditForm((prev) => ({ ...prev, tipo_servicio: e.target.value }))
                              }
                            >
                              {SERVICIOS_LISTA.map((srv) => (
                                <option key={srv} value={srv}>
                                  {srv}
                                </option>
                              ))}
                            </select>
                          ) : (
                            c.tipo_servicio
                          )}
                        </td>
                        <td>
                          {isUserEditing ? (
                            <select
                              className="citas-inline-input"
                              value={userEditForm.modalidad}
                              onChange={(e) =>
                                setUserEditForm((prev) => ({ ...prev, modalidad: e.target.value }))
                              }
                            >
                              {MODALIDADES_LISTA.map((mod) => (
                                <option key={mod} value={mod}>
                                  {mod}
                                </option>
                              ))}
                            </select>
                          ) : (
                            c.modalidad || "Presencial"
                          )}
                        </td>
                        <td>
                          {isUserEditing ? (
                            <div className="citas-edit-box">
                              <input
                                type="date"
                                min={getTodayDateStr()}
                                value={userEditForm.fecha}
                                onChange={(e) =>
                                  setUserEditForm((prev) => ({
                                    ...prev,
                                    fecha: e.target.value,
                                    hora: "",
                                  }))
                                }
                              />
                              <select
                                value={userEditForm.hora}
                                onChange={(e) =>
                                  setUserEditForm((prev) => ({ ...prev, hora: e.target.value }))
                                }
                              >
                                <option value="">-- Hora disponible --</option>
                                {HORARIOS_DISPONIBLES.map((slot) => {
                                  const ocupada = horasOcupadasEdicion.includes(slot);
                                  return (
                                    <option key={slot} value={slot} disabled={ocupada}>
                                      {slot} {ocupada ? "(Ocupado)" : ""}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          ) : (
                            <>
                              <strong>{fechaCorta}</strong> · {c.hora}
                            </>
                          )}
                        </td>
                        <td>
                          <span className={`cita-badge ${getEstadoBadgeClass(estadoActual)}`}>
                            {estadoActual}
                          </span>
                        </td>
                        <td className="citas-notes-cell">
                          {isUserEditing ? (
                            <input
                              type="text"
                              className="citas-inline-input"
                              placeholder="Notas de tu cita"
                              value={userEditForm.notas}
                              onChange={(e) =>
                                setUserEditForm((prev) => ({ ...prev, notas: e.target.value }))
                              }
                            />
                          ) : (
                            <div>{c.notas || "—"}</div>
                          )}
                          {c.notas_admin && (
                            <div className="citas-admin-note">Admin: {c.notas_admin}</div>
                          )}
                        </td>
                        <td>
                          {isAdmin ? (
                            isAdminEditing ? (
                              <div className="citas-edit-box">
                                <select
                                  value={editingEstado}
                                  disabled={updatingId === c.id}
                                  onChange={(e) => setEditingEstado(e.target.value)}
                                >
                                  {ESTADOS_CITA.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  placeholder="Nota interna (opcional)"
                                  value={editingNotasAdmin}
                                  disabled={updatingId === c.id}
                                  onChange={(e) => setEditingNotasAdmin(e.target.value)}
                                />
                                <div className="citas-action-row">
                                  <button
                                    type="button"
                                    className="citas-btn citas-btn--save"
                                    disabled={updatingId === c.id}
                                    onClick={() => handleSaveEstado(c.id)}
                                  >
                                    {updatingId === c.id ? "Guardando..." : "Guardar"}
                                  </button>
                                  <button
                                    type="button"
                                    className="citas-btn citas-btn--cancel-sm"
                                    disabled={updatingId === c.id}
                                    onClick={handleCancelEdit}
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="citas-action-row">
                                <button
                                  type="button"
                                  className="citas-btn citas-btn--edit"
                                  disabled={deletingId === c.id}
                                  onClick={() => handleStartEdit(c)}
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  className="citas-btn citas-btn--delete"
                                  disabled={deletingId === c.id}
                                  onClick={() => handleDeleteCita(c.id)}
                                >
                                  {deletingId === c.id ? "Eliminando..." : "Eliminar"}
                                </button>
                              </div>
                            )
                          ) : isUserEditing ? (
                            <div className="citas-action-row">
                              <button
                                type="button"
                                className="citas-btn citas-btn--save"
                                disabled={updatingId === c.id}
                                onClick={() => handleSaveUserEdit(c.id)}
                              >
                                {updatingId === c.id ? "Guardando..." : "Guardar"}
                              </button>
                              <button
                                type="button"
                                className="citas-btn citas-btn--cancel-sm"
                                disabled={updatingId === c.id}
                                onClick={handleCancelUserEdit}
                              >
                                Volver
                              </button>
                            </div>
                          ) : puedeModificarUser ? (
                            <div className="citas-action-row">
                              <button
                                type="button"
                                className="citas-btn citas-btn--edit"
                                disabled={updatingId === c.id}
                                onClick={() => handleStartUserEdit(c)}
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                className="citas-btn citas-btn--delete"
                                disabled={updatingId === c.id}
                                onClick={() => handleCancelarCita(c.id)}
                              >
                                {updatingId === c.id ? "Cancelando..." : "Cancelar"}
                              </button>
                            </div>
                          ) : (
                            <span className="citas-muted">—</span>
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