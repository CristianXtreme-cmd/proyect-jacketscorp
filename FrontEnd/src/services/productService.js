import api from "./api";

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

// Crear producto (solo admin)
export const addProduct = async (data) => {
  const res = await api.post("/products", data);
  return res.data;
};

// Actualizar producto
export const updateProduct = async (id, data) => {
  const res = await api.patch(`/products/${id}`, data);
  return res.data;
};

// Eliminar producto
export const deleteProduct = async (id) => {
  const res = await api.delete(`/products/${id}`);
  return res.data;
};
