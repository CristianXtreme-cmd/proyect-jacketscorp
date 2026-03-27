import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContextInstance';
import './Dashboarduser.css';

const Dashboarduser = () => {
    const navigate = useNavigate();
    const { logout } = useContext(AuthContext);

    const handleLogout = async () => {
        await logout();
        navigate('/login', { replace: true });
    };

    const navLinks = [
        { name: 'Inicio',      icon: 'fa-home',          active: true,  goBack: true },
        { name: 'Productos',   icon: 'fa-tshirt',                        route: '/Productos' },
        { name: 'Mis pedidos', icon: 'fa-box',                           route: '/pedidos' },
    ];

    const actionCards = [
        { title: 'Ver Chaquetas',      icon: 'fa-tshirt',          color: 'text-primary', route: '/Productos' },
        { title: 'Agendar Cita',       icon: 'fa-user',            color: 'text-info',    route: '/perfil' },
        { title: 'Realizar Pedido',    icon: 'fa-clipboard-list',  color: 'text-info',    route: '/pedidos' },
    ];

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
                        <ul className="navbar-nav ms-auto align-items-center">
                            {navLinks.map((link, index) => (
                                <li className="nav-item" key={index}>
                                    <a
                                        className={`nav-link ${link.active ? 'active fw-bold' : ''}`}
                                        href="#!"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            if (link.goBack) {
                                                navigate(-1);
                                            } else if (link.route) {
                                                navigate(link.route);
                                            }
                                        }}
                                    >
                                        <i className={`fas ${link.icon} me-1`}></i> {link.name}
                                    </a>
                                </li>
                            ))}
                            <li className="nav-item ms-lg-3">
                                <button
                                    onClick={handleLogout}
                                    className="btn btn-outline-danger btn-sm px-3"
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
                    <h1 className="display-5 fw-bold">Bienvenido a JacketsCorp</h1>
                    <p className="lead">Explora nuestras chaquetas y revisa tus pedidos fácilmente.</p>
                </div>
            </header>

            {/* MAIN */}
            <main className="container">
                <div className="row g-4">
                    <div className="col-lg-8">
                        <div className="card card-custom welcome-card p-4 h-100">
                            <h3 className="text-primary">
                                <i className="fas fa-store me-2"></i> Explorar Tienda
                            </h3>
                            <p className="text-muted">
                                Descubre nuestras últimas colecciones de chaquetas con envíos a todo el país.
                            </p>
                            <div className="mt-auto">
                                {/* ✅ CORREGIDO: onClick con navigate */}
                                <button
                                    className="btn btn-corp"
                                    onClick={() => navigate('/Productos')}
                                >
                                    Ver Productos
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="col-lg-4">
                        <div className="card card-custom text-center p-4 h-100 d-flex flex-column justify-content-center">
                            <p className="text-muted fw-bold mb-1">Pedidos Realizados</p>
                            <div className="stats-number">5</div>
                            <p className="text-success small fw-bold mb-0">Último pedido hace 3 días</p>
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
                            {/* ✅ CORREGIDO: onClick usa action.route para navegar */}
                            <div
                                className="card card-custom p-4 h-100"
                                style={{ cursor: 'pointer' }}
                                onClick={() => action.route && navigate(action.route)}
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
                            <p>Tu tienda de chaquetas de confianza. Calidad garantizada en cada costura.</p>
                            <div className="social-bar mt-4">
                                <a href="#"><i className="fab fa-facebook-f"></i></a>
                                <a href="#"><i className="fab fa-instagram"></i></a>
                                <a href="#"><i className="fab fa-whatsapp"></i></a>
                            </div>
                        </div>

                        <div className="col-md-4 col-lg-2">
                            <h5 className="footer-title">Tienda</h5>
                            <ul className="footer-links">
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/Productos'); }}>Chaquetas</a></li>
                                <li><a href="#!">Ofertas</a></li>
                                <li><a href="#!">Novedades</a></li>
                            </ul>
                        </div>

                        <div className="col-md-4 col-lg-2">
                            <h5 className="footer-title">Ayuda</h5>
                            <ul className="footer-links">
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/pedidos'); }}>Seguimiento</a></li>
                                <li><a href="#!">Devoluciones</a></li>
                                <li><a href="#!">FAQ</a></li>
                            </ul>
                        </div>

                        <div className="col-md-4 col-lg-4">
                            <h5 className="footer-title">Contacto</h5>
                            <ul className="contact-info list-unstyled">
                                <li><i className="fas fa-phone"></i> +57 300 123 4567</li>
                                <li><i className="fas fa-envelope"></i> contacto@jacketscorp.com</li>
                                <li><i className="fas fa-map-marker-alt"></i> Bogotá, Colombia</li>
                            </ul>
                        </div>
                    </div>

                    <div className="footer-bottom text-center">
                        © 2026 JacketsCorp - Panel de Usuario
                    </div>
                </div>
            </footer>

        </div>
    );
};

export default Dashboarduser;