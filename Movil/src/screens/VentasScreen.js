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
  ScrollView,
} from 'react-native';
import {
  getVentas,
  createVenta,
  getProducts,
  getInventarios,
  getPedidos,
  getClientes,
  updateInventario,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const METODOS_PAGO = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'transferencia', label: 'Nequi (Transferencia)' },
];

export default function VentasScreen({ isAdmin = true }) {
  const [ventas, setVentas] = useState([]);
  const [products, setProducts] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [pedidosUsadosEnSesion, setPedidosUsadosEnSesion] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedPedidoId, setSelectedPedidoId] = useState('');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [nombreProductoManual, setNombreProductoManual] = useState('');
  const [cliente, setCliente] = useState('');
  const [telefonoCliente, setTelefonoCliente] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [precioUnitario, setPrecioUnitario] = useState('');
  const [totalManual, setTotalManual] = useState('');
  const [metodoPago, setMetodoPago] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [clienteModalOpen, setClienteModalOpen] = useState(false);
  const [clienteFilter, setClienteFilter] = useState('');
  const [metodoModalOpen, setMetodoModalOpen] = useState(false);

  const fmt = (n) => '$' + Number(n || 0).toLocaleString('es-CO') + ' COP';

  const loadData = useCallback(async () => {
    try {
      const [ventasRes, prodsRes, invRes, pedidosRes, clientesRes] = await Promise.all([
        getVentas().catch(() => []),
        getProducts().catch(() => []),
        getInventarios().catch(() => []),
        getPedidos().catch(() => []),
        getClientes().catch(() => []),
      ]);

      const vList = Array.isArray(ventasRes) ? ventasRes : ventasRes?.data || [];
      const pList = Array.isArray(prodsRes) ? prodsRes : prodsRes?.data || [];
      const iList = Array.isArray(invRes) ? invRes : invRes?.data || [];
      const pedList = Array.isArray(pedidosRes) ? pedidosRes : pedidosRes?.data || [];
      const cList = Array.isArray(clientesRes) ? clientesRes : clientesRes?.data || [];

      setVentas(vList);
      setProducts(pList);
      setInventarios(iList);
      setPedidos(pedList);
      setClientes(cList);

      const idsEnVentas = vList
        .map((v) => v?.id_pedido ?? v?.pedido_id ?? v?.pedido?.id)
        .filter((id) => id !== null && id !== undefined && id !== '')
        .map((id) => String(id));

      if (idsEnVentas.length > 0) {
        setPedidosUsadosEnSesion((prev) => Array.from(new Set([...prev, ...idsEnVentas])));
      }

      if (pList.length > 0 && !selectedProdId) {
        const firstId = String(pList[0].id ?? pList[0].id_producto ?? '');
        const firstPrice = Number(pList[0].precio ?? 0);
        setSelectedProdId(firstId);
        setNombreProductoManual(pList[0].nombre || '');
        setPrecioUnitario(firstPrice > 0 ? String(firstPrice) : '');
        setTotalManual(firstPrice > 0 ? String(firstPrice) : '');
      }
    } catch (err) {
      Alert.alert('Error al cargar ventas', err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedProdId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pedidosDisponibles = useMemo(() => {
    const vendidosIds = new Set(
      [
        ...pedidosUsadosEnSesion,
        ...(Array.isArray(ventas) ? ventas : []).map(
          (v) => v?.id_pedido ?? v?.pedido_id ?? v?.pedido?.id
        ),
      ]
        .filter((id) => id !== null && id !== undefined && id !== '')
        .map((id) => String(id))
    );

    return (Array.isArray(pedidos) ? pedidos : []).filter((p) => {
      const pid = String(p?.id ?? p?.id_pedido ?? '');
      const estado = String(p?.estado || '').trim().toLowerCase();
      const yaVendido =
        (pid && vendidosIds.has(pid)) ||
        Boolean(p?.id_venta || p?.venta_id || p?.vendido);
      const estaCancelado = estado === 'cancelado';

      return !yaVendido && !estaCancelado;
    });
  }, [pedidos, ventas, pedidosUsadosEnSesion]);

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

  const resolveVentaProductName = useCallback(
    (item) => {
      const direct =
        item?.nombre_producto ||
        item?.producto ||
        item?.producto_nombre ||
        item?.detalles?.[0]?.nombre_producto ||
        item?.detalles?.[0]?.producto?.nombre;
      if (direct && String(direct).trim()) return String(direct).trim();

      const pid = String(
        item?.id_producto ?? item?.product_id ?? item?.detalles?.[0]?.id_producto ?? ''
      );
      if (pid) {
        const prodMatch = products.find(
          (p) => String(p.id ?? p.id_producto ?? '') === pid
        );
        if (prodMatch?.nombre) return prodMatch.nombre;

        const invMatch = inventarios.find(
          (i) => String(i.id_producto ?? i.id_inventario ?? i.id ?? '') === pid
        );
        if (invMatch?.nombre) return invMatch.nombre;
      }

      if (item?.id_pedido != null) {
        const pedMatch = pedidos.find(
          (ped) => String(ped.id ?? ped.id_pedido ?? '') === String(item.id_pedido)
        );
        if (pedMatch?.nombre_producto || pedMatch?.producto) {
          return pedMatch.nombre_producto || pedMatch.producto;
        }
      }

      return 'Venta general';
    },
    [products, inventarios, pedidos]
  );

  const handleSelectCliente = (cli) => {
    const nombreCli = cli?.nombre || cli?.name || '';
    const telCli = cli?.telefono || cli?.numero || cli?.celular || cli?.phone || '';
    setCliente(nombreCli);
    if (telCli) {
      setTelefonoCliente(String(telCli));
    }
    setClienteModalOpen(false);
    setClienteFilter('');
  };

  const handleSelectPedido = (pedido) => {
    if (!pedido) {
      setSelectedPedidoId('');
      return;
    }
    const pedId = String(pedido.id ?? pedido.id_pedido ?? '');
    if (selectedPedidoId === pedId) {
      setSelectedPedidoId('');
      return;
    }

    const cant = Math.max(1, Number(pedido.cantidad || 1));
    setSelectedPedidoId(pedId);
    setCliente(pedido.nombre_cliente || pedido.cliente || '');
    setTelefonoCliente(
      String(pedido.telefono || pedido.telefono_cliente || pedido.numero_cliente || '')
    );
    setCantidad(String(cant));

    const pedProdName = String(pedido.nombre_producto || pedido.producto || '')
      .trim()
      .toLowerCase();
    const matchedProd = products.find(
      (p) =>
        String(p.id ?? p.id_producto ?? '') === String(pedido.id_producto ?? '') ||
        (pedProdName && String(p.nombre || '').trim().toLowerCase() === pedProdName)
    );

    if (matchedProd) {
      setSelectedProdId(String(matchedProd.id ?? matchedProd.id_producto ?? ''));
    }

    const prodNombreResuelto =
      pedido.nombre_producto || pedido.producto || matchedProd?.nombre || '';
    if (prodNombreResuelto) {
      setNombreProductoManual(prodNombreResuelto);
    }

    const unit =
      pedido.precio_unitario ??
      pedido.precio ??
      matchedProd?.precio ??
      (pedido.total && cant ? Number(pedido.total) / cant : '');
    if (unit !== '' && unit != null && !Number.isNaN(Number(unit))) {
      setPrecioUnitario(String(unit));
    }

    const totalCalc =
      pedido.total != null
        ? Number(pedido.total)
        : Number(unit || 0) * cant;
    if (totalCalc > 0) {
      setTotalManual(String(totalCalc));
    }
  };

  const handleSelectProduct = (prod) => {
    const pid = String(prod.id ?? prod.id_producto ?? '');
    const precio = Number(prod.precio ?? 0);
    const cant = Math.max(1, Number(cantidad || 1));
    setSelectedProdId(pid);
    setNombreProductoManual(prod.nombre || '');
    if (!Number.isNaN(precio) && precio > 0) {
      setPrecioUnitario(String(precio));
      setTotalManual(String(precio * cant));
    }
  };

  const handleCantidadChange = (text) => {
    const clean = String(text ?? '').replace(/[^0-9]/g, '');
    setCantidad(clean);
    const cant = Number(clean || 0);
    const unit = Number(precioUnitario || 0);
    if (cant > 0 && unit > 0) {
      setTotalManual(String(cant * unit));
    }
  };

  const handlePrecioUnitarioChange = (text) => {
    setPrecioUnitario(text);
    const unit = Number(text || 0);
    const cant = Math.max(1, Number(cantidad || 1));
    if (unit > 0) {
      setTotalManual(String(unit * cant));
    }
  };

  const isLinkedToPedido = Boolean(selectedPedidoId);

  const handleCreateVenta = async () => {
    const pedidoObj = pedidosDisponibles.find(
      (ped) => String(ped.id ?? ped.id_pedido ?? '') === String(selectedPedidoId)
    );
    const prodObj = products.find(
      (p) => String(p.id ?? p.id_producto ?? '') === String(selectedProdId)
    );

    const qty = Math.max(1, Number(cantidad || 1));
    const unitPrice = Number(
      precioUnitario ||
        pedidoObj?.precio_unitario ||
        pedidoObj?.precio ||
        prodObj?.precio ||
        0
    );
    const finalTotal =
      totalManual !== '' && !Number.isNaN(Number(totalManual))
        ? Number(totalManual)
        : Number(pedidoObj?.total ?? qty * unitPrice);

    const nombreProdFinal =
      nombreProductoManual.trim() ||
      pedidoObj?.nombre_producto ||
      pedidoObj?.producto ||
      prodObj?.nombre ||
      'Producto JacketsCorp';

    if (!cliente.trim() || finalTotal <= 0 || !metodoPago) {
      Alert.alert(
        'Datos requeridos',
        'Ingresa el nombre del cliente, un monto total mayor a 0 y selecciona el método de pago.'
      );
      return;
    }

    const stockActual = prodObj ? getStockForProduct(prodObj) : null;
    if (!isLinkedToPedido && prodObj && stockActual !== null && qty > stockActual) {
      Alert.alert(
        'Stock insuficiente',
        `Solo hay ${stockActual} unidades disponibles para "${prodObj.nombre}".`
      );
      return;
    }

    setSubmitting(true);
    try {
      const fechaActual = new Date().toISOString().slice(0, 19).replace('T', ' ');
      const telClean = telefonoCliente.trim() || null;
      const pedidoIdFinal = pedidoObj?.id ?? pedidoObj?.id_pedido ?? null;

      await createVenta({
        fecha: fechaActual,
        id_pedido: pedidoIdFinal,
        id_producto: prodObj?.id ?? prodObj?.id_producto ?? pedidoObj?.id_producto ?? null,
        nombre_producto: nombreProdFinal,
        nombre_cliente: cliente.trim(),
        cliente: cliente.trim(),
        telefono_cliente: telClean,
        cantidad: qty,
        precio_unitario: unitPrice > 0 ? unitPrice : finalTotal / qty,
        total: finalTotal,
        metodo_pago: metodoPago,
        desde_pedido: isLinkedToPedido,
        descontar_stock: !isLinkedToPedido && Boolean(prodObj),
      });

      if (!isLinkedToPedido && prodObj) {
        const pid = String(prodObj.id ?? prodObj.id_producto ?? '');
        const invMatch = inventarios.find(
          (inv) =>
            String(inv.id_producto ?? inv.product_id ?? '') === pid ||
            String(inv.nombre || '').trim().toLowerCase() ===
              String(prodObj.nombre || '').trim().toLowerCase()
        );
        if (invMatch && typeof updateInventario === 'function') {
          const invId = invMatch.id ?? invMatch.id_inventario;
          const prevCant = Number(invMatch.cantidad ?? invMatch.stock ?? stockActual ?? 0);
          const nextCant = Math.max(0, prevCant - qty);
          const minStock = Number(invMatch.stock_minimo ?? 5);
          const nextEstado =
            nextCant === 0
              ? 'Agotado'
              : nextCant <= minStock
              ? 'Stock Bajo'
              : 'Disponible';

          await updateInventario(invId, {
            cantidad: nextCant,
            stock: nextCant,
            estado: nextEstado,
          }).catch(() => null);
        }
      }

      if (pedidoIdFinal != null) {
        setPedidosUsadosEnSesion((prev) =>
          Array.from(new Set([...prev, String(pedidoIdFinal)]))
        );
      }

      Alert.alert(
        'Venta registrada',
        isLinkedToPedido
          ? 'Venta registrada desde pedido (sin descontar stock nuevamente).'
          : prodObj
          ? `Venta guardada y stock actualizado (-${qty} und).`
          : 'Venta guardada correctamente.'
      );

      setSelectedPedidoId('');
      setCliente('');
      setTelefonoCliente('');
      setCantidad('1');
      setMetodoPago('');
      setShowForm(false);
      await loadData();
    } catch (err) {
      Alert.alert('Error al registrar venta', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredVentas = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ventas;
    return ventas.filter((v) => {
      const cli = String(v.nombre_cliente || v.cliente || '').toLowerCase();
      const tel = String(v.telefono_cliente || v.numero_cliente || v.telefono || '').toLowerCase();
      const pago = String(v.metodo_pago || '').toLowerCase();
      const prod = resolveVentaProductName(v).toLowerCase();
      return cli.includes(q) || tel.includes(q) || pago.includes(q) || prod.includes(q);
    });
  }, [ventas, searchTerm, resolveVentaProductName]);

  const filteredClientes = useMemo(() => {
    const q = clienteFilter.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) => {
      const nom = String(c?.nombre || c?.name || '').toLowerCase();
      const tel = String(c?.telefono || c?.numero || c?.celular || c?.phone || '').toLowerCase();
      const doc = String(c?.documento || c?.cedula || c?.email || '').toLowerCase();
      return nom.includes(q) || tel.includes(q) || doc.includes(q);
    });
  }, [clientes, clienteFilter]);

  const cajaTotal = useMemo(
    () => ventas.reduce((acc, item) => acc + Number(item.total || 0), 0),
    [ventas]
  );

  const metodoLabelActual =
    METODOS_PAGO.find((m) => m.value === metodoPago)?.label ||
    '— Seleccionar método de pago —';

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>Esta sección es exclusiva para administradores.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.heroBanner}>
        <View style={styles.heroTextBox}>
          <Text style={styles.heroTitle} numberOfLines={1}>
            Gestión de Ventas
          </Text>
          <Text style={styles.heroSub} numberOfLines={2}>
            Facturación, clientes registrados y método de pago — JacketsCorp
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setShowForm(true)}
          activeOpacity={0.85}
        >
          <Text style={styles.btnText} numberOfLines={1}>
            + Nueva Venta
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderTopColor: JC_COLORS.primary }]}>
          <Text style={styles.statLabel}>VENTAS</Text>
          <Text style={styles.statValue}>{ventas.length}</Text>
        </View>
        <View style={[styles.statCard, { borderTopColor: JC_COLORS.accentRed }]}>
          <Text style={styles.statLabel}>CAJA TOTAL</Text>
          <Text style={styles.statValueSmall} numberOfLines={1}>
            {fmt(cajaTotal)}
          </Text>
        </View>
        <View style={[styles.statCard, { borderTopColor: JC_COLORS.success }]}>
          <Text style={styles.statLabel}>INVENTARIO</Text>
          <Text style={styles.statValue}>{inventarios.length}</Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por cliente, producto, teléfono o método de pago..."
          placeholderTextColor={JC_COLORS.placeholder}
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={JC_COLORS.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={filteredVentas}
          keyExtractor={(item, idx) => String(item.id ?? item.id_venta ?? idx)}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <Text style={styles.empty}>No hay ventas registradas.</Text>
          }
          renderItem={({ item, index }) => {
            const totalVenta = Number(
              item.total ??
                item.precio_total ??
                item.subtotal ??
                Number(item.cantidad || 1) * Number(item.precio_unitario || item.precio || 0)
            );
            const nombreProducto = resolveVentaProductName(item);
            const clienteNombre = item.nombre_cliente || item.cliente || 'Cliente general';
            const tel = item.telefono_cliente || item.numero_cliente || item.telefono || '';
            const pago = String(item.metodo_pago || 'No especificado');

            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.title} numberOfLines={1}>
                    #VTA-{item.id ?? item.id_venta ?? index + 1} · {clienteNombre}
                  </Text>
                  <Text style={styles.totalText} numberOfLines={1}>
                    {fmt(totalVenta)}
                  </Text>
                </View>

                <Text style={styles.meta}>
                  Producto: <Text style={styles.metaStrong}>{nombreProducto}</Text> · Cant:{' '}
                  {item.cantidad || 1} und
                </Text>
                {Boolean(tel) && <Text style={styles.meta}>Teléfono: {tel}</Text>}

                <View style={styles.cardBottom}>
                  <View style={styles.pagoBadge}>
                    <Text style={styles.pagoBadgeText}>{pago}</Text>
                  </View>
                  <Text style={styles.meta}>
                    {String(item.fecha || item.created_at || '').slice(0, 16) || 'Hoy'}
                  </Text>
                </View>
              </View>
            );
          }}
        />
      )}

      {/* Pantalla emergente Registrar Compra / Venta */}
      <Modal
        visible={showForm}
        animationType="slide"
        transparent
        onRequestClose={() => !submitting && setShowForm(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.popupCard}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>➕ Registrar Compra / Venta</Text>
              <TouchableOpacity
                disabled={submitting}
                onPress={() => setShowForm(false)}
              >
                <Text style={styles.popupClose}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.popupBody}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              <Text style={styles.label}>
                PEDIDO REALIZADO (OPCIONAL — NO DESCUENTA STOCK DE NUEVO)
              </Text>
              {pedidosDisponibles.length === 0 ? (
                <Text style={styles.muted}>
                  No hay pedidos pendientes disponibles para facturar.
                </Text>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.prodChips}
                >
                  {pedidosDisponibles.map((ped, idx) => {
                    const pedId = String(ped.id ?? ped.id_pedido ?? idx);
                    const active = pedId === String(selectedPedidoId);
                    const cod = ped.codigo_registro || ped.codigo || `#${pedId}`;
                    return (
                      <TouchableOpacity
                        key={pedId}
                        style={[styles.prodChip, active && styles.prodChipActive]}
                        onPress={() => handleSelectPedido(ped)}
                      >
                        <Text
                          style={[styles.prodChipText, active && styles.prodChipTextActive]}
                        >
                          {cod} · {ped.nombre_cliente || ped.cliente || 'Cliente'} (
                          {ped.cantidad || 1} und)
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              <Text style={styles.label}>CLIENTE REGISTRADO (MENÚ DESPLEGABLE)</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setClienteModalOpen(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.dropdownBtnText} numberOfLines={1}>
                  {clientes.length > 0
                    ? '▼ Seleccionar cliente de la lista...'
                    : '▼ Sin clientes registrados (escribe abajo)'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.label}>NOMBRE DEL CLIENTE (ESCRIBIR O AUTOCOMPLETAR) *</Text>
              <TextInput
                style={styles.input}
                placeholder="Escribe el nombre del cliente"
                placeholderTextColor={JC_COLORS.placeholder}
                value={cliente}
                onChangeText={setCliente}
              />

              <Text style={styles.label}>TELÉFONO DEL CLIENTE</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. 3001234567"
                placeholderTextColor={JC_COLORS.placeholder}
                keyboardType="phone-pad"
                value={telefonoCliente}
                onChangeText={setTelefonoCliente}
              />

              <Text style={styles.label}>PRODUCTO DEL INVENTARIO</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.prodChips}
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

              <Text style={styles.label}>NOMBRE DEL PRODUCTO / COMPRA</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Chaqueta Bomber Clásica"
                placeholderTextColor={JC_COLORS.placeholder}
                value={nombreProductoManual}
                onChangeText={setNombreProductoManual}
              />

              <View style={styles.row2}>
                <View style={styles.half}>
                  <Text style={styles.label}>CANTIDAD *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="1"
                    placeholderTextColor={JC_COLORS.placeholder}
                    keyboardType="number-pad"
                    value={cantidad}
                    onChangeText={handleCantidadChange}
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.label}>PRECIO UNITARIO (COP)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0"
                    placeholderTextColor={JC_COLORS.placeholder}
                    keyboardType="numeric"
                    value={precioUnitario}
                    onChangeText={handlePrecioUnitarioChange}
                  />
                </View>
              </View>

              <Text style={styles.label}>MONTO TOTAL (COP) *</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor={JC_COLORS.placeholder}
                keyboardType="numeric"
                value={totalManual}
                onChangeText={setTotalManual}
              />

              <Text style={styles.label}>MÉTODO DE PAGO *</Text>
              <TouchableOpacity
                style={styles.dropdownBtn}
                onPress={() => setMetodoModalOpen(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.dropdownBtnText} numberOfLines={1}>
                  {metodoLabelActual}
                </Text>
              </TouchableOpacity>

              <View style={styles.popupFooterRow}>
                <TouchableOpacity
                  style={styles.cancelPopupBtn}
                  disabled={submitting}
                  onPress={() => setShowForm(false)}
                >
                  <Text style={styles.btnText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleCreateVenta}
                  disabled={submitting}
                  activeOpacity={0.85}
                >
                  <Text style={styles.btnText} numberOfLines={1}>
                    {submitting
                      ? 'Guardando...'
                      : isLinkedToPedido
                      ? 'Registrar Venta'
                      : 'Guardar Venta'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={clienteModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setClienteModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Cliente</Text>
              <TouchableOpacity onPress={() => setClienteModalOpen(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Filtrar cliente por nombre o teléfono..."
              placeholderTextColor={JC_COLORS.placeholder}
              value={clienteFilter}
              onChangeText={setClienteFilter}
            />

            <ScrollView style={{ maxHeight: 280 }}>
              {filteredClientes.length === 0 ? (
                <Text style={styles.muted}>No se encontraron clientes.</Text>
              ) : (
                filteredClientes.map((c, idx) => {
                  const nom = c?.nombre || c?.name || `Cliente ${idx + 1}`;
                  const tel = c?.telefono || c?.numero || c?.celular || c?.phone || '';
                  return (
                    <TouchableOpacity
                      key={String(c?.id ?? c?.id_cliente ?? idx)}
                      style={styles.optionRow}
                      onPress={() => handleSelectCliente(c)}
                    >
                      <Text style={styles.optionTitle}>{nom}</Text>
                      {Boolean(tel) && <Text style={styles.optionSub}>{tel}</Text>}
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={metodoModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setMetodoModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Método de Pago</Text>
              <TouchableOpacity onPress={() => setMetodoModalOpen(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {METODOS_PAGO.map((mp) => {
              const active = metodoPago === mp.value;
              return (
                <TouchableOpacity
                  key={mp.value}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => {
                    setMetodoPago(mp.value);
                    setMetodoModalOpen(false);
                  }}
                >
                  <Text style={[styles.optionTitle, active && styles.optionTitleActive]}>
                    {mp.label}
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
    paddingHorizontal: JC_SPACING.md,
    paddingTop: 6,
    backgroundColor: JC_COLORS.bgApp,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: JC_COLORS.bgApp,
  },
  heroBanner: {
    backgroundColor: JC_COLORS.primaryDark,
    borderRadius: JC_RADIUS.md,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
    borderBottomWidth: 3,
    borderBottomColor: JC_COLORS.accentRed,
  },
  heroTextBox: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: JC_COLORS.white,
  },
  heroSub: {
    fontSize: 11,
    color: '#E2E8F0',
    marginTop: 2,
  },
  addBtn: {
    backgroundColor: JC_COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: JC_RADIUS.sm,
    borderWidth: 1,
    borderColor: '#60A5FA',
    flexShrink: 0,
  },
  btnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.sm + 2,
    padding: 10,
    borderTopWidth: 4,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: JC_COLORS.textMuted,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
    marginTop: 2,
  },
  statValueSmall: {
    fontSize: 13,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
    marginTop: 4,
  },
  searchBox: {
    marginBottom: 10,
  },
  searchInput: {
    backgroundColor: JC_COLORS.white,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm + 2,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: JC_COLORS.textPrimary,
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
  },
  popupTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.white,
    flex: 1,
  },
  popupClose: {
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
    padding: 12,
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
  dropdownBtn: {
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1.5,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  dropdownBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: JC_COLORS.primaryDark,
  },
  prodChips: {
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
  row2: {
    flexDirection: 'row',
    gap: 8,
  },
  half: {
    flex: 1,
    minWidth: 0,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: JC_COLORS.primary,
    padding: 12,
    borderRadius: JC_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: JC_COLORS.accentRed,
  },
  empty: {
    textAlign: 'center',
    color: JC_COLORS.textMuted,
    marginTop: 24,
    fontSize: 13,
  },
  card: {
    backgroundColor: JC_COLORS.white,
    padding: 13,
    borderRadius: JC_RADIUS.md,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    marginBottom: 10,
    elevation: 1,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  totalText: {
    fontSize: 14,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
    flexShrink: 0,
  },
  meta: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    marginTop: 3,
  },
  metaStrong: {
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: JC_COLORS.borderLight,
  },
  pagoBadge: {
    backgroundColor: JC_COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: JC_RADIUS.pill,
  },
  pagoBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: JC_COLORS.primaryDark,
    textTransform: 'capitalize',
  },
  muted: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    paddingVertical: 10,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 31, 60, 0.58)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.md,
    padding: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
  },
  modalClose: {
    fontSize: 16,
    fontWeight: '800',
    color: JC_COLORS.accentRed,
    paddingHorizontal: 6,
  },
  optionRow: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    marginBottom: 6,
    backgroundColor: JC_COLORS.surfaceSoft,
  },
  optionRowActive: {
    backgroundColor: JC_COLORS.primaryDark,
    borderColor: JC_COLORS.primaryDark,
  },
  optionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
  },
  optionTitleActive: {
    color: JC_COLORS.white,
  },
  optionSub: {
    fontSize: 11,
    color: JC_COLORS.textMuted,
    marginTop: 2,
  },
});