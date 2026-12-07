import { ShivaArtworkItem, ShivaArtworkStudioEngine } from '../types/studio';

const ARTWORK_STUDIO_HTML_STORAGE_KEY = 'shiva_freq_1200_artworks_html';
const ARTWORK_STUDIO_NAME_STORAGE_KEY = 'shiva_freq_1200_artworks_name';
const USED_ARTWORK_IDS_STORAGE_KEY = 'shiva_used_artwork_ids';

export function saveArtworkStudioToStorage(htmlContent: string, fileName: string): void {
  try {
    localStorage.setItem(ARTWORK_STUDIO_HTML_STORAGE_KEY, htmlContent);
    localStorage.setItem(ARTWORK_STUDIO_NAME_STORAGE_KEY, fileName);
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedArtworkStudio(): { htmlContent: string; fileName: string } | null {
  try {
    const htmlContent = localStorage.getItem(ARTWORK_STUDIO_HTML_STORAGE_KEY);
    if (!htmlContent) return null;
    const fileName =
      localStorage.getItem(ARTWORK_STUDIO_NAME_STORAGE_KEY) || 'shiva-1200-artworks-studio.html';
    return { htmlContent, fileName };
  } catch {
    return null;
  }
}

export function clearSavedArtworkStudio(): void {
  try {
    localStorage.removeItem(ARTWORK_STUDIO_HTML_STORAGE_KEY);
    localStorage.removeItem(ARTWORK_STUDIO_NAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getUsedArtworkIds(): string[] {
  try {
    const raw = localStorage.getItem(USED_ARTWORK_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveUsedArtworkIds(ids: string[]): void {
  try {
    localStorage.setItem(USED_ARTWORK_IDS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

export function pickAndRecordUniqueArtwork(
  studio: ShivaArtworkStudioEngine,
  topic: string,
  style: string
): ShivaArtworkItem {
  let usedIds = getUsedArtworkIds();
  if (usedIds.length >= studio.totalArtworks) {
    usedIds = [];
  }

  const picked = studio.pickUniqueArtworkForSong(topic, style, usedIds);
  if (picked && picked.id) {
    const nextUsed = usedIds.includes(picked.id) ? usedIds : [...usedIds, picked.id];
    saveUsedArtworkIds(nextUsed);
  }
  return picked;
}

export async function loadShivaArtworkStudioFromHtml(htmlContent: string): Promise<{
  engine: ShivaArtworkStudioEngine;
  destroy: () => void;
}> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');

  const engineScriptEl =
    doc.getElementById('shiva-1200-artworks-engine') ||
    Array.from(doc.querySelectorAll('script')).find((el) =>
      (el.textContent || '').includes('SHIVA_ARTWORK_STUDIO')
    );

  const scriptCode = engineScriptEl?.textContent?.trim();
  if (!scriptCode) {
    throw new Error(
      'Invalid Shiva 1,200 Artworks HTML: could not find <script id="shiva-1200-artworks-engine">.'
    );
  }

  const safeScript = scriptCode.replace(/<\/script/gi, '<\\/script');

  try {
    const fn = new Function('window', 'self', 'globalThis', scriptCode);
    const mockWin: any = window;
    fn(mockWin, mockWin, mockWin);

    const studio = mockWin.SHIVA_ARTWORK_STUDIO;
    if (
      !studio ||
      typeof studio.renderArtworkToCanvas !== 'function' ||
      typeof studio.pickUniqueArtworkForSong !== 'function' ||
      !Array.isArray(studio.catalog) ||
      studio.catalog.length === 0
    ) {
      throw new Error(
        'Uploaded HTML did not expose a valid SHIVA_ARTWORK_STUDIO engine API.'
      );
    }

    return {
      engine: studio,
      destroy: () => {
        if (typeof window !== 'undefined') {
          const win = window as Window & { SHIVA_ARTWORK_STUDIO?: ShivaArtworkStudioEngine };
          if (win.SHIVA_ARTWORK_STUDIO === studio) {
            delete win.SHIVA_ARTWORK_STUDIO;
          }
        }
      },
    };
  } catch (err) {
    // Fallback to iframe execution if Function evaluation fails
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.style.display = 'none';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = '0';

    const loadPromise = new Promise<ShivaArtworkStudioEngine>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        iframe.remove();
        reject(new Error('Timed out while initializing Shiva 1,200 Artworks engine.'));
      }, 4000);

      iframe.onload = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);

        try {
          const win = iframe.contentWindow as
            | (Window & { SHIVA_ARTWORK_STUDIO?: ShivaArtworkStudioEngine })
            | null;
          const studio = win?.SHIVA_ARTWORK_STUDIO;
          if (
            !studio ||
            typeof studio.renderArtworkToCanvas !== 'function' ||
            typeof studio.pickUniqueArtworkForSong !== 'function' ||
            !Array.isArray(studio.catalog) ||
            studio.catalog.length === 0
          ) {
            iframe.remove();
            reject(
              new Error(
                'Uploaded HTML did not expose a valid SHIVA_ARTWORK_STUDIO engine API.'
              )
            );
            return;
          }

          if (typeof window !== 'undefined') {
            (
              window as Window & { SHIVA_ARTWORK_STUDIO?: ShivaArtworkStudioEngine }
            ).SHIVA_ARTWORK_STUDIO = studio;
          }
          resolve(studio);
        } catch (err) {
          iframe.remove();
          reject(
            err instanceof Error
              ? err
              : new Error('Failed to access SHIVA_ARTWORK_STUDIO inside sandboxed iframe.')
          );
        }
      };

      iframe.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        iframe.remove();
        reject(new Error('Failed to load Shiva 1,200 Artworks iframe.'));
      };
    });

    document.body.appendChild(iframe);
    iframe.srcdoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /></head><body><script>${safeScript}</script></body></html>`;

    const engine = await loadPromise;
    return {
      engine,
      destroy: () => {
        if (typeof window !== 'undefined') {
          const win = window as Window & { SHIVA_ARTWORK_STUDIO?: ShivaArtworkStudioEngine };
          if (win.SHIVA_ARTWORK_STUDIO === engine) {
            delete win.SHIVA_ARTWORK_STUDIO;
          }
        }
        iframe.remove();
      },
    };
  }
}
