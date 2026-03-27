import React, { useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2'; // Opcional: para alertas estéticas
import './Inventario.css';

const RegistrarProducto = () => {
    // Estado inicial del formulario
    const [formData, setFormData] = useState({
        id: '',
        nombre: '',
        talla: '',
        color: '',
        precio: '',
        costo: '',
        descripcion: ''
    });

    const API_URL = "http://127.0.0.1:8000/api/productos";

    // Manejar cambios en los inputs
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData({
            ...formData,
            [name]: value
        });
    };

    // Enviar datos a Laravel
    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const token = localStorage.getItem('token');

        try {
            const response = await axios.post(API_URL, formData, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/json'
                }
            });

            if (response.status === 201 || response.status === 200) {
                Swal.fire('¡Éxito!', 'Producto registrado correctamente', 'success');
                // Limpiar formulario después de guardar
                handleReset();
            }
        } catch (error) {
            console.error("Error al registrar:", error);
            Swal.fire('Error', 'No se pudo registrar el producto. Verifica los datos.', 'error');
        }
    };

    const handleReset = () => {
        setFormData({
            id: '',
            nombre: '',
            talla: '',
            color: '',
            precio: '',
            costo: '',
            descripcion: ''
        });
    };

    return (
        <div className="dashboard-container">
            {/* NAVBAR */}
            <nav className="navbar navbar-expand-lg navbar-light bg-white corp-navbar">
                <div className="container">
                    <a className="navbar-brand" href="#!">Jackets<span>Corp</span></a>
                    <ul className="navbar-nav ms-auto flex-row gap-3">
                        <li className="nav-item">
                            <a className="nav-link" href="/dashboard"><i className="fas fa-home"></i> Dashboard</a>
                        </li>
                        <li className="nav-item">
                            <a className="nav-link active"><i className="fas fa-box"></i> Productos</a>
                        </li>
                    </ul>
                </div>
            </nav>

            {/* HEADER */}
            <header className="dashboard-header text-start">
                <div className="container">
                    <h1 className="fw-bold">
                        <i className="fas fa-plus-circle me-2"></i>Registrar Producto
                    </h1>
                    <p className="lead">Agrega nuevos productos al inventario de JacketsCorp</p>
                </div>
            </header>

            {/* FORMULARIO */}
            <div className="container mb-5 text-start">
                <div className="card p-4 shadow-sm border-0">
                    <h4 className="text-primary mb-4">
                        <i className="fas fa-box me-2"></i>Información del Producto
                    </h4>

                    <form onSubmit={handleSubmit}>
                        <div className="row">
                            <div className="col-md-3 mb-3">
                                <label className="form-label fw-bold">ID / Código</label>
                                <input 
                                    type="number" 
                                    className="form-control" 
                                    name="id"
                                    value={formData.id}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-3 mb-3">
                                <label className="form-label fw-bold">Nombre</label>
                                <input 
                                    type="text" 
                                    className="form-control" 
                                    name="nombre"
                                    value={formData.nombre}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="col-md-2 mb-3">
                                <label className="form-label fw-bold">Talla</label>
                                <input 
                                    type="text" 
                                    className="form-control" 
                                    name="talla"
                                    value={formData.talla}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-md-2 mb-3">
                                <label className="form-label fw-bold">Color</label>
                                <input 
                                    type="text" 
                                    className="form-control" 
                                    name="color"
                                    value={formData.color}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-md-2 mb-3">
                                <label className="form-label fw-bold">Precio Venta</label>
                                <input 
                                    type="number" 
                                    className="form-control" 
                                    name="precio"
                                    value={formData.precio}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="row">
                            <div className="col-md-3 mb-3">
                                <label className="form-label fw-bold">Costo</label>
                                <input 
                                    type="number" 
                                    className="form-control" 
                                    name="costo"
                                    value={formData.costo}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="col-md-9 mb-3">
                                <label className="form-label fw-bold">Descripción</label>
                                <textarea 
                                    className="form-control" 
                                    rows="3"
                                    name="descripcion"
                                    value={formData.descripcion}
                                    onChange={handleChange}
                                ></textarea>
                            </div>
                        </div>

                        <div className="d-flex gap-3 mt-3">
                            <button type="submit" className="btn btn-corp px-4">
                                <i className="fas fa-save me-2"></i>Guardar Producto
                            </button>

                            <button type="button" className="btn btn-outline-corp px-4" onClick={handleReset}>
                                <i className="fas fa-eraser me-2"></i>Limpiar
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default RegistrarProducto;