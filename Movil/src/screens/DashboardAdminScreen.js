import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {
  getAdminDashboardStats,
  getDashboardStats,
  getCitas,
  getPedidos,
  getInventarios,
  getProducts,
  getDevoluciones,
} from '../services/api';

const formatCOP = (val) =>
  '$' + Number(val || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });

const pad2 = (n) => String(n).padStart(2, '0');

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
        dialogTitle: dialogTitle || 'Descargar Reporte Ejecutivo PDF',
        UTI: 'com.adobe.pdf',
      });
      return;
    } catch {
      // Fallback al diálogo de impresión / Guardar como PDF del sistema
    }
  }

  await Print.printAsync({ html: htmlContent });
};

export default function DashboardAdminScreen({ onNavigateTab, user }) {
  const [report, setReport] = useState(null);
  const [basicStats, setBasicStats] = useState(null);
  const [citas, setCitas] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [products, setProducts] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const loadData = useCallback(async () => {
    try {
      const [adminRes, basicRes, citasRes, pedidosRes, invRes, prodRes, devRes] =
        await Promise.all([
          getAdminDashboardStats().catch(() => null),
          getDashboardStats().catch(() => null),
          getCitas().catch(() => []),
          getPedidos().catch(() => []),
          getInventarios().catch(() => []),
          getProducts().catch(() => []),
          getDevoluciones().catch(() => []),
        ]);

      setReport(adminRes?.data || adminRes || {});
      setBasicStats(basicRes?.data || basicRes || {});

      const toList = (res) =>
        Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];

      setCitas(toList(citasRes));
      setPedidos(toList(pedidosRes));
      setInventarios(toList(invRes));
      setProducts(toList(prodRes));
      setDevoluciones(toList(devRes));
    } catch (err) {
      Alert.alert('Error al cargar dashboard admin', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const citasPorFecha = useMemo(() => {
    const map = {};
    citas.forEach((c) => {
      const f = String(c.fecha || '').slice(0, 10);
      if (!f) return;
      if (!map[f]) map[f] = [];
      map[f].push(c);
    });
    return map;
  }, [citas]);

  const citasDelDia = citasPorFecha[selectedDate] || [];

  const resumenDia = useMemo(() => {
    const countBy = (prefix) =>
      citasDelDia.filter((c) =>
        String(c.estado || 'Pendiente').toLowerCase().startsWith(prefix)
      ).length;
    return {
      pendientes: countBy('pend'),
      confirmadas: countBy('confirm'),
      completadas: countBy('complet'),
      canceladas: countBy('cancel'),
    };
  }, [citasDelDia]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ empty: true, key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${pad2(month + 1)}-${pad2(d)}`;
      cells.push({
        empty: false,
        day: d,
        dateStr,
        hasCitas: (citasPorFecha[dateStr] || []).length > 0,
        key: dateStr,
      });
    }
    return cells;
  }, [currentMonth, citasPorFecha]);

  const ventasCount = Number(basicStats?.ventas ?? report?.total_ventas_count ?? 0);
  const productosCount = Number(basicStats?.productos ?? products.length ?? 0);
  const ingresosTotal = Number(report?.total_ingresos ?? 0);
  const ticketPromedio = ventasCount > 0 ? Math.round(ingresosTotal / ventasCount) : 0;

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
    return [];
  }, [inventarios]);

  const stockCritico = useMemo(() => {
    if (report?.stock_critico_count != null) return Number(report.stock_critico_count);
    return stockItems.filter((s) => s.cantidad <= s.minimo).length;
  }, [report, stockItems]);

  const topProductos = Array.isArray(report?.top_productos) ? report.top_productos : [];

  const pedidosStats = useMemo(() => {
    const total = pedidos.length;
    const entregados = pedidos.filter((p) =>
      String(p.estado || '').toLowerCase().includes('entreg')
    ).length;
    const cancelados = pedidos.filter((p) =>
      String(p.estado || '').toLowerCase().includes('cancel')
    ).length;
    const pendientes = Math.max(0, total - entregados - cancelados);
    const cumplimiento = total > 0 ? Math.round((entregados / total) * 100) : 0;
    return { total, entregados, pendientes, cancelados, cumplimiento };
  }, [pedidos]);

  const citasStats = useMemo(() => {
    const total = citas.length;
    const confirmadasCompletadas = citas.filter((c) => {
      const st = String(c.estado || '').toLowerCase();
      return st.includes('confirm') || st.includes('complet');
    }).length;
    const pendientes = citas.filter((c) =>
      String(c.estado || 'Pendiente').toLowerCase().includes('pend')
    ).length;
    return { total, confirmadasCompletadas, pendientes };
  }, [citas]);

  const devolucionesPendientes = useMemo(() => {
    return devoluciones.filter((d) =>
      String(d.estado || 'Pendiente').toLowerCase().includes('pend')
    ).length;
  }, [devoluciones]);

  const handleDownloadReport = async () => {
    setDownloading(true);
    try {
      const now = new Date();
      const fechaHora = `${now.toLocaleDateString('es-CO')} ${now.toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
      })}`;
      const generadoPor = user?.name || 'Admin';

      const ventasMensuales = Array.isArray(report?.ventas_por_mes)
        ? report.ventas_por_mes
        : ventasCount > 0
        ? [{ mes: 'Dic', total: ingresosTotal, cantidad: ventasCount }]
        : [];

      const maxMesVal = Math.max(1, ...ventasMensuales.map((m) => Number(m.total || 0)));
      const ventasMesRowsHtml = ventasMensuales
        .map((m) => {
          const cant = Number(m.cantidad ?? m.ventas ?? ventasCount);
          const tot = Number(m.total ?? m.ingresos ?? 0);
          const prom = cant > 0 ? Math.round(tot / cant) : 0;
          return `
          <tr>
            <td>${m.mes || m.label || 'Mes'}</td>
            <td>${cant}</td>
            <td>${formatCOP(tot)}</td>
            <td>${formatCOP(prom)}</td>
          </tr>`;
        })
        .join('');

      const ventasMesBarsHtml = ventasMensuales
        .map((m) => {
          const tot = Number(m.total ?? m.ingresos ?? 0);
          const pct = Math.max(8, Math.round((tot / maxMesVal) * 100));
          return `
          <div class="hbar-row">
            <div class="hbar-meta"><span>${m.mes || m.label || 'Mes'}</span><strong>${formatCOP(tot)}</strong></div>
            <div class="hbar-track"><div class="hbar-fill gold" style="width:${pct}%"></div></div>
          </div>`;
        })
        .join('');

      const totalTopUnidades = Math.max(
        1,
        topProductos.reduce((acc, p) => acc + Number(p.total_vendido || 0), 0)
      );
      const maxTopUnidades = Math.max(
        1,
        ...topProductos.map((p) => Number(p.total_vendido || 0))
      );

      const topRowsHtml = topProductos
        .map((p) => {
          const und = Number(p.total_vendido || 0);
          const pctPart = ((und / totalTopUnidades) * 100).toFixed(1);
          return `
          <tr>
            <td>${p.nombre}</td>
            <td>${und}</td>
            <td>${pctPart}%</td>
            <td>${formatCOP(p.ingresos_generados || 0)}</td>
          </tr>`;
        })
        .join('');

      const topBarsHtml = topProductos
        .map((p) => {
          const und = Number(p.total_vendido || 0);
          const pct = Math.max(10, Math.round((und / maxTopUnidades) * 100));
          return `
          <div class="hbar-row">
            <div class="hbar-meta"><span>${p.nombre}</span><strong>${und} und.</strong></div>
            <div class="hbar-track"><div class="hbar-fill navy" style="width:${pct}%"></div></div>
          </div>`;
        })
        .join('');

      const maxStockVal = Math.max(1, ...stockItems.map((s) => s.cantidad));
      const invRowsHtml = stockItems
        .map((s) => {
          const badgeClass =
            s.estado === 'Agotado'
              ? 'badge-red'
              : s.estado === 'Stock Bajo'
              ? 'badge-amber'
              : 'badge-green';
          return `
          <tr>
            <td>${s.nombre}</td>
            <td>${s.cantidad}</td>
            <td>${s.minimo}</td>
            <td><span class="badge ${badgeClass}">${s.estado}</span></td>
          </tr>`;
        })
        .join('');

      const invBarsHtml = stockItems
        .map((s) => {
          const pct = Math.max(8, Math.round((s.cantidad / maxStockVal) * 100));
          const barClass =
            s.estado === 'Agotado'
              ? 'red'
              : s.estado === 'Stock Bajo'
              ? 'amber'
              : 'green';
          return `
          <div class="hbar-row">
            <div class="hbar-meta"><span>${s.nombre}</span><strong>${s.cantidad} und.</strong></div>
            <div class="hbar-track"><div class="hbar-fill ${barClass}" style="width:${pct}%"></div></div>
          </div>`;
        })
        .join('');

      const alertasTexto =
        stockCritico > 0 || devolucionesPendientes > 0 || pedidosStats.pendientes > 0
          ? `
            ${stockCritico > 0 ? `<li>Hay <strong>${stockCritico}</strong> ítem(s) en stock crítico o agotado que requieren reposición.</li>` : ''}
            ${pedidosStats.pendientes > 0 ? `<li>Existen <strong>${pedidosStats.pendientes}</strong> pedido(s) pendientes de entrega o confirmación.</li>` : ''}
            ${devolucionesPendientes > 0 ? `<li>Hay <strong>${devolucionesPendientes}</strong> devolución(es) pendiente(s) de revisión.</li>` : ''}
          `
          : `<li>Operación estable: los niveles de inventario, entregas de pedidos y confirmaciones de citas se encuentran al día.</li>`;

      const htmlContent = `
        <html>
          <head>
            <meta charset="utf-8" />
            <style>
              body { font-family: Helvetica, Arial, sans-serif; color: #0F172A; padding: 20px; background: #FFFFFF; }
              .banner { background: #0B192C; color: #FFFFFF; padding: 16px 18px; border-radius: 8px; border-left: 6px solid #EAB308; }
              .banner h1 { margin: 0; font-size: 18px; letter-spacing: 0.4px; }
              .banner .sub { margin: 4px 0 0; font-size: 11px; color: #EAB308; font-weight: bold; }
              .banner .meta { margin: 6px 0 0; font-size: 10px; color: #CBD5E1; }
              .kpi-grid { display: flex; flex-wrap: wrap; gap: 10px; margin: 14px 0; }
              .kpi { width: 46.5%; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px; background: #F8FAFC; }
              .kpi-title { font-size: 9px; font-weight: bold; color: #64748B; }
              .kpi-num { font-size: 17px; font-weight: bold; color: #0F294A; margin-top: 3px; }
              .kpi-sub { font-size: 10px; color: #475569; margin-top: 2px; }
              h2 { font-size: 13px; color: #0F294A; margin: 16px 0 8px; padding-bottom: 4px; border-bottom: 2px solid #EAB308; }
              table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 10px; }
              th { background: #0F294A; color: #FFFFFF; text-align: left; padding: 7px 8px; }
              td { border-bottom: 1px solid #E2E8F0; padding: 7px 8px; }
              .badge { padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: bold; }
              .badge-green { background: #DCFCE7; color: #166534; }
              .badge-amber { background: #FEF3C7; color: #92400E; }
              .badge-red { background: #FEE2E2; color: #991B1B; }
              .hbar-row { margin-bottom: 7px; }
              .hbar-meta { display: flex; justify-content: space-between; font-size: 10px; margin-bottom: 2px; }
              .hbar-track { height: 8px; background: #E2E8F0; border-radius: 999px; overflow: hidden; }
              .hbar-fill { height: 100%; border-radius: 999px; }
              .hbar-fill.gold { background: #EAB308; }
              .hbar-fill.navy { background: #0F294A; }
              .hbar-fill.green { background: #16A34A; }
              .hbar-fill.amber { background: #D97706; }
              .hbar-fill.red { background: #DC2626; }
              .alert-box { background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 10px 14px; font-size: 11px; }
              .alert-box ul { margin: 0; padding-left: 16px; }
              .alert-box li { margin-bottom: 4px; }
              .footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #E2E8F0; font-size: 10px; color: #64748B; text-align: center; }
            </style>
          </head>
          <body>
            <div class="banner">
              <h1>REPORTE EJECUTIVO INTEGRAL - JACKETSCORP</h1>
              <div class="sub">Consolidado de Ventas, Inventario, Pedidos Verificados y Agenda de Citas</div>
              <div class="meta">Generado por: ${generadoPor} | Fecha: ${fechaHora}</div>
            </div>

            <div class="kpi-grid">
              <div class="kpi">
                <div class="kpi-title">INGRESOS TOTALES</div>
                <div class="kpi-num">${formatCOP(ingresosTotal)}</div>
                <div class="kpi-sub">Ticket prom: ${formatCOP(ticketPromedio)}</div>
              </div>
              <div class="kpi">
                <div class="kpi-title">VENTAS REGISTRADAS</div>
                <div class="kpi-num">${ventasCount}</div>
                <div class="kpi-sub">${productosCount} productos catálogo</div>
              </div>
              <div class="kpi">
                <div class="kpi-title">PEDIDOS ENTREGADOS</div>
                <div class="kpi-num">${pedidosStats.entregados}/${pedidosStats.total}</div>
                <div class="kpi-sub">Cumplimiento: ${pedidosStats.cumplimiento}%</div>
              </div>
              <div class="kpi">
                <div class="kpi-title">STOCK CRÍTICO</div>
                <div class="kpi-num">${stockCritico}</div>
                <div class="kpi-sub">${citasStats.total} citas registradas</div>
              </div>
            </div>

            <h2>1. Resumen Ejecutivo del Sistema</h2>
            <table>
              <thead>
                <tr><th>Módulo / Indicador</th><th>Métrica Actual</th><th>Detalle Operativo</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Ventas e Ingresos</td>
                  <td>${formatCOP(ingresosTotal)}</td>
                  <td>${ventasCount} transacciones · Ticket promedio ${formatCOP(ticketPromedio)}</td>
                </tr>
                <tr>
                  <td>Catálogo e Inventario</td>
                  <td>${stockItems.length} referencias</td>
                  <td>${stockCritico} ítem(s) en stock bajo o agotado</td>
                </tr>
                <tr>
                  <td>Pedidos y Verificación</td>
                  <td>${pedidosStats.total} pedidos</td>
                  <td>${pedidosStats.entregados} entregados · ${pedidosStats.pendientes} pendientes · ${pedidosStats.cancelados} cancelados</td>
                </tr>
                <tr>
                  <td>Devoluciones</td>
                  <td>${devoluciones.length} solicitudes</td>
                  <td>${devolucionesPendientes} pendiente(s) de revisión</td>
                </tr>
                <tr>
                  <td>Agendamiento de Citas</td>
                  <td>${citasStats.total} citas</td>
                  <td>${citasStats.confirmadasCompletadas} confirmadas/completadas · ${citasStats.pendientes} pendientes</td>
                </tr>
              </tbody>
            </table>

            <h2>2. Rendimiento Mensual de Ventas</h2>
            <table>
              <thead>
                <tr><th>Mes</th><th>Cantidad de Ventas</th><th>Ingresos ($)</th><th>Promedio por Venta</th></tr>
              </thead>
              <tbody>
                ${ventasMesRowsHtml || '<tr><td colspan="4">Sin ventas mensuales registradas</td></tr>'}
              </tbody>
            </table>
            ${ventasMesBarsHtml}

            <h2>3. Productos Más Vendidos y Participación</h2>
            <table>
              <thead>
                <tr><th>Producto</th><th>Unidades</th><th>% Participación</th><th>Ingresos Generados</th></tr>
              </thead>
              <tbody>
                ${topRowsHtml || '<tr><td colspan="4">Sin ventas detalladas registradas aún</td></tr>'}
              </tbody>
            </table>
            ${topBarsHtml}

            <h2>4. Control de Inventario y Niveles de Stock</h2>
            <table>
              <thead>
                <tr><th>Referencia / Ítem</th><th>Stock Actual</th><th>Stock Mínimo</th><th>Estado</th></tr>
              </thead>
              <tbody>
                ${invRowsHtml || '<tr><td colspan="4">Sin ítems en inventario</td></tr>'}
              </tbody>
            </table>
            ${invBarsHtml}

            <h2>5. Operación de Pedidos y Agenda de Citas</h2>
            <table>
              <thead>
                <tr><th>Área Operativa</th><th>Estado</th><th>Cantidad</th><th>Observación</th></tr>
              </thead>
              <tbody>
                <tr><td>Pedidos</td><td>Entregados y Confirmados</td><td>${pedidosStats.entregados}</td><td>Verificados con código de registro</td></tr>
                <tr><td>Pedidos</td><td>Pendientes de Entrega</td><td>${pedidosStats.pendientes}</td><td>En preparación o tránsito</td></tr>
                <tr><td>Pedidos</td><td>Cancelados</td><td>${pedidosStats.cancelados}</td><td>Órdenes anuladas</td></tr>
                <tr><td>Citas</td><td>Confirmadas / Completadas</td><td>${citasStats.confirmadasCompletadas}</td><td>Atención agendada en tienda o virtual</td></tr>
                <tr><td>Citas</td><td>Pendientes por Confirmar</td><td>${citasStats.pendientes}</td><td>Requieren seguimiento administrativo</td></tr>
                <tr><td>Devoluciones</td><td>Pendientes de Gestión</td><td>${devolucionesPendientes}</td><td>De ${devoluciones.length} registradas en total</td></tr>
              </tbody>
            </table>

            <h2>6. Alertas y Recomendaciones Ejecutivas</h2>
            <div class="alert-box">
              <ul>${alertasTexto}</ul>
            </div>

            <div class="footer">JacketsCorp - Reporte Ejecutivo Confidencial © 2026</div>
          </body>
        </html>
      `;

      const printed = await Print.printToFileAsync({ html: htmlContent }).catch(() => null);
      await exportHtmlAsPdf(
        htmlContent,
        printed?.uri,
        'Reporte Ejecutivo Integral - JacketsCorp'
      );
    } catch (err) {
      Alert.alert('Descargar Reporte', err?.message || 'No se pudo generar el PDF.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading && !report) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  const monthLabel = currentMonth.toLocaleDateString('es-CO', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
        />
      }
    >
      <Text style={styles.heading}>Panel de Control — Admin</Text>

      <TouchableOpacity
        style={styles.downloadBtn}
        onPress={handleDownloadReport}
        disabled={downloading}
      >
        <Text style={styles.btnText}>
          {downloading ? 'Generando Reporte Ejecutivo...' : 'Descargar Reporte Ejecutivo'}
        </Text>
      </TouchableOpacity>

      <View style={styles.grid}>
        <View style={styles.kpiCard}>
          <Text style={styles.label}>VENTAS</Text>
          <Text style={styles.value}>{ventasCount}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.label}>PRODUCTOS</Text>
          <Text style={styles.value}>{productosCount}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.label}>INGRESOS</Text>
          <Text style={styles.value}>{formatCOP(ingresosTotal)}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.label}>STOCK CRÍTICO</Text>
          <Text style={styles.value}>{stockCritico}</Text>
        </View>
      </View>

      <View style={styles.box}>
        <Text style={styles.sectionTitle}>Top Productos</Text>
        {topProductos.length === 0 ? (
          <Text style={styles.muted}>Sin ventas detalladas registradas aún.</Text>
        ) : (
          topProductos.map((p, idx) => (
            <Text key={p.id ?? idx} style={styles.rowText}>
              {idx + 1}. {p.nombre} — {p.total_vendido} und ({formatCOP(p.ingresos_generados)})
            </Text>
          ))
        )}
      </View>

      <View style={styles.box}>
        <Text style={styles.sectionTitle}>Calendario de Citas</Text>

        <View style={styles.calHeader}>
          <TouchableOpacity
            style={styles.navMonthBtn}
            onPress={() =>
              setCurrentMonth(
                new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
              )
            }
          >
            <Text style={styles.navMonthText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.calTitle}>{monthLabel.toUpperCase()}</Text>
          <TouchableOpacity
            style={styles.navMonthBtn}
            onPress={() =>
              setCurrentMonth(
                new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
              )
            }
          >
            <Text style={styles.navMonthText}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.todayBtn}
            onPress={() => {
              const now = new Date();
              setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              setSelectedDate(todayStr);
            }}
          >
            <Text style={styles.todayText}>Hoy</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map((d) => (
            <Text key={d} style={styles.weekDay}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.daysGrid}>
          {calendarDays.map((cell) => {
            if (cell.empty) {
              return <View key={cell.key} style={styles.dayCellEmpty} />;
            }
            const isSelected = cell.dateStr === selectedDate;
            return (
              <TouchableOpacity
                key={cell.key}
                style={[
                  styles.dayCell,
                  cell.hasCitas && styles.dayHasCita,
                  isSelected && styles.daySelected,
                ]}
                onPress={() => setSelectedDate(cell.dateStr)}
              >
                <Text style={[styles.dayNum, isSelected && styles.dayNumSelected]}>
                  {cell.day}
                </Text>
                {cell.hasCitas && <View style={styles.dot} />}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.dayDetail}>
          <Text style={styles.dayDetailTitle}>
            Citas del {selectedDate} ({citasDelDia.length} agendada(s))
          </Text>
          <Text style={styles.dayStats}>
            Pendientes: {resumenDia.pendientes} · Confirmadas: {resumenDia.confirmadas} ·
            Completadas: {resumenDia.completadas} · Canceladas: {resumenDia.canceladas}
          </Text>

          {citasDelDia.length === 0 ? (
            <Text style={styles.muted}>No hay citas registradas para esta fecha.</Text>
          ) : (
            citasDelDia.map((c, idx) => (
              <View key={c.id ?? idx} style={styles.citaItem}>
                <Text style={styles.citaTitle}>
                  {c.hora} · {c.tipo_servicio} ({c.estado || 'Pendiente'})
                </Text>
                <Text style={styles.muted}>
                  Cliente: {c.nombre_cliente} · {c.modalidad || 'Presencial'}
                </Text>
              </View>
            ))
          )}

          {typeof onNavigateTab === 'function' && (
            <TouchableOpacity style={styles.manageBtn} onPress={() => onNavigateTab('citas')}>
              <Text style={styles.btnText}>Gestionar en Citas</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    backgroundColor: '#F8FAFC',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  heading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E3A8A',
    marginBottom: 10,
  },
  downloadBtn: {
    backgroundColor: '#0F294A',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderLeftWidth: 4,
    borderLeftColor: '#1E3A8A',
    elevation: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.4,
  },
  value: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 4,
  },
  box: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
  },
  rowText: {
    fontSize: 13,
    color: '#334155',
    marginBottom: 5,
    fontWeight: '600',
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 6,
  },
  navMonthBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  navMonthText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  calTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1E3A8A',
    flex: 1,
    textAlign: 'center',
  },
  todayBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  todayText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekDay: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellEmpty: {
    width: '14.28%',
    height: 38,
  },
  dayCell: {
    width: '14.28%',
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 7,
  },
  dayHasCita: {
    backgroundColor: '#EFF6FF',
  },
  daySelected: {
    backgroundColor: '#1E3A8A',
  },
  dayNum: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  dayNumSelected: {
    color: '#FFFFFF',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#15803D',
    marginTop: 2,
  },
  dayDetail: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  dayDetailTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  dayStats: {
    fontSize: 11,
    color: '#475569',
    marginTop: 4,
    marginBottom: 8,
  },
  citaItem: {
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  citaTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  muted: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  manageBtn: {
    marginTop: 10,
    backgroundColor: '#1E3A8A',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
});
