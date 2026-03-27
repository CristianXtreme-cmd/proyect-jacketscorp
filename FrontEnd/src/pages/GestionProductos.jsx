import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import './GestionProductos.css'; 

const GestionProductos = () => {
    // --- ESTADOS ---
    const [productos, setProductos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalMode, setModalMode] = useState('create'); 
    const [selectedId, setSelectedId] = useState(null);
    
    const [formData, setFormData] = useState({
        nombre: '', 
        talla: '', 
        color: '', 
        precio: '', 
        costo: '', 
        descripcion: '',
        imagen: '' // Ahora manejamos la URL como string
    });

    // --- CONFIGURACIÓN DE CONEXIÓN ---
    const API_URL = "http://127.0.0.1:8000/api/products";
    const token = localStorage.getItem('token');

    // Función para obtener headers actualizados en cada llamada
    const getAuthConfig = () => ({
        headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }
    });

    useEffect(() => { 
        fetchProductos(); 
    }, []);

    // --- FUNCIONES DE LÓGICA ---

    const fetchProductos = async () => {
        setLoading(true);
        try {
            const response = await axios.get(API_URL, getAuthConfig());
            setProductos(Array.isArray(response.data) ? response.data : response.data.data || []);
        } catch (error) {
            console.error("Error al cargar productos:", error);
            if (error.response?.status === 401) {
                Swal.fire('Sesión expirada', 'Por favor, inicia sesión nuevamente', 'warning');
            }
        } finally { 
            setLoading(false); 
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (modalMode === 'create') {
                // Envío directo de JSON (URL de imagen incluida)
                await axios.post(API_URL, formData, getAuthConfig());
                Swal.fire('¡Éxito!', 'Producto creado correctamente', 'success');
            } else {
                // Actualización mediante PUT
                await axios.put(`${API_URL}/${selectedId}`, formData, getAuthConfig());
                Swal.fire('¡Éxito!', 'Producto actualizado', 'success');
            }
            
            fetchProductos();
            document.getElementById('closeModal').click();
        } catch (error) {
            console.error("Error en la solicitud:", error);
            const msg = error.response?.data?.message || 'No se pudo procesar la solicitud';
            Swal.fire('Error', msg, 'error');
        }
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Confirmar eliminación?',
            text: "Esta acción es permanente y afectará el inventario",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`${API_URL}/${id}`, getAuthConfig());
                setProductos(productos.filter(p => p.id !== id));
                Swal.fire('Borrado', 'Producto eliminado', 'success');
            } catch (error) {
                console.error("Error al eliminar:", error.response);
                const msg = error.response?.status === 401 ? 'Sesión no autorizada' : 'Error al eliminar';
                Swal.fire('Error', msg, 'error');
            }
        }
    };

    const handleRegresar = () => {
        window.history.back();
    };

    return (
        <div className="gestion-container text-start">
            <div className="container">
                <div className="mb-3">
                    <button className="btn btn-regresar" onClick={handleRegresar}>
                        <i className="fas fa-arrow-left me-2"></i>Regresar
                    </button>
                </div>

                <div className="gestion-header d-flex justify-content-between align-items-center">
                    <div>
                        <h2 className="title-main mb-1">Productos Generales</h2>
                        <p className="text-muted small">Administración de stock y precios de JacketsCorp</p>
                    </div>
                    <button 
                        className="btn btn-save-custom shadow-sm"
                        data-bs-toggle="modal" 
                        data-bs-target="#prodModal"
                        onClick={() => { 
                            setModalMode('create'); 
                            setFormData({nombre:'', talla:'', color:'', precio:'', costo:'', descripcion:'', imagen: ''});
                        }}
                    >
                        <i className="fas fa-plus me-2"></i>Añadir Producto
                    </button>
                </div>

                <div className="table-card">
                    <div className="table-responsive">
                        <table className="table custom-table">
                            <thead>
                                <tr>
                                    <th>Imagen</th>
                                    <th>Nombre</th>
                                    <th>Descripción</th>
                                    <th>Talla</th>
                                    <th>Color</th>
                                    <th>Precio</th>
                                    <th>Costo</th>
                                    <th className="text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr><td colSpan="8" className="text-center py-5">Cargando registros...</td></tr>
                                ) : (
                                    productos.map((p) => (
                                        <tr key={p.id} className="row-hover">
                                            <td>
                                                {p.imagen ? (
                                                    <img 
                                                        src={p.imagen} 
                                                        alt={p.nombre}
                                                        style={{ width: '70px', height: '70px', objectFit: 'cover', borderRadius: '8px', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }}
                                                    />
                                                ) : (
                                                    <span style={{ width: '70px', height: '70px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: '#f0f0f0', borderRadius: '8px', color: '#aaa', fontSize: '1.3rem' }}>
                                                        <i className="fas fa-image"></i>
                                                    </span>
                                                )}
                                            </td>
                                            <td className="fw-bold">{p.nombre}</td>
                                            <td className="text-muted small">{p.descripcion}</td>
                                            <td><span className="talla-badge">{p.talla}</span></td>
                                            <td>{p.color}</td>
                                            <td className="fw-bold text-dark">${parseFloat(p.precio).toLocaleString()}</td>
                                            <td className="text-muted">${parseFloat(p.costo).toLocaleString()}</td>
                                            <td className="text-center">
                                                <button 
                                                    className="action-btn edit-btn me-2 border-0"
                                                    data-bs-toggle="modal" 
                                                    data-bs-target="#prodModal"
                                                    onClick={() => { 
                                                        setModalMode('edit'); 
                                                        setSelectedId(p.id); 
                                                        setFormData({
                                                            nombre: p.nombre,
                                                            talla: p.talla,
                                                            color: p.color,
                                                            precio: p.precio,
                                                            costo: p.costo,
                                                            descripcion: p.descripcion || '',
                                                            imagen: p.imagen || ''
                                                        });
                                                    }}
                                                >
                                                    <i className="fas fa-pen-alt"></i>
                                                </button>
                                                <button className="action-btn delete-btn border-0" onClick={() => handleDelete(p.id)}>
                                                    <i className="fas fa-trash-alt"></i>
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* MODAL (Se eliminó aria-hidden para evitar error de consola) */}
            <div className="modal fade" id="prodModal" tabIndex="-1">
                <div className="modal-dialog modal-dialog-centered">
                    <div className="modal-content border-0">
                        <div className="modal-header modal-custom-header">
                            <h5 className="modal-title fw-bold">
                                {modalMode === 'create' ? 'Nuevo Registro' : 'Actualizar Registro'}
                            </h5>
                            <button type="button" className="btn-close btn-close-white" data-bs-dismiss="modal" id="closeModal"></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="modal-body p-4">
                                <div className="row g-3">
                                    <div className="col-12">
                                        <label className="form-label fw-bold small">Nombre del Producto</label>
                                        <input type="text" className="form-control" name="nombre" value={formData.nombre} onChange={handleChange} required />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold small">Talla</label>
                                        <input type="text" className="form-control" name="talla" value={formData.talla} onChange={handleChange} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold small">Color</label>
                                        <input type="text" className="form-control" name="color" value={formData.color} onChange={handleChange} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold small">Precio Venta</label>
                                        <input type="number" className="form-control" name="precio" value={formData.precio} onChange={handleChange} required />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold small">Costo Inicial</label>
                                        <input type="number" className="form-control" name="costo" value={formData.costo} onChange={handleChange} />
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label fw-bold small">Descripción</label>
                                        <textarea className="form-control" name="descripcion" value={formData.descripcion} onChange={handleChange} rows="2"></textarea>
                                    </div>

                                    {/* --- Campo de URL de Imagen --- */}
                                    <div className="col-12">
                                        <label className="form-label fw-bold small">URL de la Imagen (Web)</label>
                                        <input 
                                            type="text" 
                                            className="form-control" 
                                            name="imagen" 
                                            placeholder="https://ejemplo.com/imagen.jpg"
                                            value={formData.imagen} 
                                            onChange={handleChange} 
                                        />
                                        {formData.imagen && (
                                            <div className="mt-2 text-center">
                                                <img 
                                                    src={formData.imagen} 
                                                    alt="Preview" 
                                                    style={{ width: '100px', height: '100px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #ddd' }}
                                                    onError={(e) => e.target.style.display = 'none'} 
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer border-0">
                                <button type="button" className="btn btn-light" data-bs-dismiss="modal">Cerrar</button>
                                <button type="submit" className="btn btn-save-custom">
                                    {modalMode === 'create' ? 'Crear Producto' : 'Guardar Cambios'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default GestionProductos;