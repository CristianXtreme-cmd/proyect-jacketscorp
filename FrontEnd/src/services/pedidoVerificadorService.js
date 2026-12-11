import axios from 'axios';

const API_URL = 'http://127.0.0.1:8000/api';

const TOKEN_KEYS = ['token', 'auth_token', 'access_token', 'jwt', 'bearer_token'];

export const getStoredToken = () => {
    for (const key of TOKEN_KEYS) {
        const value = localStorage.getItem(key);
        if (typeof value === 'string' && value.trim() !== '') {
            return value.replace(/^Bearer\s+/i, '').trim();
        }
    }
    return '';
};

export const getAuthHeaders = () => {
    const token = getStoredToken();
    return {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        Accept: 'application/json',
    };
};

export const buscarPedidoPorCodigo = async (codigo) => {
    const limpio = String(codigo || '').trim().toUpperCase();
    const response = await axios.get(
        `${API_URL}/pedidos/verificar/${encodeURIComponent(limpio)}`,
        { headers: getAuthHeaders() }
    );
    return response.data;
};

export const confirmarEntregaPedido = async ({ codigo, observacion }) => {
    const limpio = String(codigo || '').trim().toUpperCase();
    const response = await axios.post(
        `${API_URL}/pedidos/verificar/confirmar-entrega`,
        {
            codigo: limpio,
            observacion: observacion ? observacion.trim() : null,
        },
        { headers: getAuthHeaders() }
    );
    return response.data;
};