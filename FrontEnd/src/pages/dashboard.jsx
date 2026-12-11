import React, { useState, useEffect, useRef, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContextInstance';
import axios from 'axios';
import { generateAdminExecutivePDF } from '../utils/adminReportPdf';
import './Dashboard.css';

const API_URL = "http://127.0.0.1:8000/api";

const MESES_ES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const DIAS_SEMANA_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const formatDateKey = (year, monthIndex, day) => {
    const m = String(monthIndex + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
};

const getTodayKey = () => {
    const now = new Date();
    return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
};

const normalizeEstadoCita = (estadoRaw) => {
    const lower = String(estadoRaw || 'Pendiente').trim().toLowerCase();
    if (lower.startsWith('confirm')) return 'Confirmada';
    if (lower.startsWith('complet')) return 'Completada';
    if (lower.startsWith('cancel')) return 'Cancelada';
    return 'Pendiente';
};

const getEstadoBadgeClass = (estado) => {
    if (estado === 'Confirmada') return 'cal-badge--confirmada';
    if (estado === 'Completada') return 'cal-badge--completada';
    if (estado === 'Cancelada') return 'cal-badge--cancelada';
    return 'cal-badge--pendiente';
};

const getStoredToken = () => {
    const keys = ['token', 'auth_token', 'access_token', 'jwt', 'bearer_token'];
    for (const k of keys) {
        const v = localStorage.getItem(k);
        if (v && typeof v === 'string' && v.trim() !== '') {
            return v.replace(/^Bearer\s+/i, '').trim();
        }
    }
    return '';
};

const clearStoredSession = () => {
    ['token', 'auth_token', 'access_token', 'jwt', 'bearer_token', 'user'].forEach((k) =>
        localStorage.removeItem(k)
    );
};

const Dashboard = () => {
    const [stats, setStats] = useState({
        totalVentas: 0,
        totalProductos: 0,
        totalIngresos: 0,
        stockCritico: 0,
        ventasMensuales: [],
        topProductos: [],
        productosStock: [],
    });
    const [citasAgenda, setCitasAgenda] = useState([]);
    const [loadingCitas, setLoadingCitas] = useState(true);

    const now = useMemo(() => new Date(), []);
    const [calYear, setCalYear] = useState(now.getFullYear());
    const [calMonth, setCalMonth] = useState(now.getMonth());
    const [selectedDateKey, setSelectedDateKey] = useState(getTodayKey());

    const [adminUser, setAdminUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [downloadingPDF, setDownloadingPDF] = useState(false);

    const navigate = useNavigate();
    const { logout } = useContext(AuthContext);

    const hasFetched = useRef(false);

    const getAuthHeaders = () => {
        const token = getStoredToken();
        return {
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
            'Accept': 'application/json',
        };
    };

    useEffect(() => {
        if (hasFetched.current) return;
        hasFetched.current = true;

        const fetchDashboardData = async () => {
            const token = getStoredToken();
            if (!token) {
                clearStoredSession();
                navigate('/login', { replace: true });
                return;
            }

            const headers = getAuthHeaders();

            try {
                const meRes = await fetch(`${API_URL}/me`, { headers });
                if (!meRes.ok) {
                    clearStoredSession();
                    navigate('/login', { replace: true });
                    return;
                }

                const meData = await meRes.json();
                const u = meData?.user || meData?.data || meData;

                // Si no es administrador, redirigir al dashboard de usuario
                if (String(u?.role || '').toLowerCase() !== 'admin') {
                    navigate('/dashboarduser', { replace: true });
                    return;
                }

                setAdminUser(u);

                const [basicRes, adminRes, citasRes] = await Promise.allSettled([
                    axios.get(`${API_URL}/dashboard-stats`, { headers }),
                    axios.get(`${API_URL}/admin/reports/dashboard`, { headers }),
                    axios.get(`${API_URL}/citas`, { headers }),
                ]);

                const basicData = basicRes.status === 'fulfilled' ? basicRes.value.data : {};
                const adminPayload =
                    adminRes.status === 'fulfilled' && adminRes.value.data?.success
                        ? adminRes.value.data.data || {}
                        : {};

                const ventasMesReales = Array.isArray(adminPayload.ventas_mensuales)
                    ? adminPayload.ventas_mensuales.filter(
                          (m) => Number(m.total || 0) > 0 || Number(m.cantidad_ventas || 0) > 0
                      )
                    : [];

                setStats({
                    totalVentas: basicData.ventas ?? adminPayload.total_ventas_count ?? 0,
                    totalProductos: basicData.productos ?? 0,
                    totalIngresos: Number(adminPayload.total_ingresos ?? 0),
                    stockCritico: Number(adminPayload.stock_critico_count ?? 0),
                    ventasMensuales: ventasMesReales,
                    topProductos: Array.isArray(adminPayload.top_productos)
                        ? adminPayload.top_productos
                        : [],
                    productosStock: Array.isArray(adminPayload.productos_stock)
                        ? adminPayload.productos_stock
                        : [],
                });

                if (citasRes.status === 'fulfilled') {
                    const rawCitas = Array.isArray(citasRes.value.data)
                        ? citasRes.value.data
                        : citasRes.value.data?.data || [];
                    setCitasAgenda(Array.isArray(rawCitas) ? rawCitas : []);
                } else {
                    setCitasAgenda([]);
                }
            } catch (error) {
                console.error("Error conectando a Laravel:", error);
                setStats((prev) => ({
                    ...prev,
                    totalVentas: 0,
                    totalProductos: 0,
                }));
                setCitasAgenda([]);
            } finally {
                setLoading(false);
                setLoadingCitas(false);
            }
        };

        fetchDashboardData();
    }, [navigate]);

    const handleLogout = async () => {
        if (logout) await logout();
        clearStoredSession();
        navigate('/login', { replace: true });
    };

    const citasByDate = useMemo(() => {
        const map = new Map();
        citasAgenda.forEach((cita) => {
            const key = String(cita?.fecha || '').slice(0, 10);
            if (!key) return;
            const estadoNorm = normalizeEstadoCita(cita?.estado);
            const current = map.get(key) || {
                items: [],
                total: 0,
                Pendiente: 0,
                Confirmada: 0,
                Completada: 0,
                Cancelada: 0,
            };
            current.items.push({ ...cita, estadoNormalizado: estadoNorm });
            current.total += 1;
            current[estadoNorm] = (current[estadoNorm] || 0) + 1;
            map.set(key, current);
        });
        return map;
    }, [citasAgenda]);

    const calendarCells = useMemo(() => {
        const firstDayOfMonth = new Date(calYear, calMonth, 1);
        const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // Lunes = 0
        const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

        const cells = [];
        for (let i = 0; i < startOffset; i++) {
            cells.push({ empty: true, key: `empty-start-${i}` });
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dateKey = formatDateKey(calYear, calMonth, day);
            const summary = citasByDate.get(dateKey) || {
                items: [],
                total: 0,
                Pendiente: 0,
                Confirmada: 0,
                Completada: 0,
                Cancelada: 0,
            };
            cells.push({
                empty: false,
                day,
                dateKey,
                summary,
            });
        }

        return cells;
    }, [calYear, calMonth, citasByDate]);

    const selectedDaySummary = useMemo(() => {
        return citasByDate.get(selectedDateKey) || {
            items: [],
            total: 0,
            Pendiente: 0,
            Confirmada: 0,
            Completada: 0,
            Cancelada: 0,
        };
    }, [citasByDate, selectedDateKey]);

    const handlePrevMonth = () => {
        if (calMonth === 0) {
            setCalMonth(11);
            setCalYear((y) => y - 1);
        } else {
            setCalMonth((m) => m - 1);
        }
    };

    const handleNextMonth = () => {
        if (calMonth === 11) {
            setCalMonth(0);
            setCalYear((y) => y + 1);
        } else {
            setCalMonth((m) => m + 1);
        }
    };

    const handleJumpToday = () => {
        const hoy = new Date();
        setCalYear(hoy.getFullYear());
        setCalMonth(hoy.getMonth());
        setSelectedDateKey(getTodayKey());
    };

    const navLinks = [
        { name: 'Inicio', icon: 'fa-home', route: '/dashboard', active: true },
        { name: 'Página Principal', icon: 'fa-store', route: '/' },
        { name: 'Inventario', icon: 'fa-box', route: '/inventario' },
        { name: 'Verificar Pedido', icon: 'fa-qrcode', route: '/verificar-pedido' },
    ];

    const actionCards = [
        { title: 'Productos',        icon: 'fa-tshirt',         color: 'text-primary',   route: '/Productos' },
        { title: 'Inventario',       icon: 'fa-boxes',          color: 'text-purple',    route: '/inventario' },
        { title: 'Generar Reporte',  icon: 'fa-file-pdf',       color: 'text-danger',    route: '/DashboardReportes' },
        { title: 'Ventas',           icon: 'fa-wallet',         color: 'text-success',   route: '/VentasDashboard' },
        { title: 'Clientes',         icon: 'fa-user',           color: 'text-warning',   route: '/Clientes' },
        { title: 'Usuarios',         icon: 'fa-users-cog',      color: 'text-primary',   route: '/usuarios' },
        { title: 'Pedido',           icon: 'fa-clipboard-list', color: 'text-info',      route: '/pedidos' },
        { title: 'Verificar Pedido', icon: 'fa-qrcode',         color: 'text-success',   route: '/verificar-pedido' },
        { title: 'Devoluciones',     icon: 'fa-undo',           color: 'text-secondary', route: '/devoluciones' },
        { title: 'Citas',            icon: 'fa-calendar-check', color: 'text-primary',   route: '/citas' },
    ];

    const downloadPDF = async () => {
        setDownloadingPDF(true);
        try {
            await generateAdminExecutivePDF({
                stats,
                citasAgenda,
                adminUser,
                headers: getAuthHeaders(),
            });
        } catch (error) {
            console.error('Error generando reporte PDF ejecutivo:', error);
        } finally {
            setDownloadingPDF(false);
        }
    };

    const hoyKey = getTodayKey();

    return (
        <div className="dashboard-layout">

            <nav className="custom-navbar">
                <div className="navbar-container">
                    <a
                        className="corp-brand"
                        href="#!"
                        onClick={(e) => {
                            e.preventDefault();
                            navigate('/');
                        }}
                        title="Ir a Página Principal"
                    >
                        Jackets<span>Corp</span>
                    </a>

                    <ul className="nav-menu">
                        {navLinks.map((link, index) => (
                            <li key={index} className="nav-item">
                                <a
                                    className={`nav-link-item ${link.active ? 'active' : ''}`}
                                    href="#!"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        if (link.route) navigate(link.route);
                                    }}
                                >
                                    <i className={`fas ${link.icon}`}></i> {link.name}
                                </a>
                            </li>
                        ))}
                        <li className="nav-item">
                            <button onClick={handleLogout} className="nav-logout-btn">
                                <i className="fas fa-power-off"></i> Salir
                            </button>
                        </li>
                    </ul>
                </div>
            </nav>

            <header className="custom-header">
                <div className="header-container">
                    <h1 className="header-title">Panel de Control</h1>
                    <p className="header-subtitle">
                        {adminUser?.name ? `${adminUser.name} · ` : ''}
                        Sistema de administración de <strong>JacketsCorp</strong>.
                    </p>
                </div>
            </header>

            <main className="main-content-wrapper">
                <div className="stats-grid-row">

                    <div className="main-stats-card welcome-card">
                        <h3 className="card-title-blue">
                            <i className="fas fa-rocket"></i> Información General del Sistema
                        </h3>
                        <p className="card-description">
                            Conexión activa con el backend Laravel. Exporta un reporte ejecutivo integral en PDF con KPIs, ventas mensuales, rotación de productos, inventario, pedidos verificados y agenda de citas.
                        </p>
                        <div className="card-action-area">
                            <button
                                className="btn-corp-action"
                                onClick={downloadPDF}
                                disabled={downloadingPDF}
                            >
                                <i className="fas fa-file-pdf"></i>{' '}
                                {downloadingPDF ? 'Generando PDF...' : 'Descargar Reporte PDF'}
                            </button>
                        </div>
                    </div>

                    <div className="side-stats-card text-center-card">
                        <p className="stats-label">Ventas del Mes</p>
                        <div className="stats-number-value">
                            {loading
                                ? <div className="custom-spinner"></div>
                                : stats.totalVentas
                            }
                        </div>
                        <p className="stats-indicator-success">
                            <i className="fas fa-level-up-alt"></i> Datos en tiempo real
                        </p>
                    </div>

                </div>

                {/* CALENDARIO DE CITAS DEL ADMINISTRADOR */}
                <section className="admin-calendar-section">
                    <div className="admin-calendar-header">
                        <div>
                            <h4 className="shortcuts-title" style={{ marginBottom: 4 }}>
                                <i className="fas fa-calendar-alt"></i> Calendario de Citas
                            </h4>
                            <div className="cal-legend">
                                <span className="cal-legend-item">
                                    <i className="cal-dot cal-dot--pendiente"></i> Pendiente
                                </span>
                                <span className="cal-legend-item">
                                    <i className="cal-dot cal-dot--confirmada"></i> Confirmada
                                </span>
                                <span className="cal-legend-item">
                                    <i className="cal-dot cal-dot--completada"></i> Completada
                                </span>
                                <span className="cal-legend-item">
                                    <i className="cal-dot cal-dot--cancelada"></i> Cancelada
                                </span>
                            </div>
                        </div>

                        <div className="cal-controls">
                            <button type="button" className="cal-nav-btn" onClick={handlePrevMonth}>
                                <i className="fas fa-chevron-left"></i>
                            </button>
                            <span className="cal-month-label">
                                {MESES_ES[calMonth]} {calYear}
                            </span>
                            <button type="button" className="cal-nav-btn" onClick={handleNextMonth}>
                                <i className="fas fa-chevron-right"></i>
                            </button>
                            <button type="button" className="cal-today-btn" onClick={handleJumpToday}>
                                Hoy
                            </button>
                        </div>
                    </div>

                    {loadingCitas ? (
                        <div className="cal-loading-box">Cargando agenda en calendario...</div>
                    ) : (
                        <div className="admin-calendar-layout">
                            <div className="cal-grid-wrapper">
                                <div className="cal-weekdays">
                                    {DIAS_SEMANA_ES.map((dia) => (
                                        <div key={dia} className="cal-weekday">
                                            {dia}
                                        </div>
                                    ))}
                                </div>

                                <div className="cal-days-grid">
                                    {calendarCells.map((cell) => {
                                        if (cell.empty) {
                                            return <div key={cell.key} className="cal-day-cell is-empty"></div>;
                                        }

                                        const isToday = cell.dateKey === hoyKey;
                                        const isSelected = cell.dateKey === selectedDateKey;
                                        const { total, Pendiente, Confirmada, Completada, Cancelada } = cell.summary;

                                        return (
                                            <button
                                                key={cell.dateKey}
                                                type="button"
                                                onClick={() => setSelectedDateKey(cell.dateKey)}
                                                className={`cal-day-cell ${isToday ? 'is-today' : ''} ${
                                                    isSelected ? 'is-selected' : ''
                                                } ${total > 0 ? 'has-citas' : ''}`}
                                            >
                                                <div className="cal-day-top">
                                                    <span className="cal-day-num">{cell.day}</span>
                                                    {total > 0 && (
                                                        <span className="cal-day-total">{total}</span>
                                                    )}
                                                </div>

                                                {total > 0 && (
                                                    <div className="cal-day-pills">
                                                        {Pendiente > 0 && (
                                                            <span className="cal-pill cal-pill--pendiente">
                                                                P: {Pendiente}
                                                            </span>
                                                        )}
                                                        {Confirmada > 0 && (
                                                            <span className="cal-pill cal-pill--confirmada">
                                                                C: {Confirmada}
                                                            </span>
                                                        )}
                                                        {Completada > 0 && (
                                                            <span className="cal-pill cal-pill--completada">
                                                                Ok: {Completada}
                                                            </span>
                                                        )}
                                                        {Cancelada > 0 && (
                                                            <span className="cal-pill cal-pill--cancelada">
                                                                X: {Cancelada}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <aside className="cal-detail-panel">
                                <div className="cal-detail-top">
                                    <h5 className="cal-detail-title">Citas del {selectedDateKey}</h5>
                                    <span className="cal-detail-count">
                                        {selectedDaySummary.total} agendada(s)
                                    </span>
                                </div>

                                <div className="cal-summary-mini">
                                    <span>Pendientes: <strong>{selectedDaySummary.Pendiente}</strong></span>
                                    <span>Confirmadas: <strong>{selectedDaySummary.Confirmada}</strong></span>
                                    <span>Completadas: <strong>{selectedDaySummary.Completada}</strong></span>
                                    <span>Canceladas: <strong>{selectedDaySummary.Cancelada}</strong></span>
                                </div>

                                {selectedDaySummary.items.length === 0 ? (
                                    <p className="cal-empty-msg">
                                        No hay citas registradas para esta fecha.
                                    </p>
                                ) : (
                                    <div className="cal-citas-list">
                                        {selectedDaySummary.items.map((cita) => (
                                            <div key={cita.id} className="cal-cita-item">
                                                <div className="cal-cita-row">
                                                    <strong>{cita.hora || '--:--'}</strong>
                                                    <span className={`cal-badge ${getEstadoBadgeClass(cita.estadoNormalizado)}`}>
                                                        {cita.estadoNormalizado}
                                                    </span>
                                                </div>
                                                <div className="cal-cita-cliente">
                                                    {cita.nombre_cliente || 'Cliente'}
                                                </div>
                                                <div className="cal-cita-servicio">
                                                    {cita.tipo_servicio} · {cita.modalidad || 'Presencial'}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <button
                                    type="button"
                                    className="cal-manage-btn"
                                    onClick={() => navigate('/citas')}
                                >
                                    <i className="fas fa-external-link-alt"></i> Gestionar en Citas
                                </button>
                            </aside>
                        </div>
                    )}
                </section>

                <section className="shortcuts-section">
                    <h4 className="shortcuts-title">Atajos Rápidos</h4>
                    <div className="shortcuts-grid">
                        {actionCards.map((action, index) => (
                            <div
                                className="shortcut-card"
                                key={index}
                                onClick={() => navigate(action.route)}
                            >
                                <div className={`shortcut-icon-wrapper ${action.color}`}>
                                    <i className={`fas ${action.icon} fa-2x`}></i>
                                </div>
                                <h6 className="shortcut-card-text">{action.title}</h6>
                            </div>
                        ))}
                    </div>
                </section>
            </main>

            <footer className="custom-footer">
                <div className="footer-container">
                    <div className="footer-grid">

                        <div className="footer-col-brand">
                            <div className="footer-brand-title">
                                <i className="fas fa-tshirt"></i> Jackets Corp
                            </div>
                            <p className="footer-brand-desc">Tu tienda de chaquetas de confianza. Calidad y estilo en cada prenda.</p>
                            <div className="footer-social-bar">
                                <a href="#!"><i className="fab fa-facebook-f"></i></a>
                                <a href="#!"><i className="fab fa-instagram"></i></a>
                                <a href="#!"><i className="fab fa-whatsapp"></i></a>
                            </div>
                        </div>

                        <div className="footer-col-links">
                            <h5 className="footer-section-title">Administración</h5>
                            <ul className="footer-links-list">
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/'); }}>Página Principal</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/Productos'); }}>Productos</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/inventario'); }}>Inventario</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/VentasDashboard'); }}>Ventas</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/Clientes'); }}>Clientes</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/verificar-pedido'); }}>Verificar Pedido</a></li>
                            </ul>
                        </div>

                        <div className="footer-col-links">
                            <h5 className="footer-section-title">Reportes</h5>
                            <ul className="footer-links-list">
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); downloadPDF(); }}>PDF</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/inventario'); }}>Inventario</a></li>
                                <li><a href="#!" onClick={(e) => { e.preventDefault(); navigate('/DashboardReportes'); }}>Estadísticas</a></li>
                            </ul>
                        </div>

                        <div className="footer-col-contact">
                            <h5 className="footer-section-title">Contacto</h5>
                            <ul className="footer-contact-list">
                                <li><i className="fas fa-phone"></i> +57 300 123 4567</li>
                                <li><i className="fas fa-envelope"></i> jacketscorp@gmail.com</li>
                                <li><i className="fas fa-map-marker-alt"></i> Bogotá, Colombia</li>
                            </ul>
                        </div>

                    </div>

                    <div className="footer-bottom-bar">
                        © 2026 JacketsCorp - Panel de Administración
                    </div>
                </div>
            </footer>

        </div>
    );
};

export default Dashboard;