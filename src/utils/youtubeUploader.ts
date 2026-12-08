export type YouTubePrivacyStatus = 'private' | 'unlisted' | 'public';

const DEVICE_ID_KEY = 'shiva_device_id';
const YT_REFRESH_TOKEN_KEY = 'yt_refresh_token';
const YT_ACCESS_TOKEN_KEY = 'yt_access_token';
const YT_EXPIRES_AT_KEY = 'yt_expires_at';
const YT_CHANNEL_TITLE_KEY = 'yt_channel_title';

export interface YouTubeCredentials {
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number;
  channelTitle: string | null;
}

export interface YouTubeStatusResponse {
  connected: boolean;
  refresh_token?: string;
  access_token?: string;
  expires_at?: number;
  channelTitle?: string;
  error?: string;
}

export function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getOrCreateShivaDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage errors
  }

  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `shiva_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;

  try {
    localStorage.setItem(DEVICE_ID_KEY, generated);
  } catch {
    // Ignore storage errors
  }

  return generated;
}

export function getSavedYouTubeCredentials(): YouTubeCredentials {
  try {
    const accessToken = localStorage.getItem(YT_ACCESS_TOKEN_KEY) || null;
    const refreshToken = localStorage.getItem(YT_REFRESH_TOKEN_KEY) || null;
    const expiresRaw = localStorage.getItem(YT_EXPIRES_AT_KEY);
    const expiresAt = expiresRaw ? Number.parseInt(expiresRaw, 10) : 0;
    const channelTitle = localStorage.getItem(YT_CHANNEL_TITLE_KEY) || null;
    return {
      accessToken,
      refreshToken,
      expiresAt: Number.isFinite(expiresAt) ? expiresAt : 0,
      channelTitle,
    };
  } catch {
    return {
      accessToken: null,
      refreshToken: null,
      expiresAt: 0,
      channelTitle: null,
    };
  }
}

export function saveYouTubeCredentials(creds: {
  refreshToken?: string | null;
  accessToken: string;
  expiresAt: number;
  channelTitle?: string | null;
}): void {
  try {
    localStorage.setItem(YT_ACCESS_TOKEN_KEY, creds.accessToken);
    localStorage.setItem(YT_EXPIRES_AT_KEY, String(creds.expiresAt));
    if (creds.refreshToken && creds.refreshToken.trim()) {
      localStorage.setItem(YT_REFRESH_TOKEN_KEY, creds.refreshToken.trim());
    }
    if (creds.channelTitle && creds.channelTitle.trim()) {
      localStorage.setItem(YT_CHANNEL_TITLE_KEY, creds.channelTitle.trim());
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearYouTubeCredentials(): void {
  try {
    localStorage.removeItem(YT_REFRESH_TOKEN_KEY);
    localStorage.removeItem(YT_ACCESS_TOKEN_KEY);
    localStorage.removeItem(YT_EXPIRES_AT_KEY);
    localStorage.removeItem(YT_CHANNEL_TITLE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isTokenExpiredOrExpiring(expiresAt: number): boolean {
  return !Number.isFinite(expiresAt) || expiresAt <= Date.now() + 60_000;
}

export async function fetchYouTubeOAuthStatus(
  deviceId: string
): Promise<YouTubeStatusResponse> {
  const res = await fetch(
    `/api/youtube/status?deviceId=${encodeURIComponent(deviceId)}`,
    {
      method: 'GET',
      cache: 'no-store',
    }
  );
  if (!res.ok) {
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || `Status check failed (${res.status}).`);
  }
  return (await res.json()) as YouTubeStatusResponse;
}

export async function refreshYouTubeAccessToken(
  refreshToken: string
): Promise<{ access_token: string; expires_at: number }> {
  const res = await fetch('/api/youtube/refresh', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_at?: number;
    error?: string;
    invalidGrant?: boolean;
  };

  if (!res.ok || !data.access_token || !data.expires_at) {
    if (data.invalidGrant) {
      clearYouTubeCredentials();
    }
    throw new Error(data.error || 'Could not refresh YouTube session. Please reconnect.');
  }

  saveYouTubeCredentials({
    accessToken: data.access_token,
    expiresAt: data.expires_at,
  });

  return {
    access_token: data.access_token,
    expires_at: data.expires_at,
  };
}

export async function ensureValidYouTubeAccessToken(): Promise<{
  accessToken: string;
  channelTitle: string | null;
} | null> {
  const creds = getSavedYouTubeCredentials();

  if (creds.accessToken && !isTokenExpiredOrExpiring(creds.expiresAt)) {
    return {
      accessToken: creds.accessToken,
      channelTitle: creds.channelTitle,
    };
  }

  if (creds.refreshToken) {
    const refreshed = await refreshYouTubeAccessToken(creds.refreshToken);
    return {
      accessToken: refreshed.access_token,
      channelTitle: creds.channelTitle,
    };
  }

  return null;
}

export function parseAndApplyConnectionCode(rawCode: string): {
  accessToken: string;
  channelTitle: string;
} {
  const trimmed = rawCode.trim();
  if (!trimmed) {
    throw new Error('Please paste the Connection Code from the YouTube browser tab.');
  }

  let decodedJson = '';
  try {
    const standardBase64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (standardBase64.length % 4)) % 4;
    const padded = standardBase64 + '='.repeat(padLen);
    const binaryStr = atob(padded);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    decodedJson = new TextDecoder('utf-8').decode(bytes);
  } catch {
    throw new Error('Invalid Connection Code format. Copy the full code and try again.');
  }

  let parsed: {
    refresh_token?: unknown;
    access_token?: unknown;
    expires_at?: unknown;
    channelTitle?: unknown;
  };
  try {
    parsed = JSON.parse(decodedJson);
  } catch {
    throw new Error('Connection Code could not be read. Copy the full code and try again.');
  }

  const accessToken =
    typeof parsed?.access_token === 'string' ? parsed.access_token.trim() : '';
  const refreshToken =
    typeof parsed?.refresh_token === 'string' ? parsed.refresh_token.trim() : '';
  const channelTitle =
    typeof parsed?.channelTitle === 'string' && parsed.channelTitle.trim()
      ? parsed.channelTitle.trim()
      : 'YouTube Channel';
  const expiresAt =
    typeof parsed?.expires_at === 'number' && Number.isFinite(parsed.expires_at)
      ? parsed.expires_at
      : Date.now() + 3600 * 1000;

  if (!accessToken) {
    throw new Error('Connection Code is missing an access token.');
  }

  saveYouTubeCredentials({
    refreshToken,
    accessToken,
    expiresAt,
    channelTitle,
  });

  return { accessToken, channelTitle };
}

export class YouTubeQuotaExceededError extends Error {
  readonly isQuotaExceeded = true;
  constructor(
    message = 'Daily YouTube API quota reached. Remaining tracks are saved—resume tomorrow.'
  ) {
    super(message);
    this.name = 'YouTubeQuotaExceededError';
  }
}

export function isYouTubeQuotaError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof YouTubeQuotaExceededError) return true;
  if (typeof err === 'object' && 'isQuotaExceeded' in err && (err as { isQuotaExceeded?: boolean }).isQuotaExceeded) {
    return true;
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /quotaExceeded|dailyLimitExceeded|exceeded your.*quota/i.test(msg);
}

function hasQuotaReason(errJson: any, messageText: string): boolean {
  const reasons: string[] = Array.isArray(errJson?.error?.errors)
    ? errJson.error.errors.map((e: any) => String(e?.reason || ''))
    : [];
  if (reasons.some((r) => /quotaExceeded|dailyLimitExceeded|uploadLimitExceeded/i.test(r))) {
    return true;
  }
  return /quotaExceeded|dailyLimitExceeded|exceeded your.*quota|quota/i.test(messageText);
}

export async function uploadVideoToYouTube(options: {
  accessToken: string;
  videoBlob: Blob;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: YouTubePrivacyStatus;
  publishAt?: string;
  categoryId: string;
  locationDescription?: string;
  location?: { latitude: number; longitude: number };
  signal?: AbortSignal;
  onProgress: (percent: number) => void;
}): Promise<{ videoId: string; studioUrl: string; watchUrl: string }> {
  const {
    accessToken,
    videoBlob,
    title,
    description,
    tags,
    privacyStatus,
    publishAt,
    categoryId,
    locationDescription,
    location,
    signal,
    onProgress,
  } = options;

  if (!accessToken) {
    throw new Error('YouTube channel is not connected. Click "Connect YouTube Channel" first.');
  }
  if (!videoBlob || videoBlob.size === 0) {
    throw new Error('No rendered video found. Render the video first before uploading.');
  }
  if (signal?.aborted) {
    throw new Error('Batch upload stopped.');
  }

  const contentType = videoBlob.type || 'video/mp4';
  const cleanTitle = (title || 'SHIVA FREQUENCY Track').trim().slice(0, 100);
  const cleanTags = tags
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 25);
  const cleanLocationDescription = (locationDescription || 'India').trim() || 'India';
  const resolvedCoords = {
    latitude:
      typeof location?.latitude === 'number' && Number.isFinite(location.latitude)
        ? location.latitude
        : 20.5937,
    longitude:
      typeof location?.longitude === 'number' && Number.isFinite(location.longitude)
        ? location.longitude
        : 78.9629,
  };

  const normalizedPublishAt = publishAt ? new Date(publishAt).toISOString() : undefined;
  const resolvedStatus = normalizedPublishAt
    ? {
        privacyStatus: 'private' as const,
        publishAt: normalizedPublishAt,
        selfDeclaredMadeForKids: false,
      }
    : {
        privacyStatus,
        selfDeclaredMadeForKids: false,
      };

  let initRes: Response;
  try {
    initRes = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status,recordingDetails',
      {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Length': String(videoBlob.size),
          'X-Upload-Content-Type': contentType,
        },
        body: JSON.stringify({
          snippet: {
            title: cleanTitle,
            description: description.trim(),
            tags: cleanTags,
            categoryId: categoryId || '10',
            defaultAudioLanguage: 'hi',
          },
          status: resolvedStatus,
          recordingDetails: {
            locationDescription: cleanLocationDescription,
            location: resolvedCoords,
          },
        }),
      }
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Batch upload stopped.');
    }
    throw new Error(
      err instanceof Error
        ? `Could not reach YouTube upload API: ${err.message}`
        : 'Network error while initiating YouTube upload.'
    );
  }

  if (!initRes.ok) {
    let errDetail = `YouTube API error (${initRes.status})`;
    let errJson: any = null;
    try {
      errJson = await initRes.json();
      const apiMsg = errJson?.error?.message;
      if (apiMsg) errDetail = apiMsg;
    } catch {
      // Ignore parse failure
    }
    if (initRes.status === 401) {
      throw new Error('YouTube OAuth token expired. Please click "Connect YouTube Channel" again.');
    }
    if (initRes.status === 403) {
      if (hasQuotaReason(errJson, errDetail)) {
        throw new YouTubeQuotaExceededError(errDetail);
      }
      throw new Error(`YouTube upload blocked: ${errDetail}`);
    }
    throw new Error(errDetail);
  }

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('YouTube did not return a resumable upload session URL.');
  }

  onProgress(2);

  return new Promise<{ videoId: string; studioUrl: string; watchUrl: string }>(
    (resolve, reject) => {
      let abortedBySignal = false;
      try {
        const xhr = new XMLHttpRequest();
        const onAbortSignal = () => {
          abortedBySignal = true;
          xhr.abort();
        };
        if (signal) {
          if (signal.aborted) {
            reject(new Error('Batch upload stopped.'));
            return;
          }
          signal.addEventListener('abort', onAbortSignal, { once: true });
        }

        const cleanupSignal = () => {
          signal?.removeEventListener('abort', onAbortSignal);
        };

        xhr.open('PUT', uploadUrl, true);
        xhr.setRequestHeader('Content-Type', contentType);

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(99, Math.max(2, Math.round((ev.loaded / ev.total) * 100)));
            onProgress(pct);
          }
        };

        xhr.onload = () => {
          cleanupSignal();
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress(100);
            try {
              const data = JSON.parse(xhr.responseText);
              const videoId = String(data?.id || '');
              if (!videoId) {
                reject(new Error('Upload finished, but YouTube did not return a video ID.'));
                return;
              }
              resolve({
                videoId,
                studioUrl: `https://studio.youtube.com/video/${videoId}/edit`,
                watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
              });
            } catch {
              reject(new Error('Upload finished, but failed to parse YouTube response.'));
            }
          } else if (xhr.status === 401) {
            reject(
              new Error('YouTube session expired mid-upload. Please reconnect and try again.')
            );
          } else {
            let msg = `YouTube upload failed with status ${xhr.status}.`;
            let errData: any = null;
            try {
              errData = JSON.parse(xhr.responseText);
              if (errData?.error?.message) msg = errData.error.message;
            } catch {
              // Ignore non-JSON error
            }
            if (xhr.status === 403 && hasQuotaReason(errData, msg)) {
              reject(new YouTubeQuotaExceededError(msg));
              return;
            }
            reject(new Error(msg));
          }
        };

        xhr.onerror = () => {
          cleanupSignal();
          reject(new Error('Network error while uploading video to YouTube.'));
        };

        xhr.onabort = () => {
          cleanupSignal();
          reject(new Error(abortedBySignal ? 'Batch upload stopped.' : 'YouTube upload was aborted.'));
        };

        xhr.send(videoBlob);
      } catch (err) {
        reject(
          err instanceof Error ? err : new Error('Failed to send video bytes to YouTube.')
        );
      }
    }
  );
}

