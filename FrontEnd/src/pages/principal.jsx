import React, { useState, useMemo, useEffect, useCallback, useContext, useRef } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextInstance";
import "./Principal.css";

const RAW_API_URL =
  import.meta.env.VITE_API_URL || "https://proyect-jacketscorp.onrender.com";

const BACKEND_ORIGIN = RAW_API_URL
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");
const API_BASE = `${BACKEND_ORIGIN}/api`;

const CART_STORAGE_KEY = "jc_cart_items";
const CHECKOUT_DRAFT_KEY = "jc_checkout_draft";

const createJacketPlaceholderBase64 = (
  bgColor = "#0f172a",
  accentColor = "#3b82f6",
  label = "JACKETSCORP"
) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgColor}"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs><rect width="800" height="520" fill="url(#g)"/><circle cx="660" cy="110" r="130" fill="${accentColor}" opacity="0.14"/><circle cx="130" cy="430" r="160" fill="#ef4444" opacity="0.12"/><g transform="translate(320, 95)" fill="none" stroke="#f8fafc" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M55 20 L105 20 L155 65 L140 165 L115 155 L115 225 L45 225 L45 155 L20 165 L5 65 Z"/><path d="M62 20 L80 85 L98 20"/><line x1="80" y1="85" x2="80" y2="225"/></g><text x="400" y="365" text-anchor="middle" fill="#ffffff" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="bold" letter-spacing="2">${label}</text><text x="400" y="402" text-anchor="middle" fill="#94a3b8" font-family="Arial, Helvetica, sans-serif" font-size="16">COLECCION BOGOTA 2026</text></svg>`;
  try {
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
};

const FALLBACK_JACKET_SVG = createJacketPlaceholderBase64("#0f172a", "#3b82f6", "JACKETSCORP");
const HERO_COLLECTION_IMG = createJacketPlaceholderBase64(
  "#091120",
  "#60a5fa",
  "CHAQUETAS & SACOS"
);

const CATEGORIES = [
  "Todas",
  "Beisboleras",
  "Rompevientos",
  "Impermeable",
  "Invierno",
  "Sacos",
];

const SACO_SUBFILTERS = ["Todos los Sacos", "Saco con capota", "Saco sin capota"];

const detectPrendaTipo = (item = {}) => {
  if (item.tipo_prenda && String(item.tipo_prenda).trim()) {
    return String(item.tipo_prenda).trim();
  }
  const blob = `${item.category || ""} ${item.categoria || ""} ${item.title || ""} ${
    item.nombre || ""
  } ${item.text || ""} ${item.descripcion || ""}`.toLowerCase();

  if (blob.includes("saco") && blob.includes("sin capota")) return "Saco sin capota";
  if (blob.includes("saco")) return "Saco con capota";
  if (blob.includes("beisbol")) return "Beisbolera";
  if (blob.includes("rompe") || blob.includes("viento")) return "Rompevientos";
  if (blob.includes("impermeable")) return "Impermeable";
  if (blob.includes("invierno")) return "Invierno";
  return "Beisbolera";
};

const featuredProducts = [
  {
    id: 1,
    title: "Beisbolera Clásica Varsity",
    category: "Beisboleras",
    tipo_prenda: "Beisbolera",
    size: "M",
    color: "Negro / Blanco",
    badge: "Más Vendido",
    badgeColor: "#d9534f",
    price: 165000,
    priceFormatted: "$165.000 COP",
    img: createJacketPlaceholderBase64("#18181b", "#ef4444", "BEISBOLERA"),
    text: "Chaqueta beisbolera con puños y cuello acanalados, ideal para el día a día en Bogotá.",
    characteristics: [
      "Tipo de prenda: Beisbolera",
      "Tallas disponibles: XS - XXL",
      "Colores: Negro / Blanco, Azul / Gris",
      "Broches metálicos frontales y bolsillos laterales",
      "Confección especializada JacketsCorp",
      "Envío ágil en Bogotá",
    ],
  },
  {
    id: 2,
    title: "Rompevientos Técnico Bogotá",
    category: "Rompevientos",
    tipo_prenda: "Rompevientos",
    size: "L",
    color: "Azul Marino",
    badge: "Nueva Colección",
    badgeColor: "#003366",
    price: 155000,
    priceFormatted: "$155.000 COP",
    img: createJacketPlaceholderBase64("#0f172a", "#38bdf8", "ROMPEVIENTOS"),
    text: "Prenda ligera cortavientos pensada para cambios bruscos de temperatura y brisa en la ciudad.",
    characteristics: [
      "Tipo de prenda: Rompevientos",
      "Tallas disponibles: XS - XXL",
      "Textil liviano de secado rápido",
      "Cierre frontal resistente y puños elásticos",
      "Envío ágil en Bogotá",
    ],
  },
  {
    id: 3,
    title: "Impermeable StormPro",
    category: "Impermeable",
    tipo_prenda: "Impermeable",
    size: "M",
    color: "Azul Marino",
    badge: "Alta Protección",
    badgeColor: "#0d6efd",
    price: 275000,
    priceFormatted: "$275.000 COP",
    img: createJacketPlaceholderBase64("#0c2340", "#2563eb", "IMPERMEABLE"),
    text: "Protección confiable contra lluvias y viento para jornadas en Bogotá.",
    characteristics: [
      "Tipo de prenda: Impermeable",
      "Tallas disponibles: XS - XXL",
      "Material resistente al agua y al viento",
      "Diseño funcional con bolsillos con cierre",
      "Envío ágil en Bogotá",
    ],
  },
  {
    id: 4,
    title: "Invierno Térmica Premium",
    category: "Invierno",
    tipo_prenda: "Invierno",
    size: "XL",
    color: "Gris Oscuro",
    badge: "Edición Limitada",
    badgeColor: "#1e293b",
    price: 240000,
    priceFormatted: "$240.000 COP",
    img: createJacketPlaceholderBase64("#1e293b", "#94a3b8", "INVIERNO"),
    text: "Abrigo térmico de alto rendimiento para mañanas y noches frías en Bogotá.",
    characteristics: [
      "Tipo de prenda: Invierno",
      "Tallas disponibles: XS - XXL",
      "Forro interior de alto abrigo",
      "Costuras reforzadas de larga duración",
      "Envío ágil en Bogotá",
    ],
  },
  {
    id: 5,
    title: "Saco con Capota Perchado",
    category: "Sacos",
    tipo_prenda: "Saco con capota",
    size: "M",
    color: "Negro",
    badge: "Con Capota",
    badgeColor: "#003366",
    price: 135000,
    priceFormatted: "$135.000 COP",
    img: createJacketPlaceholderBase64("#111827", "#60a5fa", "SACO CON CAPOTA"),
    text: "Saco cómodo con capota ajustable y felpa interior suave, ideal para clima frío en Bogotá.",
    characteristics: [
      "Tipo de prenda: Saco con capota",
      "Tallas disponibles: XS - XXL",
      "Capota con cordón ajustable y bolsillo canguro",
      "Tela suave de excelente retención térmica",
      "Envío ágil en Bogotá",
    ],
  },
  {
    id: 6,
    title: "Saco sin Capota Cuello Redondo",
    category: "Sacos",
    tipo_prenda: "Saco sin capota",
    size: "L",
    color: "Gris",
    badge: "Sin Capota",
    badgeColor: "#198754",
    price: 120000,
    priceFormatted: "$120.000 COP",
    img: createJacketPlaceholderBase64("#171717", "#10b981", "SACO SIN CAPOTA"),
    text: "Saco sin capota de corte limpio y versátil, fácil de combinar en cualquier ocasión.",
    characteristics: [
      "Tipo de prenda: Saco sin capota",
      "Tallas disponibles: XS - XXL",
      "Cuello redondo, puños y pretina en rib",
      "Ideal para uso diario en Bogotá",
      "Envío ágil en Bogotá",
    ],
  },
];

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const formatCOP = (value) =>
  "$" + Number(value || 0).toLocaleString("es-CO") + " COP";

const resolveImageSrc = (src) => {
  if (!src || typeof src !== "string") return "";
  const trimmed = src.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("data:image/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${BACKEND_ORIGIN}${trimmed}`;
  }
  return `${BACKEND_ORIGIN}/${trimmed}`;
};

const getSavedUserFallback = () => {
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

const getAuthToken = () => {
  const directKeys = ["token", "auth_token", "access_token", "jwt", "bearer_token"];
  for (const key of directKeys) {
    const val = localStorage.getItem(key);
    if (val && typeof val === "string" && val.trim() !== "") {
      return val.replace(/^Bearer\s+/i, "").trim();
    }
  }

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw);
      const found =
        parsed?.token ||
        parsed?.access_token ||
        parsed?.auth_token ||
        parsed?.data?.token ||
        parsed?.data?.access_token;
      if (typeof found === "string" && found.trim() !== "") {
        return found.replace(/^Bearer\s+/i, "").trim();
      }
    } catch {
      // ignorar
    }
  }

  return "";
};

