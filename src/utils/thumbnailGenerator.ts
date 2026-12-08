import {
  DivineEmblemType,
  DivineSceneId,
  LoadedVaultArtwork,
  MoodPresetId,
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  ShivaMusicStyle,
  VisualDNA,
} from '../types/studio';
import { DIVINE_SCENES } from './divineScenes';
import { COSMIC_BACKDROP_GRADIENTS } from './visualDnaEngine';
import { SHIVA_1200_ENGINE } from './shiva1200Engine';
import {
  drawVectorSacredCrest,
  drawVectorTrishulIcon,
  stripCanvasUnsafeEmojis,
} from './canvasVectorSymbols';

export interface GenerateShivaThumbnailOptions {
  mainTopic: string;
  detectedStyle: ShivaMusicStyle;
  assetSelection?: ShivaAssetSelection | null;
  assetPack?: ShivaAssetPackEngine | null;
  customBgImage?: HTMLImageElement | null;
  resolvedSceneId?: DivineSceneId;
  presetId?: MoodPresetId;
  variantSeed?: number;
  visualDna?: VisualDNA | null;
  artworkStudio?: ShivaArtworkStudioEngine | null;
  activeArtwork?: ShivaArtworkItem | null;
  vaultArtwork?: LoadedVaultArtwork | null;
}

export interface GeneratedThumbnailResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

const THUMB_WIDTH = 1280;
const THUMB_HEIGHT = 720;
const MAX_YOUTUBE_THUMB_BYTES = 1_950_000; // Strictly under YouTube's 2 MB limit

interface ThumbnailPalette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  glowPrimary: string;
  glowSecondary: string;
  pillBg: string;
  pillBorder: string;
  symbol: 'ॐ' | '🔱';
}

const SCENE_PALETTES: Record<DivineSceneId, ThumbnailPalette> = {
  'mahakal-agni': {
    bgTop: '#160502',
    bgMid: '#2D0A03',
    bgBottom: '#05060B',
    glowPrimary: '#FF5500',
    glowSecondary: '#FFB800',
    pillBg: 'rgba(255, 85, 0, 0.24)',
    pillBorder: '#FF7B29',
    symbol: '🔱',
  },
  'nataraja-tandav': {
    bgTop: '#120618',
    bgMid: '#280B18',
    bgBottom: '#05070E',
    glowPrimary: '#FF6B00',
    glowSecondary: '#00F0FF',
    pillBg: 'rgba(255, 107, 0, 0.24)',
    pillBorder: '#FF8C38',
    symbol: 'ॐ',
  },
  'adiyogi-kailash': {
    bgTop: '#040B1A',
    bgMid: '#0A1E3A',
    bgBottom: '#05070E',
    glowPrimary: '#38BDF8',
    glowSecondary: '#A855F7',
    pillBg: 'rgba(56, 189, 248, 0.2)',
    pillBorder: '#38BDF8',
    symbol: 'ॐ',
  },
  'jyotirlinga-temple': {
    bgTop: '#140C03',
    bgMid: '#241806',
    bgBottom: '#06070C',
    glowPrimary: '#FACC15',
    glowSecondary: '#06B6D4',
    pillBg: 'rgba(250, 204, 21, 0.2)',
    pillBorder: '#FACC15',
    symbol: 'ॐ',
  },
  'cosmic-om-mandala': {
    bgTop: '#0E0422',
    bgMid: '#1C0A3D',
    bgBottom: '#05070E',
    glowPrimary: '#C084FC',
    glowSecondary: '#00F0FF',
    pillBg: 'rgba(0, 240, 255, 0.18)',
    pillBorder: '#00F0FF',
    symbol: 'ॐ',
  },
  'trishul-storm': {
    bgTop: '#0B061E',
    bgMid: '#1A0F3B',
    bgBottom: '#05070E',
    glowPrimary: '#8B5CF6',
    glowSecondary: '#00F0FF',
    pillBg: 'rgba(139, 92, 246, 0.24)',
    pillBorder: '#A78BFA',
    symbol: '🔱',
  },
  'kundalini-chakras': {
    bgTop: '#17051A',
    bgMid: '#260B2E',
    bgBottom: '#05070E',
    glowPrimary: '#EC4899',
    glowSecondary: '#22D3EE',
    pillBg: 'rgba(236, 72, 153, 0.22)',
    pillBorder: '#F472B6',
    symbol: 'ॐ',
  },
  'kashi-ganga-aarti': {
    bgTop: '#120A04',
    bgMid: '#1A132D',
    bgBottom: '#05070E',
    glowPrimary: '#F59E0B',
    glowSecondary: '#6366F1',
    pillBg: 'rgba(245, 158, 11, 0.22)',
    pillBorder: '#FBBF24',
    symbol: '🔱',
  },
};

