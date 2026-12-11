import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  apiRequest,
  getDevoluciones,
  createDevolucion,
  updateDevolucion,
  deleteDevolucion,
  getVentas,
  getProducts,
  getInventarios,
  updateInventario,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const ESTADOS_DEVOLUCION = ['Pendiente', 'Aprobada', 'Rechazada'];

const getEstadoStyle = (estado) => {
  const s = String(estado || 'Pendiente').trim().toLowerCase();
  if (s.includes('aprob')) {
    return { bg: '#DCFCE7', text: '#15803D', border: '#86EFAC' };
  }
  if (s.includes('rechaz')) {
    return { bg: '#FEE2E2', text: '#B91C1C', border: '#FCA5A5' };
  }
  return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
};

const getTodayDate = () => new Date().toISOString().slice(0, 10);

const pickText = (...candidates) => {
  for (const val of candidates) {
    if (typeof val === 'string' && val.trim() !== '') {
      return val.trim();
    }
    if (typeof val === 'number' && !Number.isNaN(val)) {
      return String(val);
    }
  }
  return '';
};

const extractFromList = (list) => {
  if (!Array.isArray(list) || list.length === 0) return '';
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const found = pickText(
      entry?.nombre_producto,
      entry?.producto_nombre,
      typeof entry?.producto === 'string' ? entry.producto : '',
      entry?.producto?.nombre,
      entry?.producto?.name,
      entry?.nombre,
      entry?.name,
      entry?.titulo,
      entry?.title
    );
    if (found) return found;
  }
  return '';
};

