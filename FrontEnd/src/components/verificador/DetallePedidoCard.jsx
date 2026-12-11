import React from 'react';

const DetallePedidoCard = ({
    pedido,
    observacion,
    onChangeObservacion,
    onConfirmarEntrega,
    confirmando,
}) => {
    if (!pedido) return null;

    const yaVerificado = Boolean(pedido.entregado && pedido.confirmado);
    const estaCancelado = String(pedido.estado || '').toLowerCase().includes('cancel');
    const relacionados = Array.isArray(pedido.otros_pedidos_cliente)
        ? pedido.otros_pedidos_cliente
        : [];

    return (
        <div className="verificador-resultado">
            <div className="verificador-resultado-top">
                <div>
                    <span className="verificador-codigo-badge">{pedido.codigo}</span>
                    <h3 className="verificador-cliente">{pedido.cliente_nombre}</h3>
                    <p className="verificador-correo">{pedido.email_cliente}</p>
                </div>
                <span
                    className={`verificador-estado-pill ${
                        yaVerificado
                            ? 'is-ok'
                            : estaCancelado
                            ? 'is-cancel'
                            : 'is-pending'
                    }`}
                >
                    {yaVerificado ? 'Entregado y Confirmado' : pedido.estado}
                </span>
            </div>

            <div className="verificador-meta">
                <div>
                    <span>Producto</span>
                    <strong>{pedido.nombre_producto}</strong>
                </div>
                <div>
                    <span>Cantidad / Talla / Color</span>
                    <strong>
                        {pedido.cantidad} und. · {pedido.talla} · {pedido.color}
                    </strong>
                </div>
                <div>
                    <span>Teléfono</span>
                    <strong>{pedido.telefono}</strong>
                </div>
                <div>
                    <span>Dirección</span>
                    <strong>{pedido.direccion}</strong>
                </div>
            </div>

            {relacionados.length > 0 && (
                <div className="verificador-relacionados">
                    <span className="verificador-relacionados-title">
                        Otros pedidos del mismo cliente ({relacionados.length})
                    </span>
                    <div className="verificador-relacionados-list">
                        {relacionados.map((rel) => (
                            <div key={rel.id} className="verificador-relacionado-chip">
                                <strong>{rel.codigo_registro}</strong>
                                <span>
                                    {rel.nombre_producto} ({rel.cantidad}) · {rel.estado}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {!yaVerificado && !estaCancelado && (
                <div className="verificador-confirm-box">
                    <label htmlFor="obsEntrega" className="verificador-label">
                        Observación de entrega (opcional)
                    </label>
                    <input
                        id="obsEntrega"
                        type="text"
                        className="verificador-input verificador-input--full"
                        placeholder="Ej. Recibido conforme por el cliente"
                        value={observacion}
                        onChange={(e) => onChangeObservacion(e.target.value)}
                    />

                    <button
                        type="button"
                        className="verificador-btn verificador-btn--confirm"
                        onClick={onConfirmarEntrega}
                        disabled={confirmando}
                    >
                        <i className="fas fa-check-circle"></i>{' '}
                        {confirmando
                            ? 'Confirmando...'
                            : 'Dar por Entregado y Confirmado'}
                    </button>
                </div>
            )}

            {yaVerificado && (
                <div className="verificador-alert verificador-alert--success">
                    <i className="fas fa-check-double"></i> Este pedido ya fue entregado y
                    confirmado. No requiere acción adicional.
                </div>
            )}
        </div>
    );
};

export default DetallePedidoCard;