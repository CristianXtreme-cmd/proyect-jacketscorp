import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContextInstance';
import axios from 'axios';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './Dashboard.css';

const Dashboard = () => {
    const [stats, setStats] = useState({ totalVentas: 0, totalProductos: 0 });
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate();
    const { logout } = useContext(AuthContext);
    const hasFetched = useRef(false);
    const API_URL = "http://127.0.0.1:8000/api";

    useEffect(() => {
        if (hasFetched.current) return;
        hasFetched.current = true;

        const fetchDashboardData = async () => {
            const token = localStorage.getItem('token');
            try {
                const response = await axios.get(`${API_URL}/dashboard-stats`, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Accept': 'application/json'
                    }
                });
                setStats({
                    totalVentas:    response.data.ventas    ?? 0,
                    totalProductos: response.data.productos ?? 0
                });
            } catch (error) {
                console.error("Error conectando a Laravel:", error);
                setStats({ totalVentas: 0, totalProductos: 0 });
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/login', { replace: true });
    };

    const navLinks = [
        { name: 'Inicio', icon: 'fa-home', active: true },
        { name: 'Inventario', icon: 'fa-box' },
    ];

    const actionCards = [
        { title: 'Productos',        icon: 'fa-tshirt',    color: 'text-primary', route: '/GestionProductos' },
        { title: 'Generar Reporte',  icon: 'fa-file-pdf',  color: 'text-danger',  route: '/DashboardReportes' },
        { title: 'Ventas',           icon: 'fa-wallet',    color: 'text-success', route: '/VentasDashboard' },
        { title: 'Clientes',         icon: 'fa-user',      color: 'text-warning', route: '/Clientes' },
        { title: 'Pedido',  icon: 'fa-clipboard-list',  color: 'text-info',    route: '/pedidos' },
    ];

    const downloadPDF = () => {
        const doc = new jsPDF();

        doc.setFontSize(20);
        doc.setTextColor(0, 51, 102);
        doc.text("REPORTE OPERATIVO - JACKETSCORP", 20, 20);

        doc.setFontSize(12);
        doc.setTextColor(100);
        doc.text(
            `Fecha: ${new Date().toLocaleDateString()} | Hora: ${new Date().toLocaleTimeString()}`,
            20, 30
        );

        autoTable(doc, {
            head: [["Concepto", "Cantidad"]],
            body: [
                ["Ventas totales del sistema",     stats.totalVentas],
                ["Productos registrados en stock", stats.totalProductos],
                ["Estado de la API",               "Conectado (Laravel)"]
            ],
            startY: 40,
            theme: 'grid',
            headStyles: { fillColor: [0, 51, 102], halign: 'center' },
            columnStyles: { 1: { halign: 'center' } }
        });

        doc.save(`Reporte_JacketsCorp_${Date.now()}.pdf`);
    };

    return (
        <div className="dashboard-container">

            {/* NAVBAR */}
            <nav className="navbar navbar-expand-lg navbar-light bg-white sticky-top corp-navbar">
                <div className="container">
                    <a className="navbar-brand" href="#!">Jackets<span>Corp</span></a>
                    <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#nav">
                        <span className="navbar-toggler-icon"></span>
                    </button>
                    <div className="collapse navbar-collapse" id="nav">
                        <ul className="navbar-nav ms-auto">
                            {navLinks.map((link, index) => (
                                <li className="nav-item" key={index}>
                                    <a className={`nav-link ${link.active ? 'active' : ''}`} href="#!">
                                        <i className={`fas ${link.icon} me-1`}></i> {link.name}
                                    </a>
                                </li>
                            ))}
                            <li className="nav-item">
                                <button
                                    onClick={handleLogout}
                                    className="nav-link text-danger border-0 bg-transparent"
                                >
                                    <i className="fas fa-power-off me-1"></i> Salir
                                </button>
                            </li>
                        </ul>
                    </div>
                </div>
            </nav>

            {/* HEADER */}
            <header className="dashboard-header text-start">
                <div className="container">
                    <h1 className="display-5 fw-bold">Panel de Control</h1>
                    <p className="lead">Bienvenido al sistema de administración de <strong>JacketsCorp</strong>.</p>
                </div>
            </header>

            {/* MAIN */}
            <main className="container">
                <div className="row g-4">
                    <div className="col-lg-8">
                        <div className="card corp-card welcome-card p-4 h-100">
                            <h3 className="text-primary">
                                <i className="fas fa-rocket me-2"></i> Gestión de Inventario
                            </h3>
                            <p className="text-muted">
                                Conexión activa con el backend Laravel. Puedes generar reportes oficiales en formato PDF al instante.
                            </p>
                            <div className="mt-auto">
                                <button className="btn btn-corp px-4 py-2" onClick={downloadPDF}>
                                    <i className="fas fa-file-pdf me-2"></i>Descargar Reporte PDF
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="col-lg-4">
                        <div className="card corp-card stats-card text-center p-4 h-100 d-flex flex-column justify-content-center">
                            <p className="text-uppercase text-muted fw-bold mb-1">Ventas del Mes</p>
                            <div className="stats-number mb-2">
                                {loading
                                    ? <div className="spinner-border text-primary spinner-border-sm"></div>
                                    : stats.totalVentas
                                }
                            </div>
                            <p className="text-success small fw-bold mb-0">
                                <i className="fas fa-level-up-alt me-1"></i> Datos en tiempo real
                            </p>
                        </div>
                    </div>
                </div>

                {/* ATAJOS RÁPIDOS */}
                <div className="row text-center mt-5 mb-5">
                    <div className="col-12 text-start">
                        <h4 className="mb-4 fw-bold border-bottom pb-2">Atajos Rápidos</h4>
                    </div>
                    {actionCards.map((action, index) => (
                        <div className="col-md-3 col-6 mb-4" key={index}>
                            <div
                                className="card corp-card p-4 h-100"
                                style={{ cursor: 'pointer' }}
                                onClick={() => navigate(action.route)}
                            >
                                <div className={`action-icon ${action.color}`}>
                                    <i className={`fas ${action.icon} fa-2x`}></i>
                                </div>
                                <h6 className="fw-bold mb-0">{action.title}</h6>
                            </div>
                        </div>
                    ))}
                </div>
            </main>

            {/* FOOTER */}
            <footer className="main-footer">
                <div className="container text-start">
                    <div className="row g-4">
                        <div className="col-lg-4">
                            <div className="footer-brand">
                                <i className="fas fa-tshirt"></i> Jackets Corp
                            </div>
                            <p>Tu tienda de chaquetas de confianza. Calidad y estilo en cada prenda.</p>
                            <div className="social-bar mt-4">
                                <a href="#"><i className="fab fa-facebook-f"></i></a>
                                <a href="#"><i className="fab fa-instagram"></i></a>
                                <a href="#"><i className="fab fa-whatsapp"></i></a>
                            </div>
                        </div>

                        <div className="col-md-4 col-lg-2">
                            <h5 className="footer-title">Administración</h5>
                            <ul className="footer-links">
                                <li><a href="#!">Productos</a></li>
                                <li><a href="#!">Ventas</a></li>
                                <li><a href="#!">Clientes</a></li>
                            </ul>
                        </div>

                        <div className="col-md-4 col-lg-2">
                            <h5 className="footer-title">Reportes</h5>
                            <ul className="footer-links">
                                <li><a href="#!">PDF</a></li>
                                <li><a href="#!">Inventario</a></li>
                                <li><a href="#!">Estadísticas</a></li>
                            </ul>
                        </div>

                        <div className="col-md-4 col-lg-4">
                            <h5 className="footer-title">Contacto</h5>
                            <ul className="contact-info list-unstyled">
                                <li><i className="fas fa-phone"></i> +57 300 123 4567</li>
                                <li><i className="fas fa-envelope"></i> admin@jacketscorp.com</li>
                                <li><i className="fas fa-map-marker-alt"></i> Bogotá, Colombia</li>
                            </ul>
                        </div>
                    </div>

                    <div className="footer-bottom text-center">
                        © 2026 JacketsCorp - Panel de Administración
                    </div>
                </div>
            </footer>

        </div>
    );
};

export default Dashboard;