import {
  ApiRequestLike,
  ApiResponseLike,
  escapeHtml,
  getQueryString,
  getSessionStore,
  isValidDeviceId,
  pruneExpiredSessions,
} from './_sessionStore.js';

const REDIRECT_URI = 'https://abhi-beta-seven.vercel.app/api/youtube/callback';

function renderResultHtml(options: {
  success: boolean;
  heading: string;
  message: string;
  channelTitle?: string;
}): string {
  const { success, heading, message, channelTitle } = options;
  const accent = success ? '#10B981' : '#EF4444';
  const channelBadge = channelTitle
    ? `<p style="margin:12px 0 0;padding:8px 14px;border-radius:8px;background:rgba(0,240,255,0.1);border:1px solid rgba(0,240,255,0.3);color:#00F0FF;font-weight:600;font-size:14px;">Channel: ${escapeHtml(channelTitle)}</p>`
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
      <button
        type="button"
        onclick="window.close();"
        style="margin-top:22px;width:100%;padding:12px 18px;border:none;border-radius:10px;background:#FF6B00;color:#FFFFFF;font-size:14px;font-weight:600;cursor:pointer;"
      >
        Close Tab &amp; Return to App
      </button>
      <p style="margin:12px 0 0;font-size:12px;color:#64748B;">
        If this tab does not close automatically, tap your browser close button or switch back to SHIVA FREQUENCY.
      </p>
    </div>
    ${
      success
        ? `<script>setTimeout(function () { try { window.close(); } catch (e) {} }, 1200);</script>`
        : ''
    }
  </body>
</html>`;
}

export async function handleYoutubeCallback(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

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
        message: 'Authorization code or device state was missing. Please return to SHIVA FREQUENCY and try again.',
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
    const redirectUri = REDIRECT_URI;
    const tokenParams = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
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

    pruneExpiredSessions();
    const store = getSessionStore();
    store.set(state, {
      refresh_token: tokenJson.refresh_token || '',
      access_token: tokenJson.access_token,
      expires_at: expiresAt,
      channelTitle,
      createdAt: Date.now(),
    });

    res.status(200).send(
      renderResultHtml({
        success: true,
        heading: '✅ YouTube Connected!',
        message: 'Close this browser tab and return to the SHIVA FREQUENCY app.',
        channelTitle,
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

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleYoutubeCallback(req, res);
}
