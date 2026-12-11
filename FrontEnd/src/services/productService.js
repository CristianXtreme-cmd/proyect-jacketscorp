import api from "./api";

export const getProducts = async () => {
  const res = await api.get("/products");
  return res.data;
};

export const getAllProducts = getProducts;

export const getProductById = async (id) => {
  const res = await api.get(`/products/${id}`);
  return res.data;
};

export const addProduct = async (data) => {
  const isFormData = typeof FormData !== "undefined" && data instanceof FormData;
  const res = await api.post(
    "/products",
    data,
    isFormData
      ? { headers: { "Content-Type": "multipart/form-data" } }
      : undefined
  );
  return res.data;
};

export const updateProduct = async (id, data) => {
  const isFormData = typeof FormData !== "undefined" && data instanceof FormData;

  if (isFormData) {
    if (!data.has("_method")) {
      data.append("_method", "PUT");
    }
    const res = await api.post(`/products/${id}`, data, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  }

  const res = await api.put(`/products/${id}`, data);
  return res.data;
};

export const deleteProduct = async (id) => {
  const res = await api.delete(`/products/${id}`);
  return res.data;
};