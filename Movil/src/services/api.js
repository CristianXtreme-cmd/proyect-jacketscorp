import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_URL = 'http://192.168.1.31:8000/api';

const isFormDataBody = (body) =>
  Boolean(
    body &&
      (body instanceof FormData ||
        (typeof body === 'object' && Array.isArray(body._parts)))
  );

function sendFormDataWithXhr(url, method, token, formData) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method || 'POST', url, true);
    xhr.responseType = 'json';
    xhr.setRequestHeader('Accept', 'application/json');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.onload = async () => {
      const status = xhr.status;
      let data = xhr.response;

      if (!data && xhr.responseText) {
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          data = {};
        }
      }
      data = data || {};

      if (status === 401) {
        await AsyncStorage.removeItem('token');
        await AsyncStorage.removeItem('user');
        reject(
          new Error(
            data.message || 'Sesión expirada o no autorizada (401). Vuelve a iniciar sesión.'
          )
        );
        return;
      }

      if (status < 200 || status >= 300) {
        const message =
          data.message ||
          data.error ||
          (data.errors ? Object.values(data.errors).flat().join('\n') : null) ||
          `Error HTTP ${status}`;
        reject(new Error(message));
        return;
      }

      resolve(data);
    };

    xhr.onerror = () => {
      reject(new Error('Error de red al enviar el formulario con imagen.'));
    };

    xhr.send(formData);
  });
}

export async function apiRequest(endpoint, options = {}) {
  const token = await AsyncStorage.getItem('token');
  const isFormData = isFormDataBody(options.body);

  if (isFormData) {
    return sendFormDataWithXhr(
      `${API_URL}${endpoint}`,
      options.method || 'POST',
      token,
      options.body
    );
  }

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
    throw new Error(
      data.message || 'Sesión expirada o no autorizada (401). Vuelve a iniciar sesión.'
    );
  }

  if (!response.ok) {
    const message =
      data.message ||
      data.error ||
      (data.errors ? Object.values(data.errors).flat().join('\n') : null) ||
      `Error HTTP ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export async function loginRequest(email, password) {
  const data = await apiRequest('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });

  const rawToken =
    data?.token ||
    data?.access_token ||
    data?.data?.token ||
    data?.authorization?.token ||
    null;

  if (rawToken && rawToken !== 'undefined' && rawToken !== 'null') {
    await AsyncStorage.setItem('token', String(rawToken));
  } else {
    await AsyncStorage.removeItem('token');
  }

  const userObj = data?.user || data?.data?.user || null;
  if (userObj) {
    await AsyncStorage.setItem('user', JSON.stringify(userObj));
  }

  return data;
}

export async function registerRequest({ name, email, password, password_confirmation }) {
  return apiRequest('/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, password_confirmation }),
  });
}

export async function registerAdmin({ name, email, password, password_confirmation }) {
  return apiRequest('/users/register-admin', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, password_confirmation }),
  });
}

export const forgotPasswordRequest = (email) =>
  apiRequest('/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });

export const resetPasswordRequest = (payload) =>
  apiRequest('/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const requestPasswordReset = (payload) =>
  apiRequest('/forgot-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const resetPasswordWithToken = (payload) =>
  apiRequest('/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export async function getMe() {
  const res = await apiRequest('/me');
  const user = res?.user || res;
  if (user) {
    await AsyncStorage.setItem('user', JSON.stringify(user));
  }
  return user;
}

export async function logoutRequest() {
  try {
    await apiRequest('/logout', { method: 'POST' });
  } finally {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('user');
  }
}

export const getUsers = (params = {}) => {
  const query = new URLSearchParams();
  if (params.search && String(params.search).trim()) {
    query.append('search', String(params.search).trim());
  }
  if (params.status && params.status !== 'all') {
    query.append('status', params.status);
  }
  if (params.role && params.role !== 'all') {
    query.append('role', params.role);
  }
  const qs = query.toString();
  return apiRequest(`/users${qs ? `?${qs}` : ''}`);
};

export const updateUserStatus = (id, isActive) =>
  apiRequest(`/users/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active: Boolean(isActive) }),
  });

