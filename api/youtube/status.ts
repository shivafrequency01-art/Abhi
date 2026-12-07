import {
  ApiRequestLike,
  ApiResponseLike,
  getQueryString,
  getSessionStore,
  isValidDeviceId,
  pruneExpiredSessions,
} from './_sessionStore.js';

export async function handleYoutubeStatus(
  req: ApiRequestLike,
  res: ApiResponseLike
): Promise<void> {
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

export default async function handler(req: ApiRequestLike, res: ApiResponseLike): Promise<void> {
  await handleYoutubeStatus(req, res);
}
