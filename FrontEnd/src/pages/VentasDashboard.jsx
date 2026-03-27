import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import './VentasDashboard.css';

const VentasDashboard = () => {
  const navigate = useNavigate();
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create'); 
  const [selectedId, setSelectedId] = useState(null);

  const [formData, setFormData] = useState({
    fecha: '',
    total: '',
    metodo_pago: ''
  });

  const API_URL = "http://127.0.0.1:8000/api/ventas";
  const token = localStorage.getItem('token');
  const authConfig = { headers: { 'Authorization': `Bearer ${token}` } };

  const fmt = (n) => '$' + Number(n).toLocaleString('es-CO');

  useEffect(() => { fetchVentas(); }, []);

  const fetchVentas = async () => {
    try {
      const response = await axios.get(API_URL, authConfig);
      // Validamos que la respuesta sea un array
      setVentas(Array.isArray(response.data) ? response.data : response.data.data || []);
    } catch (error) {
      console.error("Error API:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (mode, venta = null) => {
    setModalMode(mode);
    if (mode === 'edit' && venta) {
      setSelectedId(venta.id);
      setFormData({
        fecha: venta.fecha,
        total: venta.total,
        metodo_pago: venta.metodo_pago.toLowerCase() // Normalizamos a minúsculas
      });
    } else {
      setSelectedId(null);
      setFormData({
        fecha: new Date().toISOString().slice(0, 19).replace('T', ' '),
        total: '',
        metodo_pago: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modalMode === 'create') {
        await axios.post(API_URL, formData, authConfig);
        Swal.fire({ icon: 'success', title: 'Éxito', text: 'Venta guardada', timer: 1500 });
      } else {
        await axios.put(`${API_URL}/${selectedId}`, formData, authConfig);
        Swal.fire({ icon: 'success', title: 'Actualizado', text: 'Registro modificado', timer: 1500 });
      }
      fetchVentas();
      setIsModalOpen(false);
    } catch (error) {
      const msg = error.response?.data?.message || "Error de integridad de datos";
      Swal.fire('Error de Sistema', msg, 'error');
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: '¿Eliminar registro?',
      text: "Esta operación es irreversible",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Sí, eliminar'
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${API_URL}/${id}`, authConfig);
        setVentas(prev => prev.filter(v => v.id !== id));
        Swal.fire('Eliminado', 'Venta borrada', 'success');
      } catch (error) {
        Swal.fire('Error', 'No se pudo eliminar', 'error');
      }
    }
  };

  return (
    <div className="layout-100 text-start">
      <nav className="nav-full">
        <div className="logo-box">JACKETS<span>CORP</span></div>
        <div className="menu-horizontal">
          <button className="btn-nav" onClick={() => navigate('/dashboard')}>🏠 Inicio</button>
          <button className="btn-nav" onClick={() => navigate('/inventario')}>📦 Inventario</button>
          <button className="btn-exit" onClick={() => { localStorage.clear(); navigate('/login'); }}>⏻ Salir</button>
        </div>
      </nav>

      <header className="hero-full">
        <h1>Gestión de Ventas</h1>
        <p>Módulo de facturación y control — <b>JacketsCorp</b></p>
      </header>

      <main className="content-full">
        <div className="stats-row">
          <div className="card-s border-blue">
            <span className="s-label">Ventas Totales</span>
            <span className="s-value">{ventas.length}</span>
          </div>
          <div className="card-s border-red">
            <span className="s-label">Caja Total</span>
            <span className="s-value">{fmt(ventas.reduce((a, b) => a + Number(b.total), 0))}</span>
          </div>
        </div>

        <div className="toolbar-row">
          <h2 className="title-main">Historial de Operaciones</h2>
          <div className="group-right">
            <input 
              type="text" className="search-style" placeholder="Buscar por método..." 
              value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button className="btn-blue-main shadow-sm" onClick={() => handleOpenModal('create')}>
              <i className="fas fa-plus me-2"></i>Nueva Venta
            </button>
          </div>
        </div>

        <div className="table-container-full">
          <table className="table-style">
            <thead>
              <tr>
                <th>ID</th>
                <th>FECHA Y HORA</th>
                <th>MÉTODO</th>
                <th>TOTAL</th>
                <th className="text-center">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" className="empty-msg">Sincronizando...</td></tr>
              ) : (
                ventas.filter(v => v.metodo_pago.toLowerCase().includes(searchTerm.toLowerCase())).map((v) => (
                  <tr key={v.id} className="row-hover">
                    <td className="fw-bold">#VTA-{v.id}</td>
                    <td className="text-muted">{v.fecha}</td>
                    <td><span className={`badge-pago ${v.metodo_pago.toLowerCase()}`}>{v.metodo_pago}</span></td>
                    <td className="fw-bold text-dark">{fmt(v.total)}</td>
                    <td className="text-center">
                      <button className="action-btn edit-btn me-2" onClick={() => handleOpenModal('edit', v)} title="Editar">
                        <i className="fas fa-edit"></i>
                      </button>
                      <button className="action-btn delete-btn" onClick={() => handleDelete(v.id)} title="Eliminar">
                        <i className="fas fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-container">
            <div className="modal-header">
              <div className="modal-title">
                <span className="cart-icon">{modalMode === 'create' ? '🛒' : '📝'}</span> 
                <span>{modalMode === 'create' ? 'Nueva Venta' : 'Editar Venta'}</span>
              </div>
              <button className="modal-close-x" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="fw-bold small">FECHA REGISTRO</label>
                  <input type="text" value={formData.fecha} readOnly className="input-disabled" />
                </div>

                <div className="form-group">
                  <label className="fw-bold small">MONTO TOTAL ($)</label>
                  <input 
                    type="number" step="0.01" required
                    value={formData.total} 
                    onChange={(e) => setFormData({...formData, total: e.target.value})} 
                  />
                </div>

                <div className="form-group">
                  <label className="fw-bold small">MÉTODO DE PAGO</label>
                  <select 
                    className="select-custom" required
                    value={formData.metodo_pago}
                    onChange={(e) => setFormData({...formData, metodo_pago: e.target.value})}
                  >
                    <option value="">— Seleccionar —</option>
                    {/* VALORES MAPEADOS A LA BASE DE DATOS */}
                    <option value="efectivo">Efectivo</option>
                    <option value="tarjeta">Tarjeta</option>
                    <option value="transferencia">Nequi (Transferencia)</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn-cancel-modal" onClick={() => setIsModalOpen(false)}>Cerrar</button>
                <button type="submit" className="btn-save-modal">
                  {modalMode === 'create' ? 'Guardar Venta' : 'Actualizar Venta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default VentasDashboard;