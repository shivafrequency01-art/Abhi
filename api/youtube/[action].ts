const REDIRECT_URI = 'https://abhi-beta-seven.vercel.app/api/youtube/callback';
const YOUTUBE_SCOPES =
  'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';
const SESSION_TTL_MS = 15 * 60 * 1000;

export interface YtOAuthSession {
  refresh_token: string;
  access_token: string;
  expires_at: number;
  channelTitle: string;
  createdAt: number;
}

export interface ApiRequestLike {
  method?: string;
  url?: string;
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

function getSessionStore(): Map<string, YtOAuthSession> {
  if (!globalThis.__ytOAuthSessions) {
    globalThis.__ytOAuthSessions = new Map<string, YtOAuthSession>();
  }
  return globalThis.__ytOAuthSessions;
}

function pruneExpiredSessions(): void {
  const store = getSessionStore();
  const now = Date.now();
  for (const [key, session] of store.entries()) {
    if (now - session.createdAt > SESSION_TTL_MS) {
      store.delete(key);
    }
  }
}

function getQueryString(
  query: Record<string, string | string[] | undefined> | undefined,
  key: string
): string {
  const val = query?.[key];
  if (Array.isArray(val)) return typeof val[0] === 'string' ? val[0].trim() : '';
  return typeof val === 'string' ? val.trim() : '';
}

function isValidDeviceId(deviceId: string): boolean {
  return /^[a-zA-Z0-9_-]{8,128}$/.test(deviceId);
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function encodeConnectionCode(payload: {
  refresh_token: string;
  access_token: string;
  expires_at: number;
  channelTitle: string;
}): string {
  const json = JSON.stringify(payload);
  return Buffer.from(json, 'utf8').toString('base64url');
}

function renderResultHtml(options: {
  success: boolean;
  heading: string;
  message: string;
  channelTitle?: string;
  connectionCode?: string;
}): string {
  const { success, heading, message, channelTitle, connectionCode } = options;
  const accent = success ? '#10B981' : '#EF4444';

  const channelBadge = channelTitle
    ? `<p style="margin:12px 0 0;padding:8px 14px;border-radius:8px;background:rgba(0,240,255,0.1);border:1px solid rgba(0,240,255,0.3);color:#00F0FF;font-weight:600;font-size:14px;">Channel: ${escapeHtml(channelTitle)}</p>`
    : '';

  const copySection = connectionCode
    ? `<div style="margin-top:18px;padding:14px;border-radius:12px;background:#07090F;border:1px solid rgba(255,255,255,0.12);text-align:left;">
        <div style="font-size:12px;color:#94A3B8;margin-bottom:8px;">Fallback if returning manually to the app:</div>
        <textarea id="conn-code" readonly rows="2" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.15);background:#0B1120;color:#E2E8F0;font-family:monospace;font-size:11px;resize:none;word-break:break-all;">${escapeHtml(connectionCode)}</textarea>
        <button
          id="copy-code-btn"
          type="button"
          onclick="copyConnCode()"
          style="margin-top:8px;width:100%;padding:10px 14px;border:1px solid rgba(0,240,255,0.4);border-radius:8px;background:rgba(0,240,255,0.14);color:#00F0FF;font-size:13px;font-weight:600;cursor:pointer;"
        >
          Copy Connection Code
        </button>
      </div>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>SHIVA FREQUENCY — YouTube OAuth</title>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#07090F;color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:20px;box-sizing:border-box;">
    <div style="width:100%;max-width:440px;background:#0D1322;border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:28px 24px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
      <div style="font-size:13px;letter-spacing:0.16em;color:#FF8C38;font-weight:700;margin-bottom:14px;">SHIVA FREQUENCY</div>
      <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:${accent};">${escapeHtml(heading)}</h1>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#CBD5E1;">${escapeHtml(message)}</p>
      ${channelBadge}
      ${copySection}
      <button
        type="button"
        onclick="window.close();"
        style="margin-top:18px;width:100%;padding:12px 18px;border:none;border-radius:10px;background:#FF6B00;color:#FFFFFF;font-size:14px;font-weight:600;cursor:pointer;"
      >
        Close Tab &amp; Return to App
      </button>
      <p style="margin:12px 0 0;font-size:12px;color:#64748B;">
        If this tab does not close automatically, close it or switch back to SHIVA FREQUENCY.
      </p>
    </div>
    <script>
      function copyConnCode() {
        var el = document.getElementById('conn-code');
        var btn = document.getElementById('copy-code-btn');
        if (!el) return;
        var text = el.value;
        var markCopied = function () {
          if (btn) btn.textContent = 'Connection Code Copied ✓';
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(markCopied).catch(function () {
            el.select();
            try { document.execCommand('copy'); markCopied(); } catch (e) {}
          });
        } else {
          el.select();
          try { document.execCommand('copy'); markCopied(); } catch (e) {}
        }
      }
      ${success ? 'setTimeout(function () { try { window.close(); } catch (e) {} }, 1200);' : ''}
    </script>
  </body>
</html>`;
}

async function handleAuth(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const deviceId = getQueryString(req.query, 'deviceId');
  if (!deviceId || !isValidDeviceId(deviceId)) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(400).send(
      '<!doctype html><html><body style="font-family:sans-serif;background:#07090F;color:#fff;padding:32px;text-align:center;"><h2>Invalid Device ID</h2><p>Please return to the SHIVA FREQUENCY app and try connecting again.</p></body></html>'
    );
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(500).send(
      `<!doctype html><html><body style="font-family:sans-serif;background:#07090F;color:#fff;padding:32px;text-align:center;"><h2>Server OAuth Not Configured</h2><p>Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> in your server/Vercel environment variables.</p><p style="color:#94a3b8;font-size:13px;">Callback URI: ${escapeHtml(REDIRECT_URI)}</p></body></html>`
    );
    return;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: YOUTUBE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: deviceId,
  });

