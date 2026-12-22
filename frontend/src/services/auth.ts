import { v4 as uuid } from 'uuid';
import { api } from './api';
import type { User } from '../types';

interface LoginResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export function getDeviceId(): string {
  let id = localStorage.getItem('nabd_device_id');
  if (!id) {
    id = uuid();
    localStorage.setItem('nabd_device_id', id);
  }
  return id;
}

export async function login(identifier: string, password: string): Promise<User> {
  const { data } = await api.post<LoginResponse>('/auth/login', { identifier, password });
  localStorage.setItem('nabd_access', data.access_token);
  localStorage.setItem('nabd_refresh', data.refresh_token);
  localStorage.setItem('nabd_user', JSON.stringify(data.user));
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    const refresh = localStorage.getItem('nabd_refresh');
    if (refresh) await api.post('/auth/logout', { refresh_token: refresh });
  } catch {
    /* ignore */
  }
  localStorage.removeItem('nabd_access');
  localStorage.removeItem('nabd_refresh');
  localStorage.removeItem('nabd_user');
}

export function currentUser(): User | null {
  const raw = localStorage.getItem('nabd_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function hasPermission(perm: string): boolean {
  const u = currentUser();
  if (!u) return false;
  return u.role === 'admin' || u.permissions.includes(perm);
}