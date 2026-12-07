import {
  ApiRequestLike,
  ApiResponseLike,
  escapeHtml,
  getQueryString,
  isValidDeviceId,
} from './_sessionStore.js';

const REDIRECT_URI = 'https://abhi-beta-seven.vercel.app/api/youtube/callback';

const YOUTUBE_SCOPES =
  'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly';

export async function handleYoutubeAuth(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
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

  const redirectUri = REDIRECT_URI;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: deviceId,
  });

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  res.redirect(302, googleAuthUrl);
}

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleYoutubeAuth(req, res);
}
