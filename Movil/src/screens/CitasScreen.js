import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  apiRequest,
  getCitas,
  getPedidos,
  getHorasOcupadas,
  createCita,
  updateCita,
  cancelarCita,
  updateCitaEstado,
  deleteCita,
} from '../services/api';

const SERVICIOS_LISTA = [
  'Asesoría y toma de medidas',
  'Prueba o entrega de chaqueta',
  'Ajuste o revisión de garantía',
  'Consulta personalizada de catálogo',
];

const MODALIDADES_LISTA = ['Presencial', 'Virtual'];

const ESTADOS_ADMIN = ['Pendiente', 'Confirmada', 'Completada', 'Cancelada'];

const HORARIOS_DISPONIBLES = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

const getTodayDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const normalizeEstado = (estadoRaw) => {
  const lower = String(estadoRaw || 'Pendiente').trim().toLowerCase();
  if (lower.startsWith('confirm')) return 'Confirmada';
  if (lower.startsWith('complet')) return 'Completada';
  if (lower.startsWith('cancel')) return 'Cancelada';
  return 'Pendiente';
};

const getEstadoBadgeColors = (estadoRaw) => {
  const st = normalizeEstado(estadoRaw);
  if (st === 'Confirmada') return { bg: '#DCFCE7', text: '#166534' };
  if (st === 'Completada') return { bg: '#DBEAFE', text: '#1E40AF' };
  if (st === 'Cancelada') return { bg: '#FEE2E2', text: '#991B1B' };
  return { bg: '#FEF3C7', text: '#92400E' };
};

