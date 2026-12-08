import {
  LoadedVaultArtwork,
  ShivaVaultArtworkMeta,
  ShivaVaultStats,
} from '../types/studio';

const DB_NAME = 'shiva_art_vault_db';
const DB_VERSION = 1;
const META_STORE = 'artwork_meta';
const BLOB_STORE = 'artwork_blobs';

let dbPromise: Promise<IDBDatabase> | null = null;

function openVaultDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not supported in this browser.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(META_STORE)) {
        const metaStore = db.createObjectStore(META_STORE, { keyPath: 'id' });
        metaStore.createIndex('usedCount', 'usedCount', { unique: false });
        metaStore.createIndex('addedAt', 'addedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Failed to open Shiva Art Vault database.'));
    };
  });

  return dbPromise;
}

function idbReqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

function decodeImageFromBlob(blob: Blob): Promise<{ image: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode artwork image.'));
    };
    image.src = objectUrl;
  });
}

/**
 * Samples corner and outer-edge pixels on a 64x64 downscaled canvas to determine
 * whether the artwork sits on a dark/pure-black background (ideal for 'screen' blending).
 * Transparent PNG cutouts return false so crisp alpha silhouettes draw normally.
 */
export function detectDarkBackground(img: HTMLImageElement): boolean {
  try {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return false;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    // Sample 4 corners (3x3 patches) + 4 edge midpoints (3x3 patches)
    const anchors: Array<[number, number, number]> = [
      [1, 1, 1.4],
      [size - 4, 1, 1.4],
      [1, size - 4, 1.4],
      [size - 4, size - 4, 1.4],
      [30, 1, 1.0],
      [30, size - 4, 1.0],
      [1, 30, 1.0],
      [size - 4, 30, 1.0],
    ];

    let lumSum = 0;
    let weightSum = 0;
    let opaqueCount = 0;
    let totalSamples = 0;

    for (const [ax, ay, weight] of anchors) {
      for (let dy = 0; dy < 3; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          const x = Math.min(size - 1, Math.max(0, ax + dx));
          const y = Math.min(size - 1, Math.max(0, ay + dy));
          const idx = (y * size + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];
          totalSamples += 1;

          if (a >= 180) {
            opaqueCount += 1;
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            lumSum += lum * weight;
            weightSum += weight;
          }
        }
      }
    }

    // Mostly transparent border = alpha cutout PNG, keep normal source-over blending
    if (opaqueCount < totalSamples * 0.45 || weightSum <= 0) {
      return false;
    }

    const avgBorderLuminance = lumSum / weightSum;
    return avgBorderLuminance < 0.17;
  } catch {
    return false;
  }
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(file.name);
}

export async function addImagesToVault(
  files: FileList | File[],
  onProgress?: (processed: number, total: number) => void
): Promise<{ addedCount: number; stats: ShivaVaultStats }> {
  const imageFiles = Array.from(files).filter(isSupportedImageFile);
  if (imageFiles.length === 0) {
    return { addedCount: 0, stats: await getVaultStats() };
  }

  const db = await openVaultDb();
  const total = imageFiles.length;
  let processed = 0;
  let addedCount = 0;
  const BATCH_SIZE = 6;

  for (let start = 0; start < total; start += BATCH_SIZE) {
    const batch = imageFiles.slice(start, start + BATCH_SIZE);
    const prepared: Array<{ meta: ShivaVaultArtworkMeta; blob: Blob }> = [];

    await Promise.all(
      batch.map(async (file, offset) => {
        try {
          const { objectUrl } = await decodeImageFromBlob(file);
          URL.revokeObjectURL(objectUrl);

          const id = `vault_${Date.now()}_${start + offset}_${Math.random()
            .toString(36)
            .slice(2, 8)}`;
          prepared.push({
            meta: {
              id,
              name: file.name,
              addedAt: Date.now(),
              usedCount: 0,
              lastUsedAt: null,
              hasDarkBg: false,
              blendMode: 'normal',
            },
            blob: file,
          });
        } catch {
          // Skip corrupted or undecodable image file cleanly
        } finally {
          processed += 1;
          onProgress?.(processed, total);
        }
      })
    );

    if (prepared.length > 0) {
      const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite');
      const metaStore = tx.objectStore(META_STORE);
      const blobStore = tx.objectStore(BLOB_STORE);
      for (const item of prepared) {
        metaStore.put(item.meta);
        blobStore.put({ id: item.meta.id, blob: item.blob });
      }
      await txDone(tx);
      addedCount += prepared.length;
    }
  }

  const stats = await getVaultStats();
  return { addedCount, stats };
}

