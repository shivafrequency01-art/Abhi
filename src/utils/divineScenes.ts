import { AudioMetrics, DivineSceneId, ShivaMusicStyle } from '../types/studio';

export interface DivineSceneDefinition {
  id: DivineSceneId;
  name: string;
  shortName: string;
  accentHex: string;
  secondaryHex: string;
  mantraHint: string;
}

export const DIVINE_SCENES: DivineSceneDefinition[] = [
  {
    id: 'mahakal-agni',
    name: 'Mahakal Raudra Agni',
    shortName: 'Mahakal Agni',
    accentHex: '#FF5500',
    secondaryHex: '#FFB800',
    mantraHint: 'Blazing Rudra Firestorm & Tripundra',
  },
  {
    id: 'nataraja-tandav',
    name: 'Nataraja Cosmic Tandav',
    shortName: 'Nataraja Tandav',
    accentHex: '#FF7A1A',
    secondaryHex: '#00F0FF',
    mantraHint: 'Prabhamandala Flame Ring & Shockwaves',
  },
  {
    id: 'adiyogi-kailash',
    name: 'Adiyogi & Kailash Dawn',
    shortName: 'Adiyogi Kailash',
    accentHex: '#38BDF8',
    secondaryHex: '#A855F7',
    mantraHint: 'Himalayan Peaks, Crescent Moon & Aurora',
  },
  {
    id: 'jyotirlinga-temple',
    name: 'Jyotirlinga Sacred Temple',
    shortName: 'Jyotirlinga',
    accentHex: '#FACC15',
    secondaryHex: '#06B6D4',
    mantraHint: 'Radiant Shivling Pillar & Temple Diyas',
  },
  {
    id: 'cosmic-om-mandala',
    name: 'Cosmic Om & Sri Yantra',
    shortName: 'Cosmic Om',
    accentHex: '#C084FC',
    secondaryHex: '#00F0FF',
    mantraHint: 'Sacred Geometry & Pulsing ॐ Core',
  },
  {
    id: 'trishul-storm',
    name: 'Trishul & Damru Lightning',
    shortName: 'Trishul Storm',
    accentHex: '#8B5CF6',
    secondaryHex: '#00F0FF',
    mantraHint: 'Vajra Lightning & Electric Trishul',
  },
  {
    id: 'kundalini-chakras',
    name: 'Kundalini Chakra Awakening',
    shortName: 'Kundalini',
    accentHex: '#EC4899',
    secondaryHex: '#22D3EE',
    mantraHint: '7 Ascending Chakras & Ida-Pingala',
  },
  {
    id: 'kashi-ganga-aarti',
    name: 'Kashi Ganga Aarti & Stars',
    shortName: 'Kashi Aarti',
    accentHex: '#F59E0B',
    secondaryHex: '#6366F1',
    mantraHint: 'Sacred River Reflections & Floating Lamps',
  },
];

const COMPLEMENTARY_PROGRESSIONS: Record<
  DivineSceneId,
  [DivineSceneId, DivineSceneId, DivineSceneId]
> = {
  'mahakal-agni': ['mahakal-agni', 'trishul-storm', 'nataraja-tandav'],
  'nataraja-tandav': ['nataraja-tandav', 'mahakal-agni', 'cosmic-om-mandala'],
  'adiyogi-kailash': ['adiyogi-kailash', 'kundalini-chakras', 'cosmic-om-mandala'],
  'jyotirlinga-temple': ['jyotirlinga-temple', 'kashi-ganga-aarti', 'cosmic-om-mandala'],
  'cosmic-om-mandala': ['cosmic-om-mandala', 'kundalini-chakras', 'nataraja-tandav'],
  'trishul-storm': ['trishul-storm', 'mahakal-agni', 'nataraja-tandav'],
  'kundalini-chakras': ['kundalini-chakras', 'adiyogi-kailash', 'cosmic-om-mandala'],
  'kashi-ganga-aarti': ['kashi-ganga-aarti', 'jyotirlinga-temple', 'adiyogi-kailash'],
};

