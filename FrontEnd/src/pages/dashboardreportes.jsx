import React, { useEffect, useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, LineChart, Line, Legend 
} from 'recharts';

const DashboardReportes = () => {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

 useEffect(() => {
    const API_URL = 'http://127.0.0.1:8000/api/admin/reports/dashboard';
    
    // Obtenemos el token guardado (ajusta el nombre 'token' si usas otro)
    const token = localStorage.getItem('token'); 

    fetch(API_URL, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        // AQUÍ ENVIAMOS EL TOKEN
        'Authorization': `Bearer ${token}` 
      }
    })
      .then(res => {
        if (res.status === 401) throw new Error('Sesión expirada o no autorizada');
        if (!res.ok) throw new Error('Error interno del servidor (500)');
        return res.json();
      })
      .then(response => {
        if (response.success) {
          setReportData(response.data);
        } else {
          throw new Error(response.message);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Detalle del error:", err);
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <div style={styles.center}>Cargando estadísticas de JacketsCorp...</div>;
  if (error) return <div style={{...styles.center, color: 'red'}}>Error: {error}</div>;

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1>Panel de Administración</h1>
        <p>Reportes de ventas e inventario en tiempo real</p>
      </header>

      {/* Tarjetas de Indicadores */}
      <div style={styles.row}>
        <div style={{...styles.card, borderLeft: '5px solid #d4af37'}}>
          <span style={styles.cardTitle}>Ventas Totales</span>
          <h2 style={styles.cardValue}>${reportData.total_ingresos.toLocaleString()}</h2>
        </div>
        <div style={{...styles.card, borderLeft: '5px solid #e74c3c'}}>
          <span style={styles.cardTitle}>Alertas de Stock</span>
          <h2 style={styles.cardValue}>{reportData.stock_critico_count} <small>críticos</small></h2>
        </div>
      </div>

      <div style={styles.grid}>
        {/* Gráfico de Tendencia */}
        <div style={styles.chartBox}>
          <h3>Tendencia de Ventas Mensuales</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={reportData.ventas_mensuales}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="mes" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line 
                name="Ingresos ($)" 
                type="monotone" 
                dataKey="total" 
                stroke="#d4af37" 
                strokeWidth={3} 
                dot={{ r: 6 }} 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Gráfico de Productos Top */}
        <div style={styles.chartBox}>
          <h3>Top 5 Chaquetas Más Vendidas</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={reportData.top_productos}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="nombre" />
              <YAxis />
              <Tooltip cursor={{fill: '#f5f5f5'}} />
              <Legend />
              <Bar 
                name="Unidades Vendidas" 
                dataKey="total_vendido" 
                fill="#2c3e50" 
                radius={[5, 5, 0, 0]} 
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

// Estilos rápidos en línea para no depender de archivos externos
const styles = {
  container: { padding: '30px', backgroundColor: '#f4f7f6', minHeight: '100vh', fontFamily: 'Arial, sans-serif' },
  header: { marginBottom: '30px', borderBottom: '2px solid #ddd', paddingBottom: '10px' },
  row: { display: 'flex', gap: '20px', marginBottom: '30px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '20px' },
  card: { flex: 1, background: '#fff', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' },
  cardTitle: { color: '#7f8c8d', fontSize: '14px', textTransform: 'uppercase' },
  cardValue: { margin: '10px 0 0', color: '#2c3e50' },
  chartBox: { background: '#fff', padding: '20px', borderRadius: '10px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' },
  center: { display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontSize: '1.2rem' }
};

export default DashboardReportes;