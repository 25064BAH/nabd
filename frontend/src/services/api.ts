import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('nabd_access');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const deviceId = localStorage.getItem('nabd_device_id') || '';
  if (deviceId) config.headers['x-device-id'] = deviceId;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem('nabd_refresh');
      if (!refresh) return Promise.reject(error);
      try {
        const res = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refresh });
        localStorage.setItem('nabd_access', res.data.access_token);
        original.headers.Authorization = `Bearer ${res.data.access_token}`;
        return api(original);
      } catch {
        localStorage.removeItem('nabd_access');
        localStorage.removeItem('nabd_refresh');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);