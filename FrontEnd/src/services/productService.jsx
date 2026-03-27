import axios from "axios";

const API_URL = "http://localhost:8000/api/productos"; // Ajusta la ruta a tu backend

// Obtener todos los productos
export const getAllProducts = async () => {
  const res = await axios.get(`${API_URL}`);
  return res.data;
};

// Obtener productos activos
export const getActiveProducts = async () => {
  const res = await axios.get(`${API_URL}/activos`);
  return res.data;
};

// Obtener producto por ID
export const getProductById = async (id) => {
  const res = await axios.get(`${API_URL}/${id}`);
  return res.data;
};

// Crear nuevo producto
export const createProduct = async (data) => {
  const res = await axios.post(`${API_URL}`, data);
  return res.data;
};

// Actualizar producto
export const updateProduct = async (id, data) => {
  const res = await axios.put(`${API_URL}/${id}`, data);
  return res.data;
};

// Soft delete (desactivar)
export const deleteProduct = async (id) => {
  const res = await axios.delete(`${API_URL}/${id}`);
  return res.data;
};

// Hard delete (borrado permanente)
export const hardDeleteProduct = async (id) => {
  const res = await axios.delete(`${API_URL}/${id}/hard`);
  return res.data;
};

// Buscar productos
export const searchProducts = async (term) => {
  const res = await axios.get(`${API_URL}/buscar/${term}`);
  return res.data;
};

// Contar productos activos
export const getProductCount = async () => {
  const res = await axios.get(`${API_URL}/count`);
  return res.data;
};

// Obtener productos con stock bajo
export const getLowStockProducts = async (limit = 10) => {
  const res = await axios.get(`${API_URL}/low-stock/${limit}`);
  return res.data;
};
