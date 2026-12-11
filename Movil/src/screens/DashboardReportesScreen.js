import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TouchableOpacity,
} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  getAdminDashboardStats,
  getVentas,
  getPedidos,
  getInventarios,
  getProducts,
} from '../services/api';
import { JC_COLORS, JC_RADIUS, JC_SPACING } from '../theme/jacketsCorpTheme';

const formatCOP = (val) =>
  '$' + Number(val || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });

const MESES_ES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const toFileUri = (rawUri) => {
  if (!rawUri) return '';
  const str = String(rawUri).trim();
  if (str.startsWith('file://') || str.startsWith('content://')) return str;
  return `file://${str}`;
};

const exportHtmlAsPdf = async (htmlContent, printedUri, dialogTitle) => {
  const originalUri = toFileUri(printedUri);
  const canShare = await Sharing.isAvailableAsync();

  if (canShare && originalUri) {
    try {
      await Sharing.shareAsync(originalUri, {
        mimeType: 'application/pdf',
        dialogTitle: dialogTitle || 'Descargar Reporte PDF',
        UTI: 'com.adobe.pdf',
      });
      return;
    } catch {
      // Fallback al diálogo de impresión / Guardar como PDF del sistema
    }
  }

  await Print.printAsync({ html: htmlContent });
};