export default function DevolucionesScreen({
  isAdmin = false,
  user = null,
}) {
  const [devoluciones, setDevoluciones] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [extraVentaMap, setExtraVentaMap] = useState({});
  const [loading, setLoading] = useState(true);

  // Estados para vista de Admin (edición inline)
  const [editingId, setEditingId] = useState(null);
  const [estadoDraft, setEstadoDraft] = useState('Pendiente');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savingId, setSavingId] = useState(null);

  // Estados para vista de Usuario normal ("Solicitar una Devolución")
  const [selectedVentaId, setSelectedVentaId] = useState('');
  const [ventaPickerOpen, setVentaPickerOpen] = useState(false);
  const [motivoInput, setMotivoInput] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const hydrateMissingVentas = useCallback(
    async (devList, vList, pList, iList) => {
      if (typeof apiRequest !== 'function' || !isAdmin) return;

      const ventasById = new Map(
        vList.map((v) => [String(v?.id ?? v?.id_venta ?? ''), v])
      );
      const prodsById = new Map(
        pList.map((p) => [String(p?.id ?? p?.id_producto ?? ''), p])
      );
      const invsById = new Map(
        iList.map((inv) => [
          String(inv?.id_producto ?? inv?.product_id ?? inv?.id ?? ''),
          inv,
        ])
      );

      const idsPorConsultar = new Set();
      for (const dev of devList) {
        const vid = String(dev?.id_venta ?? dev?.venta_id ?? dev?.venta?.id ?? '');
        if (!vid) continue;
        const vObj = ventasById.get(vid);
        const hasProdInDev = pickText(
          dev?.nombre_producto,
          dev?.producto_nombre,
          typeof dev?.producto === 'string' ? dev.producto : '',
          dev?.producto?.nombre,
          dev?.producto?.name,
          extractFromList(dev?.detalles),
          extractFromList(dev?.items)
        );
        const hasProdInVenta =
          vObj &&
          pickText(
            vObj?.nombre_producto,
            vObj?.producto_nombre,
            typeof vObj?.producto === 'string' ? vObj.producto : '',
            vObj?.producto?.nombre,
            vObj?.producto?.name,
            extractFromList(vObj?.detalles),
            extractFromList(vObj?.items)
          );
        const pid = String(
          dev?.id_producto ??
            dev?.product_id ??
            vObj?.id_producto ??
            vObj?.product_id ??
            vObj?.detalles?.[0]?.id_producto ??
            ''
        );
        const hasProdCatalog =
          pid && (prodsById.get(pid)?.nombre || invsById.get(pid)?.nombre);

        if (!hasProdInDev && !hasProdInVenta && !hasProdCatalog) {
          idsPorConsultar.add(vid);
        }
      }

      if (idsPorConsultar.size === 0) return;

      const fetched = {};
      await Promise.all(
        Array.from(idsPorConsultar).map(async (vid) => {
          try {
            const res = await apiRequest(`/ventas/${vid}`);
            const data =
              res?.data && typeof res.data === 'object' ? res.data : res;
            if (data && typeof data === 'object') {
              fetched[vid] = data;
            }
          } catch {
            // Ignorar si no está disponible para este ID
          }
        })
      );

      if (Object.keys(fetched).length > 0) {
        setExtraVentaMap((prev) => ({ ...prev, ...fetched }));
      }
    },
    [isAdmin]
  );

  const loadData = useCallback(async () => {
    try {
      const [devRes, ventasRes, prodsRes, invRes] = await Promise.all([
        getDevoluciones().catch(() => []),
        getVentas().catch(() => []),
        typeof getProducts === 'function'
          ? getProducts().catch(() => [])
          : Promise.resolve([]),
        getInventarios().catch(() => []),
      ]);
      const dList = Array.isArray(devRes) ? devRes : devRes?.data || [];
      const vList = Array.isArray(ventasRes) ? ventasRes : ventasRes?.data || [];
      const pList = Array.isArray(prodsRes) ? prodsRes : prodsRes?.data || [];
      const iList = Array.isArray(invRes) ? invRes : invRes?.data || [];

      setDevoluciones(dList);
      setVentas(vList);
      setProducts(pList);
      setInventarios(iList);

      await hydrateMissingVentas(dList, vList, pList, iList);
    } catch (err) {
      Alert.alert(
        'Error al cargar devoluciones',
        err?.message || 'No se pudo cargar la información.'
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateMissingVentas]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const findVentaById = useCallback(
    (ventaId) => {
      if (ventaId == null || ventaId === '') return null;
      const key = String(ventaId);
      const fromList =
        ventas.find((v) => String(v?.id ?? v?.id_venta ?? '') === key) || null;
      const fromExtra = extraVentaMap[key] || null;
      if (fromList && fromExtra) {
        return { ...fromList, ...fromExtra };
      }
      return fromExtra || fromList;
    },
    [ventas, extraVentaMap]
  );

  const resolveProductoNombre = useCallback(
    (item) => {
      if (!item || typeof item !== 'object') return '—';

      const ventaId =
        item?.id_venta ?? item?.venta_id ?? item?.venta?.id ?? null;
      const ventaRef =
        item?.venta && typeof item.venta === 'object'
          ? { ...(findVentaById(ventaId) || {}), ...item.venta }
          : findVentaById(ventaId);

      const directo = pickText(
        item?.nombre_producto,
        item?.producto_nombre,
        typeof item?.producto === 'string' ? item.producto : '',
        item?.producto?.nombre,
        item?.producto?.name,
        item?.producto?.titulo,
        item?.detalle_venta?.nombre_producto,
        item?.detalle_venta?.producto?.nombre,
        item?.pedido?.nombre_producto,
        item?.pedido?.producto?.nombre,
        extractFromList(item?.detalles),
        extractFromList(item?.items),
        extractFromList(item?.productos)
      );
      if (directo) return directo;

      const desdeVenta = pickText(
        ventaRef?.nombre_producto,
        ventaRef?.producto_nombre,
        typeof ventaRef?.producto === 'string' ? ventaRef.producto : '',
        ventaRef?.producto?.nombre,
        ventaRef?.producto?.name,
        ventaRef?.pedido?.nombre_producto,
        ventaRef?.pedido?.producto?.nombre,
        extractFromList(ventaRef?.detalles),
        extractFromList(ventaRef?.items),
        extractFromList(ventaRef?.detalle_ventas),
        extractFromList(ventaRef?.productos)
      );
      if (desdeVenta) return desdeVenta;

      const prodId = String(
        item?.id_producto ??
          item?.product_id ??
          item?.producto?.id ??
          item?.detalles?.[0]?.id_producto ??
          item?.items?.[0]?.id_producto ??
          ventaRef?.id_producto ??
          ventaRef?.product_id ??
          ventaRef?.detalles?.[0]?.id_producto ??
          ventaRef?.items?.[0]?.id_producto ??
          ''
      );
      if (prodId) {
        const prodMatch = products.find(
          (p) => String(p?.id ?? p?.id_producto ?? '') === prodId
        );
        const pName = pickText(prodMatch?.nombre, prodMatch?.name);
        if (pName) return pName;

        const invMatch = inventarios.find(
          (inv) =>
            String(inv?.id_producto ?? inv?.product_id ?? inv?.id ?? '') ===
            prodId
        );
        const invName = pickText(
          invMatch?.nombre,
          invMatch?.nombre_producto,
          invMatch?.producto?.nombre
        );
        if (invName) return invName;
      }

      return '—';
    },
    [findVentaById, products, inventarios]
  );

  const resolveUsuarioNombre = useCallback(
    (item) => {
      if (!item || typeof item !== 'object') return '—';

      const ventaId =
        item?.id_venta ?? item?.venta_id ?? item?.venta?.id ?? null;
      const ventaRef =
        item?.venta && typeof item.venta === 'object'
          ? { ...(findVentaById(ventaId) || {}), ...item.venta }
          : findVentaById(ventaId);

      const directo = pickText(
        item?.nombre_usuario,
        item?.usuario_nombre,
        typeof item?.usuario === 'string' ? item.usuario : '',
        item?.usuario?.name,
        item?.usuario?.nombre,
        item?.user?.name,
        item?.user?.nombre,
        item?.nombre_cliente,
        typeof item?.cliente === 'string' ? item.cliente : '',
        item?.cliente?.nombre,
        item?.cliente?.name
      );
      if (directo) return directo;

      const desdeVenta = pickText(
        ventaRef?.nombre_cliente,
        typeof ventaRef?.cliente === 'string' ? ventaRef.cliente : '',
        ventaRef?.cliente?.nombre,
        ventaRef?.cliente?.name,
        ventaRef?.nombre_usuario,
        ventaRef?.usuario?.name,
        ventaRef?.usuario?.nombre
      );
      if (desdeVenta) return desdeVenta;

      return '—';
    },
    [findVentaById]
  );

  const resolveMotivo = useCallback((item) => {
    return (
      pickText(
        item?.motivo,
        item?.razon,
        item?.descripcion,
        item?.observacion,
        item?.comentario
      ) || '—'
    );
  }, []);

  const userVentas = useMemo(() => {
    if (isAdmin) return ventas;
    const uName = String(user?.name || user?.nombre || '')
      .trim()
      .toLowerCase();
    if (!uName) return ventas;
    const match = ventas.filter((v) =>
      String(v?.nombre_cliente || v?.cliente || v?.cliente?.nombre || '')
        .trim()
        .toLowerCase()
        .includes(uName)
    );
    return match.length > 0 ? match : ventas;
  }, [ventas, isAdmin, user]);

  const visibleDevoluciones = useMemo(() => {
    if (isAdmin) return devoluciones;
    const uName = String(user?.name || user?.nombre || '')
      .trim()
      .toLowerCase();
    const uEmail = String(user?.email || '').trim().toLowerCase();
    const uId = user?.id != null ? String(user.id) : '';

    if (!uName && !uEmail && !uId) return devoluciones;

    const propias = devoluciones.filter((d) => {
      const dUserId = d?.id_usuario ?? d?.user_id ?? d?.id_cliente ?? '';
      const dUsuario = resolveUsuarioNombre(d).toLowerCase();
      const dEmail = String(
        d?.email || d?.email_cliente || d?.usuario?.email || d?.user?.email || ''
      )
        .trim()
        .toLowerCase();

      return (
        (uId && String(dUserId) === uId) ||
        (uEmail && dEmail && dEmail === uEmail) ||
        (uName && dUsuario && dUsuario.includes(uName))
      );
    });

    return propias.length > 0 ? propias : devoluciones;
  }, [devoluciones, isAdmin, user, resolveUsuarioNombre]);

  const ventaSeleccionadaObj = useMemo(
    () =>
      userVentas.find(
        (v) => String(v?.id ?? v?.id_venta ?? '') === String(selectedVentaId)
      ) || null,
    [userVentas, selectedVentaId]
  );

  const getVentaLabel = (venta) => {
    const vid = venta?.id ?? venta?.id_venta ?? '';
    const prod = resolveProductoNombre(venta);
    const prodText = prod && prod !== '—' ? prod : 'Producto';
    const total = Number(venta?.total || venta?.precio_total || 0);
    return total > 0
      ? `Venta #${vid} — ${prodText} ($${total.toLocaleString('es-CO')} COP)`
      : `Venta #${vid} — ${prodText}`;
  };

  const ajustarStockPorDevolucion = async (devItem, mode = 'reponer') => {
    const qty = Math.max(1, Number(devItem?.cantidad ?? devItem?.unidades ?? 1));
    const pid = String(devItem?.id_producto ?? devItem?.product_id ?? '');
    const prodName = resolveProductoNombre(devItem).trim().toLowerCase();

    const invMatch = inventarios.find((inv) => {
      const sameId =
        pid && String(inv.id_producto ?? inv.product_id ?? '') === pid;
      const sameName =
        prodName &&
        prodName !== '—' &&
        String(inv.nombre || '').trim().toLowerCase() === prodName;
      return sameId || sameName;
    });

    if (invMatch && typeof updateInventario === 'function') {
      const invId = invMatch.id ?? invMatch.id_inventario;
      const prevStock = Number(invMatch.cantidad ?? invMatch.stock ?? 0);
      const nextStock =
        mode === 'reponer'
          ? prevStock + qty
          : Math.max(0, prevStock - qty);
      const minStock = Number(invMatch.stock_minimo ?? 5);
      const nextEstado =
        nextStock === 0
          ? 'Agotado'
          : nextStock <= minStock
          ? 'Stock Bajo'
          : 'Disponible';

      await updateInventario(invId, {
        cantidad: nextStock,
        stock: nextStock,
        estado: nextEstado,
      }).catch(() => null);
    }
  };

  // Acciones Admin
  const handleStartEdit = (item) => {
    if (!isAdmin) return;
    const did = String(item.id ?? item.id_devolucion);
    setEditingId(did);
    setEstadoDraft(item.estado || 'Pendiente');
    setPickerOpen(false);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setPickerOpen(false);
  };

  const persistDevolucionEstado = async (did, item, nextEstado) => {
    const payload = { estado: nextEstado };

    if (typeof apiRequest === 'function') {
      return await apiRequest(`/devoluciones/${did}/estado`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    }

    if (typeof updateDevolucion === 'function') {
      return await updateDevolucion(did, payload);
    }

    throw new Error('No se encontró la función para actualizar devoluciones.');
  };

  const handleSaveEdit = async (item) => {
    if (!isAdmin) return;
    const did = String(item.id ?? item.id_devolucion);
    if (!did) return;

    const estadoPrevio = String(item.estado || 'Pendiente');
    const nuevoEstado = String(estadoDraft || 'Pendiente');

    setSavingId(did);
    try {
      await persistDevolucionEstado(did, item, nuevoEstado);

      const eraAprobada = estadoPrevio.toLowerCase() === 'aprobada';
      const esAprobada = nuevoEstado.toLowerCase() === 'aprobada';

      if (!eraAprobada && esAprobada) {
        await ajustarStockPorDevolucion(item, 'reponer');
      } else if (eraAprobada && !esAprobada) {
        await ajustarStockPorDevolucion(item, 'revertir');
      }

      setEditingId(null);
      setPickerOpen(false);
      await loadData();
      Alert.alert('Devolución actualizada', `Estado guardado: ${nuevoEstado}.`);
    } catch (err) {
      Alert.alert(
        'Error al guardar',
        err?.message || 'No se pudo actualizar la devolución.'
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = (item) => {
    if (!isAdmin) return;
    const did = String(item.id ?? item.id_devolucion);
    if (!did) return;

    Alert.alert(
      'Eliminar devolución',
      `¿Seguro que deseas eliminar la solicitud #${did}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            setSavingId(did);
            try {
              if (typeof deleteDevolucion === 'function') {
                await deleteDevolucion(did);
              } else if (typeof apiRequest === 'function') {
                await apiRequest(`/devoluciones/${did}`, { method: 'DELETE' });
              }
              if (editingId === did) {
                setEditingId(null);
              }
              await loadData();
            } catch (err) {
              Alert.alert(
                'Error al eliminar',
                err?.message || 'No se pudo eliminar la devolución.'
              );
            } finally {
              setSavingId(null);
            }
          },
        },
      ]
    );
  };

  // Enviar solicitud desde vista de Usuario normal
  const handleEnviarSolicitud = async () => {
    const motivoFinal = motivoInput.trim();

    if (!selectedVentaId) {
      Alert.alert(
        'Venta requerida',
        'Selecciona una venta antes de enviar la solicitud.'
      );
      return;
    }
    if (!motivoFinal) {
      Alert.alert('Motivo requerido', 'Describe el motivo de tu devolución.');
      return;
    }

    const prodResuelto = resolveProductoNombre(ventaSeleccionadaObj);
    const prodNombre =
      prodResuelto && prodResuelto !== '—' ? prodResuelto : 'Producto';

    const payload = {
      id_venta:
        ventaSeleccionadaObj?.id ??
        ventaSeleccionadaObj?.id_venta ??
        selectedVentaId,
      id_producto: ventaSeleccionadaObj?.id_producto ?? null,
      nombre_producto: prodNombre,
      producto: prodNombre,
      cantidad: Number(ventaSeleccionadaObj?.cantidad || 1),
      usuario: user?.name || user?.nombre || 'Usuario',
      nombre_usuario: user?.name || user?.nombre || 'Usuario',
      email: user?.email || null,
      motivo: motivoFinal,
      estado: 'Pendiente',
      fecha: getTodayDate(),
    };

    setSubmittingRequest(true);
    try {
      if (typeof createDevolucion === 'function') {
        await createDevolucion(payload);
      } else if (typeof apiRequest === 'function') {
        await apiRequest('/devoluciones', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        throw new Error('No se encontró la función para registrar devoluciones.');
      }

      setSelectedVentaId('');
      setMotivoInput('');
      await loadData();
      Alert.alert(
        'Solicitud enviada',
        'Tu solicitud de devolución fue registrada.'
      );
    } catch (err) {
      Alert.alert(
        'Error al enviar solicitud',
        err?.message || 'No se pudo enviar la solicitud.'
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const renderHeader = () => (
    <View>
      {!isAdmin ? (
        <>
          <View style={styles.panelCard}>
            <Text style={styles.cardHeading}>Solicitar una Devolución</Text>

            <Text style={styles.fieldCaption}>Selecciona tu Venta</Text>
            <TouchableOpacity
              style={styles.selectField}
              onPress={() => setVentaPickerOpen(true)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.selectFieldText,
                  !ventaSeleccionadaObj && styles.placeholderText,
                ]}
                numberOfLines={1}
              >
                {ventaSeleccionadaObj
                  ? getVentaLabel(ventaSeleccionadaObj)
                  : '-- Selecciona una venta --'}
              </Text>
              <Text style={styles.chevronText}>▾</Text>
            </TouchableOpacity>

            <Text style={styles.fieldCaption}>Motivo de la devolución</Text>
            <TextInput
              style={styles.reasonInput}
              placeholder="Describe el motivo de tu devolución (talla, defecto, inconformidad, etc.)"
              placeholderTextColor="#94A3B8"
              multiline
              value={motivoInput}
              onChangeText={setMotivoInput}
            />

            <TouchableOpacity
              style={styles.submitBlueBtn}
              disabled={submittingRequest}
              onPress={handleEnviarSolicitud}
              activeOpacity={0.85}
            >
              {submittingRequest ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.submitBlueBtnText}>Enviar Solicitud</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionHeading}>Historial de Solicitudes</Text>
        </>
      ) : (
        <Text style={styles.sectionHeading}>Solicitudes de Devolución</Text>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator
          size="large"
          color={JC_COLORS.primary}
          style={{ marginTop: 32 }}
        />
      ) : (
        <FlatList
          data={visibleDevoluciones}
          keyExtractor={(item, idx) =>
            String(item.id ?? item.id_devolucion ?? idx)
          }
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.panelCard}>
              <Text style={styles.emptyText}>
                {isAdmin
                  ? 'No hay solicitudes de devolución registradas.'
                  : 'Aún no tienes solicitudes de devolución en tu historial.'}
              </Text>
            </View>
          }
          renderItem={({ item, index }) => {
            const did = String(item.id ?? item.id_devolucion ?? index + 1);
            const ventaId =
              item.id_venta ??
              item.venta_id ??
              item.venta?.id ??
              item.id_pedido ??
              '—';
            const producto = resolveProductoNombre(item);
            const usuario = resolveUsuarioNombre(item);
            const motivo = resolveMotivo(item);
            const estadoActual = item.estado || 'Pendiente';
            const fechaRaw =
              String(item.fecha || item.created_at || '').slice(0, 10) || '—';

            const isEditing = isAdmin && editingId === did;
            const isBusy = savingId === did;
            const badge = getEstadoStyle(isEditing ? estadoDraft : estadoActual);

            return (
              <View style={styles.panelCard}>
                <View style={styles.rowHeader}>
                  <Text style={styles.idText}>ID #{did}</Text>
                  <Text style={styles.ventaText}>Venta ID #{ventaId}</Text>
                  <View
                    style={[
                      styles.estadoBadge,
                      {
                        backgroundColor: badge.bg,
                        borderColor: badge.border,
                      },
                    ]}
                  >
                    <Text style={[styles.estadoBadgeText, { color: badge.text }]}>
                      {isEditing ? estadoDraft : estadoActual}
                    </Text>
                  </View>
                </View>

                <View style={styles.gridInfo}>
                  <View style={styles.gridCol}>
                    <Text style={styles.fieldLabel}>Producto</Text>
                    <Text style={styles.productoVal}>{producto}</Text>
                  </View>
                  {isAdmin && (
                    <View style={styles.gridCol}>
                      <Text style={styles.fieldLabel}>Usuario</Text>
                      <Text style={styles.fieldVal}>{usuario}</Text>
                    </View>
                  )}
                  <View style={styles.gridCol}>
                    <Text style={styles.fieldLabel}>Motivo</Text>
                    <Text style={styles.fieldVal}>{motivo}</Text>
                  </View>
                  <View style={styles.gridCol}>
                    <Text style={styles.fieldLabel}>Fecha</Text>
                    <Text style={styles.fieldVal}>{fechaRaw}</Text>
                  </View>
                </View>

                {isAdmin && (
                  <View style={styles.actionsArea}>
                    {isEditing ? (
                      <View style={styles.editInlineRow}>
                        <TouchableOpacity
                          style={styles.selectBox}
                          disabled={isBusy}
                          onPress={() => setPickerOpen(true)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.selectBoxText}>{estadoDraft}</Text>
                          <Text style={styles.selectChevron}>▾</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.guardarBtn}
                          disabled={isBusy}
                          onPress={() => handleSaveEdit(item)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.guardarBtnText}>
                            {isBusy ? '...' : 'Guardar'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.cancelarBtn}
                          disabled={isBusy}
                          onPress={handleCancelEdit}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.cancelarBtnText}>Cancelar</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.normalActionsRow}>
                        <TouchableOpacity
                          style={styles.editarOutlineBtn}
                          disabled={isBusy}
                          onPress={() => handleStartEdit(item)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.editarOutlineText}>Editar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.eliminarOutlineBtn}
                          disabled={isBusy}
                          onPress={() => handleDelete(item)}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.eliminarOutlineText}>Eliminar</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      {/* Modal Usuario: seleccionar venta */}
      <Modal
        visible={ventaPickerOpen && !isAdmin}
        animationType="fade"
        transparent
        onRequestClose={() => setVentaPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.pickerCard}>
            <Text style={styles.pickerTitle}>-- Selecciona una venta --</Text>
            {userVentas.length === 0 ? (
              <Text style={styles.emptyText}>No hay ventas disponibles.</Text>
            ) : (
              userVentas.map((v, idx) => {
                const vid = String(v?.id ?? v?.id_venta ?? idx);
                const selected = String(selectedVentaId) === vid;
                return (
                  <TouchableOpacity
                    key={vid}
                    style={[
                      styles.pickerOption,
                      selected && styles.pickerOptionSelected,
                    ]}
                    onPress={() => {
                      setSelectedVentaId(vid);
                      setVentaPickerOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        selected && styles.pickerOptionTextSelected,
                      ]}
                      numberOfLines={1}
                    >
                      {getVentaLabel(v)}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </View>
      </Modal>

      {/* Modal Admin: selector de estado */}
      <Modal
        visible={pickerOpen && isAdmin}
        animationType="fade"
        transparent
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.pickerCard}>
            <Text style={styles.pickerTitle}>Seleccionar Estado</Text>
            {ESTADOS_DEVOLUCION.map((st) => {
              const selected = estadoDraft.toLowerCase() === st.toLowerCase();
              return (
                <TouchableOpacity
                  key={st}
                  style={[
                    styles.pickerOption,
                    selected && styles.pickerOptionSelected,
                  ]}
                  onPress={() => {
                    setEstadoDraft(st);
                    setPickerOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerOptionText,
                      selected && styles.pickerOptionTextSelected,
                    ]}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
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
    padding: JC_SPACING.md,
    paddingBottom: 28,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 10,
  },
  panelCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 14,
  },
  fieldCaption: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  selectField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 14,
  },
  selectFieldText: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '500',
  },
  placeholderText: {
    color: '#475569',
  },
  chevronText: {
    fontSize: 13,
    color: '#334155',
    marginLeft: 8,
  },
  reasonInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 84,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 14,
  },
  submitBlueBtn: {
    backgroundColor: '#0D6EFD',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBlueBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  idText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  ventaText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    flex: 1,
  },
  estadoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: JC_RADIUS.pill,
    borderWidth: 1,
  },
  estadoBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  gridInfo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 10,
    rowGap: 8,
  },
  gridCol: {
    width: '50%',
    paddingRight: 6,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  productoVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  fieldVal: {
    fontSize: 13,
    fontWeight: '500',
    color: '#1E293B',
    marginTop: 2,
  },
  actionsArea: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  normalActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  editarOutlineBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#3B82F6',
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  editarOutlineText: {
    color: '#2563EB',
    fontSize: 12,
    fontWeight: '700',
  },
  eliminarOutlineBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#F87171',
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  eliminarOutlineText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  editInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#94A3B8',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  selectBoxText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  selectChevron: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '800',
  },
  guardarBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  guardarBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  cancelarBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelarBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 13,
    paddingVertical: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  pickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pickerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  pickerOption: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#F8FAFC',
  },
  pickerOptionSelected: {
    backgroundColor: '#2563EB',
  },
  pickerOptionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pickerOptionTextSelected: {
    color: '#FFFFFF',
  },
});