const STYLE_DEFAULT_SCENE: Record<ShivaMusicStyle, DivineSceneId> = {
  'Heavy Bass Trap': 'mahakal-agni',
  'Aggressive Hip-Hop & Rap': 'trishul-storm',
  'Cosmic Psy-Trance': 'cosmic-om-mandala',
  'Cinematic Tandav Orchestral': 'nataraja-tandav',
  '432Hz Deep Meditation': 'adiyogi-kailash',
};

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number
): void {
  const iw = img.naturalWidth || img.width || width;
  const ih = img.naturalHeight || img.height || height;
  const scale = Math.max(width / iw, height / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (width - dw) * 0.5;
  const dy = (height - dh) * 0.42; // slightly favor upper framing
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(255, 107, 0, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawProceduralSacredBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ThumbnailPalette,
  seed: number,
  emblemType?: DivineEmblemType
): void {
  // Base vertical + radial cosmic/fire sky
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, palette.bgTop);
  baseGrad.addColorStop(0.55, palette.bgMid);
  baseGrad.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  const emblemX = width * 0.67;
  const emblemY = height * 0.42;

  // Peak radiant nebula aura behind the sacred mandala
  const aura1 = ctx.createRadialGradient(emblemX, emblemY, 20, emblemX, emblemY, 460);
  aura1.addColorStop(0, `${palette.glowPrimary}66`);
  aura1.addColorStop(0.42, `${palette.glowSecondary}33`);
  aura1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura1;
  ctx.fillRect(0, 0, width, height);

  // Subtle divine volumetric god rays
  ctx.save();
  ctx.translate(emblemX, emblemY);
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2 + seed * 0.25;
    ctx.save();
    ctx.rotate(angle);
    const rayGrad = ctx.createLinearGradient(0, 0, 520, 0);
    rayGrad.addColorStop(0, i % 2 === 0 ? `${palette.glowPrimary}35` : `${palette.glowSecondary}28`);
    rayGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(520, -24);
    ctx.lineTo(520, 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Floating stars & fiery embers (deterministic pseudo-random)
  for (let i = 0; i < 90; i++) {
    const px = ((Math.sin(i * 19.37 + seed * 3.1) + 1) * 0.5) * width;
    const py = ((Math.cos(i * 47.11 + seed * 1.7) + 1) * 0.5) * height;
    const radius = 1 + (i % 4) * 0.85;
    ctx.fillStyle =
      i % 3 === 0 ? `${palette.glowSecondary}CC` : i % 2 === 0 ? `${palette.glowPrimary}BB` : '#FFFFFFAA';
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing Sacred Mandala & Om / Trishul Core
  ctx.save();
  ctx.translate(emblemX, emblemY);

  // Concentric Yantra rings
  const ringRadii = [235, 198, 152, 118];
  ringRadii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? `${palette.glowPrimary}B8` : `${palette.glowSecondary}99`;
    ctx.lineWidth = idx === 0 ? 3.5 : 2;
    ctx.stroke();
  });

  // 12 Lotus petals
  const petalCount = 12;
  for (let p = 0; p < petalCount; p++) {
    const a = (p / petalCount) * Math.PI * 2 + seed * 0.15;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, -152);
    ctx.quadraticCurveTo(26, -188, 0, -224);
    ctx.quadraticCurveTo(-26, -188, 0, -152);
    ctx.fillStyle = `${palette.glowPrimary}24`;
    ctx.fill();
    ctx.strokeStyle = `${palette.glowSecondary}AA`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Interlocking Sri Yantra triangles
  for (let t = 0; t < 2; t++) {
    const dir = t === 0 ? 1 : -1;
    const r = 138;
    ctx.beginPath();
    ctx.moveTo(0, -r * dir);
    ctx.lineTo(r * 0.866, r * 0.5 * dir);
    ctx.lineTo(-r * 0.866, r * 0.5 * dir);
    ctx.closePath();
    ctx.strokeStyle = `${palette.glowSecondary}CC`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Center luminous orb + glowing symbol
  const coreGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, 120);
  coreGrad.addColorStop(0, '#FFFFFF');
  coreGrad.addColorStop(0.28, palette.glowSecondary);
  coreGrad.addColorStop(0.65, `${palette.glowPrimary}66`);
  coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowColor = palette.glowPrimary;
  ctx.shadowBlur = 30;
  const resolvedEmblem: DivineEmblemType =
    emblemType ??
    ((seed % 2 === 1 && palette.symbol === 'ॐ') || (seed % 2 === 0 && palette.symbol === '🔱')
      ? 'trishul-damru'
      : 'pranava-om');

  if (resolvedEmblem === 'trishul-damru') {
    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -110);
    ctx.lineTo(0, 115);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-48, -62);
    ctx.quadraticCurveTo(-52, -16, 0, -16);
    ctx.quadraticCurveTo(52, -16, 48, -62);
    ctx.stroke();

    ctx.fillStyle = '#FFD166';
    ctx.beginPath();
    ctx.arc(0, -110, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (resolvedEmblem === 'trinetra-tripundra') {
    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    [-40, -22, -4].forEach((yOff) => {
      ctx.beginPath();
      ctx.moveTo(-64, yOff);
      ctx.quadraticCurveTo(0, yOff + 8, 64, yOff);
      ctx.stroke();
    });
    ctx.strokeStyle = palette.glowSecondary;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 34, 24, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FF3B30';
    ctx.beginPath();
    ctx.arc(0, 34, 15, 0, Math.PI * 2);
    ctx.fill();
  } else if (resolvedEmblem === 'jyotirlinga-pillar') {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = palette.glowSecondary;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 62, 68, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-30, -56, 60, 114, [30, 30, 10, 10]);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    [-16, -4, 8].forEach((yOff) => {
      ctx.beginPath();
      ctx.moveTo(-20, yOff);
      ctx.lineTo(20, yOff);
      ctx.stroke();
    });
  } else if (resolvedEmblem === 'adiyogi-kailash') {
    ctx.fillStyle = '#0B1325';
    ctx.strokeStyle = palette.glowSecondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-98, 72);
    ctx.lineTo(-26, -68);
    ctx.lineTo(14, 18);
    ctx.lineTo(44, -40);
    ctx.lineTo(98, 72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawVectorSacredCrest(ctx, 0, -78, 56, palette.glowPrimary, '#FFF9E8');
  } else if (resolvedEmblem === 'chandrashekhar-moon') {
    ctx.fillStyle = '#FFF9E8';
    ctx.beginPath();
    ctx.arc(0, -10, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.bgMid;
    ctx.beginPath();
    ctx.arc(24, -22, 56, 0, Math.PI * 2);
    ctx.fill();
    drawVectorSacredCrest(ctx, 4, 48, 56, palette.glowPrimary, palette.glowSecondary);
  } else if (resolvedEmblem === 'nataraja-fire') {
    ctx.strokeStyle = palette.glowPrimary;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.stroke();
    drawVectorSacredCrest(ctx, 0, 2, 108, palette.glowPrimary, '#FFF9E8');
  } else if (resolvedEmblem === 'vasuki-kundalini') {
    ctx.strokeStyle = palette.glowSecondary;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let y = -86; y <= 86; y += 6) {
      const x = Math.sin(y * 0.08) * 32;
      if (y === -86) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = palette.glowPrimary;
    ctx.beginPath();
    for (let y = -86; y <= 86; y += 6) {
      const x = -Math.sin(y * 0.08) * 32;
      if (y === -86) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#FFF9E8';
    ctx.beginPath();
    ctx.arc(0, -86, 10, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawVectorSacredCrest(ctx, 0, 4, 136, palette.glowPrimary, '#FFF9E8');
  }

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['MAHAKAL KA RAUDRA ROOP'];

  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(word);
        current = '';
      }
      if (lines.length === maxLines - 1) {
        // Put remaining words in final line, trimming with ellipsis if needed
        const rest = [current, ...words.slice(i + 1)].filter(Boolean).join(' ');
        let finalLine = rest;
        while (finalLine.length > 4 && ctx.measureText(finalLine).width > maxWidth) {
          finalLine = finalLine.slice(0, -2).trimEnd() + '…';
        }
        lines.push(finalLine);
        return lines;
      }
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines.slice(0, maxLines);
}

async function exportCanvasAsJpegUnder2Mb(
  canvas: HTMLCanvasElement
): Promise<{ blob: Blob; dataUrl: string }> {
  const qualities = [0.92, 0.85, 0.78, 0.7];
  let chosenBlob: Blob | null = null;
  let chosenQuality = 0.92;

  for (const q of qualities) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', q)
    );
    if (blob) {
      chosenBlob = blob;
      chosenQuality = q;
      if (blob.size <= MAX_YOUTUBE_THUMB_BYTES) {
        break;
      }
    }
  }

  if (!chosenBlob) {
    throw new Error('Failed to encode YouTube thumbnail JPEG.');
  }

  const dataUrl = canvas.toDataURL('image/jpeg', chosenQuality);
  return { blob: chosenBlob, dataUrl };
}

