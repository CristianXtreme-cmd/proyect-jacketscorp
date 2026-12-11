import React from 'react';

const HistorialVerificacionPanel = ({ historial }) => {
    return (
        <aside className="verificador-card">
            <h2 className="verificador-card-title">
                <i className="fas fa-history"></i> Confirmados en esta sesión
            </h2>

            {historial.length === 0 ? (
                <p className="verificador-empty">
                    Aún no has confirmado entregas en esta sesión.
                </p>
            ) : (
                <ul className="verificador-historial">
                    {historial.map((item) => (
                        <li key={item.codigo} className="verificador-historial-item">
                            <div>
                                <strong>{item.codigo}</strong>
                                <span>{item.cliente}</span>
                                <small className="verificador-historial-prod">
                                    {item.producto}
                                </small>
                            </div>
                            <div className="verificador-historial-right">
                                <span className="verificador-estado-pill is-ok">
                                    Confirmado
                                </span>
                                <small>{item.hora}</small>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </aside>
    );
};

export default HistorialVerificacionPanel;