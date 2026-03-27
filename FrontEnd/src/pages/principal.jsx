import React, { useState } from 'react';
import "bootstrap/dist/css/bootstrap.min.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { useNavigate } from "react-router-dom";

const featuredProducts = [

  {
    id: 1,
    title: "Cuero Clásica",
    price: "$350.000 COP",
    img: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80",
    text: "Elegancia atemporal en cuero genuino italiano.",
    characteristics: [
      "Material: Cuero genuino italiano",
      "Tallas disponibles: XS - XXL",
      "Colores: Negro, Marrón, Camel",
      "Forro interior de seda natural",
      "Cierre YKK premium",
      "Temperatura ideal: 5°C - 20°C",
      "Cuidado: Limpieza especializada"
    ]
  },
  {
    id: 2,
    title: "Denim Moderna",
    price: "$189.000 COP",
    img: "https://images.unsplash.com/photo-1551028719-00167b16eac5?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80",
    text: "Estilo urbano con detalles en acabado premium.",
    characteristics: [
      "Material: Denim 100% algodón",
      "Tallas disponibles: S - XL",
      "Colores: Azul clásico, Negro, Gris",
      "Bolsillos laterales y pecho",
      "Lavable a máquina 30°C",
      "Temperatura ideal: 15°C - 25°C",
      "Estilo: Casual urbano"
    ]
  },
  {
    id: 3,
    title: "Impermeable",
    price: "$275.000 COP",
    img: "https://images.unsplash.com/photo-1539533018447-63fcce2678e0?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80",
    text: "Protección total contra lluvia y viento.",
    characteristics: [
      "Material: Nylon impermeabilizado",
      "Tallas disponibles: XS - 3XL",
      "Colores: Azul marino, Rojo, Verde oliva",
      "Capucha desmontable ajustable",
      "Costuras selladas 100%",
      "Temperatura ideal: 0°C - 15°C",
      "Resistencia al agua: 10.000 mm"
    ]
  },
  {
    id: 4,
    title: "Invierno Premium",
    price: "$420.000 COP",
    img: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80",
    text: "Calidez y estilo para los días más fríos.",
    characteristics: [
      "Material: Lana merino con exterior de gamuza",
      "Tallas disponibles: S - XXL",
      "Colores: Gris antracita, Beige, Burdeos",
      "Relleno de plumón 80/20",
      "Bolsillos con cierre oculto",
      "Temperatura ideal: -10°C - 5°C",
      "Rating de calidez: ★★★★★"
    ]
  },
  {
    id: 5,
    title: "Casual Ligera",
    price: "$145.000 COP",
    img: "https://images.unsplash.com/photo-1551232864-3f0890e580d9?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=80",
    text: "Perfecta para primavera y otoño.",
    characteristics: [
      "Material: Poliéster reciclado",
      "Tallas disponibles: XS - XXL",
      "Colores: Múltiples colores disponibles",
      "Ultraligera: solo 280 gramos",
      "Empaquetable en su propio bolsillo",
      "Temperatura ideal: 15°C - 25°C",
      "Certificado: Material sostenible"
    ]
  }
];

// ✅ MENÚ: solo Carrito, Seguimiento, Mis Compras, Atención al Cliente, Configuración
const menuItems = [
  { icon: "fa-shopping-cart", label: "Carrito de Compras", badge: "3" },
  { icon: "fa-truck", label: "Seguimiento de Pedido", badge: null },
  { icon: "fa-receipt", label: "Mis Compras", badge: null },
  { icon: "fa-headset", label: "Atención al Cliente", badge: null },
  { icon: "fa-cog", label: "Configuración", badge: null }
];

