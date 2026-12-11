import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend
} from 'recharts';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './DashboardReportes.css';

const COLORS = ['#003366', '#d9534f', '#f0ad4e', '#5bc0de', '#28a745', '#6f42c1'];
const API_URL = 'http://127.0.0.1:8000/api/admin/reports/dashboard';

const formatCOP = (n) =>
  '$' + Number(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });

const DashboardReportes = () => {
  const [reportData, setReportData] = useState({
    total_ingresos: 0,
    total_ventas_count: 0,
    stock_critico_count: 0,
    ventas_mensuales: [],
    top_productos: [],
    productos_stock: [],
    pedidos_mensuales: [],
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();

  const cargarDatosReales = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    const token = localStorage.getItem('token');

    try {
      const res = await fetch(API_URL, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const response = await res.json().catch(() => ({}));

      if (!res.ok || !response.success || !response.data) {
        throw new Error(response.message || `Error ${res.status} al consultar reportes`);
      }

      const d = response.data;
      setReportData({
        total_ingresos: Number(d.total_ingresos ?? 0),
        total_ventas_count: Number(d.total_ventas_count ?? 0),
        stock_critico_count: Number(d.stock_critico_count ?? 0),
        ventas_mensuales: Array.isArray(d.ventas_mensuales)
          ? d.ventas_mensuales.filter((m) => Number(m.total || 0) > 0 || Number(m.cantidad_ventas || 0) > 0)
          : [],
        top_productos: Array.isArray(d.top_productos) ? d.top_productos : [],
        productos_stock: Array.isArray(d.productos_stock) ? d.productos_stock : [],
        pedidos_mensuales: Array.isArray(d.pedidos_mensuales)
          ? d.pedidos_mensuales.filter((m) => Number(m.pedidos || 0) > 0)
          : [],
      });
    } catch (err) {
      setErrorMsg(err.message || 'No se pudieron obtener los datos reales de la base de datos.');
      setReportData({
        total_ingresos: 0,
        total_ventas_count: 0,
        stock_critico_count: 0,
        ventas_mensuales: [],
        top_productos: [],
        productos_stock: [],
        pedidos_mensuales: [],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatosReales();
  }, [cargarDatosReales]);

  const exportarPDFEjecutivo = () => {
    const doc = new jsPDF();

    doc.setFillColor(0, 51, 102);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(17);
    doc.text('REPORTE EJECUTIVO — JACKETSCORP', 14, 15);
    doc.setFontSize(9.5);
    doc.text(
      `Datos reales de BD | Emitido: ${new Date().toLocaleString('es-CO')}`,
      14,
      24
    );

    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.text('1. Indicadores Generales', 14, 42);

    autoTable(doc, {
      startY: 46,
      head: [['Métrica', 'Valor en Base de Datos']],
      body: [
        ['Ingresos Totales', formatCOP(reportData.total_ingresos)],
        ['Ventas Registradas', String(reportData.total_ventas_count)],
        ['Ítems en Stock Crítico / Agotado', String(reportData.stock_critico_count)],
        ['Referencias en Inventario', String(reportData.productos_stock.length)],
      ],
      theme: 'grid',
      headStyles: { fillColor: [0, 51, 102] },
    });

    const yRend = doc.lastAutoTable.finalY + 10;
    doc.text('2. Ventas por Mes (Registradas)', 14, yRend);

    autoTable(doc, {
      startY: yRend + 4,
      head: [['Mes', 'Ingresos ($)', 'Ventas']],
      body: reportData.ventas_mensuales.length
        ? reportData.ventas_mensuales.map((v) => [
            v.mes,
            formatCOP(v.total),
            String(v.cantidad_ventas ?? 0),
          ])
        : [['Sin registros de ventas mensuales', '$0', '0']],
      theme: 'striped',
      headStyles: { fillColor: [0, 51, 102] },
    });

    const yTop = doc.lastAutoTable.finalY + 10;
    doc.text('3. Productos Más Vendidos', 14, yTop);

    autoTable(doc, {
      startY: yTop + 4,
      head: [['Producto', 'Unidades Vendidas', 'Subtotal ($)']],
      body: reportData.top_productos.length
        ? reportData.top_productos.map((p) => [
            p.nombre,
            String(p.total_vendido ?? 0),
            formatCOP(p.ingresos_generados ?? 0),
          ])
        : [['Sin registros en detalle_ventas', '0', '$0']],
      theme: 'grid',
      headStyles: { fillColor: [217, 83, 79] },
    });

    const yInv = doc.lastAutoTable.finalY + 10;
    doc.text('4. Inventario Actual', 14, yInv);

    autoTable(doc, {
      startY: yInv + 4,
      head: [['Producto / Ítem', 'Stock', 'Stock Mínimo', 'Estado']],
      body: reportData.productos_stock.length
        ? reportData.productos_stock.map((item) => [
            item.nombre,
            String(item.stock ?? 0),
            String(item.stock_minimo ?? 0),
            item.estado || 'Disponible',
          ])
        : [['Sin registros en inventarios', '0', '0', '-']],
      theme: 'striped',
      headStyles: { fillColor: [44, 62, 80] },
    });

    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(
        `JacketsCorp — Reporte de Base de Datos © 2026 (Página ${i} de ${totalPages})`,
        14,
        doc.internal.pageSize.height - 8
      );
    }

    doc.save(`Reporte_BD_JacketsCorp_${Date.now()}.pdf`);
  };

  if (loading) {
    return <div className="dashboard-center">Consultando datos reales de JacketsCorp...</div>;
  }

  const maxVentasTop = Math.max(
    1,
    ...reportData.top_productos.map((p) => Number(p.total_vendido) || 0)
  );

  return (
    <div className="dashboard-reportes-container">
      <header className="dashboard-reportes-header">
        <div>
          <h1>Panel de Analíticas y Gráficas</h1>
          <p>Datos en tiempo real desde MySQL (ventas, detalle_ventas e inventarios)</p>
        </div>
        <div className="header-actions">
          <button className="btn-back" onClick={cargarDatosReales}>
            🔄 Actualizar
          </button>
          <button className="btn-pdf-report" onClick={exportarPDFEjecutivo}>
            📄 Descargar Reporte PDF
          </button>
          <button className="btn-back" onClick={() => navigate('/dashboard')}>
            ⬅ Dashboard
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="alert alert-warning" role="alert">
          <strong>Aviso de conexión:</strong> {errorMsg}
        </div>
      )}

      <div className="dashboard-row">
        <div className="dashboard-card card-gold">
          <span className="card-title">Ingresos Totales</span>
          <h2 className="card-value">{formatCOP(reportData.total_ingresos)}</h2>
        </div>
        <div className="dashboard-card card-blue">
          <span className="card-title">Ventas Registradas</span>
          <h2 className="card-value">{reportData.total_ventas_count} <small>filas en ventas</small></h2>
        </div>
        <div className="dashboard-card card-red">
          <span className="card-title">Alertas de Stock</span>
          <h2 className="card-value">{reportData.stock_critico_count} <small>críticos</small></h2>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="chart-box">
          <h3>📈 Ventas por Mes (Datos Reales)</h3>
          {reportData.ventas_mensuales.length === 0 ? (
            <p className="text-muted">No hay ventas mensuales registradas.</p>
          ) : (
            <ResponsiveContainer width="100%" height={290}>
              <LineChart data={reportData.ventas_mensuales}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mes" />
                <YAxis tickFormatter={(v) => `$${Number(v || 0).toLocaleString('es-CO')}`} />
                <Tooltip formatter={(val) => formatCOP(val)} />
                <Legend />
                <Line
                  name="Ingresos ($)"
                  type="monotone"
                  dataKey="total"
                  stroke="#d4af37"
                  strokeWidth={3}
                  dot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="chart-box">
          <h3>🏆 Productos Más Vendidos</h3>
          {reportData.top_productos.length === 0 ? (
            <p className="text-muted">Aún no hay registros en detalle_ventas asociados a productos.</p>
          ) : (
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={reportData.top_productos}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="nombre" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar
                  name="Unidades Vendidas"
                  dataKey="total_vendido"
                  fill="#003366"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="chart-box">
          <h3>📦 Stock por Ítem en Inventario</h3>
          {reportData.productos_stock.length === 0 ? (
            <p className="text-muted">No hay registros en la tabla inventarios.</p>
          ) : (
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={reportData.productos_stock}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="nombre" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar
                  name="Stock Actual"
                  dataKey="stock"
                  fill="#2c3e50"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="chart-box">
          <h3>📋 Pedidos Registrados por Mes</h3>
          {reportData.pedidos_mensuales.length === 0 ? (
            <p className="text-muted">No hay pedidos mensuales registrados.</p>
          ) : (
            <ResponsiveContainer width="100%" height={290}>
              <BarChart data={reportData.pedidos_mensuales}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="mes" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar
                  name="Cantidad de Pedidos"
                  dataKey="pedidos"
                  fill="#5bc0de"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="details-grid">
        <div className="detail-panel">
          <h3>📊 Barras de Nivel de Inventario vs. Mínimo</h3>
          {reportData.productos_stock.length === 0 ? (
            <p className="text-muted">Sin registros en inventario.</p>
          ) : (
            <div className="progress-list">
              {reportData.productos_stock.map((item, idx) => {
                const stock = Number(item.stock) || 0;
                const min = Math.max(1, Number(item.stock_minimo) || 1);
                const meta = Math.max(min * 2, stock, 10);
                const pct = Math.min(100, Math.round((stock / meta) * 100));
                const estado = item.estado || (stock <= 0 ? 'Agotado' : stock <= min ? 'Stock Bajo' : 'Disponible');
                const barColor =
                  estado === 'Agotado' ? '#e74c3c' : estado === 'Stock Bajo' ? '#f0ad4e' : '#28a745';

                return (
                  <div className="progress-item" key={item.id ?? idx}>
                    <div className="progress-meta">
                      <span className="progress-name">{item.nombre}</span>
                      <span className="progress-stats">
                        {stock} und. (Mín: {min}) · <strong>{estado}</strong>
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="detail-panel">
          <h3>🔥 Ranking de Rotación (Top Productos)</h3>
          {reportData.top_productos.length === 0 ? (
            <p className="text-muted">Sin ventas detalladas de productos aún.</p>
          ) : (
            <div className="progress-list">
              {reportData.top_productos.map((prod, idx) => {
                const vendidos = Number(prod.total_vendido) || 0;
                const pct = Math.round((vendidos / maxVentasTop) * 100);

                return (
                  <div className="progress-item" key={prod.id ?? idx}>
                    <div className="progress-meta">
                      <span className="progress-name">#{idx + 1} {prod.nombre}</span>
                      <span className="progress-stats">
                        <strong>{vendidos}</strong> und.
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${pct}%`, backgroundColor: COLORS[idx % COLORS.length] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DashboardReportes;