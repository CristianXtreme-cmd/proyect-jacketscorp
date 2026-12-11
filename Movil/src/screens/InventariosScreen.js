import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  getInventarios,
  getProducts,
  createInventario,
  updateInventario,
  deleteInventario,
} from '../services/api';

const ESTADOS_FILTER = ['Todos', 'Disponible', 'Stock Bajo', 'Agotado'];

const TIPOS_PRENDA = [
  'Beisbolera',
  'Rompevientos',
  'Impermeable',
  'Invierno',
  'Saco con capota',
  'Saco sin capota',
];

const TALLAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const LINEAS = ['Hombre', 'Mujer', 'Unisex'];

const computeStatusFromValues = (cantidad, stockMinimo) => {
  const cant = Number(cantidad) || 0;
  const min = Number(stockMinimo) || 0;
  if (cant <= 0) return 'Agotado';
  if (cant <= min) return 'Stock Bajo';
  return 'Disponible';
};

const detectTipoPrenda = (item) => {
  if (item?.tipo_prenda && String(item.tipo_prenda).trim()) {
    return String(item.tipo_prenda).trim();
  }
  const blob = `${item?.nombre || ''} ${item?.descripcion || ''} ${
    item?.categoria || ''
  }`.toLowerCase();
  if (blob.includes('saco') && blob.includes('sin capota')) return 'Saco sin capota';
  if (blob.includes('saco')) return 'Saco con capota';
  if (blob.includes('rompe')) return 'Rompevientos';
  if (blob.includes('impermeable')) return 'Impermeable';
  if (blob.includes('invierno')) return 'Invierno';
  return 'Beisbolera';
};

const resolveStockValue = (inv, matchedProd) => {
  const invQty = Number(inv?.cantidad ?? inv?.stock ?? NaN);
  const prodQty = Number(matchedProd?.stock ?? matchedProd?.cantidad ?? NaN);

  if (!Number.isNaN(invQty) && invQty > 0) return invQty;
  if (!Number.isNaN(prodQty) && prodQty > 0) return prodQty;
  if (!Number.isNaN(invQty)) return invQty;
  if (!Number.isNaN(prodQty)) return prodQty;
  return 0;
};

const EMPTY_FORM = {
  id_producto: '',
  nombre: '',
  tipo_prenda: 'Beisbolera',
  categoria: 'Hombre',
  talla: 'M',
  color: 'Negro',
  cantidad: '0',
  stock_minimo: '5',
  precio: '',
};

const formatCOP = (value) =>
  '$' + Number(value || 0).toLocaleString('es-CO') + ' COP';