  res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

async function handleCallback(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');

  const oauthError = getQueryString(req.query, 'error');
  if (oauthError) {
    res.status(400).send(
      renderResultHtml({
        success: false,
        heading: 'YouTube Connection Cancelled',
        message: `Google returned an error: ${oauthError}. Close this tab and try again in SHIVA FREQUENCY.`,
      })
    );
    return;
  }

  const code = getQueryString(req.query, 'code');
  const state = getQueryString(req.query, 'state');
  if (!code || !state || !isValidDeviceId(state)) {
    res.status(400).send(
      renderResultHtml({
        success: false,
        heading: 'Missing OAuth Code',
        message:
          'Authorization code or device state was missing. Please return to SHIVA FREQUENCY and try again.',
      })
    );
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    res.status(500).send(
      renderResultHtml({
        success: false,
        heading: 'Server OAuth Misconfigured',
        message: 'GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing on the server.',
      })
    );
    return;
  }

  try {
    const tokenParams = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: REDIRECT_URI,
      grant_type: 'authorization_code',
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: tokenParams.toString(),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !tokenJson.access_token) {
      const detail =
        tokenJson.error_description || tokenJson.error || `HTTP ${tokenRes.status}`;
      res.status(400).send(
        renderResultHtml({
          success: false,
          heading: 'Google Token Exchange Failed',
          message: `${detail}. Return to SHIVA FREQUENCY and try again.`,
        })
      );
      return;
    }

    const expiresInSec =
      typeof tokenJson.expires_in === 'number' && tokenJson.expires_in > 0
        ? tokenJson.expires_in
        : 3600;
    const expiresAt = Date.now() + expiresInSec * 1000;

    let channelTitle = 'YouTube Channel';
    try {
      const channelRes = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        {
          headers: {
            Authorization: `Bearer ${tokenJson.access_token}`,
          },
        }
      );
      if (channelRes.ok) {
        const channelJson = (await channelRes.json()) as {
          items?: Array<{ snippet?: { title?: string } }>;
        };
        const title = channelJson?.items?.[0]?.snippet?.title;
        if (typeof title === 'string' && title.trim()) {
          channelTitle = title.trim();
        }
      }
    } catch {
      // Non-fatal: keep fallback channel title
    }