export async function getAllVaultMetadata(): Promise<ShivaVaultArtworkMeta[]> {
  try {
    const db = await openVaultDb();
    const tx = db.transaction(META_STORE, 'readonly');
    const store = tx.objectStore(META_STORE);
    const all = await idbReqToPromise(store.getAll());
    return (all || []) as ShivaVaultArtworkMeta[];
  } catch {
    return [];
  }
}

export async function getVaultStats(): Promise<ShivaVaultStats> {
  const all = await getAllVaultMetadata();
  let unusedCount = 0;
  for (let i = 0; i < all.length; i++) {
    if ((all[i].usedCount ?? 0) === 0) {
      unusedCount += 1;
    }
  }
  return {
    totalCount: all.length,
    unusedCount,
  };
}

export async function loadVaultArtworkById(id: string): Promise<LoadedVaultArtwork | null> {
  const db = await openVaultDb();
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readonly');
  const meta = (await idbReqToPromise(tx.objectStore(META_STORE).get(id))) as
    | ShivaVaultArtworkMeta
    | undefined;
  const blobRecord = (await idbReqToPromise(tx.objectStore(BLOB_STORE).get(id))) as
    | { id: string; blob: Blob }
    | undefined;

  if (!meta || !blobRecord?.blob) return null;
  const normalizedBlend: 'normal' | 'screen' =
    meta.blendMode === 'screen' ? 'screen' : 'normal';
  const normalizedMeta: ShivaVaultArtworkMeta = {
    ...meta,
    blendMode: normalizedBlend,
    hasDarkBg: normalizedBlend === 'screen',
  };
  const { image, objectUrl } = await decodeImageFromBlob(blobRecord.blob);
  return { meta: normalizedMeta, image, objectUrl };
}

export async function updateVaultArtworkBlendMode(
  id: string,
  blendMode: 'normal' | 'screen'
): Promise<ShivaVaultArtworkMeta | null> {
  const db = await openVaultDb();
  const tx = db.transaction(META_STORE, 'readwrite');
  const store = tx.objectStore(META_STORE);
  const existing = (await idbReqToPromise(store.get(id))) as
    | ShivaVaultArtworkMeta
    | undefined;
  if (!existing) {
    await txDone(tx);
    return null;
  }
  const updated: ShivaVaultArtworkMeta = {
    ...existing,
    blendMode,
    hasDarkBg: blendMode === 'screen',
  };
  store.put(updated);
  await txDone(tx);
  return updated;
}

export async function pickLeastUsedVaultArtwork(options?: {
  excludeId?: string | null;
  markUsed?: boolean;
}): Promise<LoadedVaultArtwork | null> {
  const { excludeId = null, markUsed = true } = options ?? {};
  const all = await getAllVaultMetadata();
  if (all.length === 0) return null;

  const candidates =
    all.length > 1 && excludeId ? all.filter((m) => m.id !== excludeId) : all;
  const poolSource = candidates.length > 0 ? candidates : all;

  let minUsed = Infinity;
  for (let i = 0; i < poolSource.length; i++) {
    const uc = poolSource[i].usedCount ?? 0;
    if (uc < minUsed) minUsed = uc;
  }

  const leastUsedPool = poolSource.filter((m) => (m.usedCount ?? 0) === minUsed);
  const chosen =
    leastUsedPool[Math.floor(Math.random() * leastUsedPool.length)] || poolSource[0];

  if (!chosen) return null;

  const normalizedBlend: 'normal' | 'screen' =
    chosen.blendMode === 'screen' ? 'screen' : 'normal';
  let finalMeta: ShivaVaultArtworkMeta = {
    ...chosen,
    blendMode: normalizedBlend,
    hasDarkBg: normalizedBlend === 'screen',
  };
  if (markUsed) {
    finalMeta = {
      ...finalMeta,
      usedCount: (chosen.usedCount ?? 0) + 1,
      lastUsedAt: Date.now(),
    };
    const db = await openVaultDb();
    const tx = db.transaction(META_STORE, 'readwrite');
    tx.objectStore(META_STORE).put(finalMeta);
    await txDone(tx);
  }

  const loaded = await loadVaultArtworkById(finalMeta.id);
  if (!loaded) return null;
  return {
    ...loaded,
    meta: finalMeta,
  };
}

export async function clearArtVault(): Promise<void> {
  const db = await openVaultDb();
  const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite');
  tx.objectStore(META_STORE).clear();
  tx.objectStore(BLOB_STORE).clear();
  await txDone(tx);
}
