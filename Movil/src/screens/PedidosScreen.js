import React, { useEffect, useState, useCallback } from 'react';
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
  ScrollView,
} from 'react-native';
import {
  apiRequest,
  getPedidos,
  createPedido,
  updatePedido,
  updatePedidoEstado,
  deletePedido,
  getProducts,
  getInventarios,
  updateInventario,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const ESTADOS_PEDIDO = [
  'Pendiente',
  'En proceso',
  'En Preparación',
  'Enviado',
  'Entregado',
  'Cancelado',
];

const getEstadoBadge = (estado) => {
  const s = String(estado || 'Pendiente').toLowerCase();
  if (s.includes('entreg') || s.includes('complet')) {
    return { bg: JC_COLORS.successBg, text: JC_COLORS.success };
  }
  if (s.includes('cancel')) {
    return { bg: JC_COLORS.accentRedLight, text: JC_COLORS.accentRed };
  }
  if (s.includes('envi') || s.includes('prep') || s.includes('proc')) {
    return { bg: JC_COLORS.primaryLight, text: JC_COLORS.primary };
  }
  return { bg: JC_COLORS.warningBg, text: JC_COLORS.warning };
};

export default function PedidosScreen({ isAdmin, user }) {
  const [pedidos, setPedidos] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingPedidoId, setEditingPedidoId] = useState(null);

  const [selectedProdId, setSelectedProdId] = useState('');
  const [nombreProducto, setNombreProducto] = useState('');
  const [talla, setTalla] = useState('M');
  const [color, setColor] = useState('Negro');
  const [cantidad, setCantidad] = useState('1');
  const [nombreCliente, setNombreCliente] = useState(user?.name || '');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [estadoForm, setEstadoForm] = useState('Pendiente');
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [lastCodigo, setLastCodigo] = useState('');

  useEffect(() => {
    if (user?.name && !nombreCliente) {
      setNombreCliente(user.name);
    }
  }, [user, nombreCliente]);

  const loadData = useCallback(async () => {
    try {
      const [pedidosRes, prodsRes, invRes] = await Promise.all([
        getPedidos().catch(() => []),
        getProducts().catch(() => []),
        getInventarios().catch(() => []),
      ]);

      const pList = Array.isArray(pedidosRes) ? pedidosRes : pedidosRes?.data || [];
      const prRawList = Array.isArray(prodsRes) ? prodsRes : prodsRes?.data || [];
      const prList = prRawList.filter(
        (p) => p && (p.id != null || p.id_producto != null || p.nombre)
      );
      const iList = Array.isArray(invRes) ? invRes : invRes?.data || [];

      setPedidos(pList);
      setProducts(prList);
      setInventarios(iList);

      const currentStillExists = prList.some(
        (p) => String(p.id ?? p.id_producto ?? '') === String(selectedProdId)
      );

      if (prList.length > 0 && (!selectedProdId || !currentStillExists)) {
        const first = prList[0];
        setSelectedProdId(String(first.id ?? first.id_producto ?? ''));
        setNombreProducto(first.nombre || '');
        if (first.talla && TALLAS.includes(first.talla)) {
          setTalla(first.talla);
        }
        if (first.color) {
          setColor(first.color);
        }
      } else if (prList.length === 0) {
        setSelectedProdId('');
        setNombreProducto('');
      }
    } catch (err) {
      Alert.alert('Error al cargar pedidos', err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedProdId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetPedidoForm = () => {
    setEditingPedidoId(null);
    setCantidad('1');
    setTelefono('');
    setDireccion('');
    setEstadoForm('Pendiente');
    if (user?.name) setNombreCliente(user.name);
    if (products.length > 0) {
      const first = products[0];
      setSelectedProdId(String(first.id ?? first.id_producto ?? ''));
      setNombreProducto(first.nombre || '');
      setTalla(first.talla && TALLAS.includes(first.talla) ? first.talla : 'M');
      setColor(first.color || 'Negro');
    } else {
      setSelectedProdId('');
      setNombreProducto('');
      setTalla('M');
      setColor('Negro');
    }
  };

  const closePedidoModal = () => {
    if (submitting) return;
    resetPedidoForm();
    setShowForm(false);
  };

  const startEditPedido = (pedido) => {
    if (!isAdmin) return;
    const pid = pedido.id ?? pedido.id_pedido;
    setEditingPedidoId(pid);
    setSelectedProdId(pedido.id_producto != null ? String(pedido.id_producto) : '');
    setNombreProducto(String(pedido.nombre_producto || pedido.producto || ''));
    setTalla(pedido.talla && TALLAS.includes(pedido.talla) ? pedido.talla : 'M');
    setColor(String(pedido.color || 'Negro'));
    setCantidad(String(pedido.cantidad ?? 1));
    setNombreCliente(String(pedido.nombre_cliente || pedido.cliente || ''));
    setTelefono(String(pedido.telefono || ''));
    setDireccion(String(pedido.direccion || ''));
    setEstadoForm(String(pedido.estado || 'Pendiente'));
    setShowForm(true);
  };

  const getStockForProduct = (prod) => {
    const pid = String(prod?.id ?? prod?.id_producto ?? '');
    const match = inventarios.find(
      (inv) =>
        String(inv.id_producto ?? inv.product_id ?? '') === pid ||
        (prod?.nombre &&
          String(inv.nombre || '').trim().toLowerCase() ===
            String(prod.nombre).trim().toLowerCase())
    );
    if (match) return Number(match.cantidad ?? match.stock ?? 0);
    return Number(prod?.stock ?? prod?.cantidad ?? 0);
  };

  const handleSelectProduct = (prod) => {
    const pid = String(prod.id ?? prod.id_producto ?? '');
    setSelectedProdId(pid);
    setNombreProducto(prod.nombre || '');
    if (prod.talla && TALLAS.includes(prod.talla)) {
      setTalla(prod.talla);
    }
    if (prod.color) {
      setColor(prod.color);
    }
  };

  const handleOpenNewModal = async () => {
    resetPedidoForm();
    setShowForm(true);
    await loadData();
  };

  const handleCantidadChange = (text) => {
    const digitsOnly = String(text ?? '').replace(/[^0-9]/g, '');
    setCantidad(digitsOnly);
  };

  const handleTelefonoChange = (text) => {
    setTelefono(String(text ?? ''));
  };

  const ajustarStockPedido = async (prodObj, prodNombre, qty, mode = 'descontar') => {
    const cant = Number(qty || 0);
    if (cant <= 0) return;

    const pid = String(prodObj?.id ?? prodObj?.id_producto ?? '');
    const targetName = String(prodNombre || prodObj?.nombre || '').trim().toLowerCase();

    const invMatch = inventarios.find((inv) => {
      const sameId =
        pid && String(inv.id_producto ?? inv.product_id ?? '') === pid;
      const sameName =
        targetName && String(inv.nombre || '').trim().toLowerCase() === targetName;
      return sameId || sameName;
    });

    if (invMatch && typeof updateInventario === 'function') {
      const invId = invMatch.id ?? invMatch.id_inventario;
      const prevStock = Number(invMatch.cantidad ?? invMatch.stock ?? 0);
      const nextStock =
        mode === 'reponer'
          ? prevStock + cant
          : Math.max(0, prevStock - cant);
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

  const handleSavePedido = async () => {
    const prodObj = products.find(
      (p) => String(p.id ?? p.id_producto ?? '') === String(selectedProdId)
    );
    const finalProductName = (nombreProducto || prodObj?.nombre || '').trim();
    const qty = Math.max(1, Number(cantidad || 1));
    const telClean = String(telefono || '').trim();

    if (
      !finalProductName ||
      !nombreCliente.trim() ||
      !telClean ||
      !direccion.trim() ||
      qty <= 0
    ) {
      Alert.alert(
        'Campos requeridos',
        'Completa producto, cantidad (> 0), nombre del cliente, teléfono y dirección.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (editingPedidoId && isAdmin) {
        const originalPedido = pedidos.find(
          (p) => String(p.id ?? p.id_pedido) === String(editingPedidoId)
        );
        const updatePayload = {
          nombre_producto: finalProductName,
          talla,
          color: color.trim() || 'Estándar',
          cantidad: qty,
          nombre_cliente: nombreCliente.trim(),
          telefono: telClean,
          direccion: direccion.trim(),
          estado: estadoForm,
        };

        if (typeof updatePedido === 'function') {
          await updatePedido(editingPedidoId, updatePayload);
        } else {
          await apiRequest(`/pedidos/${editingPedidoId}`, {
            method: 'PUT',
            body: JSON.stringify(updatePayload),
          });
        }

        const prevQty = Number(originalPedido?.cantidad || 0);
        const wasCancelled =
          String(originalPedido?.estado || '').toLowerCase() === 'cancelado';
        const nowCancelled = String(estadoForm).toLowerCase() === 'cancelado';

        if (!wasCancelled && nowCancelled && prevQty > 0) {
          await ajustarStockPedido(prodObj, finalProductName, prevQty, 'reponer');
        } else if (wasCancelled && !nowCancelled && qty > 0) {
          await ajustarStockPedido(prodObj, finalProductName, qty, 'descontar');
        } else if (!wasCancelled && !nowCancelled && prevQty !== qty) {
          const diff = qty - prevQty;
          if (diff > 0) {
            await ajustarStockPedido(prodObj, finalProductName, diff, 'descontar');
          } else if (diff < 0) {
            await ajustarStockPedido(prodObj, finalProductName, Math.abs(diff), 'reponer');
          }
        }

        resetPedidoForm();
        setShowForm(false);
        await loadData();
        Alert.alert('Pedido actualizado', 'Los cambios del pedido fueron guardados.');
        return;
      }

      if (prodObj) {
        const stockDisp = getStockForProduct(prodObj);
        if (qty > stockDisp) {
          Alert.alert(
            'Stock insuficiente',
            `Solo quedan ${stockDisp} unidades disponibles de "${finalProductName}".`
          );
          setSubmitting(false);
          return;
        }
      }

      const generatedCode = `JC-${Date.now().toString().slice(-6)}`;
      const unitPrice = Number(prodObj?.precio || 0);
      const total = qty * unitPrice;

      const res = await createPedido({
        id_producto: prodObj?.id ?? prodObj?.id_producto ?? null,
        nombre_producto: finalProductName,
        talla,
        color: color.trim() || 'Estándar',
        cantidad: qty,
        precio_unitario: unitPrice,
        total,
        nombre_cliente: nombreCliente.trim(),
        telefono: telClean,
        direccion: direccion.trim(),
        email_cliente: user?.email || null,
        codigo_registro: generatedCode,
        estado: 'Pendiente',
        descontar_stock: true,
      });

      await ajustarStockPedido(prodObj, finalProductName, qty, 'descontar');

      const codigoFinal =
        res?.codigo_registro || res?.data?.codigo_registro || generatedCode;
      setLastCodigo(codigoFinal);
      resetPedidoForm();
      setShowForm(false);
      await loadData();

      Alert.alert(
        'Pedido creado',
        `Código de registro: ${codigoFinal}\nStock descontado: -${qty} und.`
      );
    } catch (err) {
      Alert.alert('Error al guardar pedido', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePedido = (pedido) => {
    if (!isAdmin) return;
    const pid = pedido.id ?? pedido.id_pedido;
    if (!pid) return;

    Alert.alert(
      'Eliminar pedido',
      `¿Estás seguro de eliminar permanentemente el pedido #${pid} (${
        pedido.nombre_producto || 'producto'
      })?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar ahora',
          style: 'destructive',
          onPress: async () => {
            setUpdatingId(String(pid));
            try {
              if (typeof deletePedido === 'function') {
                await deletePedido(pid);
              } else {
                await apiRequest(`/pedidos/${pid}`, { method: 'DELETE' });
              }

              const estadoActual = String(pedido.estado || 'Pendiente').toLowerCase();
              const qty = Number(pedido.cantidad || 0);
              if (estadoActual !== 'cancelado' && estadoActual !== 'entregado' && qty > 0) {
                const prodName = pedido.nombre_producto || pedido.producto || '';
                const prodMatch = products.find(
                  (p) =>
                    String(p.id ?? p.id_producto ?? '') ===
                      String(pedido.id_producto ?? '') ||
                    (prodName &&
                      String(p.nombre || '').trim().toLowerCase() ===
                        prodName.trim().toLowerCase())
                );
                await ajustarStockPedido(prodMatch, prodName, qty, 'reponer');
              }

              if (String(editingPedidoId) === String(pid)) {
                resetPedidoForm();
                setShowForm(false);
              }

              await loadData();
              Alert.alert('Eliminado', 'Pedido eliminado correctamente.');
            } catch (err) {
              Alert.alert('Error al eliminar', err?.message || 'No se pudo eliminar el pedido.');
            } finally {
              setUpdatingId(null);
            }
          },
        },
      ]
    );
  };

  const persistPedidoEstado = async (pid, pedido, nextEstado) => {
    if (typeof updatePedidoEstado === 'function') {
      try {
        return await updatePedidoEstado(pid, nextEstado);
      } catch (firstErr) {
        if (typeof updatePedido === 'function') {
          try {
            return await updatePedido(pid, {
              ...pedido,
              estado: nextEstado,
            });
          } catch {
            if (typeof apiRequest === 'function') {
              return await apiRequest(`/pedidos/${pid}/estado`, {
                method: 'PATCH',
                body: JSON.stringify({ estado: nextEstado }),
              });
            }
            throw firstErr;
          }
        }
        throw firstErr;
      }
    }

    if (typeof updatePedido === 'function') {
      return await updatePedido(pid, {
        ...pedido,
        estado: nextEstado,
      });
    }

    throw new Error('La función para actualizar el estado del pedido no está disponible.');
  };

  const handleChangeEstado = async (pedido, nextEstado) => {
    const pid = pedido.id ?? pedido.id_pedido;
    if (!pid) {
      Alert.alert('Error', 'No se encontró el ID del pedido.');
      return;
    }

    const estadoPrevio = String(pedido.estado || 'Pendiente');
    if (estadoPrevio.toLowerCase() === String(nextEstado).toLowerCase()) {
      return;
    }

    setUpdatingId(String(pid));
    try {
      await persistPedidoEstado(pid, pedido, nextEstado);

      const wasCancelled = estadoPrevio.toLowerCase() === 'cancelado';
      const nowCancelled = String(nextEstado).toLowerCase() === 'cancelado';
      const qty = Number(pedido.cantidad || 0);
      const prodName = pedido.nombre_producto || pedido.producto || '';
      const prodMatch = products.find(
        (p) =>
          String(p.id ?? p.id_producto ?? '') === String(pedido.id_producto ?? '') ||
          (prodName &&
            String(p.nombre || '').trim().toLowerCase() === prodName.trim().toLowerCase())
      );

      if (!wasCancelled && nowCancelled && qty > 0) {
        await ajustarStockPedido(prodMatch, prodName, qty, 'reponer');
      } else if (wasCancelled && !nowCancelled && qty > 0) {
        await ajustarStockPedido(prodMatch, prodName, qty, 'descontar');
      }

      Alert.alert('Estado actualizado', `El pedido pasó a "${nextEstado}".`);
      await loadData();
    } catch (err) {
      Alert.alert(
        'Error al cambiar estado',
        err?.message || 'No se pudo actualizar el estado.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.screenTitle}>
            {isAdmin ? 'Gestión de Pedidos' : 'Mis Pedidos'}
          </Text>
          <Text style={styles.screenSub}>
            Control de órdenes, códigos de registro y descuento de stock
          </Text>
        </View>

        <TouchableOpacity style={styles.addBtn} onPress={handleOpenNewModal}>
          <Text style={styles.btnText}>+ Nuevo Pedido</Text>
        </TouchableOpacity>
      </View>

      {Boolean(lastCodigo) && (
        <View style={styles.codeBanner}>
          <Text style={styles.codeBannerText}>
            Último código generado: <Text style={styles.codeHighlight}>{lastCodigo}</Text>
          </Text>
        </View>
      )}

      {/* Pantalla emergente Crear / Editar Pedido */}
      <Modal
        visible={showForm}
        animationType="slide"
        transparent
        onRequestClose={closePedidoModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.popupCard}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle} numberOfLines={1}>
                {editingPedidoId ? `✏️ Editar Pedido #${editingPedidoId}` : '➕ Nuevo Pedido'}
              </Text>
              <TouchableOpacity disabled={submitting} onPress={closePedidoModal}>
                <Text style={styles.closeText}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.popupBody}
              keyboardShouldPersistTaps="handled"
            >
              {!editingPedidoId && (
                <>
                  <Text style={styles.label}>Seleccionar producto del catálogo</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.prodChipsRow}
                  >
                    {products.map((p, idx) => {
                      const pid = String(p.id ?? p.id_producto ?? idx);
                      const active = pid === String(selectedProdId);
                      const stockDisp = getStockForProduct(p);
                      return (
                        <TouchableOpacity
                          key={pid}
                          style={[styles.prodChip, active && styles.prodChipActive]}
                          onPress={() => handleSelectProduct(p)}
                        >
                          <Text
                            style={[styles.prodChipText, active && styles.prodChipTextActive]}
                          >
                            {p.nombre} (Stock: {stockDisp})
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.label}>Nombre del producto *</Text>
              <TextInput
                key="pedido-input-producto"
                style={styles.input}
                placeholder="Ej. Chaqueta Bomber Clásica"
                placeholderTextColor={JC_COLORS.placeholder}
                value={nombreProducto}
                onChangeText={setNombreProducto}
              />

              <Text style={styles.label}>Talla</Text>
              <View style={styles.chipsWrap}>
                {TALLAS.map((sz) => (
                  <TouchableOpacity
                    key={sz}
                    style={[styles.sizeChip, talla === sz && styles.sizeChipActive]}
                    onPress={() => setTalla(sz)}
                  >
                    <Text
                      style={[styles.sizeChipText, talla === sz && styles.sizeChipTextActive]}
                    >
                      {sz}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.row2}>
                <View style={styles.half}>
                  <Text style={styles.label}>Color</Text>
                  <TextInput
                    key="pedido-input-color"
                    style={styles.input}
                    placeholder="Negro"
                    placeholderTextColor={JC_COLORS.placeholder}
                    value={color}
                    onChangeText={setColor}
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>Cantidad *</Text>
                  <TextInput
                    key="pedido-input-cantidad"
                    style={styles.input}
                    placeholder="1"
                    placeholderTextColor={JC_COLORS.placeholder}
                    keyboardType="number-pad"
                    value={cantidad}
                    onChangeText={handleCantidadChange}
                  />
                </View>
              </View>

              <Text style={styles.label}>Nombre del cliente *</Text>
              <TextInput
                key="pedido-input-cliente"
                style={styles.input}
                placeholder="Nombre completo"
                placeholderTextColor={JC_COLORS.placeholder}
                value={nombreCliente}
                onChangeText={setNombreCliente}
              />

              <Text style={styles.label}>Teléfono *</Text>
              <TextInput
                key="pedido-input-telefono"
                style={styles.input}
                placeholder="3001234567"
                placeholderTextColor={JC_COLORS.placeholder}
                keyboardType="phone-pad"
                value={telefono}
                onChangeText={handleTelefonoChange}
              />

              <Text style={styles.label}>Dirección de envío *</Text>
              <TextInput
                key="pedido-input-direccion"
                style={styles.input}
                placeholder="Dirección completa en Bogotá / ciudad"
                placeholderTextColor={JC_COLORS.placeholder}
                value={direccion}
                onChangeText={setDireccion}
              />

              {isAdmin && editingPedidoId && (
                <>
                  <Text style={styles.label}>Estado del pedido</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.prodChipsRow}
                  >
                    {ESTADOS_PEDIDO.map((st) => {
                      const active = estadoForm.toLowerCase() === st.toLowerCase();
                      return (
                        <TouchableOpacity
                          key={st}
                          style={[styles.prodChip, active && styles.prodChipActive]}
                          onPress={() => setEstadoForm(st)}
                        >
                          <Text
                            style={[
                              styles.prodChipText,
                              active && styles.prodChipTextActive,
                            ]}
                          >
                            {st}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <View style={styles.popupFooterRow}>
                <TouchableOpacity
                  style={styles.cancelPopupBtn}
                  disabled={submitting}
                  onPress={closePedidoModal}
                >
                  <Text style={styles.btnText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSavePedido}
                  disabled={submitting}
                >
                  <Text style={styles.btnText}>
                    {submitting
                      ? 'Guardando...'
                      : editingPedidoId
                      ? 'Actualizar Pedido'
                      : 'Confirmar Pedido'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {loading ? (
        <ActivityIndicator size="large" color={JC_COLORS.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={pedidos}
          keyExtractor={(item, idx) => String(item.id ?? item.id_pedido ?? idx)}
          ListEmptyComponent={
            <Text style={styles.empty}>No hay pedidos registrados todavía.</Text>
          }
          renderItem={({ item, index }) => {
            const pid = item.id ?? item.id_pedido;
            const isUpdatingThis = updatingId === String(pid);
            const estadoActual = item.estado || 'Pendiente';
            const badge = getEstadoBadge(estadoActual);
            const codigoRef =
              item.codigo_registro || item.codigo || `JC-${item.id ?? index + 1}`;
            const totalRef = Number(
              item.total ??
                item.precio_total ??
                Number(item.cantidad || 1) * Number(item.precio_unitario || item.precio || 0)
            );

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderCode}>Código: {codigoRef}</Text>
                    <Text style={styles.prodTitle}>
                      {item.nombre_producto || item.producto || 'Chaqueta JacketsCorp'}
                    </Text>
                  </View>
                  <View style={[styles.estadoBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.estadoText, { color: badge.text }]}>
                      {estadoActual}
                    </Text>
                  </View>
                </View>

                <Text style={styles.meta}>
                  Cliente: {item.nombre_cliente || item.cliente || 'Cliente'} · Cant:{' '}
                  {item.cantidad || 1} und · Talla: {item.talla || '—'} · Color:{' '}
                  {item.color || '—'}
                </Text>
                <Text style={styles.meta}>
                  Tel: {item.telefono || '—'} · Dir: {item.direccion || '—'}
                </Text>

                {totalRef > 0 && (
                  <Text style={styles.totalLine}>
                    Total: ${totalRef.toLocaleString('es-CO')} COP
                  </Text>
                )}

                {isAdmin && (
                  <>
                    <View style={styles.adminCrudRow}>
                      <TouchableOpacity
                        style={styles.editPedidoBtn}
                        disabled={isUpdatingThis}
                        onPress={() => startEditPedido(item)}
                      >
                        <Text style={styles.btnText}>✏️ Editar</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deletePedidoBtn}
                        disabled={isUpdatingThis}
                        onPress={() => handleDeletePedido(item)}
                      >
                        <Text style={styles.btnText}>🗑️ Eliminar</Text>
                      </TouchableOpacity>
                    </View>

                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.statusActionsRow}
                    >
                      {ESTADOS_PEDIDO.map((st) => {
                        const active =
                          String(estadoActual).toLowerCase() === st.toLowerCase();
                        return (
                          <TouchableOpacity
                            key={st}
                            style={[styles.stBtn, active && styles.stBtnActive]}
                            disabled={isUpdatingThis}
                            onPress={() => handleChangeEstado(item, st)}
                          >
                            <Text
                              style={[styles.stBtnText, active && styles.stBtnTextActive]}
                            >
                              {isUpdatingThis && active ? 'Guardando...' : st}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: JC_SPACING.md,
    backgroundColor: JC_COLORS.bgApp,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
  },
  screenSub: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
  },
  addBtn: {
    backgroundColor: JC_COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: JC_RADIUS.sm + 2,
    borderBottomWidth: 2,
    borderBottomColor: JC_COLORS.accentRed,
  },
  btnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  codeBanner: {
    backgroundColor: JC_COLORS.successBg,
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: JC_RADIUS.sm + 2,
    padding: 10,
    marginBottom: 10,
  },
  codeBannerText: {
    fontSize: 12,
    color: JC_COLORS.textPrimary,
    fontWeight: '700',
  },
  codeHighlight: {
    fontWeight: '900',
    color: JC_COLORS.success,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 31, 60, 0.58)',
    justifyContent: 'center',
    padding: 16,
  },
  popupCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: 18,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  popupHeader: {
    backgroundColor: JC_COLORS.primaryDark,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  popupTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.white,
    flex: 1,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FCA5A5',
  },
  popupBody: {
    padding: 16,
  },
  popupFooterRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  cancelPopupBtn: {
    flex: 1,
    backgroundColor: '#64748B',
    padding: 11,
    borderRadius: JC_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: JC_COLORS.textSecondary,
    marginBottom: 5,
  },
  prodChipsRow: {
    gap: 6,
    marginBottom: 10,
  },
  prodChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
  },
  prodChipActive: {
    backgroundColor: JC_COLORS.primary,
    borderColor: JC_COLORS.primary,
  },
  prodChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  prodChipTextActive: {
    color: JC_COLORS.white,
  },
  input: {
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: JC_COLORS.textPrimary,
    marginBottom: 8,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  sizeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
  },
  sizeChipActive: {
    backgroundColor: JC_COLORS.primary,
    borderColor: JC_COLORS.primary,
  },
  sizeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  sizeChipTextActive: {
    color: JC_COLORS.white,
  },
  row2: {
    flexDirection: 'row',
    gap: 8,
  },
  half: {
    flex: 1,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: JC_COLORS.success,
    padding: 11,
    borderRadius: JC_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    color: JC_COLORS.textMuted,
    marginTop: 24,
    fontSize: 13,
  },
  card: {
    backgroundColor: JC_COLORS.white,
    padding: 14,
    borderRadius: JC_RADIUS.md,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    marginBottom: 10,
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  orderCode: {
    fontSize: 11,
    fontWeight: '900',
    color: JC_COLORS.primary,
  },
  prodTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
    marginTop: 2,
  },
  estadoBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: JC_RADIUS.pill,
  },
  estadoText: {
    fontSize: 11,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    marginTop: 2,
  },
  totalLine: {
    fontSize: 13,
    fontWeight: '800',
    color: JC_COLORS.success,
    marginTop: 6,
  },
  adminCrudRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  editPedidoBtn: {
    backgroundColor: JC_COLORS.primary,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  deletePedidoBtn: {
    backgroundColor: JC_COLORS.accentRed,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  statusActionsRow: {
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: JC_COLORS.borderLight,
  },
  stBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
  },
  stBtnActive: {
    backgroundColor: JC_COLORS.primaryDark,
    borderColor: JC_COLORS.primaryDark,
  },
  stBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  stBtnTextActive: {
    color: JC_COLORS.white,
  },
});