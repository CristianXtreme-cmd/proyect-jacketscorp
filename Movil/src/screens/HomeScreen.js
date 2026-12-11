import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMe, logoutRequest } from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';
import PrincipalScreen from './PrincipalScreen';
import DashboardAdminScreen from './DashboardAdminScreen';
import DashboardUserScreen from './DashboardUserScreen';
import DashboardReportesScreen from './DashboardReportesScreen';
import ProductsScreen from './ProductsScreen';
import InventariosScreen from './InventariosScreen';
import PedidosScreen from './PedidosScreen';
import VerificarPedidoScreen from './VerificarPedidoScreen';
import CitasScreen from './CitasScreen';
import DevolucionesScreen from './DevolucionesScreen';
import VentasScreen from './VentasScreen';
import ClientesScreen from './ClientesScreen';
import UsuariosScreen from './UsuariosScreen';

export default function HomeScreen({ onLogout }) {
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [moduleTab, setModuleTab] = useState('principal');

  const clearLocalSession = useCallback(async () => {
    try {
      await AsyncStorage.multiRemove(['token', 'user']);
    } catch (_) {
      try {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
      } catch (__) {}
    }
    setUser(null);
    if (typeof onLogout === 'function') {
      onLogout();
    }
  }, [onLogout]);

  useEffect(() => {
    let active = true;

    const initSession = async () => {
      try {
        const cached = await AsyncStorage.getItem('user');
        if (cached && active) {
          try {
            setUser(JSON.parse(cached));
          } catch (_) {
            await AsyncStorage.removeItem('user');
          }
        }

        const token = await AsyncStorage.getItem('token');
        if (!token || token === 'null' || token === 'undefined') {
          if (active) setLoadingUser(false);
          return;
        }

        const fresh = await getMe();
        const freshUser = fresh?.user || fresh?.data || fresh;
        if (freshUser && active) {
          setUser(freshUser);
        }
      } catch (err) {
        const msg = String(err?.message || '').toLowerCase();
        if (msg.includes('unauthorized') || msg.includes('401')) {
          if (active) {
            await clearLocalSession();
          }
        }
      } finally {
        if (active) setLoadingUser(false);
      }
    };

    initSession().catch(() => {
      if (active) setLoadingUser(false);
    });

    return () => {
      active = false;
    };
  }, [clearLocalSession]);

  const isAdmin = String(user?.role || '').toLowerCase().trim() === 'admin';

  const adminTabs = [
    { key: 'principal', label: 'Inicio' },
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'reportes', label: 'Reportes' },
    { key: 'products', label: 'Productos' },
    { key: 'inventarios', label: 'Inventario' },
    { key: 'pedidos', label: 'Pedidos' },
    { key: 'verificar', label: 'Verificar Pedido' },
    { key: 'citas', label: 'Citas' },
    { key: 'devoluciones', label: 'Devoluciones' },
    { key: 'ventas', label: 'Ventas' },
    { key: 'clientes', label: 'Clientes' },
    { key: 'usuarios', label: 'Usuarios' },
  ];

  const userTabs = [
    { key: 'principal', label: 'Inicio' },
    { key: 'dashboard', label: 'Mi Dashboard' },
    { key: 'products', label: 'Catálogo' },
    { key: 'pedidos', label: 'Mis Pedidos' },
    { key: 'citas', label: 'Mis Citas' },
    { key: 'devoluciones', label: 'Devoluciones' },
  ];

  const tabs = isAdmin ? adminTabs : userTabs;
  const activeTab = tabs.some((t) => t.key === moduleTab) ? moduleTab : 'principal';

  const handleLogout = async () => {
    try {
      await logoutRequest();
    } catch (_) {
    } finally {
      await clearLocalSession();
    }
  };

  if (loadingUser && !user) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={JC_COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.navbar}>
        <View style={styles.brandBlock}>
          <Text style={styles.brandTitle}>
            JACKETS<Text style={styles.brandRed}>CORP</Text>
          </Text>
          <View style={styles.userRow}>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.name || 'Usuario'}
            </Text>
            <View style={[styles.rolePill, isAdmin ? styles.roleAdmin : styles.roleUser]}>
              <Text style={styles.rolePillText}>{isAdmin ? 'ADMIN' : 'CLIENTE'}</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Salir</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.navBarWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.navContent}
        >
          {tabs.map((t) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.navBtn, active && styles.navBtnActive]}
                onPress={() => setModuleTab(t.key)}
              >
                <Text style={[styles.navText, active && styles.navTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.body}>
        {activeTab === 'principal' && (
          <PrincipalScreen
            user={user}
            isAdmin={isAdmin}
            onNavigateTab={(tab) => setModuleTab(tab)}
          />
        )}
        {activeTab === 'dashboard' &&
          (isAdmin ? (
            <DashboardAdminScreen onNavigateTab={(tab) => setModuleTab(tab)} />
          ) : (
            <DashboardUserScreen user={user} onGoTab={(tab) => setModuleTab(tab)} />
          ))}
        {activeTab === 'reportes' && isAdmin && <DashboardReportesScreen isAdmin={isAdmin} />}
        {activeTab === 'products' && <ProductsScreen isAdmin={isAdmin} user={user} />}
        {activeTab === 'inventarios' && isAdmin && <InventariosScreen isAdmin={isAdmin} />}
        {activeTab === 'pedidos' && <PedidosScreen isAdmin={isAdmin} user={user} />}
        {activeTab === 'verificar' && isAdmin && <VerificarPedidoScreen isAdmin={isAdmin} />}
        {activeTab === 'citas' && <CitasScreen isAdmin={isAdmin} user={user} />}
        {activeTab === 'devoluciones' && <DevolucionesScreen isAdmin={isAdmin} user={user} />}
        {activeTab === 'ventas' && isAdmin && <VentasScreen isAdmin={isAdmin} />}
        {activeTab === 'clientes' && isAdmin && <ClientesScreen isAdmin={isAdmin} />}
        {activeTab === 'usuarios' && isAdmin && (
          <UsuariosScreen isAdmin={isAdmin} user={user} onNavigateTab={(tab) => setModuleTab(tab)} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: JC_COLORS.bgApp,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: JC_COLORS.bgApp,
  },
  navbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: JC_COLORS.primaryDark,
    paddingTop: 42,
    paddingBottom: 14,
    paddingHorizontal: JC_SPACING.md,
    borderBottomWidth: 3,
    borderBottomColor: JC_COLORS.accentRed,
  },
  brandBlock: {
    flex: 1,
    paddingRight: 10,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: JC_COLORS.white,
    letterSpacing: 1,
  },
  brandRed: {
    color: '#EF4444',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  userName: {
    fontSize: 12,
    color: '#DBEAFE',
    fontWeight: '600',
  },
  rolePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  roleAdmin: {
    backgroundColor: JC_COLORS.accentRed,
  },
  roleUser: {
    backgroundColor: JC_COLORS.primary,
  },
  rolePillText: {
    color: JC_COLORS.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  logoutBtn: {
    backgroundColor: JC_COLORS.accentRed,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm,
  },
  logoutText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  navBarWrapper: {
    backgroundColor: JC_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: JC_COLORS.borderLight,
    paddingVertical: 8,
    marginBottom: 8,
    elevation: 1,
  },
  navContent: {
    paddingHorizontal: JC_SPACING.md,
    gap: 8,
    alignItems: 'center',
  },
  navBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: JC_RADIUS.sm,
    backgroundColor: JC_COLORS.surfaceSoft,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
  },
  navBtnActive: {
    backgroundColor: JC_COLORS.primary,
    borderColor: JC_COLORS.primary,
    borderBottomWidth: 3,
    borderBottomColor: JC_COLORS.accentRed,
  },
  navText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  navTextActive: {
    color: JC_COLORS.white,
    fontWeight: '800',
  },
  body: {
    flex: 1,
    backgroundColor: JC_COLORS.bgApp,
  },
});
