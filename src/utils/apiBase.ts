import { Capacitor } from '@capacitor/core';

/**
 * Resolves backend API and WebSocket URLs across Web and native Capacitor Android.
 * - On Web: returns same-origin relative paths so nothing changes for browser users.
 * - On Native Android: prefixes VITE_API_BASE_URL when configured (https:// only).
 */
function readConfiguredOrigin(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export const API_BASE_ORIGIN = Capacitor.isNativePlatform() ? readConfiguredOrigin() : '';

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_ORIGIN ? `${API_BASE_ORIGIN}${normalized}` : normalized;
}

export function wsUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (API_BASE_ORIGIN) {
    return `${API_BASE_ORIGIN.replace(/^https:/, 'wss:')}${normalized}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${normalized}`;
}