export default function CitasScreen({ isAdmin, user }) {
  const [citas, setCitas] = useState([]);
  const [misPedidos, setMisPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [dropdownModal, setDropdownModal] = useState(null);
  // 'servicio' | 'pedido' | 'modalidad' | 'userEditServicio' | 'userEditPedido' | 'userEditModalidad' | 'userEditHora' | 'adminEditEstado' | 'filterEstado' | 'filterModalidad' | null

  // Filtros admin
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Todos');
  const [filtroModalidad, setFiltroModalidad] = useState('Todas');
  const [filtroFecha, setFiltroFecha] = useState('');

  // Formulario nueva cita (usuario)
  const [nombreCliente, setNombreCliente] = useState(user?.name || '');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [pedidoId, setPedidoId] = useState('');
  const [tipoServicio, setTipoServicio] = useState(SERVICIOS_LISTA[0]);
  const [modalidad, setModalidad] = useState('Presencial');
  const [fecha, setFecha] = useState(getTodayDateStr());
  const [hora, setHora] = useState('');
  const [notas, setNotas] = useState('');
  const [horasOcupadas, setHorasOcupadas] = useState([]);
  const [horasOcupadasEdicion, setHorasOcupadasEdicion] = useState([]);

  // Edición usuario normal
  const [editingUserCitaId, setEditingUserCitaId] = useState(null);
  const [userEditForm, setUserEditForm] = useState({
    pedido_id: '',
    tipo_servicio: SERVICIOS_LISTA[0],
    modalidad: 'Presencial',
    fecha: getTodayDateStr(),
    hora: '',
    notas: '',
  });

  // Edición admin (estado + notas_admin)
  const [editingAdminCitaId, setEditingAdminCitaId] = useState(null);
  const [editingEstado, setEditingEstado] = useState('Pendiente');
  const [editingNotasAdmin, setEditingNotasAdmin] = useState('');

  const [updatingCitaId, setUpdatingCitaId] = useState(null);
  const [deletingCitaId, setDeletingCitaId] = useState(null);

  useEffect(() => {
    if (user?.name && !nombreCliente) setNombreCliente(user.name);
    if (user?.email && !email) setEmail(user.email);
  }, [user, nombreCliente, email]);

  const loadData = useCallback(async () => {
    try {
      const [citasRes, pedidosRes] = await Promise.all([
        getCitas(),
        !isAdmin ? getPedidos().catch(() => []) : Promise.resolve([]),
      ]);

      const allCitas = Array.isArray(citasRes) ? citasRes : citasRes?.data || [];
      const userId = user?.id ?? user?.id_usuario;
      const filteredCitas = isAdmin
        ? allCitas
        : allCitas.filter(
            (c) =>
              userId != null &&
              String(c.user_id ?? c.id_usuario ?? c.usuario_id ?? '') === String(userId)
          );
      setCitas(filteredCitas);

      if (!isAdmin) {
        const rawPedidos = Array.isArray(pedidosRes) ? pedidosRes : pedidosRes?.data || [];
        const propios = rawPedidos.filter(
          (p) => !p.user_id || !userId || Number(p.user_id) === Number(userId)
        );
        setMisPedidos(propios);
      }
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, user]);

  const checkHoras = useCallback(
    async (targetFecha, excludeId = null, isEdition = false) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetFecha)) return;
      try {
        const res = await getHorasOcupadas(targetFecha, excludeId);
        const ocupadas = Array.isArray(res?.horas_ocupadas) ? res.horas_ocupadas : [];
        if (isEdition) {
          setHorasOcupadasEdicion(ocupadas);
        } else {
          setHorasOcupadas(ocupadas);
          if (ocupadas.includes(hora)) {
            setHora('');
          }
        }
      } catch (_) {}
    },
    [hora]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!isAdmin && showForm) checkHoras(fecha, null, false);
  }, [isAdmin, showForm, fecha, checkHoras]);

  useEffect(() => {
    if (!isAdmin && editingUserCitaId && userEditForm.fecha) {
      checkHoras(userEditForm.fecha, editingUserCitaId, true);
    } else {
      setHorasOcupadasEdicion([]);
    }
  }, [isAdmin, editingUserCitaId, userEditForm.fecha, checkHoras]);

  const pedidosById = useMemo(() => {
    const map = new Map();
    misPedidos.forEach((p) => map.set(String(p.id), p));
    return map;
  }, [misPedidos]);

  const getPedidoLabel = useCallback(
    (cita) => {
      if (cita?.pedido?.codigo_registro) return cita.pedido.codigo_registro;
      if (cita?.pedido_id) {
        const found = pedidosById.get(String(cita.pedido_id));
        if (found?.codigo_registro) return found.codigo_registro;
        return `Pedido #${cita.pedido_id}`;
      }
      return '—';
    },
    [pedidosById]
  );

  const pedidoSeleccionadoLabel = useMemo(() => {
    if (!pedidoId) return '-- Sin pedido asociado --';
    const found = misPedidos.find((p) => String(p.id) === String(pedidoId));
    if (!found) return `Pedido #${pedidoId}`;
    return `${found.codigo_registro || `Pedido #${found.id}`}${
      found.nombre_producto ? ` · ${found.nombre_producto}` : ''
    }`;
  }, [pedidoId, misPedidos]);

  const userEditPedidoLabel = useMemo(() => {
    if (!userEditForm.pedido_id) return '-- Sin pedido asociado --';
    const found = misPedidos.find((p) => String(p.id) === String(userEditForm.pedido_id));
    if (!found) return `Pedido #${userEditForm.pedido_id}`;
    return `${found.codigo_registro || `Pedido #${found.id}`}${
      found.nombre_producto ? ` · ${found.nombre_producto}` : ''
    }`;
  }, [userEditForm.pedido_id, misPedidos]);

  const handleCreate = async () => {
    if (!nombreCliente.trim() || !telefono.trim() || !tipoServicio || !fecha.trim() || !hora) {
      Alert.alert(
        'Campos requeridos',
        'Completa nombre, teléfono, tipo de servicio, fecha y horario.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await createCita({
        pedido_id: pedidoId ? Number(pedidoId) : null,
        nombre_cliente: nombreCliente.trim(),
        telefono: telefono.trim(),
        email: email.trim() || null,
        tipo_servicio: tipoServicio,
        modalidad,
        fecha: fecha.trim(),
        hora,
        notas: notas.trim() || null,
      });
      const codigo = res?.data?.codigo_cita;
      Alert.alert(
        '¡Cita agendada!',
        codigo
          ? `Tu cita quedó registrada en estado Pendiente con el código ${codigo}.`
          : 'Tu cita quedó registrada en estado Pendiente.'
      );
      setShowForm(false);
      setPedidoId('');
      setHora('');
      setNotas('');
      await Promise.all([loadData(), checkHoras(fecha, null, false)]);
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartUserEdit = (cita) => {
    if (isAdmin) return;
    setEditingUserCitaId(cita.id);
    setUserEditForm({
      pedido_id: cita.pedido_id ? String(cita.pedido_id) : '',
      tipo_servicio: cita.tipo_servicio || SERVICIOS_LISTA[0],
      modalidad: cita.modalidad || 'Presencial',
      fecha: String(cita.fecha || '').slice(0, 10) || getTodayDateStr(),
      hora: cita.hora || '',
      notas: cita.notas || '',
    });
  };

  const handleSaveUserEdit = async (citaId) => {
    if (isAdmin) return;
    if (!userEditForm.fecha || !userEditForm.hora) {
      Alert.alert('Atención', 'Indica fecha y hora para actualizar tu cita.');
      return;
    }

    setUpdatingCitaId(citaId);
    try {
      const payload = {
        pedido_id: userEditForm.pedido_id ? Number(userEditForm.pedido_id) : null,
        tipo_servicio: userEditForm.tipo_servicio,
        modalidad: userEditForm.modalidad,
        fecha: userEditForm.fecha,
        hora: userEditForm.hora,
        notas: userEditForm.notas.trim() || null,
      };

      if (typeof updateCita === 'function') {
        await updateCita(citaId, payload);
      } else if (typeof apiRequest === 'function') {
        await apiRequest(`/citas/${citaId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        throw new Error('La función para actualizar cita no está disponible.');
      }

      setEditingUserCitaId(null);
      setHorasOcupadasEdicion([]);
      Alert.alert('Actualizada', 'Los datos de tu cita fueron actualizados.');
      await Promise.all([loadData(), checkHoras(fecha, null, false)]);
    } catch (error) {
      Alert.alert('Error', error?.message || 'No se pudo actualizar tu cita.');
    } finally {
      setUpdatingCitaId(null);
    }
  };

  const handleCancel = (id) => {
    Alert.alert(
      '¿Cancelar esta cita?',
      'La cita cambiará a estado Cancelada.',
      [
        { text: 'Volver', style: 'cancel' },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: async () => {
            setUpdatingCitaId(id);
            try {
              await cancelarCita(id);
              await Promise.all([loadData(), checkHoras(fecha, null, false)]);
            } catch (error) {
              Alert.alert('Error', error.message);
            } finally {
              setUpdatingCitaId(null);
            }
          },
        },
      ]
    );
  };

  const handleStartAdminEdit = (cita) => {
    if (!isAdmin) return;
    setEditingAdminCitaId(cita.id);
    setEditingEstado(normalizeEstado(cita.estado));
    setEditingNotasAdmin(cita.notas_admin || '');
  };

  const handleSaveAdminEdit = async (citaId) => {
    if (!isAdmin) return;
    const estadoNormalizado = normalizeEstado(editingEstado);
    const notaLimpia = editingNotasAdmin.trim() || null;
    setUpdatingCitaId(citaId);
    try {
      await updateCitaEstado(citaId, {
        estado: estadoNormalizado,
        notas_admin: notaLimpia,
      });
      setCitas((prev) =>
        prev.map((c) =>
          c.id === citaId
            ? { ...c, estado: estadoNormalizado, notas_admin: notaLimpia }
            : c
        )
      );
      setEditingAdminCitaId(null);
      Alert.alert('Actualizada', `La cita #${citaId} quedó en estado ${estadoNormalizado}.`);
      await loadData();
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setUpdatingCitaId(null);
    }
  };

  const handleDeleteCita = (citaId) => {
    if (!isAdmin) return;
    Alert.alert(
      '¿Eliminar cita?',
      `Se eliminará permanentemente la cita #${citaId}.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, eliminar',
          style: 'destructive',
          onPress: async () => {
            setDeletingCitaId(citaId);
            try {
              if (typeof deleteCita === 'function') {
                await deleteCita(citaId);
              } else if (typeof apiRequest === 'function') {
                await apiRequest(`/citas/${citaId}`, { method: 'DELETE' });
              } else {
                throw new Error('La función para eliminar cita no está disponible.');
              }
              setCitas((prev) => prev.filter((c) => c.id !== citaId));
              if (editingAdminCitaId === citaId) setEditingAdminCitaId(null);
              Alert.alert('Eliminada', `La cita #${citaId} fue eliminada.`);
            } catch (error) {
              Alert.alert('Error', error?.message || 'No se pudo eliminar la cita.');
            } finally {
              setDeletingCitaId(null);
            }
          },
        },
      ]
    );
  };

  const stats = useMemo(() => {
    const hoy = getTodayDateStr();
    return {
      total: citas.length,
      hoy: citas.filter((c) => String(c.fecha || '').slice(0, 10) === hoy).length,
      pendientes: citas.filter((c) => normalizeEstado(c.estado) === 'Pendiente').length,
      confirmadas: citas.filter((c) => normalizeEstado(c.estado) === 'Confirmada').length,
    };
  }, [citas]);

  const filteredCitas = useMemo(() => {
    if (!isAdmin) return citas;
    const q = search.trim().toLowerCase();
    return citas.filter((c) => {
      const estadoNorm = normalizeEstado(c.estado);
      if (filtroEstado !== 'Todos' && estadoNorm !== filtroEstado) return false;

      const modalidadActual = c.modalidad || 'Presencial';
      if (filtroModalidad !== 'Todas' && modalidadActual !== filtroModalidad) return false;

      const fechaCorta = String(c.fecha || '').slice(0, 10);
      if (filtroFecha && fechaCorta !== filtroFecha) return false;

      if (!q) return true;
      const pedidoRef = getPedidoLabel(c).toLowerCase();
      return (
        String(c.codigo_cita || '').toLowerCase().includes(q) ||
        String(c.nombre_cliente || '').toLowerCase().includes(q) ||
        String(c.tipo_servicio || '').toLowerCase().includes(q) ||
        fechaCorta.includes(q) ||
        String(c.telefono || '').toLowerCase().includes(q) ||
        pedidoRef.includes(q)
      );
    });
  }, [citas, isAdmin, filtroEstado, filtroModalidad, filtroFecha, search, getPedidoLabel]);

  const handleResetAdminFilters = () => {
    setSearch('');
    setFiltroEstado('Todos');
    setFiltroModalidad('Todas');
    setFiltroFecha('');
  };

  const renderListHeader = () => (
    <View>
      <View style={styles.heroBanner}>
        <Text style={styles.heroTitle}>
          {isAdmin ? 'Agenda y Gestión de Citas' : 'Agendar Cita'}
        </Text>
        <Text style={styles.heroSub}>
          {isAdmin
            ? 'Organiza citas de clientes, filtra agenda y gestiona estados en JacketsCorp.'
            : 'Reserva asesoría, toma de medidas, prueba o revisión de pedido en JacketsCorp.'}
        </Text>
      </View>

      {isAdmin && (
        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { borderLeftColor: '#0F172A' }]}>
            <Text style={styles.statLabel}>Total Citas</Text>
            <Text style={styles.statNum}>{stats.total}</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: '#2563EB' }]}>
            <Text style={styles.statLabel}>Citas Hoy</Text>
            <Text style={styles.statNum}>{stats.hoy}</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: '#D97706' }]}>
            <Text style={styles.statLabel}>Pendientes</Text>
            <Text style={styles.statNum}>{stats.pendientes}</Text>
          </View>
          <View style={[styles.statCard, { borderLeftColor: '#16A34A' }]}>
            <Text style={styles.statLabel}>Confirmadas</Text>
            <Text style={styles.statNum}>{stats.confirmadas}</Text>
          </View>
        </View>
      )}

      {!isAdmin && (
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setShowForm((prev) => !prev)}
        >
          <Text style={styles.btnText}>
            {showForm ? 'Cerrar Formulario' : '+ Nueva Solicitud de Cita'}
          </Text>
        </TouchableOpacity>
      )}

      {!isAdmin && showForm && (
        <View style={styles.form}>
          <Text style={styles.formTitle}>📅 Nueva Solicitud de Cita</Text>

          <Text style={styles.label}>Nombre Completo *</Text>
          <TextInput
            style={styles.input}
            placeholder="Tu nombre completo"
            value={nombreCliente}
            onChangeText={setNombreCliente}
          />

          <Text style={styles.label}>Teléfono de Contacto *</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. +57 300 123 4567"
            keyboardType="phone-pad"
            value={telefono}
            onChangeText={setTelefono}
          />

          <Text style={styles.label}>Correo Electrónico</Text>
          <TextInput
            style={styles.input}
            placeholder="correo@ejemplo.com"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>Tipo de Servicio *</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setDropdownModal('servicio')}
          >
            <Text style={styles.selectText}>{tipoServicio}</Text>
            <Text style={styles.arrow}>▾</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Pedido Asociado (opcional)</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setDropdownModal('pedido')}
          >
            <Text style={styles.selectText}>{pedidoSeleccionadoLabel}</Text>
            <Text style={styles.arrow}>▾</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Modalidad *</Text>
          <TouchableOpacity
            style={styles.selectBox}
            onPress={() => setDropdownModal('modalidad')}
          >
            <Text style={styles.selectText}>{modalidad}</Text>
            <Text style={styles.arrow}>▾</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Fecha (YYYY-MM-DD) *</Text>
          <TextInput
            style={styles.input}
            placeholder="YYYY-MM-DD"
            value={fecha}
            onChangeText={(val) => {
              setFecha(val);
              setHora('');
            }}
          />

          <Text style={styles.label}>Bloque Horario Disponible ({fecha}) *</Text>
          <View style={styles.slotsWrap}>
            {HORARIOS_DISPONIBLES.map((slot) => {
              const occupied = horasOcupadas.includes(slot);
              const active = hora === slot && !occupied;
              return (
                <TouchableOpacity
                  key={slot}
                  disabled={occupied || submitting}
                  style={[
                    styles.slotBtn,
                    occupied && styles.slotOccupied,
                    active && styles.slotActive,
                  ]}
                  onPress={() => setHora(slot)}
                >
                  <Text
                    style={[
                      styles.slotText,
                      occupied && styles.slotTextOccupied,
                      active && styles.slotTextActive,
                    ]}
                  >
                    {slot} {occupied ? '(Ocupado)' : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Notas adicionales (opcional)</Text>
          <TextInput
            style={styles.input}
            placeholder="Indica talla, modelo o detalle de tu pedido..."
            value={notas}
            onChangeText={setNotas}
          />

          <TouchableOpacity
            style={styles.saveBtn}
            disabled={submitting}
            onPress={handleCreate}
          >
            <Text style={styles.btnText}>
              {submitting ? 'Agendando...' : 'Confirmar Cita'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {isAdmin && (
        <View style={styles.filtersCard}>
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={styles.filterChipBtn}
              onPress={() => setDropdownModal('filterEstado')}
            >
              <Text style={styles.filterChipText}>Estado: {filtroEstado} ▾</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.filterChipBtn}
              onPress={() => setDropdownModal('filterModalidad')}
            >
              <Text style={styles.filterChipText}>Modalidad: {filtroModalidad} ▾</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.filterRow}>
            <TextInput
              style={[styles.input, styles.filterDateInput]}
              placeholder="Fecha YYYY-MM-DD"
              value={filtroFecha}
              onChangeText={setFiltroFecha}
            />
            <TextInput
              style={[styles.input, styles.filterSearchInput]}
              placeholder="Buscar código, cliente, pedido o servicio..."
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {(search ||
            filtroEstado !== 'Todos' ||
            filtroModalidad !== 'Todas' ||
            filtroFecha) && (
            <TouchableOpacity
              style={styles.clearFiltersBtn}
              onPress={handleResetAdminFilters}
            >
              <Text style={styles.clearFiltersText}>Limpiar filtros</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <Text style={styles.sectionTitle}>
        {isAdmin ? 'Todas las Citas Programadas' : 'Mis Citas'}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#1E3A8A" style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={filteredCitas}
          keyExtractor={(item, idx) => String(item.id ?? idx)}
          ListHeaderComponent={renderListHeader}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.empty}>
              {isAdmin
                ? 'No hay citas registradas que coincidan con los filtros.'
                : 'Aún no tienes citas agendadas.'}
            </Text>
          }
          renderItem={({ item }) => {
            const estadoActual = normalizeEstado(item.estado);
            const badge = getEstadoBadgeColors(estadoActual);
            const fechaCorta = String(item.fecha || '').slice(0, 10);
            const puedeModificarUser =
              !isAdmin && estadoActual !== 'Completada' && estadoActual !== 'Cancelada';
            const isUserEditing = !isAdmin && editingUserCitaId === item.id;
            const isAdminEditing = isAdmin && editingAdminCitaId === item.id;
            const isBusy = updatingCitaId === item.id || deletingCitaId === item.id;

            return (
              <View style={styles.card}>
                <View style={styles.cardTopRow}>
                  <Text style={styles.codeText}>
                    {item.codigo_cita || `CT-${item.id}`}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.text }]}>
                      {estadoActual}
                    </Text>
                  </View>
                </View>

                <Text style={styles.title}>
                  {isUserEditing ? userEditForm.tipo_servicio : item.tipo_servicio}
                </Text>
                <Text style={styles.meta}>
                  Fecha y Hora:{' '}
                  <Text style={styles.metaStrong}>
                    {isUserEditing
                      ? `${userEditForm.fecha} · ${userEditForm.hora || 'Sin hora'}`
                      : `${fechaCorta} · ${item.hora}`}
                  </Text>{' '}
                  | Modalidad:{' '}
                  {isUserEditing ? userEditForm.modalidad : item.modalidad || 'Presencial'}
                </Text>
                <Text style={styles.meta}>
                  Pedido: {getPedidoLabel(item)}
                  {isAdmin ? ` | Cliente: ${item.nombre_cliente} (${item.telefono})` : ''}
                </Text>

                {Boolean(item.notas) && !isUserEditing && (
                  <Text style={styles.notesText}>Notas: {item.notas}</Text>
                )}
                {Boolean(item.notas_admin) && !isAdminEditing && (
                  <View style={styles.adminNoteBox}>
                    <Text style={styles.adminNoteText}>Admin: {item.notas_admin}</Text>
                  </View>
                )}

                {isUserEditing && (
                  <View style={styles.inlineEditorBox}>
                    <Text style={styles.smallLabel}>Servicio</Text>
                    <TouchableOpacity
                      style={styles.selectBox}
                      onPress={() => setDropdownModal('userEditServicio')}
                    >
                      <Text style={styles.selectText}>{userEditForm.tipo_servicio}</Text>
                      <Text style={styles.arrow}>▾</Text>
                    </TouchableOpacity>

                    <Text style={styles.smallLabel}>Pedido asociado</Text>
                    <TouchableOpacity
                      style={styles.selectBox}
                      onPress={() => setDropdownModal('userEditPedido')}
                    >
                      <Text style={styles.selectText}>{userEditPedidoLabel}</Text>
                      <Text style={styles.arrow}>▾</Text>
                    </TouchableOpacity>

                    <Text style={styles.smallLabel}>Modalidad</Text>
                    <TouchableOpacity
                      style={styles.selectBox}
                      onPress={() => setDropdownModal('userEditModalidad')}
                    >
                      <Text style={styles.selectText}>{userEditForm.modalidad}</Text>
                      <Text style={styles.arrow}>▾</Text>
                    </TouchableOpacity>

                    <Text style={styles.smallLabel}>Fecha (YYYY-MM-DD)</Text>
                    <TextInput
                      style={styles.input}
                      value={userEditForm.fecha}
                      onChangeText={(val) =>
                        setUserEditForm((prev) => ({ ...prev, fecha: val, hora: '' }))
                      }
                    />

                    <Text style={styles.smallLabel}>Hora disponible</Text>
                    <View style={styles.slotsWrap}>
                      {HORARIOS_DISPONIBLES.map((slot) => {
                        const occupied = horasOcupadasEdicion.includes(slot);
                        const active = userEditForm.hora === slot && !occupied;
                        return (
                          <TouchableOpacity
                            key={slot}
                            disabled={occupied}
                            style={[
                              styles.slotBtn,
                              occupied && styles.slotOccupied,
                              active && styles.slotActive,
                            ]}
                            onPress={() =>
                              setUserEditForm((prev) => ({ ...prev, hora: slot }))
                            }
                          >
                            <Text
                              style={[
                                styles.slotText,
                                occupied && styles.slotTextOccupied,
                                active && styles.slotTextActive,
                              ]}
                            >
                              {slot} {occupied ? '(Ocupado)' : ''}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    <Text style={styles.smallLabel}>Notas</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Notas de tu cita"
                      value={userEditForm.notas}
                      onChangeText={(val) =>
                        setUserEditForm((prev) => ({ ...prev, notas: val }))
                      }
                    />

                    <View style={styles.row}>
                      <TouchableOpacity
                        style={styles.okBtn}
                        disabled={isBusy}
                        onPress={() => handleSaveUserEdit(item.id)}
                      >
                        <Text style={styles.smallText}>
                          {updatingCitaId === item.id ? 'Guardando...' : 'Guardar'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.secondaryBtn}
                        disabled={isBusy}
                        onPress={() => {
                          setEditingUserCitaId(null);
                          setHorasOcupadasEdicion([]);
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>Volver</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {isAdminEditing && (
                  <View style={styles.inlineEditorBox}>
                    <Text style={styles.smallLabel}>Estado de la cita</Text>
                    <TouchableOpacity
                      style={styles.selectBox}
                      onPress={() => setDropdownModal('adminEditEstado')}
                    >
                      <Text style={styles.selectText}>{editingEstado}</Text>
                      <Text style={styles.arrow}>▾</Text>
                    </TouchableOpacity>

                    <Text style={styles.smallLabel}>Nota interna (opcional)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Nota interna (opcional)"
                      value={editingNotasAdmin}
                      onChangeText={setEditingNotasAdmin}
                    />

                    <View style={styles.row}>
                      <TouchableOpacity
                        style={styles.okBtn}
                        disabled={isBusy}
                        onPress={() => handleSaveAdminEdit(item.id)}
                      >
                        <Text style={styles.smallText}>
                          {updatingCitaId === item.id ? 'Guardando...' : 'Guardar'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.secondaryBtn}
                        disabled={isBusy}
                        onPress={() => {
                          setEditingAdminCitaId(null);
                          setEditingNotasAdmin('');
                        }}
                      >
                        <Text style={styles.secondaryBtnText}>Cancelar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {!isUserEditing && !isAdminEditing && (
                  <View style={styles.row}>
                    {isAdmin ? (
                      <>
                        <TouchableOpacity
                          style={styles.blueBtn}
                          disabled={isBusy}
                          onPress={() => handleStartAdminEdit(item)}
                        >
                          <Text style={styles.smallText}>Editar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.dangerBtn}
                          disabled={isBusy}
                          onPress={() => handleDeleteCita(item.id)}
                        >
                          <Text style={styles.smallText}>
                            {deletingCitaId === item.id ? 'Eliminando...' : 'Eliminar'}
                          </Text>
                        </TouchableOpacity>
                      </>
                    ) : (
                      puedeModificarUser && (
                        <>
                          <TouchableOpacity
                            style={styles.blueBtn}
                            disabled={isBusy}
                            onPress={() => handleStartUserEdit(item)}
                          >
                            <Text style={styles.smallText}>Editar</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.warnBtn}
                            disabled={isBusy}
                            onPress={() => handleCancel(item.id)}
                          >
                            <Text style={styles.smallText}>
                              {updatingCitaId === item.id ? 'Cancelando...' : 'Cancelar'}
                            </Text>
                          </TouchableOpacity>
                        </>
                      )
                    )}
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      <Modal
        visible={Boolean(dropdownModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownModal(null)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setDropdownModal(null)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <Text style={styles.modalTitle}>Selecciona una opción</Text>

            {(dropdownModal === 'servicio' || dropdownModal === 'userEditServicio') &&
              SERVICIOS_LISTA.map((srv) => {
                const currentVal =
                  dropdownModal === 'servicio' ? tipoServicio : userEditForm.tipo_servicio;
                const active = currentVal === srv;
                return (
                  <TouchableOpacity
                    key={srv}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => {
                      if (dropdownModal === 'servicio') {
                        setTipoServicio(srv);
                      } else {
                        setUserEditForm((prev) => ({ ...prev, tipo_servicio: srv }));
                      }
                      setDropdownModal(null);
                    }}
                  >
                    <Text
                      style={[styles.modalOptionText, active && styles.modalOptionTextActive]}
                    >
                      {srv}
                    </Text>
                  </TouchableOpacity>
                );
              })}

            {(dropdownModal === 'pedido' || dropdownModal === 'userEditPedido') && (
              <>
                <TouchableOpacity
                  style={[
                    styles.modalOption,
                    !(dropdownModal === 'pedido' ? pedidoId : userEditForm.pedido_id) &&
                      styles.modalOptionActive,
                  ]}
                  onPress={() => {
                    if (dropdownModal === 'pedido') {
                      setPedidoId('');
                    } else {
                      setUserEditForm((prev) => ({ ...prev, pedido_id: '' }));
                    }
                    setDropdownModal(null);
                  }}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      !(dropdownModal === 'pedido' ? pedidoId : userEditForm.pedido_id) &&
                        styles.modalOptionTextActive,
                    ]}
                  >
                    -- Sin pedido asociado --
                  </Text>
                </TouchableOpacity>

                {misPedidos.map((p) => {
                  const currentPid =
                    dropdownModal === 'pedido' ? pedidoId : userEditForm.pedido_id;
                  const isSel = String(currentPid) === String(p.id);
                  const txt = `${p.codigo_registro || `Pedido #${p.id}`}${
                    p.nombre_producto ? ` · ${p.nombre_producto}` : ''
                  }`;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[styles.modalOption, isSel && styles.modalOptionActive]}
                      onPress={() => {
                        if (dropdownModal === 'pedido') {
                          setPedidoId(String(p.id));
                        } else {
                          setUserEditForm((prev) => ({ ...prev, pedido_id: String(p.id) }));
                        }
                        setDropdownModal(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.modalOptionText,
                          isSel && styles.modalOptionTextActive,
                        ]}
                      >
                        {txt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}

            {(dropdownModal === 'modalidad' || dropdownModal === 'userEditModalidad') &&
              MODALIDADES_LISTA.map((mod) => {
                const currentMod =
                  dropdownModal === 'modalidad' ? modalidad : userEditForm.modalidad;
                const active = currentMod === mod;
                return (
                  <TouchableOpacity
                    key={mod}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => {
                      if (dropdownModal === 'modalidad') {
                        setModalidad(mod);
                      } else {
                        setUserEditForm((prev) => ({ ...prev, modalidad: mod }));
                      }
                      setDropdownModal(null);
                    }}
                  >
                    <Text
                      style={[styles.modalOptionText, active && styles.modalOptionTextActive]}
                    >
                      {mod}
                    </Text>
                  </TouchableOpacity>
                );
              })}

            {dropdownModal === 'adminEditEstado' &&
              ESTADOS_ADMIN.map((st) => {
                const active = editingEstado === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => {
                      setEditingEstado(st);
                      setDropdownModal(null);
                    }}
                  >
                    <Text
                      style={[styles.modalOptionText, active && styles.modalOptionTextActive]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}

            {dropdownModal === 'filterEstado' &&
              ['Todos', ...ESTADOS_ADMIN].map((st) => {
                const active = filtroEstado === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => {
                      setFiltroEstado(st);
                      setDropdownModal(null);
                    }}
                  >
                    <Text
                      style={[styles.modalOptionText, active && styles.modalOptionTextActive]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}

            {dropdownModal === 'filterModalidad' &&
              ['Todas', ...MODALIDADES_LISTA].map((mod) => {
                const active = filtroModalidad === mod;
                return (
                  <TouchableOpacity
                    key={mod}
                    style={[styles.modalOption, active && styles.modalOptionActive]}
                    onPress={() => {
                      setFiltroModalidad(mod);
                      setDropdownModal(null);
                    }}
                  >
                    <Text
                      style={[styles.modalOptionText, active && styles.modalOptionTextActive]}
                    >
                      {mod}
                    </Text>
                  </TouchableOpacity>
                );
              })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F6F9',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 28,
  },
  heroBanner: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderBottomWidth: 3,
    borderBottomColor: '#1D4ED8',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  heroSub: {
    color: '#DBEAFE',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  statCard: {
    width: '48.7%',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '700',
  },
  statNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: '#1D4ED8',
    padding: 11,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  form: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: 14,
  },
  formTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  smallLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 10,
  },
  selectBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  selectText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
    flex: 1,
  },
  arrow: {
    fontSize: 14,
    color: '#475569',
    marginLeft: 8,
  },
  slotsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  slotBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  slotActive: {
    backgroundColor: '#1D4ED8',
    borderColor: '#1D4ED8',
  },
  slotOccupied: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
    opacity: 0.75,
  },
  slotText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  slotTextActive: {
    color: '#FFFFFF',
  },
  slotTextOccupied: {
    color: '#991B1B',
  },
  saveBtn: {
    backgroundColor: '#16A34A',
    padding: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  filtersCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  filterChipBtn: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  filterDateInput: {
    width: 130,
    marginBottom: 0,
  },
  filterSearchInput: {
    flex: 1,
    marginBottom: 0,
  },
  clearFiltersBtn: {
    alignSelf: 'flex-end',
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  clearFiltersText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  modalOption: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#F8FAFC',
  },
  modalOptionActive: {
    backgroundColor: '#1D4ED8',
  },
  modalOptionText: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '600',
  },
  modalOptionTextActive: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#1D4ED8',
    marginBottom: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  codeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  meta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  metaStrong: {
    fontWeight: '700',
    color: '#0F172A',
  },
  notesText: {
    fontSize: 12,
    color: '#334155',
    marginTop: 5,
  },
  adminNoteBox: {
    marginTop: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  adminNoteText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  inlineEditorBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  empty: {
    textAlign: 'center',
    color: '#64748B',
    marginTop: 25,
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  warnBtn: {
    backgroundColor: '#D97706',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  okBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  blueBtn: {
    backgroundColor: '#1D4ED8',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  dangerBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  secondaryBtn: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  secondaryBtnText: {
    color: '#334155',
    fontWeight: '700',
    fontSize: 12,
  },
  smallText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
});