export async function generateShivaThumbnail(
  options: GenerateShivaThumbnailOptions
): Promise<GeneratedThumbnailResult> {
  const {
    mainTopic,
    detectedStyle,
    assetSelection = null,
    assetPack = null,
    customBgImage = null,
    resolvedSceneId,
    presetId,
    variantSeed = 0,
    visualDna = null,
    artworkStudio = null,
    activeArtwork = null,
    vaultArtwork = null,
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = THUMB_WIDTH;
  canvas.height = THUMB_HEIGHT;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Could not initialize thumbnail 2D canvas context.');
  }

  const globalPack =
    assetPack ??
    (typeof window !== 'undefined'
      ? (window as Window & { SHIVA_ASSET_PACK?: ShivaAssetPackEngine }).SHIVA_ASSET_PACK ?? null
      : null);

  const windowArtworkStudio =
    typeof window !== 'undefined'
      ? (window as Window & { SHIVA_ARTWORK_STUDIO?: ShivaArtworkStudioEngine })
          .SHIVA_ARTWORK_STUDIO ?? null
      : null;
  const globalArtworkStudio = artworkStudio ?? windowArtworkStudio ?? SHIVA_1200_ENGINE;

  const cleanTopic = (mainTopic || 'MAHAKAL KA RAUDRA ROOP').trim();

  // Select scene palette (aligned with activeArtwork or track's VisualDNA when available)
  const baseSceneId = resolvedSceneId || STYLE_DEFAULT_SCENE[detectedStyle] || 'mahakal-agni';
  const sceneIndex = DIVINE_SCENES.findIndex((s) => s.id === baseSceneId);
  const shiftedSceneId =
    !visualDna && variantSeed > 0 && sceneIndex >= 0
      ? DIVINE_SCENES[(sceneIndex + variantSeed) % DIVINE_SCENES.length].id
      : baseSceneId;

  let palette: ThumbnailPalette = SCENE_PALETTES[shiftedSceneId] || SCENE_PALETTES['mahakal-agni'];
  if (globalArtworkStudio && activeArtwork) {
    palette = {
      bgTop: activeArtwork.palette.bgInner,
      bgMid: activeArtwork.palette.bgInner,
      bgBottom: activeArtwork.palette.bgOuter,
      glowPrimary: activeArtwork.palette.primary,
      glowSecondary: activeArtwork.palette.secondary,
      pillBg: hexToRgba(activeArtwork.palette.primary, 0.24),
      pillBorder: activeArtwork.palette.primary,
      symbol: 'ॐ',
    };
  } else if (visualDna) {
    const bgSpec =
      COSMIC_BACKDROP_GRADIENTS[
        visualDna.backdropGradientIndex % COSMIC_BACKDROP_GRADIENTS.length
      ];
    palette = {
      bgTop: bgSpec.top,
      bgMid: bgSpec.mid,
      bgBottom: bgSpec.bottom,
      glowPrimary: visualDna.palette.primaryColor,
      glowSecondary: visualDna.palette.secondaryColor,
      pillBg: hexToRgba(visualDna.palette.primaryColor, 0.24),
      pillBorder: visualDna.palette.primaryColor,
      symbol: visualDna.emblemType === 'trishul-damru' ? '🔱' : 'ॐ',
    };
  }

  // 1. Background & Sacred Emblem (Prioritize Shiva Art Vault, then Custom Images, then 1,200 Engine)
  const hasReadyVaultArtwork = Boolean(
    vaultArtwork?.image && vaultArtwork.image.complete && vaultArtwork.image.naturalWidth > 0
  );
  const hasReadyCustomBg = Boolean(
    customBgImage && customBgImage.complete && customBgImage.naturalWidth > 0
  );
  const isVaultScreenMode = Boolean(
    hasReadyVaultArtwork && vaultArtwork?.meta.blendMode === 'screen'
  );
  const isUploadedOriginalArt =
    (hasReadyVaultArtwork && !isVaultScreenMode) || (!hasReadyVaultArtwork && hasReadyCustomBg);

  if (hasReadyVaultArtwork && vaultArtwork) {
    if (isVaultScreenMode) {
      const baseGrad = ctx.createLinearGradient(0, 0, 0, THUMB_HEIGHT);
      baseGrad.addColorStop(0, palette.bgTop);
      baseGrad.addColorStop(0.55, palette.bgMid);
      baseGrad.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

      const aura = ctx.createRadialGradient(
        THUMB_WIDTH * 0.64,
        THUMB_HEIGHT * 0.42,
        20,
        THUMB_WIDTH * 0.64,
        THUMB_HEIGHT * 0.42,
        500
      );
      aura.addColorStop(0, `${palette.glowPrimary}77`);
      aura.addColorStop(0.45, `${palette.glowSecondary}38`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 1.0;
      ctx.filter = 'none';
      drawCoverImage(ctx, vaultArtwork.image, THUMB_WIDTH, THUMB_HEIGHT);
      ctx.restore();
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
      ctx.filter = 'none';
      drawCoverImage(ctx, vaultArtwork.image, THUMB_WIDTH, THUMB_HEIGHT);
      ctx.restore();
    }
  } else if (hasReadyCustomBg && customBgImage) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;
    ctx.filter = 'none';
    drawCoverImage(ctx, customBgImage, THUMB_WIDTH, THUMB_HEIGHT);
    ctx.restore();
  } else if (globalArtworkStudio && activeArtwork) {
    globalArtworkStudio.renderArtworkToCanvas(
      ctx,
      THUMB_WIDTH,
      THUMB_HEIGHT,
      activeArtwork,
      { bass: 0.85, mid: 0.65, treble: 0.72 },
      2.4 + variantSeed * 1.1
    );
  } else if (globalPack) {
    const matched = globalPack.matchAssetForSong(cleanTopic, detectedStyle);
    const activeSelection: ShivaAssetSelection = assetSelection ?? {
      emblemId: matched.emblem.id,
      backgroundId: matched.background.id,
      particleId: matched.particle.id,
    };

    globalPack.renderCompositeFrame(
      ctx,
      THUMB_WIDTH,
      THUMB_HEIGHT,
      activeSelection,
      { bass: 0.85, mid: 0.65, treble: 0.72 },
      2.4 + variantSeed * 1.1
    );
  } else {
    drawProceduralSacredBackdrop(
      ctx,
      THUMB_WIDTH,
      THUMB_HEIGHT,
      palette,
      variantSeed + (visualDna?.titleSeed ?? 0),
      visualDna?.emblemType
    );
  }

  // Contrast gradient overlay (keep lightweight & lower-only on original uploaded photos so colors stay 100% pure)
  if (isUploadedOriginalArt) {
    const bottomTextScrim = ctx.createLinearGradient(0, THUMB_HEIGHT * 0.66, 0, THUMB_HEIGHT);
    bottomTextScrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bottomTextScrim.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    ctx.fillStyle = bottomTextScrim;
    ctx.fillRect(0, THUMB_HEIGHT * 0.66, THUMB_WIDTH, THUMB_HEIGHT * 0.34);
  } else {
    const bottomScrim = ctx.createLinearGradient(0, THUMB_HEIGHT * 0.28, 0, THUMB_HEIGHT);
    bottomScrim.addColorStop(0, 'rgba(4, 6, 13, 0.08)');
    bottomScrim.addColorStop(0.45, 'rgba(4, 6, 13, 0.56)');
    bottomScrim.addColorStop(1, 'rgba(3, 5, 10, 0.94)');
    ctx.fillStyle = bottomScrim;
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

    const leftScrim = ctx.createLinearGradient(0, 0, THUMB_WIDTH * 0.82, 0);
    leftScrim.addColorStop(0, 'rgba(4, 6, 13, 0.68)');
    leftScrim.addColorStop(0.55, 'rgba(4, 6, 13, 0.25)');
    leftScrim.addColorStop(1, 'rgba(4, 6, 13, 0)');
    ctx.fillStyle = leftScrim;
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
  }

  // Subtle preset accent top-edge rim
  if (presetId === 'cosmic-neon') {
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  } else {
    ctx.strokeStyle = `${palette.glowPrimary}66`;
  }
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, THUMB_WIDTH - 4, THUMB_HEIGHT - 4);

  // 2. Top-Left Brand Watermark ("SHIVA FREQUENCY" with vector Trishul accent)
  ctx.save();
  const brandText = 'SHIVA FREQUENCY';
  ctx.font = '800 32px "Cinzel", "Plus Jakarta Sans", sans-serif';
  const brandMetrics = ctx.measureText(brandText);
  const trishulSize = 26;
  const trishulGap = 14;
  const brandPadX = 24;
  const brandBoxW = brandMetrics.width + trishulSize + trishulGap + brandPadX * 2;
  const brandBoxH = 60;
  const brandX = 52;
  const brandY = 40;

  drawRoundedRectPath(ctx, brandX, brandY, brandBoxW, brandBoxH, 14);
  ctx.fillStyle = 'rgba(6, 9, 18, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  drawVectorTrishulIcon(
    ctx,
    brandX + brandPadX + trishulSize * 0.5,
    brandY + brandBoxH * 0.5,
    trishulSize,
    '#FBBF24'
  );

  const brandGrad = ctx.createLinearGradient(brandX, brandY, brandX + brandBoxW, brandY);
  brandGrad.addColorStop(0, '#FDE68A');
  brandGrad.addColorStop(0.5, '#FFFFFF');
  brandGrad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = brandGrad;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 14;
  ctx.fillText(
    brandText,
    brandX + brandPadX + trishulSize + trishulGap,
    brandY + brandBoxH * 0.52
  );
  ctx.restore();

  // Top-Right Official Visualizer Badge
  ctx.save();
  const rightBadge = 'OFFICIAL 4K VISUALIZER';
  ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
  const rMetrics = ctx.measureText(rightBadge);
  const rBoxW = rMetrics.width + 32;
  const rBoxH = 38;
  const rX = THUMB_WIDTH - 52 - rBoxW;
  const rY = 45;
  drawRoundedRectPath(ctx, rX, rY, rBoxW, rBoxH, 999);
  ctx.fillStyle = 'rgba(6, 9, 18, 0.72)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();
  ctx.fillStyle = '#E2E8F0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rightBadge, rX + rBoxW * 0.5, rY + rBoxH * 0.52);
  ctx.restore();

  // 3. Bold High-CTR Main Topic Typography (Lower-Left / Lower-Center Third)
  const displayTitle = (stripCanvasUnsafeEmojis(cleanTopic) || 'MAHAKAL KA RAUDRA ROOP').toUpperCase();
  const maxTextWidth = THUMB_WIDTH - 120;
  let fontSize = 80;
  if (displayTitle.length > 36) {
    fontSize = 58;
  } else if (displayTitle.length > 22) {
    fontSize = 68;
  }

  ctx.font = `900 ${fontSize}px "Cinzel", "Plus Jakarta Sans", "Arial Black", sans-serif`;
  const lines = wrapLines(ctx, displayTitle, maxTextWidth, 3);
  const lineHeight = Math.round(fontSize * 1.14);
  const blockHeight = lines.length * lineHeight;
  const bottomMargin = 54;
  const titleStartY = THUMB_HEIGHT - bottomMargin - blockHeight;

  // 4. Glowing Style Pill Badge right above the title
  ctx.save();
  const styleUpper = detectedStyle.toUpperCase();
  const pillLabel = styleUpper.includes('432HZ')
    ? `${styleUpper} • OFFICIAL AUDIO`
    : `${styleUpper} • 432HZ`;
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  const pillMetrics = ctx.measureText(pillLabel);
  const pillPadX = 24;
  const pillW = Math.min(maxTextWidth, pillMetrics.width + pillPadX * 2);
  const pillH = 44;
  const pillX = 56;
  const pillY = titleStartY - pillH - 20;

  ctx.shadowColor = palette.glowPrimary;
  ctx.shadowBlur = 22;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.fillStyle = palette.pillBg;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = palette.pillBorder;
  ctx.stroke();

  ctx.shadowBlur = 8;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillLabel, pillX + pillPadX, pillY + pillH * 0.52, pillW - pillPadX * 2);
  ctx.restore();

  // Render Title Lines with thick dark outline, shadow & golden fiery gradient fill
  ctx.save();
  ctx.font = `900 ${fontSize}px "Cinzel", "Plus Jakarta Sans", "Arial Black", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  lines.forEach((line, idx) => {
    const y = titleStartY + idx * lineHeight;

    // Deep drop shadow pass
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    ctx.strokeStyle = '#04060D';
    ctx.lineWidth = 14;
    ctx.strokeText(line, 56, y);
    ctx.restore();

    // Crisp fiery golden vertical gradient fill per line
    const textGrad = ctx.createLinearGradient(0, y, 0, y + fontSize);
    textGrad.addColorStop(0, '#FFFFFF');
    textGrad.addColorStop(0.45, '#FFE48C');
    textGrad.addColorStop(0.82, '#FFA534');
    textGrad.addColorStop(1, '#FF6B00');

    ctx.fillStyle = textGrad;
    ctx.fillText(line, 56, y);
  });
  ctx.restore();

  const { blob, dataUrl } = await exportCanvasAsJpegUnder2Mb(canvas);
  return {
    blob,
    dataUrl,
    width: THUMB_WIDTH,
    height: THUMB_HEIGHT,
  };
}

export async function normalizeCustomThumbnailFile(
  file: File
): Promise<GeneratedThumbnailResult> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode custom thumbnail image.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not initialize canvas for custom thumbnail.');
    }

    ctx.fillStyle = '#05070E';
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    drawCoverImage(ctx, img, THUMB_WIDTH, THUMB_HEIGHT);

    const { blob, dataUrl } = await exportCanvasAsJpegUnder2Mb(canvas);
    return {
      blob,
      dataUrl,
      width: THUMB_WIDTH,
      height: THUMB_HEIGHT,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
