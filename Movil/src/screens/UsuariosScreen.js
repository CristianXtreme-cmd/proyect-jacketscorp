import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { getUsers, updateUserStatus, registerAdmin } from '../services/api';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export default function UsuariosScreen({ isAdmin = true, onNavigateTab }) {
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, inactive: 0 });
  const [lastSync, setLastSync] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [showAdminForm, setShowAdminForm] = useState(false);
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  const fetchUsers = useCallback(
    async ({ silent = false, pull = false } = {}) => {
      if (!silent && !pull) setLoading(true);
      if (pull) setRefreshing(true);

      try {
        const params = {};
        if (search.trim()) params.search = search.trim();
        if (statusFilter !== 'all') params.status = statusFilter;

        const data = await getUsers(params);
        const list = Array.isArray(data?.users) ? data.users : [];
        setUsers(list);
        setSummary(
          data?.summary || {
            total: list.length,
            active: list.filter((u) => Boolean(u.is_active)).length,
            inactive: list.filter((u) => !Boolean(u.is_active)).length,
          }
        );
        setLastSync(data?.refreshed_at || new Date().toLocaleString('es-CO'));
      } catch (err) {
        Alert.alert('Error', err?.message || 'No se pudieron cargar los usuarios.');
      } finally {
        if (!silent) setLoading(false);
        if (pull) setRefreshing(false);
      }
    },
    [search, statusFilter]
  );

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchUsers({ silent: true });
    }, ONE_DAY_MS);

    return () => clearInterval(interval);
  }, [fetchUsers]);

  const handleRegisterAdmin = async () => {
    if (!isAdmin) {
      Alert.alert('Acceso restringido', 'Solo un administrador puede registrar administradores.');
      return;
    }

    if (!name.trim() || !email.trim() || !password || !passwordConfirmation) {
      Alert.alert('Campos requeridos', 'Completa todos los campos del nuevo administrador.');
      return;
    }

    if (password !== passwordConfirmation) {
      Alert.alert('Validación', 'Las contraseñas no coinciden.');
      return;
    }

    setCreatingAdmin(true);
    try {
      const res = await registerAdmin({
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirmation,
      });

      Alert.alert('Éxito', res?.message || 'Administrador registrado correctamente.');
      setName('');
      setEmail('');
      setPassword('');
      setPasswordConfirmation('');
      setShowPassword(false);
      setShowPasswordConfirm(false);
      setShowAdminForm(false);
      await fetchUsers();
    } catch (err) {
      Alert.alert('Error', err?.message || 'No se pudo registrar el administrador.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleToggleStatus = async (targetUser) => {
    const nextActive = !Boolean(targetUser.is_active);
    setUpdatingId(targetUser.id);

    try {
      const res = await updateUserStatus(targetUser.id, nextActive);
      const updatedUser = res?.user;

      setUsers((prev) => {
        const nextList = prev.map((u) =>
          u.id === targetUser.id
            ? { ...u, ...(updatedUser || { is_active: nextActive }) }
            : u
        );
        setSummary({
          total: nextList.length,
          active: nextList.filter((u) => Boolean(u.is_active)).length,
          inactive: nextList.filter((u) => !Boolean(u.is_active)).length,
        });
        return nextList;
      });

      Alert.alert(
        'Éxito',
        res?.message || `Usuario ${nextActive ? 'activado' : 'desactivado'}.`
      );
    } catch (err) {
      Alert.alert('Error', err?.message || 'No se pudo actualizar el estado.');
    } finally {
      setUpdatingId(null);
    }
  };

  const renderUserItem = ({ item }) => {
    const isActive = Boolean(item.is_active);
    const isBusy = updatingId === item.id;

    return (
      <View style={styles.userCard}>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.name}</Text>
          <Text style={styles.userEmail}>{item.email}</Text>
          <Text style={styles.userMeta}>
            ID: {item.id} · Rol: {String(item.role || 'user').toUpperCase()}
          </Text>
        </View>

        <View style={styles.userActions}>
          <Text
            style={[
              styles.statusText,
              isActive ? styles.activeText : styles.inactiveText,
            ]}
          >
            {isActive ? 'Activo' : 'Inactivo'}
          </Text>

          <TouchableOpacity
            style={[
              styles.actionBtn,
              isActive ? styles.deactivateBtn : styles.activateBtn,
              isBusy && styles.disabledBtn,
            ]}
            disabled={isBusy}
            onPress={() => handleToggleStatus(item)}
          >
            <Text style={styles.actionBtnText}>
              {isBusy ? '...' : isActive ? 'Desactivar' : 'Activar'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Gestión de Usuarios</Text>
        <Text style={styles.headerSub}>
          Actualización diaria · Última: {lastSync || '—'}
        </Text>
        <View style={styles.headerBtns}>
          {isAdmin && (
            <TouchableOpacity
              style={styles.newAdminBtn}
              onPress={() => setShowAdminForm((prev) => !prev)}
            >
              <Text style={styles.newAdminBtnText}>
                {showAdminForm ? 'Cerrar Form' : '+ Nuevo Admin'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => fetchUsers()}
            disabled={loading}
          >
            <Text style={styles.refreshBtnText}>Actualizar</Text>
          </TouchableOpacity>

          {typeof onNavigateTab === 'function' && (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => onNavigateTab('dashboard')}
            >
              <Text style={styles.backBtnText}>Volver al Panel</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isAdmin && showAdminForm && (
        <View style={styles.adminFormCard}>
          <Text style={styles.formTitle}>Registrar Nuevo Administrador</Text>
          <TextInput
            style={styles.formInput}
            placeholder="Nombre completo"
            placeholderTextColor="#64748B"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.formInput}
            placeholder="Correo electrónico"
            placeholderTextColor="#64748B"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />

          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Contraseña (mín. 8 caracteres)"
              placeholderTextColor="#64748B"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowPassword((prev) => !prev)}
            >
              <Text style={styles.eyeBtnText}>{showPassword ? 'Ocultar' : 'Ver'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.passwordRow}>
            <TextInput
              style={styles.passwordInput}
              placeholder="Confirmar contraseña"
              placeholderTextColor="#64748B"
              secureTextEntry={!showPasswordConfirm}
              value={passwordConfirmation}
              onChangeText={setPasswordConfirmation}
            />
            <TouchableOpacity
              style={styles.eyeBtn}
              onPress={() => setShowPasswordConfirm((prev) => !prev)}
            >
              <Text style={styles.eyeBtnText}>
                {showPasswordConfirm ? 'Ocultar' : 'Ver'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.saveAdminBtn, creatingAdmin && styles.disabledBtn]}
            disabled={creatingAdmin}
            onPress={handleRegisterAdmin}
          >
            {creatingAdmin ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveAdminBtnText}>Guardar Administrador</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>TOTAL</Text>
          <Text style={styles.summaryValue}>{summary.total}</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>ACTIVOS</Text>
          <Text style={[styles.summaryValue, styles.activeText]}>
            {summary.active}
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>INACTIVOS</Text>
          <Text style={[styles.summaryValue, styles.inactiveText]}>
            {summary.inactive}
          </Text>
        </View>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Buscar por nombre o correo..."
        placeholderTextColor="#64748B"
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => fetchUsers()}
      />

      <View style={styles.filterRow}>
        {[
          { key: 'all', label: 'Todos' },
          { key: 'active', label: 'Activos' },
          { key: 'inactive', label: 'Inactivos' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[
              styles.filterChip,
              statusFilter === f.key && styles.filterChipActive,
            ]}
            onPress={() => setStatusFilter(f.key)}
          >
            <Text
              style={[
                styles.filterChipText,
                statusFilter === f.key && styles.filterChipTextActive,
              ]}
            >
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1E3A8A" style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderUserItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchUsers({ pull: true })}
            />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No se encontraron usuarios.</Text>
          }
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 14 },
  header: {
    backgroundColor: '#0F294A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderBottomWidth: 3,
    borderBottomColor: '#DC2626',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  headerSub: { color: '#DBEAFE', fontSize: 12, marginTop: 4 },
  headerBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  newAdminBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  newAdminBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  refreshBtnText: { color: '#1E3A8A', fontWeight: '800', fontSize: 12 },
  backBtn: {
    borderWidth: 1,
    borderColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 6,
  },
  backBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  adminFormCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#DC2626',
    elevation: 1,
  },
  formTitle: { fontSize: 14, fontWeight: '800', color: '#0F294A', marginBottom: 10 },
  formInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 8,
    color: '#0F172A',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    marginBottom: 8,
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#0F172A',
  },
  eyeBtn: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  eyeBtnText: { color: '#1E3A8A', fontSize: 12, fontWeight: '700' },
  saveAdminBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  saveAdminBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  summaryLabel: { fontSize: 10, color: '#64748B', fontWeight: '800' },
  summaryValue: { fontSize: 20, fontWeight: '800', color: '#1E3A8A', marginTop: 2 },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    color: '#0F172A',
  },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filterChipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  filterChipTextActive: { color: '#FFFFFF' },
  userCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  userInfo: { flex: 1, paddingRight: 10 },
  userName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  userEmail: { fontSize: 13, color: '#475569', marginTop: 2 },
  userMeta: { fontSize: 11, color: '#64748B', marginTop: 4, fontWeight: '600' },
  userActions: { alignItems: 'flex-end', gap: 6 },
  statusText: { fontSize: 12, fontWeight: '800' },
  activeText: { color: '#15803D' },
  inactiveText: { color: '#DC2626' },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6 },
  activateBtn: { backgroundColor: '#1E3A8A' },
  deactivateBtn: { backgroundColor: '#DC2626' },
  disabledBtn: { opacity: 0.6 },
  actionBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  emptyText: { textAlign: 'center', color: '#64748B', marginTop: 24 },
});