import React, { useState, useEffect, useCallback, useContext, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Swal from 'sweetalert2';
import { AuthContext } from '../context/AuthContextInstance';
import './VentasDashboard.css';

const API_BASE = "http://127.0.0.1:8000/api";
const API_URL = `${API_BASE}/ventas`;
const INVENTARIO_URL = `${API_BASE}/inventarios`;
const CLIENTES_URL = `${API_BASE}/clientes`;
const PEDIDOS_URL = `${API_BASE}/pedidos`;

const getInitialFormData = () => ({
  fecha: new Date().toISOString().slice(0, 19).replace('T', ' '),
  id_pedido: '',
  nombre_cliente: '',
  telefono_cliente: '',
  id_producto: '',
  nombre_producto: '',
  cantidad: 1,
  precio_unitario: '',
  total: '',
  metodo_pago: ''
});

const getAuthConfig = () => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      Accept: 'application/json'
    }
  };
};

const VentasDashboard = () => {
  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);

  const [ventas, setVentas] = useState([]);
  const [inventarios, setInventarios] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [pedidosUsadosEnSesion, setPedidosUsadosEnSesion] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [selectedId, setSelectedId] = useState(null);
  const [formData, setFormData] = useState(getInitialFormData);

  const fmt = (n) => '$' + Number(n || 0).toLocaleString('es-CO');

  const fetchVentas = useCallback(async () => {
    try {
      const response = await axios.get(API_URL, getAuthConfig());
      const list = Array.isArray(response.data) ? response.data : response.data.data || [];
      setVentas(list);
      const idsEnVentas = list
        .map((v) => v?.id_pedido ?? v?.pedido_id ?? v?.pedido?.id)
        .filter((id) => id !== null && id !== undefined && id !== '')
        .map((id) => String(id));
      if (idsEnVentas.length > 0) {
        setPedidosUsadosEnSesion((prev) => Array.from(new Set([...prev, ...idsEnVentas])));
      }
    } catch (error) {
      console.error("Error API ventas:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchInventarios = useCallback(async () => {
    try {
      const response = await axios.get(INVENTARIO_URL, getAuthConfig());
      const list = Array.isArray(response.data) ? response.data : response.data.data || [];
      setInventarios(list);
    } catch (error) {
      console.error("Error API inventarios:", error);
      setInventarios([]);
    }
  }, []);

  const fetchClientes = useCallback(async () => {
    try {
      const response = await axios.get(CLIENTES_URL, getAuthConfig());
      const list = Array.isArray(response.data) ? response.data : response.data.data || [];
      setClientes(list);
    } catch (error) {
      console.error("Error API clientes:", error);
      setClientes([]);
    }
  }, []);

  const fetchPedidos = useCallback(async () => {
    try {
      const response = await axios.get(PEDIDOS_URL, getAuthConfig());
      const list = Array.isArray(response.data) ? response.data : response.data.data || [];
      setPedidos(list);
    } catch (error) {
      console.error("Error API pedidos:", error);
      setPedidos([]);
    }
  }, []);

  useEffect(() => {
    fetchVentas();
    fetchInventarios();
    fetchClientes();
    fetchPedidos();
  }, [fetchVentas, fetchInventarios, fetchClientes, fetchPedidos]);

  const pedidosDisponibles = useMemo(() => {
    const vendidosIds = new Set(
      [
        ...pedidosUsadosEnSesion,
        ...(Array.isArray(ventas) ? ventas : []).map(
          (v) => v?.id_pedido ?? v?.pedido_id ?? v?.pedido?.id
        ),
      ]
        .filter((id) => id !== null && id !== undefined && id !== '')
        .map((id) => String(id))
    );

    return (Array.isArray(pedidos) ? pedidos : []).filter((p) => {
      const pid = String(p?.id ?? p?.id_pedido ?? '');
      const estado = String(p?.estado || '').trim().toLowerCase();
      const yaVendido =
        (pid && vendidosIds.has(pid)) ||
        Boolean(p?.id_venta || p?.venta_id || p?.vendido);
      const estaCancelado = estado === 'cancelado';

      return !yaVendido && !estaCancelado;
    });
  }, [pedidos, ventas, pedidosUsadosEnSesion]);

  const productoNombreById = useMemo(() => {
    const map = new Map();
    inventarios.forEach((inv) => {
      const nombre = inv?.nombre || inv?.nombre_producto;
      if (!nombre) return;
      if (inv?.id_producto != null) map.set(String(inv.id_producto), nombre);
      if (inv?.id_inventario != null) map.set(String(inv.id_inventario), nombre);
      if (inv?.id != null) map.set(String(inv.id), nombre);
    });
    pedidos.forEach((ped) => {
      const nombre = ped?.nombre_producto || ped?.producto;
      if (!nombre) return;
      if (ped?.id_producto != null && !map.has(String(ped.id_producto))) {
        map.set(String(ped.id_producto), nombre);
      }
    });
    return map;
  }, [inventarios, pedidos]);

  const getVentaProductoNombre = useCallback(
    (venta) => {
      const directo =
        venta?.nombre_producto ||
        venta?.producto ||
        venta?.producto_nombre ||
        venta?.item_nombre;
      if (directo && String(directo).trim()) return String(directo).trim();

      if (Array.isArray(venta?.detalles) && venta.detalles.length > 0) {
        const nombresDetalle = venta.detalles
          .map(
            (det) =>
              det?.nombre_producto ||
              det?.producto?.nombre ||
              det?.nombre ||
              (det?.id_producto != null ? productoNombreById.get(String(det.id_producto)) : null)
          )
          .filter(Boolean);
        if (nombresDetalle.length > 0) {
          return Array.from(new Set(nombresDetalle)).join(', ');
        }
      }

      if (venta?.id_producto != null && productoNombreById.has(String(venta.id_producto))) {
        return productoNombreById.get(String(venta.id_producto));
      }

      if (venta?.id_pedido != null) {
        const pedMatch = pedidos.find((p) => String(p.id) === String(venta.id_pedido));
        if (pedMatch?.nombre_producto || pedMatch?.producto) {
          return pedMatch.nombre_producto || pedMatch.producto;
        }
      }

      return 'Producto JacketsCorp';
    },
    [productoNombreById, pedidos]
  );

  const selectedItem = inventarios.find(
    (item) => String(item.id_producto ?? item.id_inventario) === String(formData.id_producto)
  );

  const isLinkedToPedido = Boolean(formData.id_pedido);

  const handleOpenModal = (mode, venta = null) => {
    setModalMode(mode);
    if (mode === 'edit' && venta) {
      setSelectedId(venta.id);
      setFormData({
        fecha: venta.fecha,
        id_pedido: venta.id_pedido || '',
        nombre_cliente: venta.nombre_cliente || '',
        telefono_cliente: venta.telefono_cliente || venta.numero_cliente || venta.telefono || '',
        id_producto: venta.id_producto ? String(venta.id_producto) : '',
        nombre_producto: getVentaProductoNombre(venta),
        cantidad: Number(venta.cantidad) || 1,
        precio_unitario: venta.precio_unitario || '',
        total: venta.total,
        metodo_pago: (venta.metodo_pago || '').toLowerCase()
      });
    } else {
      setSelectedId(null);
      setFormData(getInitialFormData());
      fetchInventarios();
      fetchClientes();
      fetchPedidos();
    }
    setIsModalOpen(true);
  };

  const handleSelectPedido = (pedidoId) => {
    if (!pedidoId) {
      setFormData((prev) => ({ ...prev, id_pedido: '', nombre_producto: '' }));
      return;
    }

    const pedido = pedidosDisponibles.find((p) => String(p.id) === String(pedidoId));
    if (!pedido) return;

    const cant = Math.max(1, Number(pedido.cantidad) || 1);
    const prodName = String(pedido.nombre_producto || pedido.producto || '').trim().toLowerCase();
    const matchedInv = inventarios.find(
      (i) =>
        String(i.id_producto ?? i.id_inventario) === String(pedido.id_producto ?? '') ||
        (prodName && String(i.nombre || '').trim().toLowerCase() === prodName)
    );

    const prodId = matchedInv ? (matchedInv.id_producto ?? matchedInv.id_inventario) : (pedido.id_producto || '');
    const resolvedProdName =
      pedido.nombre_producto || pedido.producto || matchedInv?.nombre || '';
    const precio = Number(pedido.precio_unitario ?? pedido.precio ?? matchedInv?.precio ?? 0);
    const totalCalc = pedido.total != null ? Number(pedido.total) : precio * cant;

    setFormData((prev) => ({
      ...prev,
      id_pedido: String(pedido.id),
      nombre_cliente: pedido.nombre_cliente || prev.nombre_cliente,
      telefono_cliente: pedido.telefono || prev.telefono_cliente,
      id_producto: String(prodId),
      nombre_producto: resolvedProdName,
      cantidad: cant,
      precio_unitario: precio > 0 ? precio : prev.precio_unitario,
      total: totalCalc > 0 ? totalCalc : prev.total
    }));
  };

  const handleSelectCliente = (clienteNombre) => {
    if (!clienteNombre) {
      setFormData((prev) => ({ ...prev, nombre_cliente: '' }));
      return;
    }
    const found = clientes.find((c) => c.nombre === clienteNombre);
    const tel = found?.telefono || found?.numero || found?.celular || found?.phone || '';
    setFormData((prev) => ({
      ...prev,
      nombre_cliente: clienteNombre,
      telefono_cliente: tel || prev.telefono_cliente
    }));
  };

  const handleSelectProducto = (prodId) => {
    if (!prodId) {
      setFormData((prev) => ({
        ...prev,
        id_producto: '',
        nombre_producto: '',
        precio_unitario: '',
        total: ''
      }));
      return;
    }

    const item = inventarios.find(
      (i) => String(i.id_producto ?? i.id_inventario) === String(prodId)
    );
    const precio = Number(item?.precio) || 0;
    const cant = Math.max(1, Number(formData.cantidad) || 1);

    setFormData((prev) => ({
      ...prev,
      id_producto: prodId,
      nombre_producto: item?.nombre || prev.nombre_producto || '',
      cantidad: cant,
      precio_unitario: precio,
      total: precio > 0 ? (precio * cant).toFixed(2) : prev.total
    }));
  };

  const handleCantidadChange = (value) => {
    const cant = Math.max(1, Number(value) || 1);
    const precio = Number(formData.precio_unitario) || 0;

    setFormData((prev) => ({
      ...prev,
      cantidad: cant,
      total: formData.id_producto && precio > 0 ? (precio * cant).toFixed(2) : prev.total
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (modalMode === 'create' && selectedItem && !isLinkedToPedido) {
      const stockDisp = Number(selectedItem.cantidad) || 0;
      const cantSolicitada = Number(formData.cantidad) || 1;
      if (cantSolicitada > stockDisp) {
        Swal.fire(
          'Stock insuficiente',
          `Solo hay ${stockDisp} unidades disponibles de "${selectedItem.nombre}".`,
          'warning'
        );
        return;
      }
    }

    const nombreClean = formData.nombre_cliente?.trim() || null;
    const telClean = formData.telefono_cliente?.trim() || null;
    const prodNombreClean =
      formData.nombre_producto?.trim() || selectedItem?.nombre || null;

    try {
      if (modalMode === 'create') {
        const cant = Number(formData.cantidad) || 1;
        const totalNum = Number(formData.total) || 0;
        const precioUnit =
          Number(formData.precio_unitario) || (cant > 0 ? totalNum / cant : 0);

        const payload = {
          fecha: formData.fecha,
          total: totalNum,
          metodo_pago: formData.metodo_pago,
          nombre_cliente: nombreClean,
          telefono_cliente: telClean,
          ...(prodNombreClean ? { nombre_producto: prodNombreClean } : {}),
          ...(isLinkedToPedido
            ? {
                id_pedido: Number(formData.id_pedido),
                desde_pedido: true,
                descontar_stock: false,
              }
            : {
                descontar_stock: Boolean(formData.id_producto),
              }),
          ...(formData.id_producto
            ? {
                id_producto: Number(formData.id_producto),
                cantidad: cant,
                precio_unitario: precioUnit,
                detalles: [
                  {
                    id_producto: Number(formData.id_producto),
                    ...(prodNombreClean ? { nombre_producto: prodNombreClean } : {}),
                    cantidad: cant,
                    precio_unitario: precioUnit,
                    subtotal: totalNum
                  }
                ]
              }
            : {})
        };

        await axios.post(API_URL, payload, getAuthConfig());
        if (isLinkedToPedido) {
          setPedidosUsadosEnSesion((prev) =>
            Array.from(new Set([...prev, String(formData.id_pedido)]))
          );
        }
        Swal.fire({
          icon: 'success',
          title: 'Éxito',
          text: isLinkedToPedido
            ? 'Venta registrada desde pedido (sin descontar stock nuevamente)'
            : formData.id_producto
            ? 'Venta guardada y stock actualizado'
            : 'Venta guardada',
          timer: 1600
        });
      } else {
        await axios.put(
          `${API_URL}/${selectedId}`,
          {
            fecha: formData.fecha,
            total: Number(formData.total) || 0,
            metodo_pago: formData.metodo_pago,
            nombre_cliente: nombreClean,
            telefono_cliente: telClean,
            ...(prodNombreClean ? { nombre_producto: prodNombreClean } : {}),
          },
          getAuthConfig()
        );
        Swal.fire({
          icon: 'success',
          title: 'Actualizado',
          text: 'Registro modificado',
          timer: 1500
        });
      }

      await Promise.all([fetchVentas(), fetchInventarios()]);
      setIsModalOpen(false);
    } catch (error) {
      const msg = error.response?.data?.message || "Error de integridad de datos";
      Swal.fire('Error de Sistema', msg, 'error');
    }
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: '¿Eliminar registro?',
      text: "Esta operación es irreversible",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Sí, eliminar'
    });

    if (result.isConfirmed) {
      try {
        const ventaAEliminar = ventas.find((v) => v.id === id);
        const pedIdAsociado =
          ventaAEliminar?.id_pedido ??
          ventaAEliminar?.pedido_id ??
          ventaAEliminar?.pedido?.id;

        await axios.delete(`${API_URL}/${id}`, getAuthConfig());

        if (pedIdAsociado != null && pedIdAsociado !== '') {
          setPedidosUsadosEnSesion((prev) =>
            Array.from(new Set([...prev, String(pedIdAsociado)]))
          );
        }

        setVentas((prev) => prev.filter((v) => v.id !== id));
        Swal.fire('Eliminado', 'Venta borrada', 'success');
      } catch {
        Swal.fire('Error', 'No se pudo eliminar', 'error');
      }
    }
  };

  const handleLogout = async () => {
    if (logout) {
      await logout();
    } else {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    navigate('/login', { replace: true });
  };

  const filteredVentas = ventas.filter((v) => {
    const q = searchTerm.toLowerCase();
    const tel = String(v.telefono_cliente || v.numero_cliente || v.telefono || '').toLowerCase();
    const prodNombre = getVentaProductoNombre(v).toLowerCase();
    return (
      (v.metodo_pago || '').toLowerCase().includes(q) ||
      (v.nombre_cliente || '').toLowerCase().includes(q) ||
      tel.includes(q) ||
      prodNombre.includes(q)
    );
  });

  return (
    <div className="layout-100 text-start">
      <nav className="nav-full">
        <div className="logo-box">JACKETS<span>CORP</span></div>
        <div className="menu-horizontal">
          <button className="btn-nav" onClick={() => navigate('/dashboard')}>🏠 Inicio</button>
          <button className="btn-nav" onClick={() => navigate('/inventario')}>📦 Inventario</button>
          <button className="btn-exit" onClick={handleLogout}>
            ⏻ Salir
          </button>
        </div>
      </nav>

      <header className="hero-full">
        <h1>Gestión de Ventas</h1>
        <p>Módulo de facturación y control — <b>JacketsCorp</b></p>
      </header>

      <main className="content-full">
        <div className="stats-row">
          <div className="card-s border-blue">
            <span className="s-label">Ventas Totales</span>
            <span className="s-value">{ventas.length}</span>
          </div>
          <div className="card-s border-red">
            <span className="s-label">Caja Total</span>
            <span className="s-value">
              {fmt(ventas.reduce((a, b) => a + Number(b.total || 0), 0))}
            </span>
          </div>
          <div className="card-s border-gray">
            <span className="s-label">Ítems en Inventario</span>
            <span className="s-value">{inventarios.length}</span>
          </div>
        </div>

        <div className="toolbar-row">
          <h2 className="title-main">Historial de Operaciones</h2>
          <div className="group-right">
            <input
              type="text"
              className="search-style"
              placeholder="Buscar por cliente, producto, número o método..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <button className="btn-blue-main shadow-sm" onClick={() => handleOpenModal('create')}>
              <i className="fas fa-plus me-2"></i>Nueva Venta
            </button>
          </div>
        </div>

        <div className="table-container-full">
          <table className="table-style">
            <thead>
              <tr>
                <th>ID</th>
                <th>CLIENTE</th>
                <th>PRODUCTO</th>
                <th>NÚMERO CLIENTE</th>
                <th>FECHA Y HORA</th>
                <th>MÉTODO</th>
                <th>TOTAL</th>
                <th className="text-center">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="empty-msg">Sincronizando...</td>
                </tr>
              ) : filteredVentas.length === 0 ? (
                <tr>
                  <td colSpan="8" className="empty-msg">No hay ventas registradas.</td>
                </tr>
              ) : (
                filteredVentas.map((v) => {
                  const numeroCliente =
                    v.telefono_cliente || v.numero_cliente || v.telefono || 'Sin número';
                  const productoNombre = getVentaProductoNombre(v);
                  return (
                    <tr key={v.id} className="row-hover">
                      <td className="fw-bold">#VTA-{v.id}</td>
                      <td>{v.nombre_cliente || 'Cliente general'}</td>
                      <td className="fw-semibold">{productoNombre}</td>
                      <td>{numeroCliente}</td>
                      <td className="text-muted">{v.fecha}</td>
                      <td>
                        <span className={`badge-pago ${(v.metodo_pago || '').toLowerCase()}`}>
                          {v.metodo_pago}
                        </span>
                      </td>
                      <td className="fw-bold text-dark">{fmt(v.total)}</td>
                      <td className="text-center">
                        <button
                          className="action-btn edit-btn me-2"
                          onClick={() => handleOpenModal('edit', v)}
                          title="Editar"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          className="action-btn delete-btn"
                          onClick={() => handleDelete(v.id)}
                          title="Eliminar"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>

      {isModalOpen && (
        <div
          className="modal-overlay"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div
            className="modal-container"
            style={{
              maxHeight: '90vh',
              width: '100%',
              maxWidth: 540,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div className="modal-header">
              <div className="modal-title">
                <span className="cart-icon">{modalMode === 'create' ? '🛒' : '📝'}</span>
                <span>{modalMode === 'create' ? 'Nueva Venta' : 'Editar Venta'}</span>
              </div>
              <button className="modal-close-x" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                minHeight: 0,
                overflow: 'hidden'
              }}
            >
              <div className="modal-body" style={{ overflowY: 'auto', flex: 1 }}>
                <div className="form-group">
                  <label className="fw-bold small">FECHA REGISTRO</label>
                  <input type="text" value={formData.fecha} readOnly className="input-disabled" />
                </div>

                {modalMode === 'create' && (
                  <div className="form-group">
                    <label className="fw-bold small">
                      PEDIDO REALIZADO (NO DESCUENTA STOCK DE NUEVO)
                    </label>
                    <select
                      className="select-custom"
                      value={formData.id_pedido}
                      onChange={(e) => handleSelectPedido(e.target.value)}
                    >
                      <option value="">— Venta directa / sin pedido previo —</option>
                      {pedidosDisponibles.map((p) => {
                        const cod =
                          p.codigo_registro ||
                          `JC-2026-${String(p.id || 0).padStart(4, '0')}`;
                        return (
                          <option key={p.id} value={p.id}>
                            {cod} — {p.nombre_cliente || 'Cliente'} ({p.nombre_producto || 'Producto'} x{p.cantidad || 1})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label className="fw-bold small">CLIENTE</label>
                  {clientes.length > 0 && (
                    <select
                      className="select-custom mb-2"
                      value={
                        clientes.some((c) => c.nombre === formData.nombre_cliente)
                          ? formData.nombre_cliente
                          : ''
                      }
                      onChange={(e) => handleSelectCliente(e.target.value)}
                    >
                      <option value="">— Seleccionar cliente registrado —</option>
                      {clientes.map((c) => {
                        const tel = c.telefono || c.numero || c.celular || c.phone || '';
                        return (
                          <option key={c.id} value={c.nombre}>
                            {c.nombre} {tel ? `(${tel})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  )}
                  <input
                    type="text"
                    placeholder="Nombre del cliente (opcional o manual)"
                    value={formData.nombre_cliente}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, nombre_cliente: e.target.value }))
                    }
                  />
                </div>

                <div className="form-group">
                  <label className="fw-bold small">NÚMERO REGISTRADO DEL CLIENTE</label>
                  <input
                    type="text"
                    placeholder="Ej. +57 300 123 4567"
                    value={formData.telefono_cliente}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, telefono_cliente: e.target.value }))
                    }
                  />
                </div>

                {modalMode === 'create' && (
                  <>
                    <div className="form-group">
                      <label className="fw-bold small">PRODUCTO DEL INVENTARIO</label>
                      <select
                        className="select-custom"
                        value={formData.id_producto}
                        onChange={(e) => handleSelectProducto(e.target.value)}
                      >
                        <option value="">— Venta manual / sin descontar stock —</option>
                        {inventarios.map((item) => {
                          const prodId = item.id_producto ?? item.id_inventario;
                          const stock = Number(item.cantidad) || 0;
                          return (
                            <option
                              key={item.id_inventario ?? prodId}
                              value={prodId}
                              disabled={!isLinkedToPedido && stock <= 0}
                            >
                              {item.nombre} — Stock: {stock} — {fmt(item.precio)}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {formData.id_producto && (
                      <div className="form-row-2">
                        <div className="form-group">
                          <label className="fw-bold small">CANTIDAD</label>
                          <input
                            type="number"
                            min="1"
                            max={
                              !isLinkedToPedido && selectedItem
                                ? Number(selectedItem.cantidad)
                                : undefined
                            }
                            required
                            value={formData.cantidad}
                            onChange={(e) => handleCantidadChange(e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="fw-bold small">PRECIO UNITARIO ($)</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.precio_unitario}
                            onChange={(e) => {
                              const precio = Number(e.target.value) || 0;
                              const cant = Number(formData.cantidad) || 1;
                              setFormData((prev) => ({
                                ...prev,
                                precio_unitario: e.target.value,
                                total: (precio * cant).toFixed(2)
                              }));
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="form-group">
                  <label className="fw-bold small">MONTO TOTAL ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.total}
                    onChange={(e) => setFormData({ ...formData, total: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label className="fw-bold small">MÉTODO DE PAGO</label>
                  <select
                    className="select-custom"
                    required
                    value={formData.metodo_pago}
                    onChange={(e) => setFormData({ ...formData, metodo_pago: e.target.value })}
                  >
                    <option value="">— Seleccionar —</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="tarjeta">Tarjeta</option>
                    <option value="transferencia">Nequi (Transferencia)</option>
                  </select>
                </div>
              </div>

              <div className="modal-footer" style={{ flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-cancel-modal"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cerrar
                </button>
                <button type="submit" className="btn-save-modal">
                  {modalMode === 'create' ? 'Guardar Venta' : 'Actualizar Venta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default VentasDashboard;