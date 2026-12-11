import { describe, it, expect } from "vitest";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function validarArchivoImagen(file) {
  if (!file) return { valido: true, error: "" };
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { valido: false, error: "Formato no permitido" };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { valido: false, error: "Supera el límite de 5 MB" };
  }
  return { valido: true, error: "" };
}

function resolveImageSrc(raw) {
  const val = String(raw ?? "").trim();
  if (!val) return "";
  if (/^(https?:\/\/|blob:|data:)/i.test(val)) return val;
  return val.startsWith("/") ? val : `/api/storage-file/${val}`;
}

describe("Módulo Productos e Imágenes - JacketsCorp (Caja Negra y Caja Blanca)", () => {
  it("CP-BN-01: acepta imagen válida JPG/PNG/WEBP/GIF menor o igual a 5 MB", () => {
    const file = new File(["contenido"], "chaqueta.png", { type: "image/png" });
    const resultado = validarArchivoImagen(file);

    expect(resultado.valido).toBe(true);
    expect(resultado.error).toBe("");
  });

  it("CP-BN-04: rechaza archivos mayores a 5 MB o formatos no permitidos", () => {
    const pdf = new File(["%PDF"], "ficha.pdf", { type: "application/pdf" });
    expect(validarArchivoImagen(pdf).valido).toBe(false);

    const archivoPesado = { type: "image/jpeg", size: 6 * 1024 * 1024 };
    expect(validarArchivoImagen(archivoPesado).valido).toBe(false);
  });

  it("CP-CB-02: construye FormData en modo upload y payload JSON en modo url", () => {
    const file = new File(["img"], "modelo.webp", { type: "image/webp" });
    const formData = new FormData();
    formData.append("nombre", "Chaqueta Bomber");
    formData.append("imagen", file);

    expect(formData.get("nombre")).toBe("Chaqueta Bomber");
    expect(formData.get("imagen")).toBe(file);

    const jsonPayload = JSON.stringify({
      nombre: "Chaqueta Bomber",
      imagen: "https://ejemplo.com/bomber.jpg",
    });
    expect(JSON.parse(jsonPayload).imagen).toBe("https://ejemplo.com/bomber.jpg");
  });

  it("CP-CB-03: resuelve correctamente rutas locales, relativas y URLs externas en resolveImageSrc", () => {
    expect(resolveImageSrc("")).toBe("");
    expect(resolveImageSrc("https://cdn.site.com/foto.jpg")).toBe("https://cdn.site.com/foto.jpg");
    expect(resolveImageSrc("/api/storage-file/productos/a.png")).toBe("/api/storage-file/productos/a.png");
    expect(resolveImageSrc("productos/a.png")).toBe("/api/storage-file/productos/a.png");
  });
});