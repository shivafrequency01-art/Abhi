export type YouTubePrivacyStatus = 'private' | 'unlisted' | 'public';

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: GoogleTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
        };
      };
    };
  }
}

const YOUTUBE_UPLOAD_SCOPE = 'https://www.googleapis.com/auth/youtube.upload';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

let gisLoadPromise: Promise<void> | null = null;

export function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function isGoogleIdentityReady(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof window.google?.accounts?.oauth2?.initTokenClient === 'function';
}

export function loadGoogleIdentityScript(timeoutMs = 10000): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requires a browser environment.'));
  }
  if (isGoogleIdentityReady()) {
    return Promise.resolve();
  }
  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    let pollTimer: number | null = null;
    let timeoutTimer: number | null = null;

    const cleanup = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      if (timeoutTimer !== null) {
        window.clearTimeout(timeoutTimer);
        timeoutTimer = null;
      }
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      gisLoadPromise = null;
      reject(new Error(message));
    };

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);
    if (existing && existing.dataset.gisFailed === 'true') {
      existing.remove();
    }

    const activeScript = document.querySelector<HTMLScriptElement>(`script[src="${GIS_SRC}"]`);

    // Poll briefly in case the preloaded <script> already fired onload before listeners attached
    pollTimer = window.setInterval(() => {
      if (isGoogleIdentityReady()) {
        succeed();
      }
    }, 100);

    timeoutTimer = window.setTimeout(() => {
      if (isGoogleIdentityReady()) {
        succeed();
      } else {
        fail(
          'Google Identity Services script is not loaded yet or is blocked by your browser/network. Disable ad-blockers or open in a new tab.'
        );
      }
    }, timeoutMs);

    const handleScriptLoad = () => {
      if (isGoogleIdentityReady()) {
        succeed();
        return;
      }
      // Give window.google a brief moment to attach after onload
      window.setTimeout(() => {
        if (isGoogleIdentityReady()) {
          succeed();
        } else {
          fail('Google Sign-In script loaded, but window.google.accounts.oauth2 is unavailable.');
        }
      }, 300);
    };

    const handleScriptError = (el?: HTMLScriptElement) => {
      if (el) el.dataset.gisFailed = 'true';
      fail(
        'Failed to load Google Sign-In script (https://accounts.google.com/gsi/client). Check your network or ad-blocker.'
      );
    };

    if (activeScript) {
      activeScript.addEventListener('load', handleScriptLoad, { once: true });
      activeScript.addEventListener('error', () => handleScriptError(activeScript), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = handleScriptLoad;
    script.onerror = () => handleScriptError(script);
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

function formatGisError(err: { type?: string; message?: string } | undefined): string {
  if (!err) return 'Google sign-in popup was closed or blocked.';
  if (err.type === 'popup_failed_to_open') {
    return isInsideIframe()
      ? 'Google Sign-In popup was blocked inside this iframe. Open the app in a new tab and try again.'
      : 'Google Sign-In popup was blocked by your browser. Allow popups for this site and try again.';
  }
  if (err.type === 'popup_closed') {
    return 'Google Sign-In popup was closed before authorization completed.';
  }
  if (err.message) return err.message;
  if (err.type) return `Google OAuth error (${err.type}).`;
  return 'Google sign-in popup was closed or blocked.';
}

export async function requestYouTubeAccessToken(clientId: string): Promise<string> {
  const trimmedId = clientId.trim();
  if (!trimmedId) {
    throw new Error('Please paste your Google Cloud OAuth 2.0 Client ID first.');
  }

  await loadGoogleIdentityScript();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2 || typeof oauth2.initTokenClient !== 'function') {
    throw new Error(
      'Google Identity Services (window.google) is not loaded yet. Wait a moment or open the app in a new tab.'
    );
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;

    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: trimmedId,
        scope: YOUTUBE_UPLOAD_SCOPE,
        callback: (resp) => {
          if (settled) return;
          settled = true;
          if (resp.error) {
            reject(
              new Error(resp.error_description || resp.error || 'Google OAuth authorization failed.')
            );
            return;
          }
          if (!resp.access_token) {
            reject(new Error('No access token returned by Google OAuth.'));
            return;
          }
          resolve(resp.access_token);
        },
        error_callback: (err) => {
          if (settled) return;
          settled = true;
          reject(new Error(formatGisError(err)));
        },
      });

      tokenClient.requestAccessToken({ prompt: 'consent' });
    } catch (err) {
      if (!settled) {
        settled = true;
        reject(
          err instanceof Error
            ? err
            : new Error('Failed to start Google OAuth flow. Check your Client ID and browser popup settings.')
        );
      }
    }
  });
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
