import React, { useEffect, useState } from "react";
import { getProducts } from "../services/productService";

const ProductsPage = () => {
  const [products, setProducts] = useState([]);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const data = await getProducts();
        setProducts(data);
      } catch (err) {
        console.error("Error cargando productos", err);
      }
    };
    loadProducts();
  }, []);

  return (
    <div>
      <h2>Productos</h2>
      <ul>
        {products.map((p) => (
          <li key={p.id}>
            <strong>{p.nombre}</strong> - ${p.precio}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ProductsPage;
