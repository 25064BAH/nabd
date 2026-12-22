import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * En déploiement mono-projet Vercel, le frontend et le backend partagent
 * le même domaine : on appelle donc /api en relatif.
 * En local (Vite proxy), /api est redirigé vers http://localhost:4000.
 */
const API_URL: string = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('nabd_access');
  if (token) config.headers.Authorization = `Bearer ${token}`;

  const deviceId = localStorage.getItem('nabd_device_id') || '';
  if (deviceId) config.headers['x-device-id'] = deviceId;

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true;
      const refresh = localStorage.getItem('nabd_refresh');
      if (!refresh) return Promise.reject(error);

      try {
        const res = await axios.post<{ access_token: string }>(`${API_URL}/auth/refresh`, {
          refresh_token: refresh,
        });

        localStorage.setItem('nabd_access', res.data.access_token);
        original.headers.Authorization = `Bearer ${res.data.access_token}`;
        return api(original);
      } catch {
        localStorage.removeItem('nabd_access');
        localStorage.removeItem('nabd_refresh');
        localStorage.removeItem('nabd_user');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);