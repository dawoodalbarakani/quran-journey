import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
const SESSION_KEY = 'quran_journey_auth_session_v1';
const DEVICE_KEY = 'quran_journey_device_id_v1';
const SYNC_KEY = 'quran_journey_sync_consent_v1';

export interface AuthUser { id: string; email: string; displayName: string; }
export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
  deviceId: string;
  user: AuthUser;
}
export interface DeviceRecord {
  id: string; deviceName: string; platform: string; createdAt: string; lastSeenAt: string; isCurrent: boolean;
}
interface AuthResponse { accessToken: string; refreshToken: string; expiresIn: number; deviceId: string; user: AuthUser; }

export function isAuthConfigured(): boolean { return Boolean(API_URL); }

async function getDeviceId(): Promise<string> {
  let id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!id) {
    id = `qj-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await SecureStore.setItemAsync(DEVICE_KEY, id);
  }
  return id;
}

async function saveSession(result: AuthResponse): Promise<AuthSession> {
  const session: AuthSession = {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    accessExpiresAt: Date.now() + result.expiresIn * 1000,
    deviceId: result.deviceId,
    user: result.user,
  };
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  await SecureStore.setItemAsync(DEVICE_KEY, result.deviceId);
  return session;
}

export async function getStoredAuthSession(): Promise<AuthSession | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as AuthSession;
    if (!value.accessToken || !value.refreshToken || !value.user?.id || !value.deviceId) return null;
    return value;
  } catch { return null; }
}

export async function signIn(input: { email: string; password: string; register?: boolean; displayName?: string }): Promise<AuthSession> {
  if (!API_URL) throw new Error('عنوان الخادم غير مضبوط في EXPO_PUBLIC_API_URL.');
  const deviceId = await getDeviceId();
  const response = await fetch(`${API_URL}/v1/auth/${input.register ? 'register' : 'login'}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      email: input.email.trim(), password: input.password, displayName: input.displayName,
      deviceId, deviceName: 'Quran Journey', platform: Platform.OS,
    }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null) as {message?:string|string[]}|null;
    throw new Error(Array.isArray(data?.message) ? data.message.join('، ') : data?.message ?? 'تعذر تسجيل الدخول.');
  }
  return saveSession(await response.json() as AuthResponse);
}

let refreshInFlight: Promise<AuthSession | null> | null = null;

async function refreshSession(): Promise<AuthSession | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = performRefreshSession();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

async function performRefreshSession(): Promise<AuthSession | null> {
  const current = await getStoredAuthSession();
  if (!current || !API_URL) return null;
  const response = await fetch(`${API_URL}/v1/auth/refresh`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken: current.refreshToken }),
  });
  if (!response.ok) {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    await SecureStore.setItemAsync(SYNC_KEY, 'false');
    return null;
  }
  const refreshed = await response.json() as AuthResponse;
  return saveSession(refreshed);
}

export async function getAuthenticatedAccessToken(forceRefresh = false): Promise<string | null> {
  const current = await getStoredAuthSession();
  if (!current) return null;
  if (!forceRefresh && current.accessExpiresAt > Date.now() + 30_000) return current.accessToken;
  const refreshed = await refreshSession();
  return refreshed?.accessToken ?? null;
}

export async function authenticatedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_URL) throw new Error('API URL is not configured.');
  const token = await getAuthenticatedAccessToken();
  if (!token) throw new Error('يلزم تسجيل الدخول وتفعيل المزامنة.');
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${token}`);
  let response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401) {
    const refreshed = await getAuthenticatedAccessToken(true);
    if (!refreshed) return response;
    headers.set('authorization', `Bearer ${refreshed}`);
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  }
  return response;
}

export async function setReadingSyncEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(SYNC_KEY, enabled ? 'true' : 'false');
}
export async function getReadingSyncConsent(): Promise<boolean> {
  return (await SecureStore.getItemAsync(SYNC_KEY)) === 'true';
}
export async function isReadingSyncEnabled(): Promise<boolean> {
  return (await getReadingSyncConsent()) && Boolean(await getStoredAuthSession());
}
export async function signOut(): Promise<void> {
  const session = await getStoredAuthSession();
  if (session && API_URL) {
    await fetch(`${API_URL}/v1/auth/logout`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    }).catch(() => undefined);
  }
  await SecureStore.deleteItemAsync(SESSION_KEY);
  await SecureStore.setItemAsync(SYNC_KEY, 'false');
  await SecureStore.deleteItemAsync(DEVICE_KEY);
}

export async function listRegisteredDevices(): Promise<DeviceRecord[]> {
  const response = await authenticatedFetch('/v1/auth/devices');
  if (!response.ok) throw new Error('تعذر تحميل الأجهزة المرتبطة بالحساب.');
  return response.json() as Promise<DeviceRecord[]>;
}
export async function revokeRegisteredDevice(id: string): Promise<void> {
  const response = await authenticatedFetch(`/v1/auth/devices/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!response.ok) throw new Error('تعذر إلغاء وصول الجهاز.');
}