const STYLE_TO_SCENE: Record<ShivaMusicStyle, DivineSceneId> = {
  'Heavy Bass Trap': 'mahakal-agni',
  'Aggressive Hip-Hop & Rap': 'trishul-storm',
  'Cinematic Tandav Orchestral': 'nataraja-tandav',
  'Cosmic Psy-Trance': 'cosmic-om-mandala',
  '432Hz Deep Meditation': 'adiyogi-kailash',
};

export function matchDivineScene(params: {
  topic?: string;
  filename?: string | null;
  style: ShivaMusicStyle;
  preferStyle?: boolean;
}): DivineSceneId {
  const { topic = '', filename = '', style, preferStyle = false } = params;
  if (preferStyle) {
    return STYLE_TO_SCENE[style] || 'mahakal-agni';
  }

  const text = `${topic} ${filename || ''}`.toLowerCase();

  if (/\b(jyotirlinga|shivling|lingam|somnath|kedarnath|mahakaleshwar)\b/.test(text)) {
    return 'jyotirlinga-temple';
  }
  if (/\b(kashi|ganga|aarti|varanasi|banaras|ghat)\b/.test(text)) {
    return 'kashi-ganga-aarti';
  }
  if (/\b(kundalini|chakra|sushumna)\b/.test(text)) {
    return 'kundalini-chakras';
  }
  if (/\b(mahakal|rudra|raudra|agni|kaal|bhairav)\b/.test(text)) {
    return 'mahakal-agni';
  }
  if (/\b(trishul|damru|damaru|bholenath|vajra)\b/.test(text)) {
    return 'trishul-storm';
  }
  if (/\b(tandav|nataraja|prabhamandala)\b/.test(text)) {
    return 'nataraja-tandav';
  }
  if (/\b(adiyogi|kailash|dhyan|meditation|432hz|432|peace|calm)\b/.test(text)) {
    return 'adiyogi-kailash';
  }
  if (/\b(om|cosmic|yantra|psy|trance)\b/.test(text)) {
    return 'cosmic-om-mandala';
  }
  if (/\bshiva\b/.test(text) && style === 'Cosmic Psy-Trance') {
    return 'cosmic-om-mandala';
  }

  return STYLE_TO_SCENE[style] || 'mahakal-agni';
}

export function getEvolvedSceneBlend(
  primarySceneId: DivineSceneId,
  progress01: number,
  autoEvolve: boolean
): {
  sceneA: DivineSceneId;
  sceneB: DivineSceneId;
  blendB: number;
} {
  if (!autoEvolve) {
    return { sceneA: primarySceneId, sceneB: primarySceneId, blendB: 0 };
  }

  const seq = COMPLEMENTARY_PROGRESSIONS[primarySceneId] || [
    primarySceneId,
    'nataraja-tandav',
    'cosmic-om-mandala',
  ];

  const p = Math.max(0, Math.min(1, progress01));
  const t1Start = 0.3;
  const t1End = 0.39;
  const t2Start = 0.67;
  const t2End = 0.76;

  if (p < t1Start) {
    return { sceneA: seq[0], sceneB: seq[0], blendB: 0 };
  }
  if (p < t1End) {
    const x = (p - t1Start) / (t1End - t1Start);
    const smooth = x * x * (3 - 2 * x);
    return { sceneA: seq[0], sceneB: seq[1], blendB: smooth };
  }
  if (p < t2Start) {
    return { sceneA: seq[1], sceneB: seq[1], blendB: 0 };
  }
  if (p < t2End) {
    const x = (p - t2Start) / (t2End - t2Start);
    const smooth = x * x * (3 - 2 * x);
    return { sceneA: seq[1], sceneB: seq[2], blendB: smooth };
  }
  return { sceneA: seq[2], sceneB: seq[2], blendB: 0 };
}

