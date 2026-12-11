import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { getPedidos, updatePedidoEstado } from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const formatHoraActual = () => {
  try {
    return new Date().toLocaleTimeString('es-CO', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
};

export default function VerificarPedidoScreen({ isAdmin = false }) {
  // Estados exclusivos de la consulta actual
  const [codigo, setCodigo] = useState('');
  const [pedidoEncontrado, setPedidoEncontrado] = useState(null);
  const [errorConsulta, setErrorConsulta] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  // Estado exclusivo del historial de verificaciones
  const [historial, setHistorial] = useState([]);

  // Limpia SOLO los campos y resultados de la consulta
  const handleLimpiarConsulta = () => {
    setCodigo('');
    setPedidoEncontrado(null);
    setErrorConsulta('');
  };

  // Limpia SOLO el historial de verificaciones
  const ejecutarLimpiarHistorial = () => {
    setHistorial([]);
  };

  const handleLimpiarHistorial = () => {
    if (historial.length === 0) return;
    Alert.alert(
      'Limpiar verificaciones',
      '¿Deseas borrar todo el historial de verificaciones?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Limpiar verificaciones',
          style: 'destructive',
          onPress: ejecutarLimpiarHistorial,
        },
      ]
    );
  };

  const registrarEnHistorial = useCallback((pedidoObj) => {
    const code = String(
      pedidoObj?.codigo_registro || pedidoObj?.codigo || ''
    ).trim();
    const cliente =
      pedidoObj?.nombre_cliente || pedidoObj?.cliente || 'Cliente';
    const producto =
      pedidoObj?.nombre_producto || pedidoObj?.producto || 'Prenda';
    const cantidad = Number(pedidoObj?.cantidad || 1);
    const estado = pedidoObj?.estado || 'Pendiente';

    const nuevaEntrada = {
      uid: `${code}-${Date.now()}`,
      codigo: code,
      cliente,
      producto,
      cantidad,
      estado,
      hora: formatHoraActual(),
    };

    setHistorial((prev) => [
      nuevaEntrada,
      ...prev.filter((item) => item.codigo !== code).slice(0, 14),
    ]);
  }, []);

  const handleVerificar = async () => {
    const limpio = String(codigo || '').trim().toUpperCase();
    if (!limpio) {
      setErrorConsulta('Ingresa un código de registro para verificar.');
      setPedidoEncontrado(null);
      return;
    }

    setBuscando(true);
    setErrorConsulta('');
    try {
      const res = await getPedidos();
      const lista = Array.isArray(res) ? res : res?.data || [];
      const match = lista.find((p) => {
        const codP = String(p?.codigo_registro || p?.codigo || '')
          .trim()
          .toUpperCase();
        return codP === limpio;
      });

      if (!match) {
        setPedidoEncontrado(null);
        setErrorConsulta(`No se encontró ningún pedido con el código "${limpio}".`);
        return;
      }

      setPedidoEncontrado(match);
      registrarEnHistorial(match);
    } catch (err) {
      setErrorConsulta(err?.message || 'Error al consultar el pedido.');
    } finally {
      setBuscando(false);
    }
  };

  const handleMarcarEntregado = async () => {
    if (!pedidoEncontrado || !isAdmin) return;
    const pid = pedidoEncontrado.id ?? pedidoEncontrado.id_pedido;
    if (!pid) return;

    setConfirmando(true);
    try {
      await updatePedidoEstado(pid, 'Entregado y Confirmado');
      const actualizado = {
        ...pedidoEncontrado,
        estado: 'Entregado y Confirmado',
      };
      setPedidoEncontrado(actualizado);
      registrarEnHistorial(actualizado);
    } catch (err) {
      Alert.alert('Error', err?.message || 'No se pudo actualizar el estado.');
    } finally {
      setConfirmando(false);
    }
  };

  const estadoActual = pedidoEncontrado?.estado || 'Pendiente';
  const yaEntregado = String(estadoActual).toLowerCase().includes('entreg');

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Tarjeta de consulta */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Consultar Código de Pedido</Text>
          <TouchableOpacity
            style={styles.clearBtn}
            onPress={handleLimpiarConsulta}
            activeOpacity={0.8}
          >
            <Text style={styles.clearBtnText}>Limpiar</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Código de registro</Text>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            placeholder="Ej. JC-2026-T6QLN"
            placeholderTextColor={JC_COLORS.placeholder}
            autoCapitalize="characters"
            value={codigo}
            onChangeText={setCodigo}
          />
          <TouchableOpacity
            style={styles.verifyBtn}
            onPress={handleVerificar}
            disabled={buscando}
            activeOpacity={0.85}
          >
            {buscando ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.verifyBtnText}>Verificar</Text>
            )}
          </TouchableOpacity>
        </View>

        {Boolean(errorConsulta) && (
          <Text style={styles.errorText}>{errorConsulta}</Text>
        )}

        {pedidoEncontrado && (
          <View style={styles.resultBox}>
            <View style={styles.badgesRow}>
              <View style={styles.codePill}>
                <Text style={styles.codePillText}>
                  {pedidoEncontrado.codigo_registro || pedidoEncontrado.codigo}
                </Text>
              </View>
              <View
                style={[
                  styles.statusPill,
                  yaEntregado ? styles.statusDelivered : styles.statusPending,
                ]}
              >
                <Text
                  style={[
                    styles.statusPillText,
                    yaEntregado ? styles.statusDeliveredText : styles.statusPendingText,
                  ]}
                >
                  {estadoActual}
                </Text>
              </View>
            </View>

            <Text style={styles.clientName}>
              {pedidoEncontrado.nombre_cliente || pedidoEncontrado.cliente || 'Cliente'}
            </Text>

            <View style={styles.detailCard}>
              <Text style={styles.detailLabel}>Producto</Text>
              <Text style={styles.detailVal}>
                {pedidoEncontrado.nombre_producto || pedidoEncontrado.producto || '—'}
              </Text>

              <Text style={styles.detailLabel}>Cantidad / Talla</Text>
              <Text style={styles.detailVal}>
                {pedidoEncontrado.cantidad || 1} und · {pedidoEncontrado.talla || '—'}
              </Text>

              <Text style={styles.detailLabel}>Teléfono</Text>
              <Text style={styles.detailVal}>{pedidoEncontrado.telefono || '—'}</Text>

              <Text style={styles.detailLabel}>Dirección</Text>
              <Text style={styles.detailVal}>{pedidoEncontrado.direccion || '—'}</Text>
            </View>

            {yaEntregado ? (
              <View style={styles.infoNote}>
                <Text style={styles.infoNoteText}>
                  Este pedido ya fue marcado como {estadoActual}.
                </Text>
              </View>
            ) : (
              isAdmin && (
                <TouchableOpacity
                  style={styles.confirmBtn}
                  onPress={handleMarcarEntregado}
                  disabled={confirmando}
                >
                  <Text style={styles.verifyBtnText}>
                    {confirmando ? 'Confirmando...' : 'Marcar como Entregado'}
                  </Text>
                </TouchableOpacity>
              )
            )}
          </View>
        )}
      </View>

      {/* Sección independiente de Historial de Verificaciones */}
      <View style={styles.historySection}>
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Historial de Verificaciones</Text>
          <TouchableOpacity
            onPress={handleLimpiarHistorial}
            disabled={historial.length === 0}
            activeOpacity={0.75}
          >
            <Text
              style={[
                styles.clearHistoryText,
                historial.length === 0 && styles.clearHistoryDisabled,
              ]}
            >
              Limpiar verificaciones
            </Text>
          </TouchableOpacity>
        </View>

        {historial.length === 0 ? (
          <View style={styles.historyEmptyCard}>
            <Text style={styles.emptyText}>
              Aún no hay verificaciones registradas en esta sesión.
            </Text>
          </View>
        ) : (
          historial.map((item) => {
            const itemEntregado = String(item.estado)
              .toLowerCase()
              .includes('entreg');
            return (
              <View key={item.uid} style={styles.historyCard}>
                <View style={styles.historyTopRow}>
                  <Text style={styles.historyCode}>{item.codigo}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      itemEntregado ? styles.statusDelivered : styles.statusPending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusPillText,
                        itemEntregado
                          ? styles.statusDeliveredText
                          : styles.statusPendingText,
                      ]}
                    >
                      {item.estado}
                    </Text>
                  </View>
                </View>
                <Text style={styles.historyClient}>{item.cliente}</Text>
                <Text style={styles.historySub}>
                  {item.producto} ({item.cantidad})
                  {item.hora ? ` · ${item.hora}` : ''}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: JC_COLORS.bgApp,
  },
  content: {
    paddingHorizontal: JC_SPACING.md,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.md,
    padding: 14,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    borderLeftWidth: 4,
    borderLeftColor: JC_COLORS.primaryDark,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: JC_RADIUS.sm,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    backgroundColor: JC_COLORS.white,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
    marginBottom: 6,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    backgroundColor: JC_COLORS.white,
    borderWidth: 1,
    borderColor: JC_COLORS.border,
    borderRadius: JC_RADIUS.sm + 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
  },
  verifyBtn: {
    backgroundColor: JC_COLORS.primaryDark,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: JC_RADIUS.sm + 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifyBtnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 13,
  },
  errorText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.accentRed,
  },
  resultBox: {
    marginTop: 14,
  },
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  codePill: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: JC_RADIUS.sm,
  },
  codePillText: {
    fontSize: 12,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: JC_RADIUS.pill,
  },
  statusDelivered: {
    backgroundColor: '#DCFCE7',
  },
  statusDeliveredText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '800',
  },
  statusPending: {
    backgroundColor: JC_COLORS.warningBg,
  },
  statusPendingText: {
    color: JC_COLORS.warning,
    fontSize: 11,
    fontWeight: '800',
  },
  clientName: {
    fontSize: 16,
    fontWeight: '900',
    color: JC_COLORS.textPrimary,
    marginBottom: 10,
  },
  detailCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: JC_RADIUS.sm + 2,
    padding: 12,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    gap: 3,
  },
  detailLabel: {
    fontSize: 11,
    color: JC_COLORS.textMuted,
    marginTop: 4,
  },
  detailVal: {
    fontSize: 14,
    fontWeight: '800',
    color: JC_COLORS.primaryDark,
  },
  infoNote: {
    marginTop: 10,
    backgroundColor: '#F1F5F9',
    padding: 12,
    borderRadius: JC_RADIUS.sm + 2,
  },
  infoNoteText: {
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  confirmBtn: {
    marginTop: 10,
    backgroundColor: JC_COLORS.success,
    paddingVertical: 11,
    borderRadius: JC_RADIUS.sm + 2,
    alignItems: 'center',
  },
  historySection: {
    marginTop: 18,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  historyTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
  },
  clearHistoryText: {
    fontSize: 12,
    fontWeight: '800',
    color: JC_COLORS.accentRed,
  },
  clearHistoryDisabled: {
    opacity: 0.45,
  },
  historyEmptyCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.md,
    padding: 14,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
  },
  emptyText: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    textAlign: 'center',
  },
  historyCard: {
    backgroundColor: JC_COLORS.white,
    borderRadius: JC_RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    marginBottom: 8,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyCode: {
    fontSize: 13,
    fontWeight: '900',
    color: JC_COLORS.primaryDark,
  },
  historyClient: {
    fontSize: 14,
    fontWeight: '800',
    color: JC_COLORS.textPrimary,
    marginTop: 3,
  },
  historySub: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    marginTop: 2,
  },
});