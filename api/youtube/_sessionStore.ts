export interface YtOAuthSession {
  refresh_token: string;
  access_token: string;
  expires_at: number;
  channelTitle: string;
  createdAt: number;
}

export interface ApiRequestLike {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ApiResponseLike {
  status: (code: number) => ApiResponseLike;
  json: (data: unknown) => void;
  send: (body: string) => void;
  setHeader: (name: string, value: string) => void;
  redirect: {
    (url: string): void;
    (status: number, url: string): void;
  };
}

declare global {
  var __ytOAuthSessions: Map<string, YtOAuthSession> | undefined;
}

const SESSION_TTL_MS = 15 * 60 * 1000;

export function getSessionStore(): Map<string, YtOAuthSession> {
  if (!globalThis.__ytOAuthSessions) {
    globalThis.__ytOAuthSessions = new Map<string, YtOAuthSession>();
  }
  return globalThis.__ytOAuthSessions;
}

export function pruneExpiredSessions(): void {
  const store = getSessionStore();
  const now = Date.now();
  for (const [key, session] of store.entries()) {
    if (now - session.createdAt > SESSION_TTL_MS) {
      store.delete(key);
    }
  }
}

export function getQueryString(
  query: Record<string, string | string[] | undefined> | undefined,
  key: string
): string {
  const val = query?.[key];
  if (Array.isArray(val)) return typeof val[0] === 'string' ? val[0].trim() : '';
  return typeof val === 'string' ? val.trim() : '';
}

export function isValidDeviceId(deviceId: string): boolean {
  return /^[a-zA-Z0-9_-]{8,128}$/.test(deviceId);
}

export function getHeaderString(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return typeof val === 'string' ? val : '';
}

export function getCallbackUrl(req: ApiRequestLike): string {
  const rawHost =
    getHeaderString(req.headers, 'x-forwarded-host') ||
    getHeaderString(req.headers, 'host');
  const host = rawHost.split(',')[0].trim().replace(/[^a-zA-Z0-9.-:]/g, '');
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
  const protocol = isLocal ? 'http' : 'https';
  return `${protocol}://${host}/api/youtube/callback`;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