export async function uploadYouTubeThumbnail(options: {
  accessToken: string;
  videoId: string;
  thumbnailBlob: Blob;
  signal?: AbortSignal;
}): Promise<{ ok: boolean; forbidden?: boolean; quotaExceeded?: boolean; message?: string }> {
  const { accessToken, videoId, thumbnailBlob, signal } = options;

  if (!accessToken || !videoId || !thumbnailBlob || thumbnailBlob.size === 0) {
    return {
      ok: false,
      message: 'Missing credentials, video ID, or thumbnail image.',
    };
  }

  let res: Response;
  try {
    res = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(
        videoId
      )}&uploadType=media`,
      {
        method: 'POST',
        signal,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'image/jpeg',
        },
        body: thumbnailBlob,
      }
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, message: 'Thumbnail upload stopped.' };
    }
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Thumbnail upload network error: ${err.message}`
          : 'Thumbnail upload failed due to a network error.',
    };
  }

  if (res.ok) {
    return { ok: true };
  }

  let apiMsg = '';
  let errJson: any = null;
  try {
    errJson = await res.json();
    apiMsg = String(errJson?.error?.message || '');
  } catch {
    // Ignore parse error
  }

  if (res.status === 403) {
    if (hasQuotaReason(errJson, apiMsg)) {
      return {
        ok: false,
        forbidden: true,
        quotaExceeded: true,
        message: apiMsg || 'Daily YouTube API quota reached.',
      };
    }
    return {
      ok: false,
      forbidden: true,
      message:
        'Video uploaded! Verify phone number once in YouTube Studio to enable auto-thumbnails.',
    };
  }

  return {
    ok: false,
    message: apiMsg || `Thumbnail upload failed (${res.status}).`,
  };
}


