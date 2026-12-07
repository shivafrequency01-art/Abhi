import { ApiRequestLike, ApiResponseLike } from './_sessionStore.js';

export async function handleYoutubeRefresh(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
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

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleYoutubeRefresh(req, res);
}
