const API_BASE = '/api';

async function request(path, options = {}) {
  const headers = options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) }
  });

  if (!response.ok) {
    let details = {};
    try {
      details = await response.json();
    } catch {
      details = { message: response.statusText };
    }
    throw new Error(details.message || 'Ошибка запроса');
  }

  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  cars: (filters = {}, token) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) params.set(key, value);
    });
    const query = params.toString();
    return request(`/cars${query ? `?${query}` : ''}`, { token });
  },
  createCar: (formData, token) => request('/cars', { method: 'POST', body: formData, token }),
  updateCar: (id, formData, token) => request(`/cars/${id}`, { method: 'PUT', body: formData, token }),
  moderateCar: (id, payload, token) =>
    request(`/cars/${id}/moderate`, { method: 'PATCH', body: JSON.stringify(payload), token }),
  deleteCar: (id, token) => request(`/cars/${id}`, { method: 'DELETE', token }),
  cart: (token) => request('/cart', { token }),
  addToCart: (carId, token) => request('/cart', { method: 'POST', body: JSON.stringify({ carId }), token }),
  removeFromCart: (carId, token) => request(`/cart/${carId}`, { method: 'DELETE', token }),
  buyers: (token) => request('/buyers', { token }),
  createBuyer: (payload, token) => request('/buyers', { method: 'POST', body: JSON.stringify(payload), token }),
  deleteBuyer: (id, token) => request(`/buyers/${id}`, { method: 'DELETE', token }),
  stores: () => request('/stores'),
  report: (path, token) => request(`/reports/${path}`, { token })
};
