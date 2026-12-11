import React, { useState, useEffect, useCallback, useContext, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../context/AuthContextInstance";
import { getProducts } from "../services/productService";
import "./Productos.css";

const BACKEND_ORIGIN = "http://127.0.0.1:8000";
const API_BASE = `${BACKEND_ORIGIN}/api`;
const CART_STORAGE_KEY = "jc_cart_items";
const SIZES_LIST = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const TIPOS_PRENDA = [
  "Beisbolera",
  "Rompevientos",
  "Impermeable",
  "Invierno",
  "Saco con capota",
  "Saco sin capota",
];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const FALLBACK_IMG_DATA_URL =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="#e2e8f0"/><text x="50%" y="52%" dominant-baseline="middle" text-anchor="middle" font-size="64">🧥</text></svg>`
  );

function resolveImageSrc(rawSrc) {
  if (!rawSrc || typeof rawSrc !== "string") return "";
  const trimmed = rawSrc.trim();
  if (!trimmed) return "";
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${BACKEND_ORIGIN}${trimmed}`;
  }
  return `${BACKEND_ORIGIN}/${trimmed}`;
}

function formatPrice(price) {
  return "$" + Number(price || 0).toLocaleString("es-CO") + " COP";
}

function splitSizeAndColor(rawTalla, rawColor) {
  let talla = String(rawTalla || "").trim();
  let color = String(rawColor || "").trim();

  if (!color && talla) {
    const match = talla.match(/^(3XL|XXL|XL|XS|S|M|L)\s*[-_/|:]?\s*(.+)$/i);
    if (match) {
      talla = match[1].toUpperCase();
      color = match[2].trim();
    }
  } else if (talla && color) {
    const match = talla.match(/^(3XL|XXL|XL|XS|S|M|L)\s*[-_/|:]?\s*(.+)$/i);
    if (match && match[1].toUpperCase() === talla.toUpperCase()) {
      color = match[2].trim() || color;
    }
  }

  return {
    talla: talla || "Estándar",
    color: color || "Estándar",
  };
}

function detectTipoPrenda(product) {
  if (product?.tipo_prenda && String(product.tipo_prenda).trim()) {
    return String(product.tipo_prenda).trim();
  }
  const blob = `${product?.nombre || ""} ${product?.descripcion || ""} ${
    product?.categoria || ""
  }`.toLowerCase();
  if (blob.includes("saco") && blob.includes("sin capota")) return "Saco sin capota";
  if (blob.includes("saco")) return "Saco con capota";
  if (blob.includes("beisbol")) return "Beisbolera";
  if (blob.includes("rompe") || blob.includes("viento")) return "Rompevientos";
  if (blob.includes("impermeable")) return "Impermeable";
  if (blob.includes("invierno")) return "Invierno";
  return "Beisbolera";
}

function detectAudience(product) {
  const explicitField = String(
    product?.genero ||
      product?.sexo ||
      product?.audience ||
      product?.categoria?.nombre ||
      product?.categoria ||
      ""
  ).toLowerCase();

  const textBlob = `${explicitField} ${String(product?.nombre || "")} ${String(
    product?.descripcion || ""
  )}`.toLowerCase();

  const hasMujer = /\b(mujer|mujeres|dama|damas|femenino|femenina|woman|women)\b/.test(
    textBlob
  );
  const hasHombre = /\b(hombre|hombres|caballero|caballeros|masculino|masculina|man|men)\b/.test(
    textBlob
  );

  if (hasMujer && !hasHombre) return "Mujer";
  if (hasHombre && !hasMujer) return "Hombre";
  return "General";
}

function readCartFromStorage() {
  try {
    const saved = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCartToStorage(items) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignorar
  }
}

