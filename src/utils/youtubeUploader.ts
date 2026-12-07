export type YouTubePrivacyStatus = 'private' | 'unlisted' | 'public';

const YOUTUBE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube.upload';
const GOOGLE_OAUTH_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const YT_TOKEN_STORAGE_KEY = 'shiva_freq_yt_token_data';
const YT_OAUTH_STATE_KEY = 'shiva_freq_yt_oauth_state';

export interface ParsedOAuthHashResult {
  accessToken?: string;
  expiresInSec?: number;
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

export function clearStoredYouTubeToken(): void {
  try {
    localStorage.removeItem(YT_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function storeYouTubeToken(accessToken: string, expiresInSec = 3600): void {
  const safeExpires = Number.isFinite(expiresInSec) && expiresInSec > 0 ? expiresInSec : 3600;
  try {
    localStorage.setItem(
      YT_TOKEN_STORAGE_KEY,
      JSON.stringify({
        accessToken,
        expiresAt: Date.now() + safeExpires * 1000,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadStoredYouTubeToken(): string | null {
  try {
    const raw = localStorage.getItem(YT_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { accessToken?: string; expiresAt?: number };
    if (!parsed?.accessToken || typeof parsed.expiresAt !== 'number') {
      clearStoredYouTubeToken();
      return null;
    }
    // Require at least 60 seconds remaining before expiry
    if (parsed.expiresAt <= Date.now() + 60_000) {
      clearStoredYouTubeToken();
      return null;
    }
    return parsed.accessToken;
  } catch {
    return null;
  }
}

export function buildGoogleOAuthRedirectUrl(clientId: string): string {
  const trimmedId = clientId.trim();
  if (!trimmedId) {
    throw new Error('Google Cloud OAuth 2.0 Client ID is required. Paste your Client ID above first.');
  }

  const state =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  try {
    sessionStorage.setItem(YT_OAUTH_STATE_KEY, state);
    localStorage.setItem(YT_OAUTH_STATE_KEY, state);
  } catch {
    // Ignore storage errors
  }

  const params = new URLSearchParams({
    client_id: trimmedId,
    redirect_uri: window.location.origin,
    response_type: 'token',
    scope: YOUTUBE_UPLOAD_SCOPE,
    include_granted_scopes: 'true',
    prompt: 'consent',
    state,
  });

  return `${GOOGLE_OAUTH_AUTH_ENDPOINT}?${params.toString()}`;
}

export function parseGoogleOAuthHashParams(): ParsedOAuthHashResult | null {
  if (typeof window === 'undefined' || !window.location.hash) {
    return null;
  }

  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;

  if (!rawHash) return null;

  const params = new URLSearchParams(rawHash);
  const accessToken = params.get('access_token');
  const expiresInRaw = params.get('expires_in');
  const error = params.get('error');
  const errorDescription = params.get('error_description');
  const returnedState = params.get('state');

  if (!accessToken && !error) {
    return null;
  }

  // Strip OAuth tokens/errors from the URL bar cleanly
  try {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`
    );
  } catch {
    // Ignore history API restrictions
  }

  let expectedState: string | null = null;
  try {
    expectedState =
      sessionStorage.getItem(YT_OAUTH_STATE_KEY) || localStorage.getItem(YT_OAUTH_STATE_KEY);
    sessionStorage.removeItem(YT_OAUTH_STATE_KEY);
    localStorage.removeItem(YT_OAUTH_STATE_KEY);
  } catch {
    // Ignore storage errors
  }

  if (error) {
    return {
      error: errorDescription || `Google OAuth authorization failed (${error}).`,
    };
  }

  if (expectedState && returnedState && expectedState !== returnedState) {
    return {
      error: 'Google OAuth security state mismatch. Please click "Connect YouTube Channel" again.',
    };
  }

  if (!accessToken) {
    return {
      error: 'No access token returned by Google OAuth.',
    };
  }

  const parsedExpires = expiresInRaw ? Number.parseInt(expiresInRaw, 10) : 3600;
  const expiresInSec =
    Number.isFinite(parsedExpires) && parsedExpires > 0 ? parsedExpires : 3600;

  storeYouTubeToken(accessToken, expiresInSec);

  return {
    accessToken,
    expiresInSec,
  };
}

export async function uploadVideoToYouTube(options: {
  accessToken: string;
  videoBlob: Blob;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: YouTubePrivacyStatus;
  categoryId: string;
  onProgress: (percent: number) => void;
}): Promise<{ videoId: string; studioUrl: string; watchUrl: string }> {
  const {
    accessToken,
    videoBlob,
    title,
    description,
    tags,
    privacyStatus,
    categoryId,
    onProgress,
  } = options;

  if (!accessToken) {
    throw new Error('YouTube channel is not connected. Click "Connect YouTube Channel" first.');
  }
  if (!videoBlob || videoBlob.size === 0) {
    throw new Error('No rendered video found. Render the video first before uploading.');
  }

  const contentType = videoBlob.type || 'video/mp4';
  const cleanTitle = (title || 'SHIVA FREQUENCY Track').trim().slice(0, 100);
  const cleanTags = tags
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 25);

  let initRes: Response;
  try {
    initRes = await fetch(
      'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
      {
        method: 'POST',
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
          },
          status: {
            privacyStatus,
            selfDeclaredMadeForKids: false,
          },
        }),
      }
    );
  } catch (err) {
    throw new Error(
      err instanceof Error
        ? `Could not reach YouTube upload API: ${err.message}`
        : 'Network error while initiating YouTube upload.'
    );
  }

  if (!initRes.ok) {
    let errDetail = `YouTube API error (${initRes.status})`;
    try {
      const errJson = await initRes.json();
      const apiMsg = errJson?.error?.message;
      if (apiMsg) errDetail = apiMsg;
    } catch {
      // Ignore parse failure
    }
    if (initRes.status === 401) {
      throw new Error('YouTube OAuth token expired. Please click "Connect YouTube Channel" again.');
    }
    if (initRes.status === 403) {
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
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl, true);
        xhr.setRequestHeader('Content-Type', contentType);

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.min(99, Math.max(2, Math.round((ev.loaded / ev.total) * 100)));
            onProgress(pct);
          }
        };

        xhr.onload = () => {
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
            try {
              const errData = JSON.parse(xhr.responseText);
              if (errData?.error?.message) msg = errData.error.message;
            } catch {
              // Ignore non-JSON error
            }
            reject(new Error(msg));
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error while uploading video to YouTube.'));
        };

        xhr.onabort = () => {
          reject(new Error('YouTube upload was aborted.'));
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
