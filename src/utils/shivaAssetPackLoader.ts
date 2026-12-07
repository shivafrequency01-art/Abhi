import { ShivaAssetPackEngine } from '../types/studio';

const ASSET_PACK_HTML_STORAGE_KEY = 'shiva_freq_divine_assets_pack_html';
const ASSET_PACK_NAME_STORAGE_KEY = 'shiva_freq_divine_assets_pack_name';

export function saveDivineAssetPackToStorage(htmlContent: string, fileName: string): void {
  try {
    localStorage.setItem(ASSET_PACK_HTML_STORAGE_KEY, htmlContent);
    localStorage.setItem(ASSET_PACK_NAME_STORAGE_KEY, fileName);
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedDivineAssetPack(): { htmlContent: string; fileName: string } | null {
  try {
    const htmlContent = localStorage.getItem(ASSET_PACK_HTML_STORAGE_KEY);
    if (!htmlContent) return null;
    const fileName =
      localStorage.getItem(ASSET_PACK_NAME_STORAGE_KEY) || 'shiva-assets-pack.html';
    return { htmlContent, fileName };
  } catch {
    return null;
  }
}

export function clearSavedDivineAssetPack(): void {
  try {
    localStorage.removeItem(ASSET_PACK_HTML_STORAGE_KEY);
    localStorage.removeItem(ASSET_PACK_NAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function loadShivaAssetPackFromHtml(htmlContent: string): Promise<{
  engine: ShivaAssetPackEngine;
  destroy: () => void;
}> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');

  const engineScriptEl =
    doc.getElementById('shiva-asset-pack-engine') ||
    Array.from(doc.querySelectorAll('script')).find((el) =>
      (el.textContent || '').includes('SHIVA_ASSET_PACK')
    );

  const scriptCode = engineScriptEl?.textContent?.trim();
  if (!scriptCode) {
    throw new Error(
      'Invalid Divine Assets Pack: could not find <script id="shiva-asset-pack-engine"> in this HTML file.'
    );
  }

  const safeScript = scriptCode.replace(/<\/script/gi, '<\\/script');

  try {
    const fn = new Function('window', 'self', 'globalThis', scriptCode);
    const mockWin: any = window;
    fn(mockWin, mockWin, mockWin);

    const pack = mockWin.SHIVA_ASSET_PACK;
    if (
      !pack ||
      typeof pack.renderCompositeFrame !== 'function' ||
      typeof pack.matchAssetForSong !== 'function' ||
      !Array.isArray(pack.emblems) ||
      !Array.isArray(pack.backgrounds) ||
      !Array.isArray(pack.particles)
    ) {
      throw new Error(
        'Uploaded HTML did not expose a valid SHIVA_ASSET_PACK engine API.'
      );
    }
    return {
      engine: pack,
      destroy: () => {},
    };
  } catch (err) {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.style.display = 'none';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = '0';

    const loadPromise = new Promise<ShivaAssetPackEngine>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        iframe.remove();
        reject(new Error('Timed out while initializing Divine Assets Pack engine.'));
      }, 4000);

      iframe.onload = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);

        try {
          const win = iframe.contentWindow as
            | (Window & { SHIVA_ASSET_PACK?: ShivaAssetPackEngine })
            | null;
          const pack = win?.SHIVA_ASSET_PACK;
          if (
            !pack ||
            typeof pack.renderCompositeFrame !== 'function' ||
            typeof pack.matchAssetForSong !== 'function' ||
            !Array.isArray(pack.emblems) ||
            !Array.isArray(pack.backgrounds) ||
            !Array.isArray(pack.particles)
          ) {
            iframe.remove();
            reject(
              new Error(
                'Uploaded HTML did not expose a valid SHIVA_ASSET_PACK engine API.'
              )
            );
            return;
          }
          resolve(pack);
        } catch (err) {
          iframe.remove();
          reject(
            err instanceof Error
              ? err
              : new Error('Failed to access SHIVA_ASSET_PACK inside sandboxed iframe.')
          );
        }
      };

      iframe.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        iframe.remove();
        reject(new Error('Failed to load Divine Assets Pack iframe.'));
      };
    });

    document.body.appendChild(iframe);
    iframe.srcdoc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /></head><body><script>${safeScript}</script></body></html>`;

    const engine = await loadPromise;
    return {
      engine,
      destroy: () => {
        iframe.remove();
      },
    };
  }
}
