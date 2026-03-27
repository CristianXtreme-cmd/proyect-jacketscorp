import React, { useState, useEffect, useCallback } from "react";
import "./Productos.css"; // Asegúrate de tener este archivo CSS creado

// ─── CONFIGURACIÓN DE API ───────────────────────
const API_URL = "http://localhost:8000/api/products";

// ─── HELPERS ───────────────────────────────────
function formatPrice(price) {
  return "$" + Number(price).toLocaleString("es-CO") + " COP";
}

// ─── SUB-COMPONENTES ────────────────────────────

// 1. Tarjeta de Producto Individual
function ProductCard({ product, onOpenModal }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="jc-card" onClick={() => onOpenModal(product)}>
      {product.imagen && !imgError ? (
        <img
          className="jc-card-img"
          src={product.imagen}
          alt={product.nombre}
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="jc-card-img-placeholder">🧥</div>
      )}

      <div className="jc-card-body">
        <h3 className="jc-card-name">{product.nombre}</h3>
        <p className="jc-card-desc">{product.descripcion}</p>
        <div className="jc-card-tags">
          {product.talla && <span className="tag-badge">{product.talla}</span>}
          {product.color && <span className="tag-badge">{product.color}</span>}
        </div>
      </div>

      <div className="jc-card-footer">
        <span className="jc-price">{formatPrice(product.precio)}</span>
        <button
          className="jc-btn-details"
          onClick={(e) => {
            e.stopPropagation(); // Evita que se dispare el onClick del div padre
            onOpenModal(product);
          }}
        >
          👁 Ver Detalles
        </button>
      </div>
    </div>
  );
}

// 2. Modal de Detalle de Producto
function ProductModal({ product, onClose }) {
  const [imgError, setImgError] = useState(false);

  // Bloquear scroll de la página trasera al abrir el modal y cerrar con ESC
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEsc);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div className="jc-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="jc-modal">
        {/* Header Modal */}
        <div className="jc-modal-header">
          <h2 className="jc-modal-header-title">
            <span>👕</span> {product.nombre}
          </h2>
          <button className="jc-btn-close" onClick={onClose}>✕</button>
        </div>

        {/* Body Modal */}
        <div className="jc-modal-body">
          {product.imagen && !imgError ? (
            <img
              className="jc-modal-img"
              src={product.imagen}
              alt={product.nombre}
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="jc-modal-img-placeholder">🧥</div>
          )}

          <div className="jc-modal-info">
            <h2 className="jc-modal-name">{product.nombre}</h2>
            <p className="jc-modal-desc">{product.descripcion}</p>

            <div className="jc-modal-price-box">
              <div className="jc-modal-price-label">Precio</div>
              <div className="jc-modal-price-value">{formatPrice(product.precio)}</div>
              <div className="jc-modal-shipping">🚚 Envío gratis a nivel nacional</div>
            </div>

            <div className="jc-modal-features">
              <div className="jc-modal-features-title">≡ Especificaciones</div>
              <ul>
                <li><span className="jc-check">✅</span> <b>Talla:</b> {product.talla || "N/A"}</li>
                <li><span className="jc-check">✅</span> <b>Color:</b> {product.color || "N/A"}</li>
                <li><span className="jc-check">✅</span> Garantía JacketsCorp de 3 meses</li>
                <li><span className="jc-check">✅</span> Materiales Premium</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer Modal */}
        <div className="jc-modal-footer">
          <button className="jc-btn-close-bottom" onClick={onClose}>
            Cerrar Ventana
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── COMPONENTE PRINCIPAL ───────────────────────
export default function Productos() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelected] = useState(null);

  // Carga de productos desde el backend
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error("Error en la respuesta del servidor");
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : data.data || []);
      } catch (err) {
        console.error("Error cargando productos:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const handleOpenModal = useCallback((product) => setSelected(product), []);
  const handleCloseModal = useCallback(() => setSelected(null), []);

  return (
    <div className="jc-page text-start">
      {/* NAVBAR */}
      <nav className="jc-nav">
        <span className="jc-logo">
          JACKETS<span>CORP</span>
        </span>
        <ul className="jc-nav-links">
          <li><a href="#inicio">🏠 Inicio</a></li>
          <li><a href="#inventario">📦 Inventario</a></li>
          <li><a href="#salir" className="accent">⏻ Salir</a></li>
        </ul>
      </nav>

      {/* HERO */}
      <header className="jc-hero">
        <h1>Nuestras Chaquetas<br />Destacadas</h1>
        <p>Calidad y estilo para cada ocasión</p>
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main className="jc-products-section">
        <p className="jc-section-label">Colección 2026</p>
        <h2 className="jc-section-title">Todos los Productos</h2>

        {/* Loader */}
        {loading && (
          <div className="jc-loading">
            <div className="jc-spinner" />
            Sincronizando catálogo...
          </div>
        )}

        {/* Estado Vacío */}
        {!loading && products.length === 0 && (
          <div className="jc-error">No hay productos disponibles en este momento.</div>
        )}

        {/* Cuadrícula de productos */}
        {!loading && products.length > 0 && (
          <div className="jc-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenModal={handleOpenModal}
              />
            ))}
          </div>
        )}
      </main>

      {/* MODAL DETALLES */}
      {selectedProduct && (
        <ProductModal product={selectedProduct} onClose={handleCloseModal} />
      )}

      {/* FOOTER */}
      <footer className="jc-footer">
        <div className="jc-footer-brand">
          <span className="jc-logo">
            👕 JACKETS<span>CORP</span>
          </span>
          <p>Tu tienda de chaquetas de confianza. Calidad y estilo en cada prenda.</p>
        </div>
        <div>
          <h4>Atajos</h4>
          <ul>
            <li><a href="#prod">Productos</a></li>
            <li><a href="#vent">Pedidos</a></li>
            <li><a href="#clie">Citas</a></li>
          </ul>
        </div>
        <div className="jc-footer-contact">
          <h4>Contacto</h4>
          <p>📞 +57 300 123 4567</p>
          <p>✉️ admin@jacketscorp.com</p>
        </div>
      </footer>
    </div>
  );
}