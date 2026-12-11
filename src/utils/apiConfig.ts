export const API_BASE_URL = (
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''
).replace(/\/+$/, '');

export function hasBackendApi(): boolean {
  if (API_BASE_URL) return true;
  if (typeof window === 'undefined') return false;
  return !window.location.hostname.endsWith('.github.io');
}

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}