export const getDashboardStats = () => apiRequest('/dashboard-stats');
export const getAdminDashboardStats = () => apiRequest('/admin/reports/dashboard');

export const getProducts = () => apiRequest('/products');
export const getProductById = (id) => apiRequest(`/products/${id}`);

export const createProduct = (payload) =>
  apiRequest('/products', {
    method: 'POST',
    body: isFormDataBody(payload) ? payload : JSON.stringify(payload),
  });

export const updateProduct = (id, payload) => {
  if (isFormDataBody(payload)) {
    if (typeof payload.append === 'function' && !payload.has?.('_method')) {
      payload.append('_method', 'PUT');
    }
    return apiRequest(`/products/${id}`, {
      method: 'POST',
      body: payload,
    });
  }

  return apiRequest(`/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

export const deleteProduct = (id) =>
  apiRequest(`/products/${id}`, { method: 'DELETE' });

export const getInventarios = () => apiRequest('/inventarios');
export const getInventarioById = (id) => apiRequest(`/inventarios/${id}`);
export const createInventario = (payload) =>
  apiRequest('/inventarios', { method: 'POST', body: JSON.stringify(payload) });
export const updateInventario = (id, payload) =>
  apiRequest(`/inventarios/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteInventario = (id) =>
  apiRequest(`/inventarios/${id}`, { method: 'DELETE' });

export const getClientes = () => apiRequest('/clientes');
export const createCliente = (payload) =>
  apiRequest('/clientes', { method: 'POST', body: JSON.stringify(payload) });
export const updateCliente = (id, payload) =>
  apiRequest(`/clientes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteCliente = (id) =>
  apiRequest(`/clientes/${id}`, { method: 'DELETE' });

export const getVentas = () => apiRequest('/ventas');
export const createVenta = (payload) =>
  apiRequest('/ventas', { method: 'POST', body: JSON.stringify(payload) });
export const updateVenta = (id, payload) =>
  apiRequest(`/ventas/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const deleteVenta = (id) =>
  apiRequest(`/ventas/${id}`, { method: 'DELETE' });

export const getPedidos = () => apiRequest('/pedidos');
export const createPedido = (payload) =>
  apiRequest('/pedidos', { method: 'POST', body: JSON.stringify(payload) });
export const cancelPedido = (id) =>
  apiRequest(`/pedidos/${id}/cancelar`, { method: 'PATCH' });
export const updatePedido = (id, payload) =>
  apiRequest(`/pedidos/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
export const updatePedidoEstado = (id, estado) =>
  apiRequest(`/pedidos/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ estado }),
  });
export const deletePedido = (id) =>
  apiRequest(`/pedidos/${id}`, { method: 'DELETE' });
export const verifyPedido = (codigoOrId) =>
  apiRequest(`/pedidos/verificar/${encodeURIComponent(codigoOrId)}`);
export const confirmarEntregaPedido = (payload) =>
  apiRequest('/pedidos/verificar/confirmar-entrega', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const getDevoluciones = () => apiRequest('/devoluciones');
export const createDevolucion = (payload) =>
  apiRequest('/devoluciones', { method: 'POST', body: JSON.stringify(payload) });
export const updateDevolucionEstado = (id, estado) =>
  apiRequest(`/devoluciones/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify({ estado }),
  });

export const getCitas = () => apiRequest('/citas');
export const getHorasOcupadas = (fecha) =>
  apiRequest(`/citas/horas-ocupadas?fecha=${encodeURIComponent(fecha)}`);
export const createCita = (payload) =>
  apiRequest('/citas', { method: 'POST', body: JSON.stringify(payload) });
export const cancelarCita = (id) =>
  apiRequest(`/citas/${id}/cancelar`, { method: 'PATCH' });
export const updateCitaEstado = (id, payload) =>
  apiRequest(`/citas/${id}/estado`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
export const deleteCita = (id) =>
  apiRequest(`/citas/${id}`, { method: 'DELETE' });