const buildRegistrationCode = (orderData, index = 0) => {
  if (orderData?.codigo_registro) return orderData.codigo_registro;
  const rawId = orderData?.id ?? orderData?.data?.id;
  if (rawId) {
    return `JC-2026-${String(rawId).padStart(4, "0")}`;
  }
  const randomSuffix = Math.floor(1000 + Math.random() * 9000 + index);
  return `JC-2026-${randomSuffix}`;
};

const Principal = () => {
  const auth = useContext(AuthContext);
  const [products, setProducts] = useState(featuredProducts);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedSize, setSelectedSize] = useState("M");
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("Todas");
  const [sacoFilter, setSacoFilter] = useState("Todos los Sacos");
  const [currentUser, setCurrentUser] = useState(() => auth?.user || getSavedUserFallback());
  const hasScrolledOnSearchRef = useRef(false);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map((item) => {
        const resolved = resolveImageSrc(item?.img);
        return {
          ...item,
          img: resolved || FALLBACK_JACKET_SVG,
        };
      });
    } catch {
      return [];
    }
  });

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderReceipt, setOrderReceipt] = useState(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [missingSession, setMissingSession] = useState(false);
  const [customerForm, setCustomerForm] = useState(() => {
    try {
      const savedDraft = localStorage.getItem(CHECKOUT_DRAFT_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        return {
          nombre_cliente: parsed.nombre_cliente || "",
          telefono: parsed.telefono || "",
          direccion: parsed.direccion || "",
        };
      }
    } catch {
      // ignorar
    }
    return {
      nombre_cliente: "",
      telefono: "",
      direccion: "",
    };
  });

  const [toastMsg, setToastMsg] = useState("");
  const navigate = useNavigate();

  const triggerToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 4000);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignorar
    }
  }, [cart]);

  useEffect(() => {
    let active = true;
    const loadRemoteProducts = async () => {
      try {
        const res = await fetch(`${API_BASE}/products`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const raw = await res.json();
        const list = Array.isArray(raw) ? raw : raw?.data ?? [];
        if (!active || !Array.isArray(list) || list.length === 0) return;

        const mapped = list.map((item, idx) => {
          const fallback = featuredProducts[idx % featuredProducts.length];
          const numericPrice =
            Number(item.precio ?? item.price ?? fallback.price) || fallback.price;
          const candidateImg = item.imagen_url || item.imagen || item.img;
          const resolvedImg = resolveImageSrc(candidateImg);
          const imgUrl = resolvedImg || fallback.img;
          const tipoPrenda = detectPrendaTipo(item);

          return {
            id: item.id ?? item.id_producto ?? idx + 1,
            title: item.nombre || item.name || item.title || fallback.title,
            category: tipoPrenda.startsWith("Saco") ? "Sacos" : tipoPrenda,
            tipo_prenda: tipoPrenda,
            size: item.talla || fallback.size || "M",
            color: item.color || fallback.color || "",
            badge:
              item.badge ||
              (item.stock > 0 ? `Stock: ${item.stock}` : fallback.badge),
            badgeColor: fallback.badgeColor,
            price: numericPrice,
            priceFormatted: formatCOP(numericPrice),
            img: imgUrl,
            text: item.descripcion || item.description || item.text || fallback.text,
            characteristics: Array.isArray(item.characteristics)
              ? item.characteristics
              : [
                  `Referencia: ${item.nombre || fallback.title}`,
                  `Tipo de prenda: ${tipoPrenda}`,
                  `Talla base: ${item.talla || "M"} · Color: ${item.color || "Estándar"}`,
                  `Stock disponible: ${item.stock ?? "Consultar"}`,
                  "Envío asegurado en Bogotá · Garantía JacketsCorp",
                ],
          };
        });

        setProducts(mapped);
      } catch {
        // Conserva catálogo local si falla
      }
    };

    loadRemoteProducts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    const fallbackUser = auth?.user || getSavedUserFallback();

    if (!token) {
      setCurrentUser(fallbackUser || null);
      return;
    }

    if (fallbackUser) {
      setCurrentUser((prev) => prev || fallbackUser);
      setCustomerForm((prev) => ({
        nombre_cliente: prev.nombre_cliente || fallbackUser.name || fallbackUser.nombre || "",
        telefono: prev.telefono || fallbackUser.telefono || fallbackUser.phone || "",
        direccion: prev.direccion || fallbackUser.direccion || fallbackUser.address || "",
      }));
    }

    fetch(`${API_BASE}/me`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const u = data?.user || data?.data || data;
        if (!u) return;
        const merged = { ...(fallbackUser || {}), ...u };
        setCurrentUser(merged);
        setCustomerForm((prev) => ({
          nombre_cliente: prev.nombre_cliente || merged.name || merged.nombre || "",
          telefono: prev.telefono || merged.telefono || merged.phone || "",
          direccion: prev.direccion || merged.direccion || merged.address || "",
        }));
      })
      .catch(() => {
        if (fallbackUser) setCurrentUser(fallbackUser);
      });
  }, [auth?.user]);

  const handleLogoutPrincipal = async () => {
    if (auth?.logout) {
      await auth.logout();
    } else {
      const token = getAuthToken();
      try {
        if (token) {
          await fetch(`${API_BASE}/logout`, {
            method: "POST",
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${token}`,
            },
          });
        }
      } catch {
        // ignorar
      } finally {
        ["token", "auth_token", "access_token", "jwt", "bearer_token", "user"].forEach(
          (k) => localStorage.removeItem(k)
        );
      }
    }
    setCurrentUser(null);
    setMenuOpen(false);
    triggerToast("Sesión cerrada");
  };

  const dashboardRoute = useMemo(() => {
    const role = String(currentUser?.role || "").toLowerCase();
    return role === "admin" ? "/dashboard" : "/dashboarduser";
  }, [currentUser]);

  const openModal = (product) => {
    setSelectedProduct(product);
    setSelectedSize(product?.size || "M");
  };

  const closeModal = () => setSelectedProduct(null);
  const toggleMenu = () => setMenuOpen((prev) => !prev);

  const addToCart = (product, size = "M") => {
    const resolvedImg = resolveImageSrc(product?.img);
    const safeImg = resolvedImg || FALLBACK_JACKET_SVG;
    setCart((prev) => {
      const existing = prev.find(
        (item) => item.id === product.id && item.size === size
      );
      if (existing) {
        return prev.map((item) =>
          item.id === product.id && item.size === size
            ? { ...item, qty: item.qty + 1 }
            : item
        );
      }
      return [...prev, { ...product, img: safeImg, qty: 1, size }];
    });
    triggerToast(`"${product.title}" (Talla ${size}) añadida a tu bolsa`);
  };

  const updateCartQty = (id, size, delta) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id && item.size === size
            ? { ...item, qty: Math.max(0, item.qty + delta) }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const openCheckoutModal = () => {
    if (cart.length === 0) {
      triggerToast("Tu bolsa está vacía. Agrega al menos una prenda.");
      return;
    }
    setOrderReceipt(null);
    setCheckoutError("");
    setMissingSession(!getAuthToken());
    setMenuOpen(false);
    setCheckoutOpen(true);
  };

  const handleConfirmCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setCheckoutError("");
    setMissingSession(false);

    const nombreClean = customerForm.nombre_cliente.trim();
    const telClean = customerForm.telefono.trim();
    const dirClean = customerForm.direccion.trim();

    if (!nombreClean || !telClean || !dirClean) {
      const msg = "Completa nombre, teléfono y dirección de envío en Bogotá.";
      setCheckoutError(msg);
      triggerToast(msg);
      return;
    }

    try {
      localStorage.setItem(
        CHECKOUT_DRAFT_KEY,
        JSON.stringify({
          nombre_cliente: nombreClean,
          telefono: telClean,
          direccion: dirClean,
        })
      );
    } catch {
      // ignorar
    }

    const token = getAuthToken();
    if (!token) {
      const msg =
        "No has iniciado sesión. Inicia sesión para registrar tu pedido y obtener tu código.";
      setMissingSession(true);
      setCheckoutError(msg);
      triggerToast("Inicia sesión para registrar tu pedido.");
      return;
    }

    setSubmittingOrder(true);
    try {
      const generatedCodes = [];

      for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        const payload = {
          id_producto: Number(item.id),
          nombre_producto: item.title,
          talla: item.size || "M",
          color: item.color || "Estándar",
          cantidad: Number(item.qty) || 1,
          nombre_cliente: nombreClean,
          telefono: telClean,
          direccion: dirClean,
          estado: "Pendiente",
        };

        const res = await fetch(`${API_BASE}/pedidos`, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401) {
          const msg =
            "Tu sesión expiró o el token no es válido. Vuelve a iniciar sesión.";
          setMissingSession(true);
          setCheckoutError(msg);
          triggerToast(msg);
          return;
        }

        if (!res.ok) {
          const firstValidationError = data.errors
            ? Object.values(data.errors).flat()[0]
            : null;
          throw new Error(
            firstValidationError || data.message || "No se pudo registrar el pedido"
          );
        }

        const createdRecord = data?.pedido || data?.data || data;
        generatedCodes.push({
          code: buildRegistrationCode(createdRecord, i),
          product: `${item.qty}x ${item.title} (${item.size || "M"})`,
        });
      }

      const receiptSnapshot = {
        codes: generatedCodes,
        nombre_cliente: nombreClean,
        telefono: telClean,
        direccion: dirClean,
        total: totalCartPrice,
        fecha: new Date().toLocaleString("es-CO"),
      };

      setCart([]);
      localStorage.removeItem(CART_STORAGE_KEY);
      setOrderReceipt(receiptSnapshot);
      triggerToast("¡Pedido confirmado! Guarda tu número de registro.");
    } catch (err) {
      const msg = err.message || "Error al conectar con el servidor de pedidos";
      setCheckoutError(msg);
      triggerToast(msg);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const copyRegistrationCode = (text) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        triggerToast(`Código ${text} copiado al portapapeles`);
      });
    }
  };

  const totalCartItems = useMemo(
    () => cart.reduce((acc, item) => acc + item.qty, 0),
    [cart]
  );

  const totalCartPrice = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.qty, 0),
    [cart]
  );

  const filteredProducts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      const tipo = detectPrendaTipo(p).toLowerCase();
      let matchesCategory = true;

      if (activeCategory === "Beisboleras") {
        matchesCategory = tipo.includes("beisbol");
      } else if (activeCategory === "Rompevientos") {
        matchesCategory = tipo.includes("rompe") || tipo.includes("viento");
      } else if (activeCategory === "Impermeable") {
        matchesCategory = tipo.includes("impermeable");
      } else if (activeCategory === "Invierno") {
        matchesCategory = tipo.includes("invierno");
      } else if (activeCategory === "Sacos") {
        matchesCategory = tipo.includes("saco");
        if (matchesCategory && sacoFilter === "Saco con capota") {
          matchesCategory = !tipo.includes("sin capota");
        } else if (matchesCategory && sacoFilter === "Saco sin capota") {
          matchesCategory = tipo.includes("sin capota");
        }
      }

      if (!query) return matchesCategory;

      const haystack = [
        p.title,
        p.text,
        p.category,
        p.tipo_prenda,
        p.size,
        p.color,
        ...(Array.isArray(p.characteristics) ? p.characteristics : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesCategory && haystack.includes(query);
    });
  }, [products, activeCategory, sacoFilter, searchTerm]);

  const scrollToSection = useCallback((id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }, []);

  const handleSearchInputChange = (value) => {
    setSearchTerm(value);
    if (value.trim() && !hasScrolledOnSearchRef.current) {
      hasScrolledOnSearchRef.current = true;
      const el = document.getElementById("catalogo-destacado");
      if (el && window.scrollY < 220) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    if (!value.trim()) {
      hasScrolledOnSearchRef.current = false;
    }
  };

  return (
    <>
      {toastMsg && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 3000,
            background: "#0f172a",
            color: "#ffffff",
            padding: "13px 20px",
            borderRadius: 12,
            borderLeft: "4px solid #22c55e",
            boxShadow: "0 14px 34px rgba(0,0,0,0.35)",
            animation: "slideToast 0.25s ease",
            fontSize: "0.9rem",
            maxWidth: 380,
          }}
        >
          <i className="fas fa-info-circle text-info me-2"></i>
          {toastMsg}
        </div>
      )}

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          backgroundColor: "#f8fafc",
          overflowX: "clip",
        }}
      >
        {/* ======= HEADER ======= */}
        <header style={{ position: "sticky", top: 0, zIndex: 900 }}>
          <nav className="navbar navbar-dark jc-navbar px-3 py-2">
            <div className="container d-flex align-items-center justify-content-between flex-wrap gap-2">
              <a
                className="navbar-brand fw-bold fs-4 mb-0 d-flex align-items-center"
                href="#inicio"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <span
                  style={{
                    background: "linear-gradient(135deg, #d9534f, #b91c1c)",
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 10,
                    boxShadow: "0 4px 12px rgba(217, 83, 79, 0.4)",
                  }}
                >
                  <i className="fas fa-tshirt text-white fs-6"></i>
                </span>
                <span style={{ letterSpacing: "0.3px" }}>
                  Jackets<span style={{ color: "#60a5fa" }}>Corp</span>
                </span>
              </a>

              <div className="d-none d-md-flex flex-grow-1 mx-4" style={{ maxWidth: 420 }}>
                <div className="input-group">
                  <span className="input-group-text bg-white border-0 text-muted">
                    <i className="fas fa-search"></i>
                  </span>
                  <input
                    type="text"
                    className="form-control border-0 shadow-none"
                    placeholder="Buscar beisboleras, rompevientos, sacos..."
                    value={searchTerm}
                    onChange={(e) => handleSearchInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        scrollToSection("catalogo-destacado");
                      }
                    }}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      className="btn btn-light border-0 text-muted"
                      onClick={() => {
                        setSearchTerm("");
                        hasScrolledOnSearchRef.current = false;
                      }}
                      title="Limpiar búsqueda"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  )}
                </div>
              </div>

              <div className="d-flex align-items-center gap-2 gap-sm-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => scrollToSection("catalogo-destacado")}
                  className="btn btn-link text-white text-decoration-none small fw-semibold d-none d-lg-inline p-0"
                >
                  Colección
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection("beneficios-marca")}
                  className="btn btn-link text-white text-decoration-none small fw-semibold d-none d-lg-inline p-0"
                >
                  Calidad
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/Productos")}
                  className="btn btn-link text-white text-decoration-none small fw-semibold d-none d-lg-inline p-0"
                >
                  Catálogo
                </button>

                <button
                  type="button"
                  onClick={toggleMenu}
                  className="btn btn-outline-light btn-sm position-relative px-3 py-2"
                  style={{ borderRadius: 9 }}
                >
                  <i className="fas fa-shopping-bag me-1"></i>
                  <span className="d-none d-sm-inline">Bolsa</span>
                  {totalCartItems > 0 && (
                    <span
                      className="badge rounded-pill"
                      style={{
                        backgroundColor: "#d9534f",
                        marginLeft: 6,
                        fontSize: 11,
                      }}
                    >
                      {totalCartItems}
                    </span>
                  )}
                </button>

                {currentUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate(dashboardRoute)}
                      className="btn btn-light btn-sm fw-semibold px-3 py-2"
                      style={{ borderRadius: 9, color: "#003366" }}
                      title="Ir a tu Dashboard"
                    >
                      <i className="fas fa-user-circle me-1"></i>
                      <span className="d-none d-sm-inline">
                        {currentUser.name || currentUser.nombre || "Dashboard"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/pedidos")}
                      className="btn btn-outline-light btn-sm fw-semibold px-2 py-2 d-none d-md-inline"
                      style={{ borderRadius: 9 }}
                    >
                      Pedidos
                    </button>

                    <button
                      type="button"
                      onClick={handleLogoutPrincipal}
                      className="btn btn-outline-danger btn-sm fw-semibold px-2 py-2"
                      style={{ borderRadius: 9 }}
                      title="Cerrar sesión"
                    >
                      <i className="fas fa-sign-out-alt"></i>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate("/login")}
                    className="btn jc-btn-accent btn-sm fw-semibold px-3 py-2"
                    style={{ borderRadius: 9 }}
                  >
                    <i className="fas fa-sign-in-alt me-1"></i> Ingresar
                  </button>
                )}
              </div>
            </div>
          </nav>
        </header>

        {/* ======= OVERLAY PANEL LATERAL ======= */}
        <div
          onClick={toggleMenu}
          style={{
            display: menuOpen ? "block" : "none",
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(3px)",
            zIndex: 1040,
          }}
        />

        {/* ======= PANEL LATERAL DERECHO ======= */}
        <aside
          style={{
            position: "fixed",
            top: 0,
            right: 0,
            width: 350,
            maxWidth: "92vw",
            height: "100vh",
            background: "#0f172a",
            zIndex: 1050,
            transform: menuOpen ? "translateX(0)" : "translateX(100%)",
            transition: "transform 0.3s ease",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            boxShadow: "-12px 0 40px rgba(0,0,0,0.5)",
          }}
        >
          <div className="d-flex align-items-center justify-content-between p-3 border-bottom border-secondary">
            <span className="text-white fw-bold">
              <i className="fas fa-shopping-bag text-danger me-2"></i>
              Tu Bolsa ({totalCartItems})
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline-light"
              onClick={toggleMenu}
            >
              <i className="fas fa-times"></i>
            </button>
          </div>

          <div className="p-3 border-bottom border-secondary flex-grow-1">
            {cart.length === 0 ? (
              <div className="text-center text-secondary py-5">
                <i className="fas fa-box-open fa-2x mb-2"></i>
                <p className="small mb-0">
                  Tu bolsa está vacía. Selecciona una prenda para comenzar.
                </p>
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {cart.map((item) => (
                  <div
                    key={`${item.id}-${item.size}`}
                    className="d-flex align-items-center gap-2 p-2 rounded"
                    style={{ background: "#1e293b" }}
                  >
                    <img
                      src={resolveImageSrc(item.img) || FALLBACK_JACKET_SVG}
                      alt={item.title}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FALLBACK_JACKET_SVG;
                      }}
                      style={{
                        width: 54,
                        height: 54,
                        objectFit: "cover",
                        borderRadius: 8,
                      }}
                    />
                    <div className="flex-grow-1">
                      <div className="text-white fw-semibold small">{item.title}</div>
                      <div className="text-secondary" style={{ fontSize: 12 }}>
                        Talla: <strong>{item.size}</strong>
                      </div>
                      <div className="text-info fw-bold" style={{ fontSize: 12 }}>
                        {formatCOP(item.price * item.qty)}
                      </div>
                    </div>
                    <div className="d-flex align-items-center gap-1">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-light py-0 px-2"
                        onClick={() => updateCartQty(item.id, item.size, -1)}
                      >
                        -
                      </button>
                      <span className="text-white small px-1">{item.qty}</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-light py-0 px-2"
                        onClick={() => updateCartQty(item.id, item.size, 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {cart.length > 0 && (
            <div
              className="p-3 border-bottom border-secondary"
              style={{ background: "#111c33" }}
            >
              <div className="d-flex justify-content-between text-white small mb-2">
                <span className="text-secondary">Envío en Bogotá:</span>
                <span className="text-success fw-semibold">DISPONIBLE</span>
              </div>
              <div className="d-flex justify-content-between text-white fw-bold mb-3">
                <span>Subtotal estimado:</span>
                <span className="text-info">{formatCOP(totalCartPrice)}</span>
              </div>
              <button
                type="button"
                className="btn jc-btn-accent w-100 fw-semibold"
                onClick={openCheckoutModal}
              >
                <i className="fas fa-lock me-2"></i>Finalizar Compra
              </button>
            </div>
          )}

          <div className="p-3">
            <div
              className="text-uppercase text-secondary fw-bold mb-2"
              style={{ fontSize: 11, letterSpacing: 1 }}
            >
              {currentUser
                ? `Sesión: ${currentUser.name || currentUser.nombre || "Usuario"}`
                : "Cuenta y Servicios"}
            </div>
            <div className="d-flex flex-column gap-1">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    className="sidebar-link btn text-start text-white small py-2 px-2"
                    onClick={() => {
                      toggleMenu();
                      navigate(dashboardRoute);
                    }}
                  >
                    <i className="fas fa-tachometer-alt text-primary me-2"></i>Ir a Mi
                    Dashboard
                  </button>
                  <button
                    type="button"
                    className="sidebar-link btn text-start text-white small py-2 px-2"
                    onClick={() => {
                      toggleMenu();
                      navigate("/pedidos");
                    }}
                  >
                    <i className="fas fa-box text-success me-2"></i>Mis Pedidos
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="sidebar-link btn text-start text-white small py-2 px-2"
                    onClick={() => {
                      toggleMenu();
                      navigate("/login");
                    }}
                  >
                    <i className="fas fa-user text-primary me-2"></i>Iniciar Sesión
                  </button>
                  <button
                    type="button"
                    className="sidebar-link btn text-start text-white small py-2 px-2"
                    onClick={() => {
                      toggleMenu();
                      navigate("/register");
                    }}
                  >
                    <i className="fas fa-user-plus text-info me-2"></i>Crear Cuenta
                  </button>
                </>
              )}
              <button
                type="button"
                className="sidebar-link btn text-start text-white small py-2 px-2"
                onClick={() => {
                  toggleMenu();
                  navigate("/Productos");
                }}
              >
                <i className="fas fa-th-large text-danger me-2"></i>Ver Catálogo Completo
              </button>
              {currentUser && (
                <button
                  type="button"
                  className="sidebar-link btn text-start text-danger small py-2 px-2"
                  onClick={handleLogoutPrincipal}
                >
                  <i className="fas fa-sign-out-alt me-2"></i>Cerrar Sesión
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* ======= HERO SECTION ======= */}
        <section className="jc-hero text-white py-5">
          <div className="container py-lg-4">
            <div className="row align-items-center g-5">
              <div className="col-12 col-lg-6">
                <div className="jc-hero-badge mb-3">
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      backgroundColor: "#ef4444",
                      display: "inline-block",
                    }}
                  />
                  COLECCIÓN OTOÑO / INVIERNO 2026
                </div>

                <h1
                  className="display-4 fw-bold mb-3"
                  style={{ lineHeight: 1.12, letterSpacing: "-0.5px" }}
                >
                  Diseño, Protección y{" "}
                  <span style={{ color: "#60a5fa" }}>Carácter</span> en Cada Prenda.
                </h1>

                <p className="lead text-light opacity-75 mb-4" style={{ fontSize: "1.08rem" }}>
                  Chaquetas de diseño exclusivo, textiles impermeables de alto rendimiento
                  y confección especializada en beisboleras, rompevientos y sacos con o sin
                  capota para destacar en el clima de Bogotá.
                </p>

                <div className="d-flex flex-wrap gap-3 mb-4">
                  <button
                    type="button"
                    onClick={() => scrollToSection("catalogo-destacado")}
                    className="btn jc-btn-accent btn-lg px-4 fw-semibold shadow"
                    style={{ borderRadius: 10 }}
                  >
                    <i className="fas fa-compass me-2"></i>Explorar Colección
                  </button>
                </div>

                <div className="row g-3 pt-3 border-top border-secondary border-opacity-50">
                  <div className="col-4">
                    <div className="fw-bold fs-4 text-white">+2.500</div>
                    <div className="text-secondary small">Clientes satisfechos</div>
                  </div>
                  <div className="col-4">
                    <div className="fw-bold fs-4 text-white">100%</div>
                    <div className="text-secondary small">Garantía en confección</div>
                  </div>
                  <div className="col-4">
                    <div className="fw-bold fs-4 text-white">24-48h</div>
                    <div className="text-secondary small">Envío en Bogotá</div>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-6">
                <div className="jc-hero-img-frame">
                  <img
                    src={HERO_COLLECTION_IMG}
                    alt="Colección JacketsCorp"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_JACKET_SVG;
                    }}
                  />
                  <div className="jc-floating-card d-flex align-items-center justify-content-between gap-3">
                    <div>
                      <span className="badge bg-danger mb-1">DESTACADA DE TEMPORADA</span>
                      <div className="fw-bold text-white">
                        Chaquetas &amp; Sacos 2026
                      </div>
                      <div className="text-secondary small">
                        Acabados premium · Tallas XS a XXL · Bogotá
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openModal(products[0])}
                      className="btn btn-sm btn-light fw-bold px-3 py-2"
                      style={{ borderRadius: 8, whiteSpace: "nowrap" }}
                    >
                      Ver Ficha <i className="fas fa-arrow-right ms-1"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        <div className="jc-hero-accent-line" />

        {/* ======= FRANJA DE CONFIANZA ======= */}
        <section id="beneficios-marca" className="jc-trust-bar py-4">
          <div className="container">
            <div className="row g-3">
              <div className="col-12 col-sm-6 col-lg-3 d-flex align-items-center gap-3">
                <div className="jc-trust-icon">
                  <i className="fas fa-shipping-fast fs-5"></i>
                </div>
                <div>
                  <div className="fw-bold text-dark small">Envío en Bogotá</div>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    Entregas ágiles en la ciudad
                  </div>
                </div>
              </div>

              <div className="col-12 col-sm-6 col-lg-3 d-flex align-items-center gap-3">
                <div className="jc-trust-icon">
                  <i className="fas fa-award fs-5"></i>
                </div>
                <div>
                  <div className="fw-bold text-dark small">Materiales Seleccionados</div>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    Textiles técnicos y sacos con o sin capota
                  </div>
                </div>
              </div>

              <div className="col-12 col-sm-6 col-lg-3 d-flex align-items-center gap-3">
                <div className="jc-trust-icon">
                  <i className="fas fa-sync-alt fs-5"></i>
                </div>
                <div>
                  <div className="fw-bold text-dark small">Cambios por Talla</div>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    Atención directa en Bogotá
                  </div>
                </div>
              </div>

              <div className="col-12 col-sm-6 col-lg-3 d-flex align-items-center gap-3">
                <div className="jc-trust-icon">
                  <i className="fas fa-shield-alt fs-5"></i>
                </div>
                <div>
                  <div className="fw-bold text-dark small">Compra 100% Protegida</div>
                  <div className="text-muted" style={{ fontSize: 12 }}>
                    Seguimiento de tu pedido
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======= CATÁLOGO DESTACADO ======= */}
        <main id="catalogo-destacado" className="flex-grow-1 py-5">
          <div className="container">
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-4 gap-3">
              <div>
                <span
                  className="text-uppercase fw-bold small"
                  style={{ color: "#d9534f", letterSpacing: 1 }}
                >
                  Catálogo Oficial JacketsCorp
                </span>
                <h2 className="fw-bold text-dark mb-1">
                  Nuestras Chaquetas y Sacos
                </h2>
                <p className="text-muted mb-0">
                  {searchTerm.trim()
                    ? `Mostrando ${filteredProducts.length} ${
                        filteredProducts.length === 1 ? "resultado" : "resultados"
                      } para "${searchTerm.trim()}".`
                    : "Filtra por tipo de prenda y revisa los detalles de cada referencia."}
                </p>
              </div>

              <div className="d-flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      if (cat !== "Sacos") setSacoFilter("Todos los Sacos");
                    }}
                    className={`btn btn-outline-secondary jc-pill-btn ${
                      activeCategory === cat ? "jc-pill-active" : ""
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {activeCategory === "Sacos" && (
              <div className="d-flex flex-wrap gap-2 mb-4">
                {SACO_SUBFILTERS.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSacoFilter(sub)}
                    className={`btn btn-sm fw-semibold ${
                      sacoFilter === sub ? "btn-dark" : "btn-outline-dark"
                    }`}
                    style={{ borderRadius: 999 }}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="text-center py-5 bg-white rounded-4 shadow-sm border">
                <i className="fas fa-search fa-2x text-muted mb-3"></i>
                <h5 className="fw-bold text-dark">
                  No encontramos prendas con ese criterio
                </h5>
                <button
                  type="button"
                  className="btn jc-btn-primary btn-sm px-4 mt-2"
                  onClick={() => {
                    setSearchTerm("");
                    setActiveCategory("Todas");
                    setSacoFilter("Todos los Sacos");
                    hasScrolledOnSearchRef.current = false;
                  }}
                >
                  Restablecer filtros
                </button>
              </div>
            ) : (
              <div className="row g-4">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="col-12 col-sm-6 col-lg-4">
                    <div className="card h-100 shadow-sm jc-card overflow-hidden">
                      <div style={{ position: "relative", overflow: "hidden", height: 255 }}>
                        <img
                          src={resolveImageSrc(product.img) || FALLBACK_JACKET_SVG}
                          className="card-img-top product-img"
                          alt={product.title}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = FALLBACK_JACKET_SVG;
                          }}
                          style={{ height: "100%", width: "100%", objectFit: "cover" }}
                        />
                        <span
                          className="badge position-absolute"
                          style={{
                            top: 14,
                            left: 14,
                            backgroundColor: product.badgeColor,
                            padding: "6px 12px",
                            borderRadius: 999,
                            fontSize: 11,
                          }}
                        >
                          {product.badge}
                        </span>
                        <span
                          className="badge bg-dark bg-opacity-75 position-absolute"
                          style={{
                            bottom: 12,
                            right: 12,
                            borderRadius: 6,
                            fontSize: 11,
                          }}
                        >
                          {detectPrendaTipo(product)}
                        </span>
                      </div>

                      <div className="card-body d-flex flex-column p-4">
                        <h5 className="card-title fw-bold text-dark mb-2">
                          {product.title}
                        </h5>

                        <div
                          className="small text-dark mb-3"
                          style={{ display: "flex", flexDirection: "column", gap: 4 }}
                        >
                          <div>
                            <strong>Tipo de prenda:</strong> {detectPrendaTipo(product)}
                          </div>
                          <div>
                            <strong>Talla:</strong> {product.size || "M"}
                          </div>
                          <div>
                            <strong>Color:</strong> {product.color || "Estándar"}
                          </div>
                          <div>
                            <strong>Detalle:</strong> {product.text}
                          </div>
                        </div>

                        <div className="pt-3 mt-auto border-top d-flex justify-content-between align-items-center flex-wrap gap-2">
                          <div>
                            <div className="text-muted" style={{ fontSize: 11 }}>
                              Precio
                            </div>
                            <span className="fw-bold fs-5" style={{ color: "#003366" }}>
                              {product.priceFormatted}
                            </span>
                          </div>

                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-sm jc-btn-primary px-3 fw-semibold"
                              style={{ borderRadius: 8 }}
                              onClick={() => openModal(product)}
                            >
                              <i className="fas fa-eye me-1"></i>Detalles
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-dark px-3"
                              style={{ borderRadius: 8 }}
                              onClick={() => addToCart(product, product.size || "M")}
                              title="Agregar a la bolsa"
                            >
                              <i className="fas fa-cart-plus"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        {/* ======= MODAL DE DETALLE DE PRODUCTO ======= */}
        {selectedProduct && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2000,
              background: "rgba(9, 17, 32, 0.85)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
              overflowY: "auto",
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 16,
                width: "100%",
                maxWidth: 900,
                maxHeight: "94vh",
                overflowY: "auto",
                boxShadow: "0 30px 80px rgba(0,0,0,0.6)",
              }}
            >
              <div
                className="d-flex justify-content-between align-items-center p-3 px-4 text-white"
                style={{ background: "#003366", borderRadius: "16px 16px 0 0" }}
              >
                <span className="fw-bold fs-5">
                  <i className="fas fa-tshirt me-2"></i>
                  {selectedProduct.title}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  onClick={closeModal}
                >
                  <i className="fas fa-times me-1"></i>Cerrar
                </button>
              </div>

              <div className="row g-0">
                <div className="col-12 col-md-5">
                  <img
                    src={resolveImageSrc(selectedProduct.img) || FALLBACK_JACKET_SVG}
                    alt={selectedProduct.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = FALLBACK_JACKET_SVG;
                    }}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      minHeight: 320,
                    }}
                  />
                </div>

                <div className="col-12 col-md-7 p-4 d-flex flex-column">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <span
                      className="badge"
                      style={{ backgroundColor: selectedProduct.badgeColor }}
                    >
                      {selectedProduct.badge}
                    </span>
                    <span className="badge bg-light text-dark border">
                      {detectPrendaTipo(selectedProduct)}
                    </span>
                  </div>

                  <h3 className="fw-bold text-dark mb-1">{selectedProduct.title}</h3>
                  <p className="text-muted small mb-3">{selectedProduct.text}</p>

                  <div
                    className="p-3 mb-3 rounded-3"
                    style={{ background: "#f0f6ff", border: "1px solid #bfdbfe" }}
                  >
                    <div className="text-muted small">Valor unitario</div>
                    <div className="fw-bold" style={{ fontSize: 28, color: "#003366" }}>
                      {selectedProduct.priceFormatted}
                    </div>
                    <div className="text-success small fw-semibold mt-1">
                      <i className="fas fa-truck me-1"></i>Envío asegurado en Bogotá
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="fw-bold text-dark small mb-2">Selecciona tu talla:</div>
                    <div className="d-flex flex-wrap gap-2">
                      {SIZES.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSelectedSize(sz)}
                          className={`btn btn-sm fw-bold ${
                            selectedSize === sz ? "jc-btn-primary" : "btn-outline-secondary"
                          }`}
                          style={{ width: 44, borderRadius: 8 }}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <h6 className="fw-bold text-dark mb-2">
                    <i className="fas fa-list-check me-2 text-primary"></i>Especificaciones
                    Técnicas
                  </h6>
                  <ul className="list-unstyled mb-4">
                    {(selectedProduct.characteristics || []).map((c, i) => (
                      <li
                        key={i}
                        className="py-1 d-flex align-items-center gap-2"
                        style={{ borderBottom: "1px solid #f1f5f9" }}
                      >
                        <i
                          className="fas fa-check-circle text-success"
                          style={{ fontSize: 13, flexShrink: 0 }}
                        ></i>
                        <span className="small text-dark">{c}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="d-flex gap-2 mt-auto">
                    <button
                      type="button"
                      className="btn jc-btn-primary w-100 fw-semibold py-2"
                      onClick={() => {
                        addToCart(selectedProduct, selectedSize);
                        closeModal();
                      }}
                    >
                      <i className="fas fa-cart-plus me-2"></i>Agregar a la Bolsa
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ======= MODAL CHECKOUT ======= */}
        {checkoutOpen && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2100,
              background: "rgba(9, 17, 32, 0.85)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !submittingOrder) setCheckoutOpen(false);
            }}
          >
            <div
              style={{
                background: "#ffffff",
                borderRadius: 16,
                width: "100%",
                maxWidth: 540,
                overflow: "hidden",
              }}
            >
              <div
                className="d-flex justify-content-between align-items-center p-3 px-4 text-white"
                style={{ background: "#0f172a" }}
              >
                <span className="fw-bold fs-6">
                  <i className="fas fa-receipt text-danger me-2"></i>
                  {orderReceipt ? "Comprobante de Registro" : "Finalizar Pedido · Bogotá"}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light"
                  disabled={submittingOrder}
                  onClick={() => setCheckoutOpen(false)}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>

              {orderReceipt ? (
                <div className="p-4">
                  <h5 className="fw-bold text-dark mb-2">¡Pedido Registrado!</h5>
                  {orderReceipt.codes.map((c) => (
                    <div
                      key={c.code}
                      className="d-flex justify-content-between align-items-center bg-light p-2 px-3 rounded border mb-2"
                    >
                      <div>
                        <div className="fw-bold">{c.code}</div>
                        <div className="small text-muted">{c.product}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => copyRegistrationCode(c.code)}
                      >
                        Copiar
                      </button>
                    </div>
                  ))}
                  <div className="small mb-2">
                    <strong>Dirección en Bogotá:</strong> {orderReceipt.direccion}
                  </div>
                  <button
                    type="button"
                    className="btn jc-btn-primary w-100 mt-2"
                    onClick={() => setCheckoutOpen(false)}
                  >
                    Cerrar
                  </button>
                </div>
              ) : (
                <form onSubmit={handleConfirmCheckout} className="p-4">
                  {checkoutError && (
                    <div className="alert alert-danger py-2 px-3 small mb-3">
                      {checkoutError}
                      {missingSession && (
                        <div className="mt-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => {
                              setCheckoutOpen(false);
                              navigate("/login");
                            }}
                          >
                            Ir a Iniciar Sesión
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={customerForm.nombre_cliente}
                      onChange={(e) =>
                        setCustomerForm((p) => ({ ...p, nombre_cliente: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Teléfono</label>
                    <input
                      type="text"
                      className="form-control"
                      value={customerForm.telefono}
                      onChange={(e) =>
                        setCustomerForm((p) => ({ ...p, telefono: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Dirección de envío en Bogotá
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Ej. Calle 10 # 20-30, Bogotá"
                      value={customerForm.direccion}
                      onChange={(e) =>
                        setCustomerForm((p) => ({ ...p, direccion: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn jc-btn-accent w-100 fw-semibold"
                    disabled={submittingOrder}
                  >
                    {submittingOrder ? "Enviando..." : "Confirmar Pedido"}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ======= FOOTER ======= */}
        <footer
          style={{ backgroundColor: "#0b1628" }}
          className="text-white pt-5 pb-3 mt-auto"
        >
          <div className="container">
            <div className="row g-4">
              <div className="col-12 col-md-5">
                <h5 className="fw-bold mb-3 d-flex align-items-center">
                  <i className="fas fa-tshirt text-danger me-2"></i>
                  Jackets<span style={{ color: "#60a5fa" }}>Corp</span>
                </h5>
                <p className="text-secondary small">
                  Marca bogotana especializada en chaquetas beisboleras, rompevientos,
                  impermeables, prendas de invierno y sacos con o sin capota.
                </p>
              </div>

              <div className="col-6 col-md-3">
                <h6 className="fw-semibold mb-3 text-white">Tipos de Prenda</h6>
                <ul className="list-unstyled">
                  {["Beisboleras", "Rompevientos", "Impermeable", "Invierno", "Sacos"].map(
                    (cat) => (
                      <li key={cat} className="mb-2">
                        <a
                          href="#catalogo-destacado"
                          onClick={(e) => {
                            e.preventDefault();
                            setActiveCategory(cat);
                            scrollToSection("catalogo-destacado");
                          }}
                          className="text-secondary text-decoration-none small"
                        >
                          {cat}
                        </a>
                      </li>
                    )
                  )}
                </ul>
              </div>

              <div className="col-12 col-md-4">
                <h6 className="fw-semibold mb-3 text-white">Contacto Directo</h6>
                <ul className="list-unstyled small text-secondary">
                  <li className="mb-2">📞 +57 300 123 4567</li>
                  <li className="mb-2">✉️ jacketscorp@gmail.com</li>
                  <li className="mb-2">🕒 Lun – Sáb: 8:00 a.m. – 6:00 p.m.</li>
                  <li className="mb-2">📍 Bogotá, Colombia</li>
                </ul>
              </div>
            </div>

            <hr className="border-secondary mt-4" />
            <p className="text-secondary small mb-0">
              © 2026 JacketsCorp · Envíos en Bogotá, Colombia.
            </p>
          </div>
        </footer>
      </div>
    </>
  );
};

export default Principal;