const Principal = () => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const openModal = (product) => setSelectedProduct(product);
  const closeModal = () => setSelectedProduct(null);
  const toggleMenu = () => setMenuOpen(!menuOpen);
  const navigate = useNavigate();
  return (
    <>
      <style>{`
        @keyframes fadeInModal {
          from { opacity: 0; transform: scale(0.96); }
          to   { opacity: 1; transform: scale(1); }
        }
        .product-img { transition: transform 0.35s ease; }
        .product-img:hover { transform: scale(1.06); }
        .sidebar-link { transition: background 0.2s; }
        .sidebar-link:hover { background: #343a40 !important; }
      `}</style>

      <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>

        {/* ======= HEADER ======= */}
        <header style={{ position: "sticky", top: 0, zIndex: 900 }}>
          <nav className="navbar navbar-dark bg-dark px-3">
            <div className="container-fluid d-flex align-items-center justify-content-between flex-wrap gap-2">

              {/* Marca */}
              <a className="navbar-brand fw-bold fs-4 mb-0" href="#">
                <i className="fas fa-tshirt me-2 text-primary"></i>Jackets Corp
              </a>

              {/* Buscador desktop */}
              <div className="d-none d-md-flex flex-grow-1 mx-4" style={{ maxWidth: 400 }}>
                <div className="input-group">
                  <input type="text" className="form-control form-control-sm" placeholder="Buscar chaquetas..." />
                  <button className="btn btn-primary btn-sm">
                    <i className="fas fa-search"></i>
                  </button>
                </div>
              </div>

              {/* Accesos rápidos desktop */}
              <div className="d-none d-md-flex align-items-center gap-3 me-2">
                <a href="#" className="text-white text-decoration-none small">
                  <i className="fas fa-tshirt me-1"></i>Productos
                </a>
                <a href="#" className="text-white text-decoration-none small position-relative">
                  <i className="fas fa-shopping-cart me-1"></i>Carrito
                  <span className="badge bg-primary rounded-pill position-absolute" style={{ top: -8, right: -10, fontSize: 10 }}>3</span>
                </a>
                <a
                  onClick={() => navigate("/login")}
                  className="text-white text-decoration-none small"
                  style={{ cursor: "pointer" }}
                >
                  <i className="fas fa-sign-in-alt me-1"></i>
                  Ingresar
                </a>
              </div>

              {/* Hamburguesa — derecha */}
              <button className="btn btn-outline-light btn-sm" onClick={toggleMenu} aria-label="Menú">
                <i className={`fas ${menuOpen ? "fa-times" : "fa-bars"}`}></i>
              </button>
            </div>

            {/* Buscador móvil */}
            <div className="d-flex d-md-none w-100 mt-2 px-1 pb-1">
              <div className="input-group">
                <input type="text" className="form-control form-control-sm" placeholder="Buscar chaquetas..." />
                <button className="btn btn-primary btn-sm"><i className="fas fa-search"></i></button>
              </div>
            </div>
          </nav>
        </header>

        {/* ======= OVERLAY ======= */}
        <div
          onClick={toggleMenu}
          style={{
            display: menuOpen ? "block" : "none",
            position: "fixed", inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 1040
          }}
        />

        {/* ======= PANEL LATERAL DERECHO ======= */}
        <div
          style={{
            position: "fixed",
            top: 0, right: 0,
            width: 290,
            height: "100vh",
            background: "#212529",
            zIndex: 1050,
            transform: menuOpen ? "translateX(0)" : "translateX(100%)",
            transition: "transform 0.3s ease",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column"
          }}
        >
          {/* Cabecera panel */}
          <div className="d-flex align-items-center justify-content-between p-3 border-bottom border-secondary">
            <span className="text-white fw-bold">
              <i className="fas fa-tshirt text-primary me-2"></i>Menú
            </span>
            <button className="btn btn-sm btn-outline-light" onClick={toggleMenu}>
              <i className="fas fa-times"></i>
            </button>
          </div>

          {/* Usuario */}
          <div className="p-3 border-bottom border-secondary">
            <div className="d-flex align-items-center gap-3">
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#0d6efd", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <i className="fas fa-user text-white"></i>
              </div>
              <div>
                <div className="text-white fw-semibold small">Bienvenido</div>
                <a href="#" className="text-primary small text-decoration-none">Inicia sesión / Regístrate</a>
              </div>
            </div>
          </div>

          {/* Opciones del menú */}
          <nav className="flex-grow-1">
            <ul className="list-unstyled m-0">
              {menuItems.map((item, i) => (
                <li key={i} style={{ borderBottom: "1px solid #2e3338" }}>
                  <a
                    href="#"
                    className="sidebar-link d-flex align-items-center justify-content-between text-white text-decoration-none px-3 py-3"
                    style={{ background: "transparent" }}
                  >
                    <span>
                      <i className={`fas ${item.icon} text-primary me-3`} style={{ width: 18 }}></i>
                      <span className="small">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="badge bg-primary">{item.badge}</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Cerrar sesión */}
          <div className="p-3 border-top border-secondary">
            <a href="#" className="btn btn-outline-danger w-100 btn-sm">
              <i className="fas fa-sign-out-alt me-2"></i>Cerrar Sesión
            </a>
          </div>
        </div>

        {/* ======= HERO ======= */}
        <section
          className="text-white text-center py-5 d-flex align-items-center justify-content-center"
          style={{ background: "linear-gradient(135deg, #0d6efd 0%, #212529 100%)", minHeight: 260 }}
        >
          <div className="container py-3">
            <h1 className="display-5 fw-bold mb-2">
              <i className="fas fa-tshirt me-2"></i>Jackets Corp
            </h1>
            <p className="lead mb-4">Las mejores chaquetas al mejor precio</p>
          </div>
        </section>

        {/* ======= PRODUCTOS ======= */}
        <main className="flex-grow-1">
          <section className="py-5 bg-light">
            <div className="container">
              <h2 className="text-center fw-bold text-dark mb-1">Nuestras Chaquetas Destacadas</h2>
              <p className="text-center text-muted mb-5">Calidad y estilo para cada ocasión</p>
              <div className="row g-4">
                {featuredProducts.map((product) => (
                  <div key={product.id} className="col-12 col-sm-6 col-md-4">
                    <div className="card h-100 shadow-sm border-0 overflow-hidden">
                      <div style={{ overflow: "hidden", height: 220 }}>
                        <img
                          src={product.img}
                          className="card-img-top product-img"
                          alt={product.title}
                          style={{ height: "100%", width: "100%", objectFit: "cover" }}
                        />
                      </div>
                      <div className="card-body d-flex flex-column">
                        <h5 className="card-title fw-bold text-dark">{product.title}</h5>
                        <p className="card-text small text-muted flex-grow-1">{product.text}</p>
                        <div className="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
                          <span className="fw-bold text-primary fs-5">{product.price}</span>
                          <div className="d-flex gap-2">
                            <button className="btn btn-sm btn-primary" onClick={() => openModal(product)}>
                              <i className="fas fa-eye me-1"></i>Ver Detalles
                            </button>
                            <button className="btn btn-sm btn-outline-secondary">
                              <i className="fas fa-cart-plus"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>

        {/* ======= MODAL PANTALLA COMPLETA ======= */}
        {selectedProduct && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2000,
              background: "rgba(0,0,0,0.92)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 12,
              overflowY: "auto"
            }}
            onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}
          >
            <div
              style={{
                background: "#fff",
                borderRadius: 12,
                width: "100%",
                maxWidth: 880,
                maxHeight: "96vh",
                overflowY: "auto",
                boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
                animation: "fadeInModal 0.25s ease"
              }}
            >
              {/* Header modal */}
              <div
                className="d-flex justify-content-between align-items-center p-3 text-white"
                style={{ background: "#212529", borderRadius: "12px 12px 0 0" }}
              >
                <span className="fw-bold fs-5">
                  <i className="fas fa-tshirt text-primary me-2"></i>
                  {selectedProduct.title}
                </span>
                <button className="btn btn-sm btn-outline-light" onClick={closeModal}>
                  <i className="fas fa-times me-1"></i>Cerrar
                </button>
              </div>

              {/* Cuerpo */}
              <div className="row g-0">
                {/* Imagen */}
                <div className="col-12 col-md-5">
                  <img
                    src={selectedProduct.img}
                    alt={selectedProduct.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover", minHeight: 300 }}
                  />
                </div>

                {/* Info */}
                <div className="col-12 col-md-7 p-4 d-flex flex-column">
                  <h3 className="fw-bold text-dark mb-1">{selectedProduct.title}</h3>
                  <p className="text-muted mb-3">{selectedProduct.text}</p>

                  {/* Precio */}
                  <div className="p-3 mb-4 rounded" style={{ background: "#e7f1ff", border: "2px solid #0d6efd" }}>
                    <div className="text-muted small mb-1">Precio</div>
                    <div className="text-primary fw-bold" style={{ fontSize: 30 }}>{selectedProduct.price}</div>
                    <div className="text-muted small mt-1">
                      <i className="fas fa-truck me-1 text-success"></i>Envío gratis a todo el país
                    </div>
                  </div>

                  {/* Características */}
                  <h6 className="fw-bold text-dark mb-2">
                    <i className="fas fa-list-check me-2 text-primary"></i>Características
                  </h6>
                  <ul className="list-unstyled mb-4">
                    {selectedProduct.characteristics.map((c, i) => (
                      <li
                        key={i}
                        className="py-2 d-flex align-items-center gap-2"
                        style={{ borderBottom: "1px solid #f0f0f0" }}
                      >
                        <i className="fas fa-check-circle text-success" style={{ fontSize: 13, flexShrink: 0 }}></i>
                        <span className="small text-dark">{c}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Acciones */}
                  <div className="d-flex gap-2 flex-wrap mt-auto">
                    <button className="btn btn-primary flex-grow-1">
                      <i className="fas fa-cart-plus me-2"></i>Agregar al Carrito
                    </button>
                    <button className="btn btn-success flex-grow-1">
                      <i className="fas fa-bolt me-2"></i>Comprar Ahora
                    </button>
                    <button className="btn btn-outline-secondary">
                      <i className="fas fa-heart"></i>
                    </button>
                  </div>

                  {/* Cerrar abajo */}
                  <button className="btn btn-outline-danger mt-3 w-100" onClick={closeModal}>
                    <i className="fas fa-times me-2"></i>Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======= FOOTER ======= */}
        <footer className="bg-dark text-white pt-5 pb-3">
          <div className="container">
            <div className="row g-4">

              {/* Empresa */}
              <div className="col-12 col-md-4">
                <h5 className="fw-bold mb-3">
                  <i className="fas fa-tshirt text-primary me-2"></i>Jackets Corp
                </h5>
                <p className="text-secondary small">
                  Tu tienda de chaquetas de confianza. Calidad, estilo y comodidad en cada prenda.
                </p>
                <div className="d-flex gap-3 mt-3">
                  <a href="#" className="text-secondary fs-5 text-decoration-none"><i className="fab fa-facebook"></i></a>
                  <a href="#" className="text-secondary fs-5 text-decoration-none"><i className="fab fa-instagram"></i></a>
                  <a href="#" className="text-secondary fs-5 text-decoration-none"><i className="fab fa-tiktok"></i></a>
                  <a href="#" className="text-secondary fs-5 text-decoration-none"><i className="fab fa-whatsapp"></i></a>
                </div>
              </div>

              {/* Links Tienda */}
              <div className="col-6 col-md-2">
                <h6 className="fw-semibold mb-3">Tienda</h6>
                <ul className="list-unstyled">
                  {["Chaquetas", "Ofertas", "Novedades", "Marcas"].map(l => (
                    <li key={l} className="mb-2"><a href="#" className="text-secondary text-decoration-none small">{l}</a></li>
                  ))}
                </ul>
              </div>

              {/* Links Ayuda */}
              <div className="col-6 col-md-2">
                <h6 className="fw-semibold mb-3">Ayuda</h6>
                <ul className="list-unstyled">
                  {["Seguimiento", "Devoluciones", "Garantía", "FAQ"].map(l => (
                    <li key={l} className="mb-2"><a href="#" className="text-secondary text-decoration-none small">{l}</a></li>
                  ))}
                </ul>
              </div>

              {/* Contacto */}
              <div className="col-12 col-md-4">
                <h6 className="fw-semibold mb-3">Contáctanos</h6>
                <ul className="list-unstyled">
                  <li className="mb-2 d-flex align-items-center gap-2">
                    <i className="fas fa-phone text-primary" style={{ width: 18 }}></i>
                    <span className="text-secondary small">0000000000</span>
                  </li>
                  <li className="mb-2 d-flex align-items-center gap-2">
                    <i className="fas fa-envelope text-primary" style={{ width: 18 }}></i>
                    <span className="text-secondary small">use@gmail.noteimporta</span>
                  </li>
                  <li className="mb-2 d-flex align-items-center gap-2">
                    <i className="fas fa-clock text-primary" style={{ width: 18 }}></i>
                    <span className="text-secondary small">Lun – Sáb: 8:00am – 6:00pm</span>
                  </li>
                  <li className="mb-2 d-flex align-items-center gap-2">
                    <i className="fas fa-map-marker-alt text-primary" style={{ width: 18 }}></i>
                    <span className="text-secondary small">Colombia</span>
                  </li>
                </ul>
              </div>
            </div>

            <hr className="border-secondary mt-4" />

            <div className="d-flex flex-column flex-md-row justify-content-between align-items-center gap-2">
              <p className="text-secondary small mb-0">© 2024 Jackets Corp. Todos los derechos reservados.</p>
              <div className="d-flex gap-3">
                <a href="#" className="text-secondary small text-decoration-none">Política de Privacidad</a>
                <a href="#" className="text-secondary small text-decoration-none">Términos y Condiciones</a>
              </div>
            </div>
          </div>
        </footer>

      </div>
    </>
  );
};

export default Principal;