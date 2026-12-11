import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { getPedidos } from '../services/api';

export default function DashboardUserScreen({ user, onGoTab }) {
  const [misPedidos, setMisPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMisPedidos = useCallback(async () => {
    try {
      const res = await getPedidos();
      const raw = Array.isArray(res) ? res : res?.data || [];
      const propios = raw.filter((p) => {
        if (user?.id != null && p?.user_id != null) {
          return Number(p.user_id) === Number(user.id);
        }
        if (user?.email && p?.email_cliente) {
          return String(p.email_cliente).toLowerCase() === String(user.email).toLowerCase();
        }
        return false;
      });
      setMisPedidos(propios);
    } catch (_) {
      setMisPedidos([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    loadMisPedidos();
  }, [loadMisPedidos]);

  const activos = misPedidos.filter(
    (p) => p.estado === 'Pendiente' || p.estado === 'En proceso'
  ).length;
  const entregados = misPedidos.filter((p) => p.estado === 'Entregado').length;

  return (
    <FlatList
      data={misPedidos.slice(0, 5)}
      keyExtractor={(item, idx) => String(item.id ?? idx)}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadMisPedidos();
          }}
        />
      }
      ListHeaderComponent={
        <View>
          <View style={styles.welcomeBox}>
            <Text style={styles.greeting}>¡Hola, {user?.name || 'Cliente'}!</Text>
            <Text style={styles.sub}>Tu cuenta personal en JacketsCorp</Text>
            <View style={styles.quickRow}>
              <TouchableOpacity style={styles.primaryBtn} onPress={() => onGoTab('products')}>
                <Text style={styles.btnText}>Ver Chaquetas</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => onGoTab('pedidos')}>
                <Text style={styles.secondaryText}>Nuevo Pedido</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Mis Pedidos Realizados</Text>
            <Text style={styles.summaryNum}>{loading ? '...' : misPedidos.length}</Text>
            <Text style={styles.summaryMeta}>
              {activos} activos · {entregados} entregados
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Mis Pedidos Recientes</Text>
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator size="large" color="#1E3A8A" style={{ marginTop: 20 }} />
        ) : (
          <Text style={styles.empty}>Aún no tienes pedidos registrados en tu cuenta.</Text>
        )
      }
      renderItem={({ item }) => (
        <View style={styles.itemCard}>
          <Text style={styles.itemTitle}>
            {item.codigo_registro || `#${item.id}`} · {item.nombre_producto}
          </Text>
          <Text style={styles.itemMeta}>
            Talla: {item.talla || '—'} · Cant: {item.cantidad || 1} · Estado:{' '}
            {item.estado || 'Pendiente'}
          </Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 24,
    backgroundColor: '#F8FAFC',
  },
  welcomeBox: {
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#1E3A8A',
    marginBottom: 10,
    elevation: 1,
  },
  greeting: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  sub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  primaryBtn: {
    backgroundColor: '#1E3A8A',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  secondaryBtn: {
    backgroundColor: '#EFF6FF',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  secondaryText: {
    color: '#1E3A8A',
    fontWeight: '700',
    fontSize: 12,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginBottom: 12,
    elevation: 1,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  summaryNum: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E3A8A',
    marginVertical: 2,
  },
  summaryMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  empty: {
    textAlign: 'center',
    color: '#64748B',
    marginTop: 18,
    fontSize: 13,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
});