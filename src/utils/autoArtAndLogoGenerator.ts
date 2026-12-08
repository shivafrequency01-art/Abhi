import { MOOD_PRESETS } from '../presets/moodPresets';
import { AspectRatioMode, GeometryMotif, MoodPresetId, ThemePalette } from '../types/studio';

function canvasToImage(canvas: HTMLCanvasElement): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to generate procedural image.'));
    img.src = canvas.toDataURL('image/png');
  });
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hashTitle(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) || 0;
  const g = parseInt(clean.substring(2, 4), 16) || 0;
  const b = parseInt(clean.substring(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export async function generateAutoCoverArtwork(options: {
  songName: string;
  presetId: MoodPresetId;
  palette: ThemePalette | null;
  aspectRatio: AspectRatioMode;
  salt?: number;
}): Promise<{ image: HTMLImageElement; label: string }> {
  const { songName, presetId, palette, aspectRatio, salt = 0 } = options;
  const preset = MOOD_PRESETS[presetId];
  const primary = palette?.primaryColor || preset.primaryColor;
  const secondary = palette?.secondaryColor || preset.secondaryColor;
  const accent = palette?.accentColor || preset.accentColor;
  const bgTop = palette?.bgGradientTop || preset.bgGradientTop;
  const bgBottom = palette?.bgGradientBottom || preset.bgGradientBottom;

  const width = aspectRatio === '16:9' ? 1280 : 720;
  const height = aspectRatio === '16:9' ? 720 : 1280;
  const minDim = Math.min(width, height);
  const rand = seededRandom(hashTitle(`${songName}|art|${presetId}|${salt}`));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create offscreen canvas for cover art.');
  }

  // 1. Deep atmospheric sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, bgTop);
  sky.addColorStop(0.48, '#090D1A');
  sky.addColorStop(0.82, hexToRgba(secondary, 0.24));
  sky.addColorStop(1, bgBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // 2. Celestial Nebula / Aurora Clouds
  const cx = width * 0.5;
  const cy = height * 0.4;

  const halo = ctx.createRadialGradient(cx, cy, minDim * 0.04, cx, cy, minDim * 0.72);
  halo.addColorStop(0, hexToRgba(accent, 0.28));
  halo.addColorStop(0.32, hexToRgba(primary, 0.24));
  halo.addColorStop(0.68, hexToRgba(secondary, 0.12));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Aurora / Cosmic energy ribbons
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let r = 0; r < 3; r++) {
    const ribbonY = height * (0.24 + r * 0.14);
    const grad = ctx.createLinearGradient(0, ribbonY - 90, width, ribbonY + 90);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.35, hexToRgba(r % 2 === 0 ? primary : secondary, 0.14));
    grad.addColorStop(0.65, hexToRgba(accent, 0.12));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, ribbonY);
    ctx.bezierCurveTo(
      width * 0.33,
      ribbonY - 120 * (rand() - 0.3),
      width * 0.66,
      ribbonY + 120 * (rand() - 0.3),
      width,
      ribbonY - 20
    );
    ctx.lineTo(width, ribbonY + 110);
    ctx.lineTo(0, ribbonY + 110);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Distant Starfield
  for (let i = 0; i < 140; i++) {
    const sx = rand() * width;
    const sy = rand() * height * 0.72;
    const sr = 0.6 + rand() * 1.8;
    ctx.fillStyle = `rgba(248, 250, 252, ${0.25 + rand() * 0.65})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Glowing Crescent Moon (Chandra on Shiva's crown)
  const moonX = width * (0.68 + (rand() - 0.5) * 0.1);
  const moonY = height * 0.2;
  const moonR = minDim * 0.055;
  ctx.save();
  const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 3.5);
  moonGlow.addColorStop(0, hexToRgba(accent, 0.32));
  moonGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hexToRgba(accent, 0.9);
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(moonX - moonR * 0.38, moonY - moonR * 0.2, moonR * 0.88, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Multi-layered Himalayan / Mount Kailash Silhouettes
  const drawMountainLayer = (
    baseY: number,
    peakHeight: number,
    fill: string,
    ridgeGlow: string,
    jaggedness: number
  ) => {
    const points: Array<{ x: number; y: number }> = [{ x: 0, y: height }];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const px = (i / steps) * width;
      const distFromCenter = Math.abs(i / steps - 0.5) * 2; // 0 at center Kailash peak
      const kailashPeak = Math.max(0, 1 - distFromCenter * 1.45) * peakHeight;
      const noise = (rand() - 0.5) * jaggedness;
      const py = baseY - kailashPeak + noise;
      points.push({ x: px, y: py });
    }
    points.push({ x: width, y: height });

    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.fill();

    // Subtle rim light along mountain ridge
    ctx.strokeStyle = ridgeGlow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 1; i < points.length - 1; i++) {
      if (i === 1) ctx.moveTo(points[i].x, points[i].y);
      else ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
  };

  // Far Kailash range
  drawMountainLayer(
    height * 0.78,
    height * 0.34,
    '#0C1120',
    hexToRgba(primary, 0.38),
    minDim * 0.045
  );
  // Mid range
  drawMountainLayer(
    height * 0.84,
    height * 0.22,
    '#070A14',
    hexToRgba(secondary, 0.32),
    minDim * 0.035
  );
  // Foreground dark ridge
  drawMountainLayer(
    height * 0.92,
    height * 0.14,
    '#04060C',
    hexToRgba(accent, 0.2),
    minDim * 0.025
  );

  // 6. Sacred Mansarovar Mist at base
  const mist = ctx.createLinearGradient(0, height * 0.72, 0, height);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(0.55, hexToRgba(primary, 0.14));
  mist.addColorStop(1, 'rgba(3, 5, 10, 0.92)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, height * 0.72, width, height * 0.28);

  const label = `Kailash ${palette?.themeLabel ?? preset?.name ?? 'Mahakal Raudra Agni'} Art`;
  const image = await canvasToImage(canvas);
  return { image, label };
}

export async function generateAutoCenterLogo(options: {
  presetId: MoodPresetId;
  palette: ThemePalette | null;
  motif: GeometryMotif;
}): Promise<{ image: HTMLImageElement; label: string }> {
  const { presetId, palette, motif } = options;
  const preset = MOOD_PRESETS[presetId];
  const primary = palette?.primaryColor || preset.primaryColor;
  const secondary = palette?.secondaryColor || preset.secondaryColor;
  const accent = palette?.accentColor || preset.accentColor;

  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create offscreen canvas for sacred logo.');
  }

  // 1. Medallion obsidian core
  const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 240);
  bg.addColorStop(0, hexToRgba(primary, 0.36));
  bg.addColorStop(0.55, '#090D19');
  bg.addColorStop(1, '#04060C');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 242, 0, Math.PI * 2);
  ctx.fill();

  // 2. Outer ornate sacred rings
  ctx.strokeStyle = hexToRgba(accent, 0.85);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hexToRgba(primary, 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 212, 0, Math.PI * 2);
  ctx.stroke();

  // 36 sacred bezel ticks
  ctx.strokeStyle = hexToRgba(secondary, 0.75);
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r1 = i % 3 === 0 ? 194 : 200;
    const r2 = 210;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }

  // 3. Geometric background motif inside medallion
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = hexToRgba(secondary, 0.45);
  ctx.lineWidth = 3;
  if (motif === 'sri-yantra' || motif === 'damaru-vortex') {
    for (const rot of [0, Math.PI]) {
      ctx.beginPath();
      for (let v = 0; v < 3; v++) {
        const a = rot + (v * Math.PI * 2) / 3 - Math.PI / 2;
        const px = Math.cos(a) * 165;
        const py = Math.sin(a) * 165;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // 8-petal inner lotus aura
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -82);
      ctx.quadraticCurveTo(32, -130, 0, -172);
      ctx.quadraticCurveTo(-32, -130, 0, -82);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  // 4. Glowing Sacred Trishul + Crescent + Tripundra + Om Emblem
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle background Trishul silhouette
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(0, -152);
  ctx.lineTo(0, 145);
  ctx.moveTo(0, -40);
  ctx.bezierCurveTo(-68, -44, -74, -104, -50, -138);
  ctx.moveTo(0, -40);
  ctx.bezierCurveTo(68, -44, 74, -104, 50, -138);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Tripundra 3 sacred horizontal lines
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 7;
  for (const y of [-16, 4, 24]) {
    ctx.beginPath();
    ctx.moveTo(-64, y);
    ctx.quadraticCurveTo(0, y + 6, 64, y);
    ctx.stroke();
  }

  // Sacred Third-Eye Bindu (Glowing Saffron/Crimson Tilak)
  const binduGrad = ctx.createRadialGradient(0, 4, 2, 0, 4, 22);
  binduGrad.addColorStop(0, '#FFFFFF');
  binduGrad.addColorStop(0.4, primary);
  binduGrad.addColorStop(1, secondary);
  ctx.fillStyle = binduGrad;
  ctx.beginPath();
  ctx.ellipse(0, 4, 11, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sacred Crescent-Bindu Crest above Tripundra (vector geometry, Android WebView safe)
  ctx.save();
  ctx.shadowColor = primary;
  ctx.shadowBlur = 18;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, -82, 34, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.arc(0, -90, 29, 0.82 * Math.PI, 0.18 * Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -94, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Clean brand ring arc text at bottom
  ctx.shadowBlur = 0;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = hexToRgba('#F8FAFC', 0.88);
  ctx.fillText('SHIVA FREQUENCY', 0, 118);
  ctx.restore();

  const image = await canvasToImage(canvas);
  return { image, label: 'Auto Sacred Shiva Emblem' };
}