export default function InventariosScreen({ isAdmin }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [filterEstado, setFilterEstado] = useState('Todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadInventarios = useCallback(async () => {
    try {
      setLoading(true);
      const [invRes, prodRes] = await Promise.all([
        getInventarios(),
        getProducts().catch(() => []),
      ]);
      const invList = Array.isArray(invRes) ? invRes : invRes?.data || [];
      const prodList = Array.isArray(prodRes) ? prodRes : prodRes?.data || [];

      const merged = invList.map((inv) => {
        const matchedProd = prodList.find(
          (p) =>
            String(p.id ?? p.id_producto ?? '') ===
              String(inv.id_producto ?? inv.product_id ?? '') ||
            (inv.nombre &&
              String(p.nombre || '').trim().toLowerCase() ===
                String(inv.nombre).trim().toLowerCase())
        );

        const resolvedCantidad = resolveStockValue(inv, matchedProd);

        return {
          ...matchedProd,
          ...inv,
          nombre:
            inv.nombre || matchedProd?.nombre || `Producto #${inv.id_producto}`,
          tipo_prenda: inv.tipo_prenda || matchedProd?.tipo_prenda || '',
          categoria:
            inv.categoria || matchedProd?.categoria || matchedProd?.linea || 'General',
          talla: inv.talla || matchedProd?.talla || '—',
          color: inv.color || matchedProd?.color || '—',
          descripcion: inv.descripcion || matchedProd?.descripcion || '',
          precio: inv.precio ?? matchedProd?.precio ?? 0,
          cantidad: resolvedCantidad,
          stock: resolvedCantidad,
        };
      });

      setItems(merged);
    } catch (error) {
      Alert.alert('Error', error.message || 'No se pudo cargar el inventario.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventarios();
  }, [loadInventarios]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const openCreate = () => {
    if (!isAdmin) return;
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    if (!isAdmin) return;
    const id = item.id_inventario ?? item.id;
    setEditingId(id);
    setForm({
      id_producto: item.id_producto != null ? String(item.id_producto) : '',
      nombre: String(item.nombre || ''),
      tipo_prenda: detectTipoPrenda(item),
      categoria: LINEAS.includes(item.categoria) ? item.categoria : 'Hombre',
      talla: TALLAS.includes(item.talla) ? item.talla : 'M',
      color: String(item.color && item.color !== '—' ? item.color : 'Negro'),
      cantidad: String(item.cantidad ?? 0),
      stock_minimo: String(item.stock_minimo ?? 5),
      precio: item.precio != null ? String(item.precio) : '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!isAdmin) return;
    if (!String(form.id_producto).trim() || Number(form.id_producto) <= 0) {
      Alert.alert('Validación', 'Ingresa un ID de producto válido.');
      return;
    }
    if (!form.nombre.trim()) {
      Alert.alert('Validación', 'El nombre del ítem es obligatorio.');
      return;
    }
    if (form.cantidad === '' || Number(form.cantidad) < 0) {
      Alert.alert('Validación', 'La cantidad no puede ser negativa.');
      return;
    }
    if (form.stock_minimo === '' || Number(form.stock_minimo) < 0) {
      Alert.alert('Validación', 'El stock mínimo no puede ser negativo.');
      return;
    }
    if (form.precio === '' || Number(form.precio) < 0) {
      Alert.alert('Validación', 'Ingresa un precio válido.');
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
      color: form.color.trim() || 'Estándar',
      cantidad: cantNum,
      stock: cantNum,
      stock_minimo: minNum,
      estado: autoEstado,
      precio: Number(form.precio),
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateInventario(editingId, payload);
        Alert.alert(
          'Actualizado',
          `Inventario actualizado · Estado: ${autoEstado}`
        );
      } else {
        await createInventario(payload);
        Alert.alert(
          'Creado',
          `Registro agregado · Estado: ${autoEstado}`
        );
      }
      setModalOpen(false);
      setEditingId(null);
      await loadInventarios();
    } catch (error) {
      Alert.alert('Error', error.message || 'No se pudo guardar el registro.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    if (!isAdmin) return;
    const id = item.id_inventario ?? item.id;
    if (!id) return;

    Alert.alert(
      `¿Eliminar registro #${id}?`,
      'Esta acción eliminará el ítem del inventario de forma permanente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteInventario(id);
              Alert.alert('Eliminado', 'Registro eliminado del inventario.');
              await loadInventarios();
            } catch (error) {
              Alert.alert('Error al eliminar', error.message);
            }
          },
        },
      ]
    );
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const estadoItem = computeStatusFromValues(item.cantidad, item.stock_minimo);
      const matchesEstado =
        filterEstado === 'Todos' || estadoItem === filterEstado;
      if (!q) return matchesEstado;

      const tipo = detectTipoPrenda(item).toLowerCase();
      const matchesQuery =
        String(item.nombre || '').toLowerCase().includes(q) ||
        tipo.includes(q) ||
        String(item.color || '').toLowerCase().includes(q) ||
        String(item.id_producto || '').includes(q) ||
        String(item.id_inventario ?? item.id ?? '').includes(q);
      return matchesEstado && matchesQuery;
    });
  }, [items, filterEstado, query]);

  const stats = useMemo(
    () => ({
      totalReferencias: items.length,
      unidadesTotales: items.reduce(
        (acc, i) => acc + (Number(i.cantidad) || 0),
        0
      ),
      stockBajo: items.filter(
        (i) => computeStatusFromValues(i.cantidad, i.stock_minimo) === 'Stock Bajo'
      ).length,
      agotados: items.filter(
        (i) => computeStatusFromValues(i.cantidad, i.stock_minimo) === 'Agotado'
      ).length,
    }),
    [items]
  );

  const previewEstado = computeStatusFromValues(form.cantidad, form.stock_minimo);

  const renderListHeader = () => (
    <View>
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Gestión de Inventario y Stock</Text>
            <Text style={styles.heroSub}>
              {isAdmin
                ? 'Controla existencias, tipo de prenda, stock mínimo y precios en Bogotá.'
                : 'Consulta el stock disponible y el estado del inventario.'}
            </Text>
          </View>
          {isAdmin && (
            <TouchableOpacity style={styles.newBtn} onPress={openCreate}>
              <Text style={styles.btnText}>＋ Nuevo</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsGrid}>
          <View style={[styles.statBox, { borderTopColor: '#10B981' }]}>
            <Text style={styles.statLabel}>REFERENCIAS</Text>
            <Text style={styles.statNum}>{stats.totalReferencias}</Text>
            <Text style={styles.statSub}>ítems registrados</Text>
          </View>
          <View style={[styles.statBox, { borderTopColor: '#2563EB' }]}>
            <Text style={styles.statLabel}>UNIDADES</Text>
            <Text style={styles.statNum}>{stats.unidadesTotales}</Text>
            <Text style={styles.statSub}>en existencia</Text>
          </View>
          <View style={[styles.statBox, { borderTopColor: '#F59E0B' }]}>
            <Text style={styles.statLabel}>STOCK BAJO</Text>
            <Text style={styles.statNum}>{stats.stockBajo}</Text>
            <Text style={styles.statSub}>en o bajo mínimo</Text>
          </View>
          <View style={[styles.statBox, { borderTopColor: '#EF4444' }]}>
            <Text style={styles.statLabel}>AGOTADOS</Text>
            <Text style={styles.statNum}>{stats.agotados}</Text>
            <Text style={styles.statSub}>sin unidades</Text>
          </View>
        </View>
      </View>

      <View style={styles.filterBar}>
        {ESTADOS_FILTER.map((est) => {
          const active = filterEstado === est;
          return (
            <TouchableOpacity
              key={est}
              activeOpacity={0.85}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilterEstado(est)}
            >
              <Text
                numberOfLines={1}
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {est}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Buscar por nombre, tipo de prenda o ID..."
        placeholderTextColor="#94A3B8"
        value={query}
        onChangeText={setQuery}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color="#1E3A8A" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item, idx) => String(item.id_inventario ?? item.id ?? idx)}
          ListHeaderComponent={renderListHeader}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              No hay registros de inventario que coincidan.
            </Text>
          }
          renderItem={({ item }) => {
            const invId = item.id_inventario ?? item.id;
            const tipoActual = detectTipoPrenda(item);
            const estadoActual = computeStatusFromValues(
              item.cantidad,
              item.stock_minimo
            );

            const badgeBg =
              estadoActual === 'Agotado'
                ? '#FEE2E2'
                : estadoActual === 'Stock Bajo'
                ? '#FEF3C7'
                : '#D1FAE5';
            const badgeColor =
              estadoActual === 'Agotado'
                ? '#991B1B'
                : estadoActual === 'Stock Bajo'
                ? '#92400E'
                : '#065F46';

            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.title} numberOfLines={2}>
                    #{invId} · {item.nombre}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.badgeText, { color: badgeColor }]}>
                      {estadoActual}
                    </Text>
                  </View>
                </View>

                <Text style={styles.meta}>
                  Producto ID: {item.id_producto ?? '—'} · Tipo: {tipoActual} · Línea:{' '}
                  {item.categoria || 'General'}
                </Text>

                <View style={styles.detailsBox}>
                  <Text style={styles.detailLine}>
                    <Text style={styles.detailLabel}>Talla: </Text>
                    {item.talla || '—'} · <Text style={styles.detailLabel}>Color: </Text>
                    {item.color || '—'}
                  </Text>
                  {Boolean(item.descripcion) && (
                    <Text style={styles.detailLine}>
                      <Text style={styles.detailLabel}>Detalle: </Text>
                      {item.descripcion}
                    </Text>
                  )}
                </View>

                <Text style={styles.stock}>
                  Stock: {item.cantidad} (Mínimo: {item.stock_minimo}) | Precio:{' '}
                  {formatCOP(item.precio)}
                </Text>

                {isAdmin && (
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => openEdit(item)}
                    >
                      <Text style={styles.btnText}>✏️ Editar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.delBtn}
                      onPress={() => handleDelete(item)}
                    >
                      <Text style={styles.btnText}>🗑️ Eliminar</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}

      <Modal
        visible={modalOpen && isAdmin}
        animationType="slide"
        transparent
        onRequestClose={() => !saving && setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={styles.modalCard}>
            <View style={styles.modalTop}>
              <Text style={styles.modalTitle}>
                {editingId
                  ? `✏️ Editar Inventario #${editingId}`
                  : '➕ Nuevo Registro de Stock'}
              </Text>
              <TouchableOpacity
                disabled={saving}
                onPress={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
              >
                <Text style={styles.closeText}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.row2}>
              <View style={styles.half}>
                <Text style={styles.fieldLabel}>ID de Producto *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej. 1"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={form.id_producto}
                  onChangeText={(v) => setField('id_producto', v)}
                />
              </View>
              <View style={styles.half}>
                <Text style={styles.fieldLabel}>Precio Unitario (COP) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ej. 150000"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={form.precio}
                  onChangeText={(v) => setField('precio', v)}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Nombre del Producto / Referencia *</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Saco con Capota Negro"
              placeholderTextColor="#94A3B8"
              value={form.nombre}
              onChangeText={(v) => setField('nombre', v)}
            />

            <Text style={styles.fieldLabel}>Tipo de prenda</Text>
            <View style={styles.chipsRow}>
              {TIPOS_PRENDA.map((tp) => (
                <TouchableOpacity
                  key={tp}
                  style={[
                    styles.chip,
                    form.tipo_prenda === tp && styles.chipActive,
                  ]}
                  onPress={() => setField('tipo_prenda', tp)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      form.tipo_prenda === tp && styles.chipTextActive,
                    ]}
                  >
                    {tp}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Línea</Text>
            <View style={styles.chipsRow}>
              {LINEAS.map((ln) => (
                <TouchableOpacity
                  key={ln}
                  style={[
                    styles.chip,
                    form.categoria === ln && styles.chipActive,
                  ]}
                  onPress={() => setField('categoria', ln)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      form.categoria === ln && styles.chipTextActive,
                    ]}
                  >
                    {ln}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Talla</Text>
            <View style={styles.chipsRow}>
              {TALLAS.map((sz) => (
                <TouchableOpacity
                  key={sz}
                  style={[styles.chip, form.talla === sz && styles.chipActive]}
                  onPress={() => setField('talla', sz)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      form.talla === sz && styles.chipTextActive,
                    ]}
                  >
                    {sz}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Color</Text>
            <TextInput
              style={styles.input}
              placeholder="Color (Ej. Negro)"
              placeholderTextColor="#94A3B8"
              value={form.color}
              onChangeText={(v) => setField('color', v)}
            />

            <View style={styles.row2}>
              <View style={styles.half}>
                <Text style={styles.fieldLabel}>Cantidad (Stock Actual) *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={form.cantidad}
                  onChangeText={(v) => setField('cantidad', v)}
                />
              </View>
              <View style={styles.half}>
                <Text style={styles.fieldLabel}>Stock Mínimo *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="5"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  value={form.stock_minimo}
                  onChangeText={(v) => setField('stock_minimo', v)}
                />
              </View>
            </View>

            <View style={styles.autoStateBox}>
              <Text style={styles.autoStateText}>
                Estado automático: <Text style={styles.detailLabel}>{previewEstado}</Text>
              </Text>
            </View>

            <View style={styles.row2}>
              <TouchableOpacity
                style={styles.cancelBtn}
                disabled={saving}
                onPress={() => {
                  setModalOpen(false);
                  setEditingId(null);
                }}
              >
                <Text style={styles.btnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                disabled={saving}
                onPress={handleSave}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.btnText}>
                    {editingId ? 'Guardar Cambios' : 'Crear Registro'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 24,
  },
  heroCard: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  heroSub: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  newBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statBox: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 9,
    borderTopWidth: 3,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  statNum: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  statSub: {
    fontSize: 11,
    color: '#64748B',
  },
  filterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  filterChip: {
    flexGrow: 1,
    minWidth: '22%',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    flexShrink: 0,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 10,
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748B',
    marginTop: 24,
    fontSize: 13,
  },
  card: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  meta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  detailsBox: {
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 3,
  },
  detailLine: {
    fontSize: 12,
    color: '#0F172A',
  },
  detailLabel: {
    fontWeight: '800',
    color: '#1E3A8A',
  },
  stock: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E3A8A',
    marginTop: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  editBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  delBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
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
    marginBottom: 8,
  },
  row2: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  half: {
    flex: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  chipActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  autoStateBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  autoStateText: {
    fontSize: 12,
    color: '#0F172A',
  },
  saveBtn: {
    backgroundColor: '#15803D',
    padding: 11,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#64748B',
    padding: 11,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
});