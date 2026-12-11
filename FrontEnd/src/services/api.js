// ============================================================================
// 1. CONFIGURACIÓN INICIAL Y CREACIÓN DE LA INSTANCIA DE AXIOS
// ============================================================================
import axios from "axios";

// URL base de la API REST desarrollada en Laravel.
const API_URL = "http://127.0.0.1:8000/api";

// Creamos una instancia personalizada de Axios para reutilizarla en toda la aplicación.
const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// ============================================================================
// 2. INTERCEPTOR DE PETICIONES (REQUEST INTERCEPTOR)
// ============================================================================
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ============================================================================
// 3. INTERCEPTOR DE RESPUESTAS (RESPONSE INTERCEPTOR)
// ============================================================================
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

// ============================================================================
// 4. MÓDULO DE AUTENTICACIÓN (AUTH)
// ============================================================================
export const register = async (data) => {
  const res = await api.post("/register", data);
  return res.data;
};

export const login = async (email, password) => {
  const res = await api.post("/login", { email, password });
  return res.data;
};

export const logout = async () => {
  try {
    await api.post("/logout");
  } finally {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  }
};

export const getUser = async () => {
  const res = await api.get("/me");
  return res.data;
};

// ============================================================================
// 🔑 MÓDULO DE RECUPERACIÓN DE CONTRASEÑA
// ============================================================================
export const forgotPassword = async (email) => {
  const res = await api.post("/forgot-password", { email });
  return res.data;
};

export const resetPassword = async (data) => {
  const res = await api.post("/reset-password", data);
  return res.data;
};

// ============================================================================
// 👥 MÓDULO DE GESTIÓN DE USUARIOS (ADMIN)
// ============================================================================
export const getUsers = async (params = {}) => {
  const res = await api.get("/users", { params });
  return res.data;
};

export const updateUserStatus = async (id, isActive) => {
  const res = await api.patch(`/users/${id}/status`, { is_active: isActive });
  return res.data;
};

export const registerAdminUser = async (data) => {
  const res = await api.post("/users/register-admin", data);
  return res.data;
};

// ============================================================================
// 📦 MÓDULO DE GESTIÓN DE PRODUCTOS (CRUD)
// ============================================================================
export const getProducts = async () => {
  const res = await api.get("/products");
  return res.data;
};

export const getProductById = async (id) => {
  const res = await api.get(`/products/${id}`);
  return res.data;
};

export const addProduct = async (data) => {
  const res = await api.post("/products", data);
  return res.data;
};

export const updateProduct = async (id, data) => {
  const res = await api.patch(`/products/${id}`, data);
  return res.data;
};

export const deleteProduct = async (id) => {
  const res = await api.delete(`/products/${id}`);
  return res.data;
};

// ============================================================================
// 💰 MÓDULO DE VENTAS (Requerido para Devoluciones)
// ============================================================================
export const getVentas = async () => {
  const res = await api.get("/ventas");
  return res.data;
};

// ============================================================================
// 🔄 MÓDULO DE DEVOLUCIONES
// ============================================================================
export const getDevoluciones = async () => {
  const res = await api.get("/devoluciones");
  return res.data;
};

export const createDevolucion = async (data) => {
  const res = await api.post("/devoluciones", data);
  return res.data;
};

export const updateDevolucionEstado = async (id, estado) => {
  const res = await api.patch(`/devoluciones/${id}/estado`, { estado });
  return res.data;
};

// Exportamos la instancia configurada de Axios
export default api;