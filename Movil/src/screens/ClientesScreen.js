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
  getClientes,
  createCliente,
  updateCliente,
  deleteCliente,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'CL';

export default function ClientesScreen({ isAdmin }) {
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [direccion, setDireccion] = useState('');
  const [saving, setSaving] = useState(false);

  const loadClientes = useCallback(async () => {
    try {
      const res = await getClientes();
      setClientes(Array.isArray(res) ? res : res?.data || []);
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClientes();
  }, [loadClientes]);

  const resetForm = () => {
    setEditingId(null);
    setNombre('');
    setTelefono('');
    setEmail('');
    setDireccion('');
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!nombre.trim()) {
      Alert.alert('Validación', 'El nombre del cliente es obligatorio.');
      return;
    }

    const payload = {
      nombre: nombre.trim(),
      telefono: telefono.trim() || null,
      email: email.trim() || null,
      direccion: direccion.trim() || null,
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateCliente(editingId, payload);
        Alert.alert('Actualizado', 'Cliente modificado correctamente.');
      } else {
        await createCliente(payload);
        Alert.alert('Registrado', 'Cliente creado correctamente.');
      }
      resetForm();
      await loadClientes();
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setNombre(item.nombre || '');
    setTelefono(item.telefono || '');
    setEmail(item.email || '');
    setDireccion(item.direccion || '');
    setShowForm(true);
  };

  const handleDelete = (item) => {
    const cid = item?.id;
    if (!cid) return;

    Alert.alert(
      '¿Eliminar cliente?',
      `Se eliminará a "${item?.nombre || 'este cliente'}" del sistema.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCliente(cid);
              await loadClientes();
            } catch (error) {
              Alert.alert('Error', error.message);
            }
          },
        },
      ]
    );
  };

  const filteredClientes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) => {
      return (
        String(c?.nombre || '').toLowerCase().includes(q) ||
        String(c?.telefono || '').toLowerCase().includes(q) ||
        String(c?.email || '').toLowerCase().includes(q) ||
        String(c?.direccion || '').toLowerCase().includes(q)
      );
    });
  }, [clientes, search]);

  const conEmailCount = useMemo(
    () => clientes.filter((c) => Boolean(String(c?.email || '').trim())).length,
    [clientes]
  );

  const renderHeader = () => (
    <View>
      <View style={styles.heroBanner}>
        <View style={styles.heroTextBox}>
          <Text style={styles.heroTitle} numberOfLines={1}>
            Gestión de Clientes
          </Text>
          <Text style={styles.heroSub} numberOfLines={2}>
            {isAdmin
              ? 'Registro y administración de clientes — JacketsCorp'
              : 'Directorio de consulta de clientes — JacketsCorp'}
          </Text>
        </View>
        {isAdmin && (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => {
              resetForm();
              setShowForm(true);
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.btnText} numberOfLines={1}>
              ＋ Nuevo Cliente
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderTopColor: JC_COLORS.primary }]}>
          <Text style={styles.statLabel}>TOTAL CLIENTES</Text>
          <Text style={styles.statValue}>{clientes.length}</Text>
          <Text style={styles.statSub}>en sistema</Text>
        </View>
        <View style={[styles.statCard, { borderTopColor: JC_COLORS.success }]}>
          <Text style={styles.statLabel}>CON EMAIL</Text>
          <Text style={styles.statValue}>{conEmailCount}</Text>
          <Text style={styles.statSub}>correo registrado</Text>
        </View>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Buscar por nombre, teléfono, email o dirección..."
        placeholderTextColor={JC_COLORS.placeholder}
        value={search}
        onChangeText={setSearch}
      />

      <Text style={styles.sectionTitle}>👥 Registro de Clientes</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator size="large" color={JC_COLORS.primary} style={{ marginTop: 25 }} />
      ) : (
        <FlatList
          data={filteredClientes}
          keyExtractor={(item, idx) => String(item.id ?? idx)}
          ListHeaderComponent={renderHeader}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.empty}>No hay clientes registrados aún.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(item.nombre)}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.nombre}
                  </Text>
                  <Text style={styles.idSub}>ID: {item.id}</Text>
                </View>
              </View>

              <View style={styles.infoBox}>
                <Text style={styles.meta}>📞 Teléfono: {item.telefono || 'N/A'}</Text>
                <Text style={styles.meta}>✉️ Email: {item.email || 'N/A'}</Text>
                <Text style={styles.meta}>📍 Dirección: {item.direccion || 'N/A'}</Text>
              </View>

              {isAdmin && (
                <View style={styles.row}>
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => handleEdit(item)}
                  >
                    <Text style={styles.smallText}>✏️ Editar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.delBtn}
                    onPress={() => handleDelete(item)}
                  >
                    <Text style={styles.smallText}>🗑 Eliminar</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        />
      )}

      {/* Pantalla emergente Nuevo / Editar Cliente */}
      <Modal
        visible={showForm && isAdmin}
        animationType="slide"
        transparent
        onRequestClose={() => !saving && resetForm()}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.popupCard}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>
                {editingId ? '✏️ Editar Cliente' : '👤 Nuevo Cliente'}
              </Text>
              <TouchableOpacity disabled={saving} onPress={resetForm}>
                <Text style={styles.popupClose}>Cerrar ✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.popupBody}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.label}>Nombre Completo *</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej: María García"
                placeholderTextColor={JC_COLORS.placeholder}
                value={nombre}
                onChangeText={setNombre}
              />

              <Text style={styles.label}>Teléfono</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej: 3001234567"
                placeholderTextColor={JC_COLORS.placeholder}
                keyboardType="phone-pad"
                value={telefono}
                onChangeText={setTelefono}
              />

              <Text style={styles.label}>Correo Electrónico</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej: maria@correo.com"
                placeholderTextColor={JC_COLORS.placeholder}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <Text style={styles.label}>Dirección</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej: Calle 123 #45-67, Bogotá"
                placeholderTextColor={JC_COLORS.placeholder}
                value={direccion}
                onChangeText={setDireccion}
              />

              <View style={styles.popupFooterRow}>
                <TouchableOpacity
                  style={styles.cancelPopupBtn}
                  disabled={saving}
                  onPress={resetForm}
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
                      {editingId ? 'Guardar Cambios' : 'Registrar Cliente'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: JC_COLORS.bgApp,
  },
  listContent: {
    paddingHorizontal: JC_SPACING.md,
    paddingTop: 6,
    paddingBottom: 24,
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
    fontSize: 18,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
    marginTop: 2,
  },
  statSub: {
    fontSize: 11,
    color: JC_COLORS.textMuted,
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
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
    marginBottom: 8,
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
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: JC_COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: JC_COLORS.white,
    fontWeight: '900',
    fontSize: 13,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: JC_COLORS.primaryDark,
  },
  idSub: {
    fontSize: 11,
    color: JC_COLORS.textMuted,
  },
  infoBox: {
    backgroundColor: JC_COLORS.surfaceSoft,
    padding: 10,
    borderRadius: JC_RADIUS.sm,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    gap: 3,
  },
  meta: {
    fontSize: 12,
    color: JC_COLORS.textPrimary,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  editBtn: {
    backgroundColor: JC_COLORS.primary,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  delBtn: {
    backgroundColor: JC_COLORS.accentRed,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: JC_RADIUS.sm,
  },
  smallText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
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
    maxHeight: '88%',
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
    padding: 11,
    borderRadius: JC_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: JC_COLORS.textSecondary,
    marginBottom: 5,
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
    marginBottom: 10,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: JC_COLORS.success,
    padding: 11,
    borderRadius: JC_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});