function extractTokenFromValue(raw) {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";

  try {
    const parsed = JSON.parse(trimmed);
    const nested =
      parsed?.token ||
      parsed?.access_token ||
      parsed?.auth_token ||
      parsed?.jwt ||
      parsed?.bearer_token ||
      parsed?.data?.token ||
      parsed?.data?.access_token ||
      parsed?.user?.token;
    if (typeof nested === "string" && nested.trim()) {
      return nested.replace(/^Bearer\s+/i, "").trim();
    }
  } catch {
    // string plano
  }

  return trimmed.replace(/^Bearer\s+/i, "").trim();
}

function getAuthToken() {
  const priorityKeys = [
    "token",
    "auth_token",
    "access_token",
    "jwt",
    "bearer_token",
    "jc_token",
    "user",
  ];
  const storages = [window.localStorage, window.sessionStorage];

  for (const storage of storages) {
    if (!storage) continue;
    for (const key of priorityKeys) {
      const found = extractTokenFromValue(storage.getItem(key));
      if (found) return found;
    }
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key) continue;
      const found = extractTokenFromValue(storage.getItem(key));
      if (found) return found;
    }
  }
  return "";
}

async function deleteLinkedInventoryForProduct(productId, productName, authHeader) {
  try {
    const res = await fetch(`${API_BASE}/inventarios`, {
      headers: { Accept: "application/json", ...authHeader },
    });
    if (!res.ok) return;
    const raw = await res.json().catch(() => []);
    const list = Array.isArray(raw) ? raw : raw?.data || [];
    const cleanName = String(productName || "").trim().toLowerCase();

    const matched = list.filter((inv) => {
      const sameProdId =
        productId != null &&
        String(inv.id_producto ?? inv.product_id ?? "") === String(productId);
      const sameName =
        cleanName && String(inv.nombre || "").trim().toLowerCase() === cleanName;
      return sameProdId || sameName;
    });

    for (const inv of matched) {
      const invId = inv.id ?? inv.id_inventario;
      if (invId) {
        await fetch(`${API_BASE}/inventarios/${invId}`, {
          method: "DELETE",
          headers: { Accept: "application/json", ...authHeader },
        }).catch(() => null);
      }
    }
  } catch {
    // ignorar si no hay inventario vinculado
  }
}