export interface DivineSceneRenderParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  cx: number;
  cy: number;
  minDim: number;
  timeSec: number;
  sceneId: DivineSceneId;
  metrics: AudioMetrics;
  bassForce: number;
  beatSpike: number;
  glowStrength: number;
  alpha: number;
  transparentBackdrop: boolean;
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function fillBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  topHex: string,
  midHex: string,
  botHex: string
) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, midHex);
  grad.addColorStop(1, botHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export function renderDivineScene(params: DivineSceneRenderParams): void {
  const {
    ctx,
    width,
    height,
    cx,
    cy,
    minDim,
    timeSec,
    sceneId,
    metrics,
    bassForce,
    beatSpike,
    glowStrength,
    alpha,
    transparentBackdrop,
  } = params;

  if (alpha <= 0.005) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  switch (sceneId) {
    case 'mahakal-agni':
      drawMahakalAgni(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        glowStrength,
        transparentBackdrop
      );
      break;
    case 'nataraja-tandav':
      drawNatarajaTandav(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        beatSpike,
        glowStrength,
        transparentBackdrop
      );
      break;
    case 'adiyogi-kailash':
      drawAdiyogiKailash(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        transparentBackdrop
      );
      break;
    case 'jyotirlinga-temple':
      drawJyotirlingaTemple(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        glowStrength,
        transparentBackdrop
      );
      break;
    case 'cosmic-om-mandala':
      drawCosmicOmMandala(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        glowStrength,
        transparentBackdrop
      );
      break;
    case 'trishul-storm':
      drawTrishulStorm(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        beatSpike,
        glowStrength,
        transparentBackdrop
      );
      break;
    case 'kundalini-chakras':
      drawKundaliniChakras(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        glowStrength,
        transparentBackdrop
      );
      break;
    case 'kashi-ganga-aarti':
      drawKashiGangaAarti(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        metrics,
        bassForce,
        transparentBackdrop
      );
      break;
  }

  ctx.restore();
}

// 1. Mahakal Raudra Agni
function drawMahakalAgni(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  glow: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#090304', '#160604', '#2A0904');
  }

  // Blazing Rudra firestorm horizon glow
  const fireGrad = ctx.createRadialGradient(cx, h * 0.98, minDim * 0.05, cx, h * 0.85, Math.max(w, h) * 0.72);
  fireGrad.addColorStop(0, `rgba(255, 130, 20, ${0.42 + bassForce * 0.28})`);
  fireGrad.addColorStop(0.45, `rgba(220, 45, 10, ${0.22 + m.mid * 0.14})`);
  fireGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = fireGrad;
  ctx.fillRect(0, 0, w, h);

  // Flame tongues rising from lower horizon
  const tongueCount = 16;
  for (let i = 0; i < tongueCount; i++) {
    const normX = (i + 0.5) / tongueCount;
    const x = normX * w;
    const wave = Math.sin(t * 3.4 + i * 1.1) * (w * 0.025);
    const fh = h * (0.2 + hash01(i + 3) * 0.18 + bassForce * 0.16);
    const tw = w / tongueCount * 0.8;
    const g = ctx.createLinearGradient(x, h, x + wave, h - fh);
    g.addColorStop(0, `rgba(255, 95, 10, ${0.32 + m.bass * 0.25})`);
    g.addColorStop(0.55, `rgba(255, 175, 40, ${0.14 + m.mid * 0.1})`);
    g.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - tw, h);
    ctx.quadraticCurveTo(x - tw * 0.35 + wave, h - fh * 0.55, x + wave, h - fh);
    ctx.quadraticCurveTo(x + tw * 0.35 + wave, h - fh * 0.5, x + tw, h);
    ctx.closePath();
    ctx.fill();
  }

  // Rising fire embers
  for (let i = 0; i < 42; i++) {
    const life = (t * (0.28 + hash01(i + 11) * 0.28) + hash01(i * 3)) % 1;
    const px = hash01(i + 51) * w + Math.sin(t * 2.2 + i) * 28;
    const py = h * (1.02 - life * 1.05);
    const r = (1.5 + hash01(i + 9) * 3.2) * (1 + bassForce * 0.45);
    const a = (1 - life) * (0.45 + m.treble * 0.45);
    ctx.fillStyle = i % 3 === 0 ? `rgba(255, 230, 130, ${a})` : `rgba(255, 90, 20, ${a})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing Tripundra & Third-Eye Aura
  const triW = minDim * (0.16 + bassForce * 0.025);
  const triY = cy - minDim * 0.02;
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(255, 240, 200, ${0.26 + m.mid * 0.35})`;
  ctx.lineWidth = Math.max(2, minDim * 0.0045);
  for (let row = -1; row <= 1; row++) {
    const ry = triY + row * minDim * 0.02;
    ctx.beginPath();
    ctx.moveTo(cx - triW * 0.5, ry);
    ctx.quadraticCurveTo(cx, ry + minDim * 0.008, cx + triW * 0.5, ry);
    ctx.stroke();
  }
  const eyePulse = minDim * (0.014 + bassForce * 0.012);
  const eyeGlow = ctx.createRadialGradient(cx, triY, 0, cx, triY, eyePulse * (3 + glow));
  eyeGlow.addColorStop(0, `rgba(255, 255, 220, ${0.85})`);
  eyeGlow.addColorStop(0.35, `rgba(255, 70, 0, ${0.6 + bassForce * 0.3})`);
  eyeGlow.addColorStop(1, 'rgba(255, 40, 0, 0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath();
  ctx.arc(cx, triY, eyePulse * 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 2. Nataraja Cosmic Tandav
function drawNatarajaTandav(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  beatSpike: number,
  glow: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#050816', '#0A081E', '#190B1A');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Cosmic stardust vortex arms
  const armCount = 4;
  for (let arm = 0; arm < armCount; arm++) {
    const baseAngle = (arm / armCount) * Math.PI * 2 + t * 0.25;
    for (let s = 0; s < 18; s++) {
      const dist = (0.1 + s / 18 * 0.65) * Math.max(w, h) * 0.55;
      const a = baseAngle + s * 0.22;
      const x = cx + Math.cos(a) * dist;
      const y = cy + Math.sin(a) * dist;
      const alpha = (1 - s / 18) * (0.35 + m.treble * 0.4);
      ctx.fillStyle = arm % 2 === 0 ? `rgba(0, 240, 255, ${alpha})` : `rgba(255, 130, 40, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + (1 - s / 18) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Prabhamandala Ring of Fire
  const archR = minDim * (0.31 + bassForce * 0.03);
  ctx.strokeStyle = `rgba(255, 145, 35, ${0.42 + m.bass * 0.4})`;
  ctx.lineWidth = Math.max(2, minDim * 0.005);
  ctx.beginPath();
  ctx.arc(cx, cy, archR, 0, Math.PI * 2);
  ctx.stroke();

  const flames = 24;
  for (let i = 0; i < flames; i++) {
    const a = (i / flames) * Math.PI * 2 + t * 0.12;
    const fx = cx + Math.cos(a) * archR;
    const fy = cy + Math.sin(a) * archR;
    const fLen = minDim * (0.025 + Math.sin(t * 7 + i) * 0.008 + bassForce * 0.025);
    const tipX = cx + Math.cos(a + 0.04) * (archR + fLen);
    const tipY = cy + Math.sin(a + 0.04) * (archR + fLen);
    const grad = ctx.createLinearGradient(fx, fy, tipX, tipY);
    grad.addColorStop(0, `rgba(255, 185, 65, ${0.7 + glow * 0.15})`);
    grad.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2.5, minDim * 0.007);
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
  }

  // Kick-synced ripple shockwave
  const ripplePhase = (t * 0.9 + beatSpike * 0.4) % 1;
  const rippleR = archR * (0.4 + ripplePhase * 1.15);
  ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - ripplePhase) * (0.35 + m.bass * 0.45)})`;
  ctx.lineWidth = 2 + bassForce * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

// 3. Adiyogi & Kailash Dawn
function drawAdiyogiKailash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  _cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#04091A', '#0A1930', '#12102C');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Northern Aurora curtains
  for (let band = 0; band < 3; band++) {
    const baseY = h * (0.18 + band * 0.07);
    const g = ctx.createLinearGradient(0, baseY - h * 0.09, 0, baseY + h * 0.1);
    const col = band % 2 === 0 ? '56, 189, 248' : '168, 85, 247';
    g.addColorStop(0, `rgba(${col}, 0)`);
    g.addColorStop(0.5, `rgba(${col}, ${0.16 + m.mid * 0.18})`);
    g.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, baseY + h * 0.08);
    for (let x = 0; x <= w; x += Math.max(24, w / 28)) {
      const y =
        baseY +
        Math.sin(x * 0.004 + t * (0.45 + band * 0.15) + band) * (h * 0.035 + m.treble * 16);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, baseY + h * 0.12);
    ctx.lineTo(0, baseY + h * 0.12);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing Crescent Moon
  const moonX = w * 0.78;
  const moonY = h * 0.18;
  const moonR = minDim * 0.042;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 3.2);
  moonGlow.addColorStop(0, `rgba(224, 242, 254, ${0.42 + m.treble * 0.25})`);
  moonGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#F0F9FF';
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = transparent ? 'rgba(6, 14, 30, 0.92)' : '#061024';
  ctx.beginPath();
  ctx.arc(moonX - moonR * 0.36, moonY - moonR * 0.18, moonR * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Majestic Himalayan Kailash Mountain Silhouettes
  const baseHorizon = h * 0.86;
  ctx.fillStyle = transparent ? 'rgba(8, 12, 26, 0.55)' : 'rgba(9, 14, 30, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.76);
  ctx.lineTo(w * 0.16, h * 0.64);
  ctx.lineTo(w * 0.3, h * 0.71);
  ctx.lineTo(cx, h * 0.5);
  ctx.lineTo(w * 0.68, h * 0.69);
  ctx.lineTo(w * 0.85, h * 0.61);
  ctx.lineTo(w, h * 0.75);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Snow / Sacred Rim Highlight on Mount Kailash
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(125, 211, 252, ${0.35 + m.treble * 0.35})`;
  ctx.lineWidth = Math.max(1.5, minDim * 0.0025);
  ctx.beginPath();
  ctx.moveTo(w * 0.3, h * 0.71);
  ctx.lineTo(cx, h * 0.5);
  ctx.lineTo(w * 0.68, h * 0.69);
  ctx.stroke();

  // Calm 432Hz Horizon Frequency Waves
  for (let wv = 0; wv < 3; wv++) {
    ctx.strokeStyle =
      wv === 1
        ? `rgba(168, 85, 247, ${0.3 + m.mid * 0.3})`
        : `rgba(56, 189, 248, ${0.35 + bassForce * 0.25})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const y0 = baseHorizon + wv * minDim * 0.022;
    for (let x = 0; x <= w; x += Math.max(12, w / 48)) {
      const y =
        y0 +
        Math.sin(x * 0.015 + t * (1.5 + wv * 0.4) + wv) *
          (minDim * 0.012 + m.bass * minDim * 0.025);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  ctx.restore();
}

// 4. Jyotirlinga Sacred Temple
function drawJyotirlingaTemple(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  glow: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#07060E', '#130D08', '#1C1106');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Radiant vertical Shivling light pillar
  const pillarW = minDim * (0.14 + bassForce * 0.04);
  const pillarGrad = ctx.createLinearGradient(cx - pillarW, 0, cx + pillarW, 0);
  pillarGrad.addColorStop(0, 'rgba(6, 182, 212, 0)');
  pillarGrad.addColorStop(0.35, `rgba(6, 182, 212, ${0.16 + m.mid * 0.16})`);
  pillarGrad.addColorStop(0.5, `rgba(250, 204, 21, ${0.34 + bassForce * 0.22 + glow * 0.08})`);
  pillarGrad.addColorStop(0.65, `rgba(6, 182, 212, ${0.16 + m.mid * 0.16})`);
  pillarGrad.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = pillarGrad;
  ctx.fillRect(cx - pillarW, 0, pillarW * 2, h);

  // Sacred Jyotirlinga core dome & glowing Tripundra
  const lingamR = minDim * (0.068 + bassForce * 0.012);
  ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + m.bass * 0.35})`;
  ctx.lineWidth = Math.max(2, minDim * 0.003);
  ctx.beginPath();
  ctx.ellipse(cx, cy + minDim * 0.01, lingamR * 0.72, lingamR * 1.12, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Sacred bell aura rings
  for (let rIdx = 0; rIdx < 3; rIdx++) {
    const phase = (t * 0.45 + rIdx / 3) % 1;
    const rr = minDim * (0.1 + phase * 0.34);
    ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - phase) * (0.28 + m.mid * 0.32)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Floating temple diyas / golden petals
  for (let i = 0; i < 24; i++) {
    const prog = (t * (0.09 + hash01(i + 7) * 0.08) + hash01(i * 5)) % 1;
    const x = hash01(i + 31) * w + Math.sin(t * 1.6 + i) * 18;
    const y = h * (0.98 - prog * 0.9);
    const sz = 2.5 + hash01(i + 19) * 3.5;
    const a = Math.sin(prog * Math.PI) * (0.55 + m.treble * 0.35);
    ctx.fillStyle = i % 3 === 0 ? `rgba(34, 211, 238, ${a})` : `rgba(251, 191, 36, ${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, sz * 1.2, sz * 0.7, t + i, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// 5. Cosmic Om & Sri Yantra
function drawCosmicOmMandala(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  glow: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#060312', '#100626', '#041222');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Twinkling cosmic background stars
  for (let i = 0; i < 48; i++) {
    const sx = hash01(i + 2) * w;
    const sy = hash01(i + 17) * h;
    const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.5 + i));
    ctx.fillStyle = `rgba(216, 180, 254, ${twinkle * (0.35 + m.treble * 0.45)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Multi-layered sacred geometry mandala
  const maxR = minDim * (0.34 + bassForce * 0.03);
  for (let layer = 0; layer < 3; layer++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * (layer % 2 === 0 ? 0.22 : -0.3) * (1 + m.mid * 0.5));
    const r = maxR * (0.52 + layer * 0.22);
    const sides = 6 + layer * 3;
    ctx.strokeStyle =
      layer === 1
        ? `rgba(0, 240, 255, ${0.32 + m.treble * 0.32})`
        : `rgba(192, 132, 252, ${0.34 + m.mid * 0.35})`;
    ctx.lineWidth = Math.max(1.4, minDim * 0.0022);
    ctx.beginPath();
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const x1 = Math.cos(a) * r;
      const y1 = Math.sin(a) * r;
      const nextA = ((k + 2) / sides) * Math.PI * 2;
      ctx.moveTo(x1, y1);
      ctx.lineTo(Math.cos(nextA) * r, Math.sin(nextA) * r);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Glowing central Sacred Crescent & Bindu pulsing with synth/vocal mid frequencies
  const crestSize = minDim * (0.13 + m.mid * 0.03 + bassForce * 0.02);
  ctx.save();
  ctx.shadowColor = '#C084FC';
  ctx.shadowBlur = 18 * Math.max(0.5, glow);
  ctx.fillStyle = `rgba(245, 232, 255, ${0.7 + m.mid * 0.3})`;
  ctx.beginPath();
  ctx.arc(cx, cy + crestSize * 0.08, crestSize * 0.48, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.arc(cx, cy - crestSize * 0.02, crestSize * 0.41, 0.82 * Math.PI, 0.18 * Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - crestSize * 0.2, crestSize * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

// 6. Trishul & Damru Lightning
function drawTrishulStorm(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  beatSpike: number,
  glow: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#040610', '#0A0920', '#120828');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Dark cosmic storm cloud aura
  for (let c = 0; c < 4; c++) {
    const cloudX = w * (0.15 + c * 0.24) + Math.sin(t * 0.35 + c) * w * 0.04;
    const cloudY = h * (0.18 + (c % 2) * 0.08);
    const cg = ctx.createRadialGradient(cloudX, cloudY, 0, cloudX, cloudY, w * 0.24);
    cg.addColorStop(0, `rgba(139, 92, 246, ${0.14 + m.bass * 0.14})`);
    cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, w, h * 0.55);
  }

  // Electric cyan/violet Vajra lightning strikes on snare/bass transients
  const stormStrength = Math.max(beatSpike * 2.1, m.treble > 0.48 ? m.treble : 0);
  if (stormStrength > 0.18) {
    const boltSeed = Math.floor(t * 7);
    const boltCount = stormStrength > 0.55 ? 2 : 1;
    for (let b = 0; b < boltCount; b++) {
      let bx = w * (0.18 + hash01(boltSeed + b * 13) * 0.64);
      let by = 0;
      ctx.strokeStyle =
        b === 0
          ? `rgba(0, 240, 255, ${Math.min(0.95, stormStrength)})`
          : `rgba(167, 139, 250, ${Math.min(0.85, stormStrength)})`;
      ctx.lineWidth = Math.max(1.8, minDim * 0.0032);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      for (let seg = 1; seg <= 7; seg++) {
        bx += (hash01(boltSeed * 11 + seg + b * 7) - 0.5) * w * 0.11;
        by = (seg / 7) * h * 0.62;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
  }

  // Towering Glowing Trishul Emblem at Center
  const scale = minDim * (0.28 + bassForce * 0.03);
  ctx.strokeStyle = `rgba(0, 240, 255, ${0.58 + m.bass * 0.35})`;
  ctx.lineWidth = Math.max(2.5, minDim * 0.0045);
  ctx.shadowColor = '#8B5CF6';
  ctx.shadowBlur = 14 * Math.max(0.4, glow);
  ctx.beginPath();
  ctx.moveTo(cx, cy - scale * 0.92);
  ctx.lineTo(cx, cy + scale * 0.85);
  ctx.moveTo(cx, cy - scale * 1.02);
  ctx.lineTo(cx - scale * 0.07, cy - scale * 0.78);
  ctx.lineTo(cx, cy - scale * 0.83);
  ctx.lineTo(cx + scale * 0.07, cy - scale * 0.78);
  ctx.closePath();
  for (const dir of [-1, 1]) {
    ctx.moveTo(cx, cy - scale * 0.25);
    ctx.bezierCurveTo(
      cx + dir * scale * 0.38,
      cy - scale * 0.26,
      cx + dir * scale * 0.44,
      cy - scale * 0.58,
      cx + dir * scale * 0.28,
      cy - scale * 0.8
    );
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.restore();
}

// 7. Kundalini Chakra Awakening
function drawKundaliniChakras(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  _cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  glow: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#050414', '#081224', '#160724');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const topY = h * 0.14;
  const botY = h * 0.82;
  const spineH = botY - topY;

  // Sushumna Central Spine + Ida & Pingala Serpentine Waves
  ctx.strokeStyle = `rgba(34, 211, 238, ${0.42 + m.mid * 0.3})`;
  ctx.lineWidth = Math.max(2, minDim * 0.003);
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, botY);
  ctx.stroke();

  const amp = minDim * (0.045 + m.mid * 0.03);
  for (const phaseOffset of [0, Math.PI]) {
    ctx.strokeStyle =
      phaseOffset === 0
        ? `rgba(236, 72, 153, ${0.5 + m.bass * 0.3})`
        : `rgba(34, 211, 238, ${0.5 + m.treble * 0.3})`;
    ctx.lineWidth = Math.max(1.8, minDim * 0.0025);
    ctx.beginPath();
    for (let s = 0; s <= 48; s++) {
      const f = s / 48;
      const y = botY - f * spineH;
      const x = cx + Math.sin(f * Math.PI * 5 - t * 2.4 + phaseOffset) * amp;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 7 Glowing Energy Chakras ascending the spine
  const chakraColors = [
    '#EF4444', // Root
    '#F97316', // Sacral
    '#FACC15', // Solar
    '#22C55E', // Heart
    '#06B6D4', // Throat
    '#6366F1', // Third Eye
    '#E879F9', // Crown
  ];
  for (let c = 0; c < 7; c++) {
    const f = c / 6;
    const y = botY - f * spineH;
    const bandEnergy = c < 2 ? m.bass : c < 5 ? m.mid : m.treble;
    const r = minDim * (0.018 + bandEnergy * 0.016 + bassForce * 0.005);
    const col = chakraColors[c];
    const g = ctx.createRadialGradient(cx, y, 1, cx, y, r * (2.6 + glow * 0.5));
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.32, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, y, r * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// 8. Kashi Ganga Aarti & Stars
function drawKashiGangaAarti(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  _cy: number,
  minDim: number,
  t: number,
  m: AudioMetrics,
  bassForce: number,
  transparent: boolean
) {
  if (!transparent) {
    fillBackdrop(ctx, w, h, '#040514', '#120D2A', '#1B110D');
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Starlit sky & cosmic nebula
  const neb = ctx.createRadialGradient(cx, h * 0.32, 0, cx, h * 0.32, Math.max(w, h) * 0.55);
  neb.addColorStop(0, `rgba(99, 102, 241, ${0.18 + m.mid * 0.14})`);
  neb.addColorStop(0.6, `rgba(245, 158, 11, ${0.08 + bassForce * 0.08})`);
  neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = neb;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 40; i++) {
    const sx = hash01(i + 4) * w;
    const sy = hash01(i + 29) * h * 0.65;
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2 + i));
    ctx.fillStyle = `rgba(255, 245, 220, ${tw * (0.35 + m.treble * 0.45)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Twilight Ganga river reflection water surface
  const waterY = h * 0.72;
  const waterGrad = ctx.createLinearGradient(0, waterY, 0, h);
  waterGrad.addColorStop(0, `rgba(30, 27, 75, ${transparent ? 0.25 : 0.65})`);
  waterGrad.addColorStop(1, `rgba(12, 10, 24, ${transparent ? 0.35 : 0.88})`);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, w, h - waterY);

  // Shimmering water ripples & floating golden aarti lamps
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 16; i++) {
    const lampX = ((hash01(i + 8) + t * (0.015 + hash01(i + 3) * 0.015)) % 1) * w;
    const lampY = waterY + (0.12 + hash01(i + 15) * 0.78) * (h - waterY);
    const flicker = 0.75 + 0.25 * Math.sin(t * 6 + i * 2) + bassForce * 0.2;
    const lg = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, minDim * 0.032 * flicker);
    lg.addColorStop(0, 'rgba(255, 248, 200, 0.9)');
    lg.addColorStop(0.4, 'rgba(245, 158, 11, 0.45)');
    lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lampX, lampY, minDim * 0.035, 0, Math.PI * 2);
    ctx.fill();

    // Vertical golden reflection streak on water
    ctx.fillStyle = `rgba(251, 191, 36, ${0.18 * flicker})`;
    ctx.fillRect(lampX - 4, lampY + 2, 8, Math.min(h - lampY, 26));
  }

  ctx.restore();
}
