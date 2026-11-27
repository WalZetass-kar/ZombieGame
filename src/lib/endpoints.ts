const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

const API_BASE = (env.VITE_API_URL || '').replace(/\/+$/, '');
const WS_OVERRIDE = (env.VITE_WS_URL || '').trim();

export function getApiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${cleanPath}` : cleanPath;
}

export function getWsUrl(): string {
  if (WS_OVERRIDE) return WS_OVERRIDE;
  if (API_BASE) {
    return `${API_BASE.replace(/^http/, 'ws')}/ws`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}