function ProductCard({ product, isAdmin, onOpenModal, onAddToCart, onEdit, onDelete }) {
  const [imgError, setImgError] = useState(false);
  const audience = detectAudience(product);
  const tipoPrenda = detectTipoPrenda(product);
  const { talla, color } = splitSizeAndColor(product.talla, product.color);
  const imgSrc = resolveImageSrc(
    product.imagen || product.imagen_url || product.img
  );

  useEffect(() => {
    setImgError(false);
  }, [imgSrc]);

  return (
    <div className="jc-card" onClick={() => onOpenModal(product)}>
      {imgSrc && !imgError ? (
        <img
          className="jc-card-img"
          src={imgSrc}
          alt={product.nombre}
          onError={() => setImgError(true)}
        />
      ) : (
        <div className="jc-card-img-placeholder">🧥</div>
      )}

      <div className="jc-card-body">
        <h3 className="jc-card-name">{product.nombre}</h3>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 4,
            marginTop: 6,
            fontSize: "0.88rem",
          }}
        >
          <div>
            <b>Tipo de prenda:</b> <span>{tipoPrenda}</span>
          </div>
          <div>
            <b>Talla:</b> <span>{talla}</span>
          </div>
          <div>
            <b>Color:</b> <span>{color}</span>
          </div>
          {audience !== "General" && (
            <div>
              <b>Línea:</b> <span>{audience}</span>
            </div>
          )}
          {product.descripcion && (
            <div>
              <b>Detalle:</b> <span>{product.descripcion}</span>
            </div>
          )}
        </div>
      </div>

      <div className="jc-card-footer" style={{ flexWrap: "wrap", gap: 8 }}>
        <span className="jc-price">{formatPrice(product.precio)}</span>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            className="jc-btn-details"
            style={{ backgroundColor: "#0f172a" }}
            onClick={(e) => {
              e.stopPropagation();
              onAddToCart(product);
            }}
          >
            🛍️ Bolsa
          </button>
          <button
            type="button"
            className="jc-btn-details"
            onClick={(e) => {
              e.stopPropagation();
              onOpenModal(product);
            }}
          >
            👁 Detalles
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                className="jc-btn-details"
                style={{ backgroundColor: "#1971c2" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(product);
                }}
              >
                ✏️ Editar
              </button>
              <button
                type="button"
                className="jc-btn-details"
                style={{ backgroundColor: "#e63946" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(product);
                }}
              >
                🗑 Eliminar
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ProductModal({ product, onClose, onAddToCart }) {
  const [imgError, setImgError] = useState(false);
  const audience = detectAudience(product);
  const tipoPrenda = detectTipoPrenda(product);
  const { talla, color } = splitSizeAndColor(product.talla, product.color);
  const imgSrc = resolveImageSrc(
    product.imagen || product.imagen_url || product.img
  );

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
    <div
      className="jc-modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="jc-modal">
        <div className="jc-modal-header">
          <h2 className="jc-modal-header-title">
            <span>👕</span> {product.nombre}
          </h2>
          <button type="button" className="jc-btn-close" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="jc-modal-body">
          {imgSrc && !imgError ? (
            <img
              className="jc-modal-img"
              src={imgSrc}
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
              <div className="jc-modal-price-value">
                {formatPrice(product.precio)}
              </div>
              <div className="jc-modal-shipping">🚚 Envío asegurado en Bogotá</div>
            </div>

            <div className="jc-modal-features">
              <div className="jc-modal-features-title">≡ Especificaciones</div>
              <ul>
                <li>
                  <span className="jc-check">✅</span> <b>Tipo de prenda:</b>{" "}
                  {tipoPrenda}
                </li>
                <li>
                  <span className="jc-check">✅</span> <b>Línea:</b> {audience}
                </li>
                <li>
                  <span className="jc-check">✅</span> <b>Talla:</b> {talla}
                </li>
                <li>
                  <span className="jc-check">✅</span> <b>Color:</b> {color}
                </li>
                <li>
                  <span className="jc-check">✅</span> Garantía JacketsCorp de 3 meses
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div
          className="jc-modal-footer"
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            className="jc-btn-details"
            style={{ backgroundColor: "#003366" }}
            onClick={() => {
              onAddToCart(product);
              onClose();
            }}
          >
            🛍️ Agregar a la bolsa
          </button>
          <button
            type="button"
            className="jc-btn-close-bottom"
            onClick={onClose}
          >
            Cerrar Ventana
          </button>
        </div>
      </div>
    </div>
  );
}

function ProductFormModal({ initialProduct = null, onClose, onSaved }) {
  const isEditing = Boolean(initialProduct);
  const existingImgRaw =
    initialProduct?.imagen || initialProduct?.imagen_url || initialProduct?.img || "";
  const existingSizeColor = splitSizeAndColor(
    initialProduct?.talla,
    initialProduct?.color
  );

  const [form, setForm] = useState({
    nombre: initialProduct?.nombre || "",
    tipo_prenda: detectTipoPrenda(initialProduct || {}),
    descripcion: initialProduct?.descripcion || "",
    precio: initialProduct?.precio != null ? String(initialProduct.precio) : "",
    costo:
      initialProduct?.costo != null
        ? String(initialProduct.costo)
        : initialProduct?.costo_unitario != null
        ? String(initialProduct.costo_unitario)
        : "0",
    talla: SIZES_LIST.includes(existingSizeColor.talla)
      ? existingSizeColor.talla
      : "M",
    color:
      existingSizeColor.color === "Estándar" ? "Negro" : existingSizeColor.color,
    categoria:
      initialProduct?.categoria ||
      (detectAudience(initialProduct || {}) !== "General"
        ? detectAudience(initialProduct || {})
        : "Hombre"),
    stock: initialProduct?.stock != null ? String(initialProduct.stock) : "10",
    stock_minimo:
      initialProduct?.stock_minimo != null ? String(initialProduct.stock_minimo) : "5",
    imagen: existingImgRaw,
  });

  const [imageMode, setImageMode] = useState(
    existingImgRaw && /^https?:\/\//i.test(existingImgRaw) ? "url" : "upload"
  );
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [onClose, saving]);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setFormError("");
    if (!file) {
      setImageFile(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setFormError("Selecciona un archivo de imagen válido.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFormError("La imagen supera el límite máximo de 5 MB.");
      e.target.value = "";
      return;
    }
    setImageFile(file);
  };

  const activePreviewSrc =
    imageMode === "upload"
      ? previewUrl || resolveImageSrc(existingImgRaw)
      : resolveImageSrc(String(form.imagen ?? ""));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const nombreClean = String(form.nombre ?? "").trim();
    const precioNum = Number(form.precio);
    const costoNum = Math.max(0, Number(form.costo) || 0);
    const stockNum = Math.max(0, Number(form.stock) || 0);
    const minNum = Math.max(0, Number(form.stock_minimo) || 0);

    if (!nombreClean || !precioNum || precioNum <= 0) {
      setFormError("Ingresa un nombre válido y un precio mayor a 0.");
      return;
    }

    setSaving(true);
    const token = getAuthToken();
    const authHeader = token ? { Authorization: `Bearer ${token}` } : {};
    const productId = initialProduct?.id ?? initialProduct?.id_producto;

    const payload = {
      nombre: nombreClean,
      tipo_prenda: form.tipo_prenda ?? "Beisbolera",
      descripcion:
        String(form.descripcion ?? "").trim() ||
        `${form.tipo_prenda} línea ${form.categoria ?? "Hombre"}`,
      precio: precioNum,
      costo: costoNum,
      costo_unitario: costoNum,
      talla: form.talla ?? "M",
      color: String(form.color ?? "").trim() || "Estándar",
      categoria: form.categoria ?? "Hombre",
      genero: form.categoria ?? "Hombre",
      linea: form.categoria ?? "Hombre",
      stock: stockNum,
      cantidad: stockNum,
      stock_minimo: minNum,
    };

    try {
      let res;
      const url = isEditing
        ? `${API_BASE}/products/${productId}`
        : `${API_BASE}/products`;

      if (imageMode === "upload" && imageFile) {
        const fd = new FormData();
        Object.entries(payload).forEach(([k, v]) => {
          fd.append(k, String(v));
        });
        fd.append("imagen", imageFile);
        if (isEditing) {
          fd.append("_method", "PUT");
          res = await fetch(url, {
            method: "POST",
            headers: {
              Accept: "application/json",
              ...authHeader,
            },
            body: fd,
          });
        } else {
          res = await fetch(url, {
            method: "POST",
            headers: {
              Accept: "application/json",
              ...authHeader,
            },
            body: fd,
          });
        }
      } else {
        const jsonPayload = {
          ...payload,
          ...(imageMode === "url"
            ? {
                imagen: String(form.imagen ?? "").trim() || existingImgRaw || "",
                imagen_url: String(form.imagen ?? "").trim() || existingImgRaw || "",
              }
            : {}),
        };
        res = await fetch(url, {
          method: isEditing ? "PUT" : "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            ...authHeader,
          },
          body: JSON.stringify(jsonPayload),
        });
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const firstValError = data?.errors
          ? Object.values(data.errors).flat()[0]
          : null;
        throw new Error(
          firstValError ||
            data?.message ||
            (isEditing
              ? "No se pudo actualizar el producto."
              : "No se pudo guardar el producto.")
        );
      }

      onSaved(
        isEditing
          ? "Producto actualizado correctamente"
          : "Producto creado correctamente"
      );
      onClose();
    } catch (err) {
      setFormError(
        err.message ||
          (isEditing
            ? "Error al actualizar el producto."
            : "Error al crear el producto.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="jc-modal-overlay"
      onClick={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <div
        className="jc-modal"
        style={{
          maxWidth: 620,
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div className="jc-modal-header">
          <h2 className="jc-modal-header-title">
            <span>{isEditing ? "✏️" : "➕"}</span>{" "}
            {isEditing
              ? `Editar Producto #${initialProduct?.id ?? initialProduct?.id_producto ?? ""}`
              : "Nuevo Producto e Inventario"}
          </h2>
          <button
            type="button"
            className="jc-btn-close"
            disabled={saving}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            padding: 20,
            display: "flex",
            flexDirection: "column",
            gap: 14,
            overflowY: "auto",
          }}
        >
          {formError && (
            <div className="alert alert-danger py-2 px-3 small mb-0" role="alert">
              {formError}
            </div>
          )}

          <div>
            <label className="form-label small fw-bold mb-1">
              Nombre del producto
            </label>
            <input
              type="text"
              className="form-control"
              placeholder="Ej. Saco con Capota Negro"
              value={String(form.nombre ?? "")}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, nombre: e.target.value ?? "" }))
              }
              required
            />
          </div>

          <div>
            <label className="form-label small fw-bold mb-1">
              Tipo de prenda (Chaqueta / Saco)
            </label>
            <select
              className="form-select"
              value={String(form.tipo_prenda ?? "Beisbolera")}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, tipo_prenda: e.target.value }))
              }
            >
              {TIPOS_PRENDA.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="form-label small fw-bold mb-1">Descripción</label>
            <textarea
              rows={2}
              className="form-control"
              placeholder="Material, capota o detalles de la prenda"
              value={String(form.descripcion ?? "")}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, descripcion: e.target.value ?? "" }))
              }
            />
          </div>

          <div className="row g-2">
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-bold mb-1">
                Precio venta (COP)
              </label>
              <input
                type="number"
                min="1"
                className="form-control"
                value={String(form.precio ?? "")}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, precio: e.target.value ?? "" }))
                }
                required
              />
            </div>

            <div className="col-12 col-sm-6">
              <label className="form-label small fw-bold mb-1">
                Costo unitario (COP)
              </label>
              <input
                type="number"
                min="0"
                className="form-control"
                value={String(form.costo ?? "0")}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, costo: e.target.value ?? "0" }))
                }
              />
            </div>
          </div>

          <div className="row g-2">
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-bold mb-1">Talla</label>
              <select
                className="form-select"
                value={String(form.talla ?? "M")}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, talla: e.target.value ?? "M" }))
                }
              >
                {SIZES_LIST.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-12 col-sm-6">
              <label className="form-label small fw-bold mb-1">Color</label>
              <input
                type="text"
                className="form-control"
                value={String(form.color ?? "")}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, color: e.target.value ?? "" }))
                }
                required
              />
            </div>
          </div>

          <div className="row g-2">
            <div className="col-12 col-sm-6">
              <label className="form-label small fw-bold mb-1">
                Línea / Categoría
              </label>
              <select
                className="form-select"
                value={String(form.categoria ?? "Hombre")}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    categoria: e.target.value ?? "Hombre",
                  }))
                }
              >
                <option value="Hombre">Hombre</option>
                <option value="Mujer">Mujer</option>
                <option value="Unisex">Unisex</option>
              </select>
            </div>

            <div className="col-12 col-sm-3">
              <label className="form-label small fw-bold mb-1">
                {isEditing ? "Stock" : "Stock inicial"}
              </label>
              <input
                type="number"
                min="0"
                className="form-control"
                value={String(form.stock ?? "0")}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, stock: e.target.value ?? "0" }))
                }
                required
              />
            </div>

            <div className="col-12 col-sm-3">
              <label className="form-label small fw-bold mb-1">Stock mínimo</label>
              <input
                type="number"
                min="0"
                className="form-control"
                value={String(form.stock_minimo ?? "0")}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    stock_minimo: e.target.value ?? "0",
                  }))
                }
                required
              />
            </div>
          </div>

          <div className="jc-img-source-box">
            <div className="jc-img-source-header">
              <span className="form-label small fw-bold mb-0">
                {isEditing ? "Cambiar foto del producto" : "Imagen del producto"}
              </span>
              <div className="jc-img-tabs">
                <button
                  type="button"
                  className={`jc-img-tab ${
                    imageMode === "upload" ? "is-active" : ""
                  }`}
                  onClick={() => setImageMode("upload")}
                >
                  💻 Desde PC
                </button>
                <button
                  type="button"
                  className={`jc-img-tab ${
                    imageMode === "url" ? "is-active" : ""
                  }`}
                  onClick={() => setImageMode("url")}
                >
                  🔗 Enlace / URL
                </button>
              </div>
            </div>

            {imageMode === "upload" ? (
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="form-control"
                onChange={handleFileChange}
              />
            ) : (
              <input
                type="text"
                className="form-control"
                placeholder="https://..."
                value={String(form.imagen ?? "")}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, imagen: e.target.value ?? "" }))
                }
              />
            )}

            {activePreviewSrc && (
              <div className="jc-img-preview-wrap">
                <img
                  src={activePreviewSrc}
                  alt="Vista previa"
                  className="jc-img-preview"
                />
                <span className="jc-img-preview-label">
                  {imageFile
                    ? `Nueva imagen: ${imageFile.name}`
                    : isEditing
                    ? "Foto actual (selecciona otra si deseas cambiarla)"
                    : "Vista previa"}
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              justifyContent: "flex-end",
              marginTop: 6,
              paddingTop: 10,
              borderTop: "1px solid #e2e8f0",
            }}
          >
            <button
              type="button"
              className="btn btn-light border"
              disabled={saving}
              onClick={onClose}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary fw-semibold"
              disabled={saving}
            >
              {saving
                ? "Guardando..."
                : isEditing
                ? "Guardar Cambios"
                : "Guardar Producto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Productos() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedProduct, setSelected] = useState(null);
  const [formModalState, setFormModalState] = useState({
    open: false,
    product: null,
  });
  const [audienceFilter, setAudienceFilter] = useState("Todos");
  const [tipoFilter, setTipoFilter] = useState("Todos");
  const [cartCount, setCartCount] = useState(() =>
    readCartFromStorage().reduce((acc, item) => acc + (Number(item.qty) || 1), 0)
  );
  const [toastText, setToastText] = useState("");

  const navigate = useNavigate();
  const auth = useContext(AuthContext);
  const isAdmin = String(auth?.user?.role || "").toLowerCase() === "admin";

  const showToast = useCallback((msg) => {
    setToastText(msg);
    setTimeout(() => setToastText(""), 3500);
  }, []);

  const homeRoute = useMemo(() => {
    const role = String(auth?.user?.role || "").toLowerCase();
    if (!auth?.user) return "/";
    return role === "admin" ? "/dashboard" : "/dashboarduser";
  }, [auth?.user]);

  const loadProductsList = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getProducts();
      setProducts(Array.isArray(data) ? data : data.data || []);
    } catch (err) {
      console.error("Error cargando productos:", err);
      setError("No se pudo conectar con el servidor para cargar las prendas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProductsList();
  }, [loadProductsList]);

  const handleOpenModal = useCallback((product) => setSelected(product), []);
  const handleCloseModal = useCallback(() => setSelected(null), []);

  const handleDeleteProduct = useCallback(
    async (product) => {
      const pid = product?.id_producto ?? product?.id;
      if (!pid) return;
      const ok = window.confirm(
        `¿Seguro que deseas eliminar "${product?.nombre || "este producto"}" y su registro en inventario?`
      );
      if (!ok) return;

      const token = getAuthToken();
      const authHeader = token ? { Authorization: `Bearer ${token}` } : {};

      try {
        const res = await fetch(`${API_BASE}/products/${pid}`, {
          method: "DELETE",
          headers: {
            Accept: "application/json",
            ...authHeader,
          },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.message || "No se pudo eliminar el producto.");
        }

        await deleteLinkedInventoryForProduct(pid, product?.nombre, authHeader);
        setProducts((prev) =>
          prev.filter((p) => String(p.id_producto ?? p.id) !== String(pid))
        );
        showToast("Producto e inventario vinculado eliminados correctamente");
      } catch (err) {
        showToast(err.message || "Error al eliminar el producto");
      }
    },
    [showToast]
  );

  const handleAddToCart = useCallback(
    (product) => {
      const productId = product.id_producto ?? product.id ?? product.nombre;
      const { talla, color } = splitSizeAndColor(product.talla, product.color);
      const size = talla === "Estándar" ? "M" : talla;
      const price = Number(product.precio ?? product.price) || 0;
      const title = product.nombre || product.title || "Prenda JacketsCorp";
      const img =
        resolveImageSrc(product.imagen || product.imagen_url || product.img) ||
        FALLBACK_IMG_DATA_URL;

      const currentCart = readCartFromStorage();
      const existingIdx = currentCart.findIndex(
        (item) =>
          String(item.id) === String(productId) && String(item.size) === String(size)
      );

      let nextCart;
      if (existingIdx >= 0) {
        nextCart = currentCart.map((item, idx) =>
          idx === existingIdx
            ? { ...item, qty: (Number(item.qty) || 1) + 1 }
            : item
        );
      } else {
        nextCart = [
          ...currentCart,
          {
            id: productId,
            title,
            category: detectTipoPrenda(product),
            badge: "Catálogo",
            badgeColor: "#003366",
            price,
            priceFormatted: formatPrice(price),
            img,
            text: product.descripcion || "",
            characteristics: [
              `Referencia: ${title}`,
              `Tipo de prenda: ${detectTipoPrenda(product)}`,
              `Talla: ${size}`,
              `Color: ${color}`,
              "Envío asegurado en Bogotá · Garantía JacketsCorp",
            ],
            qty: 1,
            size,
            color,
          },
        ];
      }

      writeCartToStorage(nextCart);
      setCartCount(
        nextCart.reduce((acc, item) => acc + (Number(item.qty) || 1), 0)
      );
      showToast(`"${title}" (Talla ${size}) agregada a la bolsa`);
    },
    [showToast]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const aud = detectAudience(p);
      const passAudience =
        audienceFilter === "Todos" ||
        aud === audienceFilter ||
        aud === "General";

      const tipo = detectTipoPrenda(p).toLowerCase();
      const passTipo =
        tipoFilter === "Todos" || tipo === tipoFilter.toLowerCase();

      return passAudience && passTipo;
    });
  }, [products, audienceFilter, tipoFilter]);

  return (
    <div className="jc-page text-start">
      {toastText && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 3000,
            background: "#0f172a",
            color: "#ffffff",
            padding: "12px 18px",
            borderRadius: 10,
            borderLeft: "4px solid #22c55e",
            fontSize: "0.9rem",
            fontWeight: 500,
          }}
        >
          🛍️ {toastText}
        </div>
      )}

      <nav className="jc-nav">
        <span
          className="jc-logo"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/")}
        >
          JACKETS<span>CORP</span>
        </span>
        <ul className="jc-nav-links">
          <li>
            <a
              href={homeRoute}
              onClick={(e) => {
                e.preventDefault();
                navigate(homeRoute);
              }}
            >
              🏠 {auth?.user ? "Dashboard" : "Inicio"}
            </a>
          </li>
          <li>
            <a
              href="/inventario"
              onClick={(e) => {
                e.preventDefault();
                navigate("/inventario");
              }}
            >
              📦 Inventario
            </a>
          </li>
          <li>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate("/");
              }}
            >
              🛍️ Bolsa ({cartCount})
            </a>
          </li>
        </ul>
      </nav>

      <header className="jc-hero">
        <h1>Nuestras Chaquetas y Sacos</h1>
        <p>Confección en Bogotá · Envíos en la ciudad</p>
      </header>

      <main className="jc-products-section">
        <p className="jc-section-label">Colección 2026</p>

        <div className="jc-catalog-header">
          <h2 className="jc-section-title" style={{ marginBottom: 0 }}>
            Todos los Productos
          </h2>

          <div className="jc-filter-row">
            {/* Filtro de audiencia / Todos (se mantiene este "Todos" junto a Hombre y Mujer) */}
            {["Todos", "Hombre", "Mujer"].map((option) => {
              const active = audienceFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setAudienceFilter(option)}
                  className={`jc-filter-pill jc-filter-pill--audience ${
                    active ? "is-active" : ""
                  }`}
                >
                  {option}
                </button>
              );
            })}

            <span className="jc-filter-divider" aria-hidden="true" />

            {/* Filtro por tipo de prenda sin "Todos" duplicado */}
            {TIPOS_PRENDA.map((tipoOption) => {
              const active = tipoFilter === tipoOption;
              return (
                <button
                  key={tipoOption}
                  type="button"
                  onClick={() =>
                    setTipoFilter((prev) => (prev === tipoOption ? "Todos" : tipoOption))
                  }
                  className={`jc-filter-pill jc-filter-pill--tipo ${
                    active ? "is-active" : ""
                  }`}
                >
                  {tipoOption}
                </button>
              );
            })}

            {isAdmin && (
              <button
                type="button"
                onClick={() =>
                  setFormModalState({ open: true, product: null })
                }
                className="jc-filter-pill jc-filter-pill--create"
              >
                + Nuevo Producto
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="jc-loading">
            <div className="jc-spinner" />
            Sincronizando catálogo...
          </div>
        )}

        {error && (
          <div className="alert alert-danger text-center m-4" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && filteredProducts.length === 0 && (
          <div className="jc-error">
            No hay productos disponibles para los filtros seleccionados.
          </div>
        )}

        {!loading && !error && filteredProducts.length > 0 && (
          <div className="jc-grid">
            {filteredProducts.map((product, index) => (
              <ProductCard
                key={product.id_producto || product.id || index}
                product={product}
                isAdmin={isAdmin}
                onOpenModal={handleOpenModal}
                onAddToCart={handleAddToCart}
                onEdit={(prod) =>
                  setFormModalState({ open: true, product: prod })
                }
                onDelete={handleDeleteProduct}
              />
            ))}
          </div>
        )}
      </main>

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={handleCloseModal}
          onAddToCart={handleAddToCart}
        />
      )}

      {formModalState.open && isAdmin && (
        <ProductFormModal
          initialProduct={formModalState.product}
          onClose={() => setFormModalState({ open: false, product: null })}
          onSaved={(msg) => {
            showToast(msg);
            loadProductsList();
          }}
        />
      )}

      <footer className="jc-footer">
        <div className="jc-footer-brand">
          <span className="jc-logo">
            👕 JACKETS<span>CORP</span>
          </span>
          <p>Envíos en Bogotá · Confección de chaquetas y sacos.</p>
        </div>
        <div className="jc-footer-contact">
          <h4>Contacto</h4>
          <p>📞 +57 300 123 4567</p>
          <p>✉️ admin@jacketscorp.com</p>
          <p>📍 Bogotá, Colombia</p>
        </div>
      </footer>
    </div>
  );
}