export default function DashboardReportesScreen({ isAdmin = true }) {
  const [report, setReport] = useState(null);
  const [ventas, setVentas] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const loadReport = useCallback(async () => {
    try {
      const [statsRes, ventasRes, pedidosRes, invRes, prodRes] = await Promise.all([
        getAdminDashboardStats().catch(() => ({})),
        getVentas().catch(() => []),
        getPedidos().catch(() => []),
        getInventarios().catch(() => []),
        getProducts().catch(() => []),
      ]);
      setReport(statsRes?.data || statsRes || {});
      setVentas(Array.isArray(ventasRes) ? ventasRes : ventasRes?.data || []);
      setPedidos(Array.isArray(pedidosRes) ? pedidosRes : pedidosRes?.data || []);
      setInventarios(Array.isArray(invRes) ? invRes : invRes?.data || []);
      setProducts(Array.isArray(prodRes) ? prodRes : prodRes?.data || []);
    } catch (err) {
      Alert.alert('Error al cargar reportes', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const kpis = useMemo(() => {
    const ingresosTotales =
      report?.total_ingresos ??
      ventas.reduce(
        (acc, v) => acc + Number(v.total || v.precio_total || v.subtotal || 0),
        0
      );
    const ventasCount = report?.total_ventas_count ?? ventas.length;
    const alertasCriticas =
      report?.stock_critico_count ??
      inventarios.filter((i) => {
        const cant = Number(i.cantidad ?? i.stock ?? 0);
        const min = Number(i.stock_minimo ?? 5);
        return cant <= min;
      }).length;

    return { ingresosTotales, ventasCount, alertasCriticas };
  }, [report, ventas, inventarios]);

  const ventasPorMes = useMemo(() => {
    if (Array.isArray(report?.ventas_por_mes) && report.ventas_por_mes.length > 0) {
      return report.ventas_por_mes.map((m) => ({
        mes: m.mes || m.label || 'Mes',
        total: Number(m.total || m.ingresos || 0),
        cantidad: Number(m.cantidad ?? m.ventas ?? 0),
      }));
    }
    const map = {};
    ventas.forEach((v) => {
      const rawDate = String(v.fecha || v.created_at || '');
      const monthIdx =
        rawDate.length >= 7 ? Number(rawDate.slice(5, 7)) - 1 : new Date().getMonth();
      const label = MESES_ES[monthIdx] || 'Mes';
      if (!map[label]) map[label] = { mes: label, total: 0, cantidad: 0 };
      map[label].total += Number(v.total || v.precio_total || v.subtotal || 0);
      map[label].cantidad += 1;
    });
    return Object.values(map);
  }, [report, ventas]);

  const topProductos = useMemo(() => {
    if (Array.isArray(report?.top_productos) && report.top_productos.length > 0) {
      return report.top_productos;
    }
    const grouped = {};
    ventas.forEach((v) => {
      const name = v.nombre_producto || v.producto || `Producto #${v.id_producto || '1'}`;
      const qty = Number(v.cantidad || 1);
      const total = Number(v.total || v.precio_total || v.subtotal || 0);
      if (!grouped[name]) {
        grouped[name] = { nombre: name, total_vendido: 0, ingresos_generados: 0 };
      }
      grouped[name].total_vendido += qty;
      grouped[name].ingresos_generados += total;
    });
    return Object.values(grouped)
      .sort((a, b) => b.total_vendido - a.total_vendido)
      .slice(0, 5);
  }, [report, ventas]);

  const stockItems = useMemo(() => {
    if (inventarios.length > 0) {
      return inventarios.map((inv, idx) => {
        const cant = Number(inv.cantidad ?? inv.stock ?? 0);
        const min = Number(inv.stock_minimo ?? 5);
        const estado =
          cant === 0 ? 'Agotado' : cant <= min ? 'Stock Bajo' : 'Disponible';
        return {
          id: inv.id ?? idx,
          nombre: inv.nombre || `Ítem #${idx + 1}`,
          cantidad: cant,
          minimo: min,
          estado,
        };
      });
    }
    return products.map((p, idx) => {
      const cant = Number(p.stock ?? p.cantidad ?? 0);
      const min = Number(p.stock_minimo ?? 5);
      const estado =
        cant === 0 ? 'Agotado' : cant <= min ? 'Stock Bajo' : 'Disponible';
      return {
        id: p.id ?? idx,
        nombre: p.nombre || `Producto #${idx + 1}`,
        cantidad: cant,
        minimo: min,
        estado,
      };
    });
  }, [inventarios, products]);

  const pedidosPorMes = useMemo(() => {
    if (Array.isArray(report?.pedidos_por_mes) && report.pedidos_por_mes.length > 0) {
      return report.pedidos_por_mes;
    }
    const map = {};
    pedidos.forEach((p) => {
      const rawDate = String(p.fecha || p.created_at || '');
      if (rawDate.length >= 7) {
        const monthIdx = Number(rawDate.slice(5, 7)) - 1;
        const label = MESES_ES[monthIdx] || 'Mes';
        map[label] = (map[label] || 0) + 1;
      }
    });
    return Object.entries(map).map(([mes, total]) => ({ mes, total }));
  }, [report, pedidos]);

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const now = new Date();
      const fechaEmitido = `${now.toLocaleDateString('es-CO')}, ${now.toLocaleTimeString('es-CO')}`;

      const ventasMesRowsHtml = ventasPorMes
        .map(
          (m) => `
          <tr>
            <td>${m.mes}</td>
            <td>${formatCOP(m.total)}</td>
            <td>${m.cantidad || kpis.ventasCount}</td>
          </tr>`
        )
        .join('');

      const topRowsHtml = topProductos
        .map(
          (p) => `
          <tr>
            <td>${p.nombre}</td>
            <td>${p.total_vendido || 0}</td>
            <td>${formatCOP(p.ingresos_generados || 0)}</td>
          </tr>`
        )
        .join('');

      const invRowsHtml = stockItems
        .map(
          (s) => `
          <tr>
            <td>${s.nombre}</td>
            <td>${s.cantidad}</td>
            <td>${s.minimo}</td>
            <td>${s.estado}</td>
          </tr>`
        )
        .join('');

      const htmlContent = `
        <html>
          <head>
            <meta charset="utf-8" />
            <style>
              body { font-family: Helvetica, Arial, sans-serif; color: #0F172A; padding: 22px; background: #FFFFFF; }
              .top-header { border-bottom: 2px solid #0F294A; padding-bottom: 10px; margin-bottom: 16px; }
              .top-header h1 { margin: 0; font-size: 18px; color: #0F294A; }
              .top-header p { margin: 4px 0 0; font-size: 11px; color: #64748B; }
              h2 { font-size: 13px; color: #0F294A; margin: 16px 0 6px; }
              table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 12px; }
              th { background: #F1F5F9; color: #0F294A; text-align: left; padding: 7px 8px; border-bottom: 1px solid #CBD5E1; }
              td { padding: 7px 8px; border-bottom: 1px solid #E2E8F0; }
              .footer { margin-top: 20px; font-size: 10px; color: #64748B; text-align: center; }
            </style>
          </head>
          <body>
            <div class="top-header">
              <h1>REPORTE EJECUTIVO JACKETSCORP</h1>
              <p>Datos reales de BD | Emitido: ${fechaEmitido}</p>
            </div>

            <h2>1. Indicadores Generales</h2>
            <table>
              <thead>
                <tr><th>Métrica</th><th>Valor en Base de Datos</th></tr>
              </thead>
              <tbody>
                <tr><td>Ingresos Totales</td><td>${formatCOP(kpis.ingresosTotales)}</td></tr>
                <tr><td>Ventas Registradas</td><td>${kpis.ventasCount}</td></tr>
                <tr><td>Ítems en Stock Crítico / Agotado</td><td>${kpis.alertasCriticas}</td></tr>
                <tr><td>Referencias en Inventario</td><td>${stockItems.length}</td></tr>
              </tbody>
            </table>

            <h2>2. Ventas por Mes (Registradas)</h2>
            <table>
              <thead>
                <tr><th>Mes</th><th>Ingresos ($)</th><th>Ventas</th></tr>
              </thead>
              <tbody>
                ${ventasMesRowsHtml || '<tr><td colspan="3">Sin ventas mensuales registradas</td></tr>'}
              </tbody>
            </table>

            <h2>3. Productos Más Vendidos</h2>
            <table>
              <thead>
                <tr><th>Producto</th><th>Unidades Vendidas</th><th>Subtotal ($)</th></tr>
              </thead>
              <tbody>
                ${topRowsHtml || '<tr><td colspan="3">Sin ventas detalladas registradas aún</td></tr>'}
              </tbody>
            </table>

            <h2>4. Inventario Actual</h2>
            <table>
              <thead>
                <tr><th>Producto / Ítem</th><th>Stock</th><th>Stock Mínimo</th><th>Estado</th></tr>
              </thead>
              <tbody>
                ${invRowsHtml || '<tr><td colspan="4">Sin registros de inventario</td></tr>'}
              </tbody>
            </table>

            <div class="footer">JacketsCorp - Reporte de Base de Datos © 2026</div>
          </body>
        </html>
      `;

      const printed = await Print.printToFileAsync({ html: htmlContent }).catch(() => null);
      await exportHtmlAsPdf(
        htmlContent,
        printed?.uri,
        'Reporte de Base de Datos - JacketsCorp'
      );
    } catch (err) {
      Alert.alert('Error al generar PDF', err?.message || 'No se pudo exportar el PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>Esta sección es exclusiva para administradores.</Text>
      </View>
    );
  }

  if (loading && !report) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={JC_COLORS.primary} />
      </View>
    );
  }

  const maxMes = Math.max(1, ...ventasPorMes.map((m) => m.total));
  const maxTopQty = Math.max(1, ...topProductos.map((p) => Number(p.total_vendido || 0)));
  const maxStock = Math.max(1, ...stockItems.map((s) => Number(s.cantidad || 0)));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadReport();
          }}
        />
      }
    >
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Panel de Analíticas y Gráficas</Text>
        <Text style={styles.sub}>
          Datos en tiempo real desde MySQL (ventas, detalle_ventas e inventarios)
        </Text>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.grayBtn}
            onPress={() => {
              setRefreshing(true);
              loadReport();
            }}
          >
            <Text style={styles.btnText}>Actualizar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.pdfBtn}
            onPress={handleDownloadPdf}
            disabled={exportingPdf}
          >
            <Text style={styles.btnText}>
              {exportingPdf ? 'Generando PDF...' : '📄 Descargar Reporte PDF'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, { borderLeftColor: '#EAB308' }]}>
          <Text style={styles.kpiLabel}>INGRESOS TOTALES</Text>
          <Text style={styles.kpiVal}>{formatCOP(kpis.ingresosTotales)}</Text>
        </View>
        <View style={[styles.kpiCard, { borderLeftColor: '#0F294A' }]}>
          <Text style={styles.kpiLabel}>VENTAS REGISTRADAS</Text>
          <Text style={styles.kpiVal}>{kpis.ventasCount}</Text>
          <Text style={styles.kpiSub}>filas en ventas</Text>
        </View>
        <View style={[styles.kpiCard, { borderLeftColor: '#DC2626' }]}>
          <Text style={styles.kpiLabel}>ALERTAS DE STOCK</Text>
          <Text style={styles.kpiVal}>{kpis.alertasCriticas}</Text>
          <Text style={styles.kpiSub}>críticos</Text>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>📈 Ventas por Mes (Datos Reales)</Text>
        {ventasPorMes.length === 0 ? (
          <Text style={styles.muted}>No hay ventas mensuales registradas.</Text>
        ) : (
          <View style={styles.verticalChartRow}>
            {ventasPorMes.map((m, idx) => {
              const heightPct = Math.max(12, Math.round((m.total / maxMes) * 100));
              return (
                <View key={idx} style={styles.vCol}>
                  <Text style={styles.vTopVal}>{formatCOP(m.total)}</Text>
                  <View style={styles.vTrack}>
                    <View
                      style={[
                        styles.vFill,
                        { height: `${heightPct}%`, backgroundColor: '#D4AF37' },
                      ]}
                    />
                  </View>
                  <Text style={styles.vLabel}>{m.mes}</Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>🏆 Productos Más Vendidos</Text>
        {topProductos.length === 0 ? (
          <Text style={styles.muted}>No hay unidades vendidas registradas.</Text>
        ) : (
          <View style={styles.verticalChartRow}>
            {topProductos.map((p, idx) => {
              const qty = Number(p.total_vendido || 0);
              const heightPct = Math.max(12, Math.round((qty / maxTopQty) * 100));
              return (
                <View key={idx} style={styles.vCol}>
                  <Text style={styles.vTopVal}>{qty} und</Text>
                  <View style={styles.vTrack}>
                    <View
                      style={[
                        styles.vFill,
                        { height: `${heightPct}%`, backgroundColor: '#002D62' },
                      ]}
                    />
                  </View>
                  <Text style={styles.vLabel} numberOfLines={2}>
                    {p.nombre}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>📦 Stock por Ítem en Inventario</Text>
        {stockItems.length === 0 ? (
          <Text style={styles.muted}>Sin ítems en inventario.</Text>
        ) : (
          <View style={styles.verticalChartRow}>
            {stockItems.slice(0, 6).map((s, idx) => {
              const heightPct = Math.max(10, Math.round((s.cantidad / maxStock) * 100));
              return (
                <View key={idx} style={styles.vCol}>
                  <Text style={styles.vTopVal}>{s.cantidad}</Text>
                  <View style={styles.vTrack}>
                    <View
                      style={[
                        styles.vFill,
                        { height: `${heightPct}%`, backgroundColor: '#1E293B' },
                      ]}
                    />
                  </View>
                  <Text style={styles.vLabel} numberOfLines={2}>
                    {s.nombre}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>📋 Pedidos Registrados por Mes</Text>
        {pedidosPorMes.length === 0 ? (
          <Text style={styles.muted}>No hay pedidos mensuales registrados.</Text>
        ) : (
          pedidosPorMes.map((pm, idx) => (
            <View key={idx} style={styles.barItem}>
              <View style={styles.barHeader}>
                <Text style={styles.barLabel}>{pm.mes}</Text>
                <Text style={styles.barValue}>{pm.total} pedidos</Text>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>📊 Barras de Nivel de Inventario vs. Mínimo</Text>
        {stockItems.length === 0 ? (
          <Text style={styles.muted}>Sin registros de inventario.</Text>
        ) : (
          stockItems.map((s) => {
            const pct = Math.min(100, Math.max(8, Math.round((s.cantidad / maxStock) * 100)));
            const barColor =
              s.estado === 'Agotado'
                ? '#DC2626'
                : s.estado === 'Stock Bajo'
                ? '#D97706'
                : '#16A34A';

            return (
              <View key={String(s.id)} style={styles.barItem}>
                <View style={styles.barHeader}>
                  <Text style={styles.barLabel}>{s.nombre}</Text>
                  <Text style={styles.barValue}>
                    {s.cantidad} und. (Mín: {s.minimo}) · {s.estado}
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${pct}%`, backgroundColor: barColor },
                    ]}
                  />
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>🔥 Ranking de Rotación (Top Productos)</Text>
        {topProductos.length === 0 ? (
          <Text style={styles.muted}>Sin datos de rotación todavía.</Text>
        ) : (
          topProductos.map((p, idx) => {
            const qty = Number(p.total_vendido || 0);
            const pct = Math.min(100, Math.max(12, Math.round((qty / maxTopQty) * 100)));
            const colors = ['#002D62', '#DC2626', '#EAB308', '#0D9488', '#2563EB'];
            return (
              <View key={idx} style={styles.barItem}>
                <View style={styles.barHeader}>
                  <Text style={styles.barLabel}>
                    #{idx + 1} {p.nombre}
                  </Text>
                  <Text style={styles.barValue}>{qty} und.</Text>
                </View>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${pct}%`,
                        backgroundColor: colors[idx % colors.length],
                      },
                    ]}
                  />
                </View>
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
    paddingHorizontal: JC_SPACING.md,
    paddingBottom: 28,
    backgroundColor: JC_COLORS.bgApp,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: JC_COLORS.bgApp,
  },
  headerBlock: {
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#002D62',
  },
  sub: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  grayBtn: {
    backgroundColor: '#64748B',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: JC_RADIUS.sm,
  },
  pdfBtn: {
    backgroundColor: '#002D62',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: JC_RADIUS.sm,
  },
  btnText: {
    color: JC_COLORS.white,
    fontWeight: '800',
    fontSize: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: JC_COLORS.white,
    padding: 10,
    borderRadius: JC_RADIUS.md,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    borderLeftWidth: 4,
    elevation: 2,
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: JC_COLORS.textMuted,
  },
  kpiVal: {
    fontSize: 15,
    fontWeight: '900',
    color: JC_COLORS.textPrimary,
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 10,
    color: JC_COLORS.textMuted,
  },
  chartCard: {
    backgroundColor: JC_COLORS.white,
    padding: 14,
    borderRadius: JC_RADIUS.md,
    borderWidth: 1,
    borderColor: JC_COLORS.borderLight,
    marginBottom: 12,
    elevation: 2,
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#002D62',
    marginBottom: 12,
  },
  verticalChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    height: 150,
    paddingTop: 18,
    borderBottomWidth: 1,
    borderBottomColor: JC_COLORS.borderLight,
  },
  vCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    paddingHorizontal: 3,
  },
  vTopVal: {
    fontSize: 9,
    fontWeight: '800',
    color: JC_COLORS.textSecondary,
    marginBottom: 4,
  },
  vTrack: {
    width: 26,
    height: 92,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  vFill: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  vLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
    marginTop: 5,
    textAlign: 'center',
  },
  barItem: {
    marginBottom: 11,
  },
  barHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  barLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: JC_COLORS.textPrimary,
  },
  barValue: {
    fontSize: 11,
    fontWeight: '700',
    color: JC_COLORS.textSecondary,
  },
  barTrack: {
    height: 10,
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  muted: {
    fontSize: 12,
    color: JC_COLORS.textMuted,
  },
  empty: {
    textAlign: 'center',
    color: JC_COLORS.textMuted,
    fontSize: 13,
  },
});