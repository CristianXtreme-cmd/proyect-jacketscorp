import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import {
    buscarPedidoPorCodigo,
    confirmarEntregaPedido,
} from '../services/pedidoVerificadorService';
import DetallePedidoCard from '../components/verificador/DetallePedidoCard';
import HistorialVerificacionPanel from '../components/verificador/HistorialVerificacionPanel';
import './VerificarPedido.css';

const VerificarPedido = () => {
    const [codigoInput, setCodigoInput] = useState('');
    const [observacion, setObservacion] = useState('');
    const [pedido, setPedido] = useState(null);
    const [buscando, setBuscando] = useState(false);
    const [confirmando, setConfirmando] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [historialSesion, setHistorialSesion] = useState([]);

    const inputRef = useRef(null);
    const navigate = useNavigate();

    const registrarVerificacionEnHistorial = (item) => {
        if (!item) return;
        const codigoRef = item.codigo || item.codigo_registro || `#${item.id}`;
        setHistorialSesion((prev) => [
            {
                codigo: codigoRef,
                cliente: item.cliente_nombre || item.nombre_cliente || 'Cliente',
                producto: `${item.nombre_producto || 'Producto'} (${item.cantidad ?? 1})`,
                estado: item.estado || 'Pendiente',
                hora: new Date().toLocaleTimeString('es-CO', {
                    hour: '2-digit',
                    minute: '2-digit',
                }),
            },
            ...prev.filter((entry) => entry.codigo !== codigoRef),
        ]);
    };

    const handleBuscarPedido = async (e) => {
        if (e) e.preventDefault();
        const codigoLimpio = codigoInput.trim().toUpperCase();

        if (!codigoLimpio) {
            setErrorMsg('Ingresa o escanea un código de registro de pedido.');
            setPedido(null);
            inputRef.current?.focus();
            return;
        }

        setBuscando(true);
        setErrorMsg('');
        setPedido(null);

        try {
            const data = await buscarPedidoPorCodigo(codigoLimpio);
            if (data?.success && data?.data) {
                setPedido(data.data);
                registrarVerificacionEnHistorial(data.data);
            } else {
                setErrorMsg(data?.message || 'No se pudo consultar el pedido.');
            }
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                'No se encontró el pedido o hubo un error al consultar el servidor.';
            setErrorMsg(msg);
        } finally {
            setBuscando(false);
        }
    };

    const handleConfirmarEntrega = async () => {
        if (!pedido) return;

        const estaCancelado = String(pedido.estado || '').toLowerCase().includes('cancel');
        const yaVerificado = Boolean(pedido.entregado && pedido.confirmado);

        if (estaCancelado) {
            Swal.fire({
                icon: 'error',
                title: 'Pedido Cancelado',
                text: `El pedido ${pedido.codigo} está cancelado y no puede entregarse.`,
                confirmButtonColor: '#003366',
            });
            return;
        }

        if (yaVerificado) {
            Swal.fire({
                icon: 'info',
                title: 'Ya Verificado',
                text: `El pedido ${pedido.codigo} ya está marcado como Entregado y Confirmado.`,
                confirmButtonColor: '#003366',
            });
            return;
        }

        const confirmacion = await Swal.fire({
            title: 'Confirmar Entrega de Pedido',
            html: `
                <p><strong>Código:</strong> ${pedido.codigo}</p>
                <p><strong>Cliente:</strong> ${pedido.cliente_nombre}</p>
                <p><strong>Producto:</strong> ${pedido.nombre_producto} (${pedido.cantidad} und.)</p>
                <p>¿Deseas marcar este pedido como <strong>ENTREGADO</strong> y <strong>CONFIRMADO</strong>?</p>
            `,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, entregar y confirmar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#003366',
            cancelButtonColor: '#d9534f',
        });

        if (!confirmacion.isConfirmed) return;

        setConfirmando(true);
        setErrorMsg('');

        try {
            const res = await confirmarEntregaPedido({
                codigo: pedido.codigo,
                observacion,
            });

            if (res?.success && res?.data) {
                const actualizado = res.data;
                setPedido(actualizado);
                setObservacion('');
                registrarVerificacionEnHistorial(actualizado);

                Swal.fire({
                    icon: 'success',
                    title: 'Entrega Confirmada',
                    text: res.message || `Pedido ${actualizado.codigo} entregado y confirmado.`,
                    confirmButtonColor: '#003366',
                });
            }
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                'No fue posible confirmar la entrega del pedido.';
            setErrorMsg(msg);
            Swal.fire({
                icon: 'error',
                title: 'No se pudo completar',
                text: msg,
                confirmButtonColor: '#d9534f',
            });
        } finally {
            setConfirmando(false);
        }
    };

    const handleLimpiar = () => {
        setCodigoInput('');
        setObservacion('');
        setPedido(null);
        setErrorMsg('');
        inputRef.current?.focus();
    };

    const handleLimpiarHistorial = () => {
        setHistorialSesion([]);
    };

    return (
        <div className="verificador-layout">
            <nav className="verificador-navbar">
                <div className="verificador-container verificador-navbar-inner">
                    <button
                        type="button"
                        className="verificador-brand"
                        onClick={() => navigate('/dashboard')}
                    >
                        Jackets<span>Corp</span>
                    </button>

                    <div className="verificador-nav-actions">
                        <button
                            type="button"
                            className="verificador-link-btn"
                            onClick={() => navigate('/pedidos')}
                        >
                            <i className="fas fa-clipboard-list"></i> Ver Pedidos
                        </button>
                        <button
                            type="button"
                            className="verificador-link-btn"
                            onClick={() => navigate('/dashboard')}
                        >
                            <i className="fas fa-home"></i> Dashboard
                        </button>
                    </div>
                </div>
            </nav>

            <header className="verificador-header">
                <div className="verificador-container">
                    <h1 className="verificador-title">Verificador de Pedidos</h1>
                    <p className="verificador-subtitle">
                        Valida el código de registro del pedido y márcalo como{' '}
                        <strong>Entregado y Confirmado</strong> sin errores.
                    </p>
                </div>
            </header>

            <main className="verificador-container verificador-main">
                <div className="verificador-grid">
                    <section className="verificador-card">
                        <h2 className="verificador-card-title">
                            <i className="fas fa-barcode"></i> Consultar Código de Pedido
                        </h2>

                        <form onSubmit={handleBuscarPedido} className="verificador-form">
                            <label htmlFor="codigoPedido" className="verificador-label">
                                Código de registro
                            </label>
                            <div className="verificador-input-group">
                                <input
                                    id="codigoPedido"
                                    ref={inputRef}
                                    type="text"
                                    className="verificador-input"
                                    placeholder="Ej. JC-2026-SBGLM"
                                    value={codigoInput}
                                    onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                                    autoFocus
                                />
                                <button
                                    type="submit"
                                    className="verificador-btn verificador-btn--primary"
                                    disabled={buscando}
                                >
                                    <i className="fas fa-search"></i>{' '}
                                    {buscando ? 'Buscando...' : 'Verificar'}
                                </button>
                                <button
                                    type="button"
                                    className="verificador-btn verificador-btn--ghost"
                                    onClick={handleLimpiar}
                                >
                                    Limpiar
                                </button>
                            </div>
                        </form>

                        {errorMsg && (
                            <div className="verificador-alert verificador-alert--error">
                                <i className="fas fa-exclamation-triangle"></i> {errorMsg}
                            </div>
                        )}

                        <DetallePedidoCard
                            pedido={pedido}
                            observacion={observacion}
                            onChangeObservacion={setObservacion}
                            onConfirmarEntrega={handleConfirmarEntrega}
                            confirmando={confirmando}
                        />
                    </section>

                    <div>
                        {historialSesion.length > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                                <button
                                    type="button"
                                    className="verificador-btn verificador-btn--ghost"
                                    onClick={handleLimpiarHistorial}
                                >
                                    Limpiar verificaciones
                                </button>
                            </div>
                        )}
                        <HistorialVerificacionPanel historial={historialSesion} />
                    </div>
                </div>
            </main>
        </div>
    );
};

export default VerificarPedido;