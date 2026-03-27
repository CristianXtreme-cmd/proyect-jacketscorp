import axios from "axios";

const API_URL = "http://127.0.0.1:8000/api";

// ======================
// ⚙️ Instancia de Axios
// ======================
const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Interceptor de REQUEST — añade token automáticamente
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Interceptor de RESPONSE — maneja tokens expirados
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login"; // redirige si expira la sesión
    }
    return Promise.reject(error);
  }
);

// ======================
// 🔐 Auth
// ======================

// Registro
export const register = async (data) => {
  const res = await api.post("/register", data);
  return res.data;
};

// Login
// Cambia la firma de login en api.js
export const login = async (email, password) => {  // ✅ dos args separados
  const res = await api.post("/login", { email, password });
  return res.data;
};

// Logout
export const logout = async () => {
  try {
    await api.post("/logout");
  } finally {
    localStorage.removeItem("token");
  }
};

// Obtener usuario autenticado
export const getUser = async () => {
  const res = await api.get("/me");
  return res.data;
};

// ======================
// 📦 Productos
// ======================

// Obtener todos los productos
export const getProducts = async () => {
  const res = await api.get("/products");
  return res.data;
};

// Obtener un producto por ID
export const getProductById = async (id) => {
  const res = await api.get(`/products/${id}`);
  return res.data;
};

// Crear producto (admin)
export const addProduct = async (data) => {
  const res = await api.post("/products", data);
  return res.data;
};

// Actualizar producto (admin)
export const updateProduct = async (id, data) => {
  const res = await api.patch(`/products/${id}`, data);
  return res.data;
};

// Eliminar producto (admin)
export const deleteProduct = async (id) => {
  const res = await api.delete(`/products/${id}`);
  return res.data;
};

export default api;