    const refreshToken = tokenJson.refresh_token || '';
    const sessionData: YtOAuthSession = {
      refresh_token: refreshToken,
      access_token: tokenJson.access_token,
      expires_at: expiresAt,
      channelTitle,
      createdAt: Date.now(),
    };

    pruneExpiredSessions();
    getSessionStore().set(state, sessionData);

    const connectionCode = encodeConnectionCode({
      refresh_token: refreshToken,
      access_token: tokenJson.access_token,
      expires_at: expiresAt,
      channelTitle,
    });

    res.status(200).send(
      renderResultHtml({
        success: true,
        heading: '✅ YouTube Connected!',
        message: 'Close this browser tab and return to the SHIVA FREQUENCY app.',
        channelTitle,
        connectionCode,
      })
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected server error.';
    res.status(500).send(
      renderResultHtml({
        success: false,
        heading: 'Connection Error',
        message: `${msg}. Return to SHIVA FREQUENCY and try again.`,
      })
    );
  }
}

async function handleStatus(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const deviceId = getQueryString(req.query, 'deviceId');
  if (!deviceId || !isValidDeviceId(deviceId)) {
    res.status(400).json({ error: 'Invalid or missing deviceId.' });
    return;
  }

  pruneExpiredSessions();
  const store = getSessionStore();
  const session = store.get(deviceId);

  if (!session) {
    res.status(200).json({ connected: false });
    return;
  }

  store.delete(deviceId);

  res.status(200).json({
    connected: true,
    refresh_token: session.refresh_token,
    access_token: session.access_token,
    expires_at: session.expires_at,
    channelTitle: session.channelTitle,
  });
}

async function handleRefresh(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const body =
    req.body && typeof req.body === 'object'
      ? (req.body as Record<string, unknown>)
      : {};
  const refreshToken =
    typeof body.refresh_token === 'string' ? body.refresh_token.trim() : '';

  if (!refreshToken || refreshToken.length > 2048) {
    res.status(400).json({ error: 'Valid refresh_token is required.' });
    return;
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    res.status(500).json({
      error: 'GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not configured on the server.',
    });
    return;
  }

  try {
    const params = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const data = (await tokenRes.json()) as {
      access_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenRes.ok || !data.access_token) {
      res.status(401).json({
        error:
          data.error_description ||
          data.error ||
          'Failed to refresh YouTube access token.',
        invalidGrant: data.error === 'invalid_grant',
      });
      return;
    }

    const expiresInSec =
      typeof data.expires_in === 'number' && data.expires_in > 0
        ? data.expires_in
        : 3600;

    res.status(200).json({
      access_token: data.access_token,
      expires_at: Date.now() + expiresInSec * 1000,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to refresh YouTube token.';
    res.status(500).json({ error: msg });
  }
}

function resolveAction(req: ApiRequestLike): string {
  const fromQuery = getQueryString(req.query, 'action');
  if (fromQuery) return fromQuery.toLowerCase();
  if (typeof req.url === 'string') {
    const cleanPath = req.url.split('?')[0];
    const parts = cleanPath.split('/').filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last.toLowerCase();
  }
  return '';
}

export async function handleYoutubeAction(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
  const action = resolveAction(req);
  switch (action) {
    case 'auth':
      await handleAuth(req, res);
      return;
    case 'callback':
      await handleCallback(req, res);
      return;
    case 'status':
      await handleStatus(req, res);
      return;
    case 'refresh':
      await handleRefresh(req, res);
      return;
    default:
      res.status(404).json({ error: `Unknown YouTube OAuth action: ${action || 'none'}` });
  }
}

export default async function handler(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
  await handleYoutubeAction(req, res);
}
