import { api } from './api';
import type { User } from '../types';
import { v4 as uuid } from 'uuid';

export function getDeviceId(): string {
  let id = localStorage.getItem('nabd_device_id');
  if (!id) {
    id = uuid();
    localStorage.setItem('nabd_device_id', id);
  }
  return id;
}

export async function login(email: string, password: string): Promise<User> {
  const { data } = await api.post('/auth/login', { email, password });
  localStorage.setItem('nabd_access', data.access_token);
  localStorage.setItem('nabd_refresh', data.refresh_token);
  localStorage.setItem('nabd_user', JSON.stringify(data.user));
  return data.user;
}

export async function logout() {
  try {
    const refresh = localStorage.getItem('nabd_refresh');
    if (refresh) await api.post('/auth/logout', { refresh_token: refresh });
  } catch { /* ignore */ }
  localStorage.removeItem('nabd_access');
  localStorage.removeItem('nabd_refresh');
  localStorage.removeItem('nabd_user');
}

export function currentUser(): User | null {
  const raw = localStorage.getItem('nabd_user');
  return raw ? JSON.parse(raw) : null;
}

export function hasPermission(perm: string): boolean {
  const u = currentUser();
  if (!u) return false;
  return u.role === 'admin' || u.permissions.includes(perm);
}