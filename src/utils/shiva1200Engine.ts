import {
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaArtworkArchetype,
  ShivaArtworkHalo,
  ShivaArtworkPalette,
} from '../types/studio';
import { drawVectorSacredCrest } from './canvasVectorSymbols';

const ARCHETYPES: ShivaArtworkArchetype[] = [
  { id: 'golden-yogi', name: 'Meditating Golden Silhouette Shiva', style: 'Yogi Silhouette', tags: ['meditation', 'golden', 'silhouette', 'trishul'] },
  { id: 'neelakantha-cyan', name: 'Neelakantha Cyan Vector Mascot Bust', style: 'Vector Mascot', tags: ['neelakantha', 'cyan', 'vector', 'rudraksha'] },
  { id: 'chandrashekhar-moon', name: 'Chandrashekhar Moon & Lotus Bust', style: 'Celestial Moon', tags: ['chandrashekhar', 'moon', 'lotus', 'fullmoon'] },
  { id: 'raudra-neon', name: 'Rudra Neon Third-Eye & Trishul', style: 'Neon Agni', tags: ['raudra', 'neon', 'thirdeye', 'trishul'] },
  { id: 'nataraja-tandav', name: 'Nataraja Cosmic Tandav', style: 'Tandav Ring', tags: ['nataraja', 'tandav', 'fire', 'cosmic'] },
  { id: 'adiyogi-kailash', name: 'Adiyogi & Mount Kailash', style: 'Himalayan Peak', tags: ['adiyogi', 'kailash', 'himalaya', 'snow'] },
  { id: 'jyotirlinga-sanctum', name: 'Radiant Jyotirlinga Sanctum', style: 'Pillar of Light', tags: ['jyotirlinga', 'light', 'pillar', 'sanctum'] },
  { id: 'vajra-damru', name: 'Vajra Trishul & Damru', style: 'Sacred Weapons', tags: ['vajra', 'trishul', 'damru', 'storm'] },
  { id: 'pranava-om', name: 'Pranava Om (ॐ) Sri Yantra Mandala', style: 'Sacred Geometry', tags: ['om', 'sriyantra', 'mandala', 'sacred'] },
  { id: 'kalabhairava-fury', name: 'Kalabhairava Cosmic Fury', style: 'Bhairava Raudra', tags: ['kalabhairava', 'fury', 'skulls', 'dark'] },
  { id: 'ardhanarishvara-dual', name: 'Ardhanarishvara Dual Energy', style: 'Shiva Shakti', tags: ['ardhanarishvara', 'shakti', 'balance', 'half'] },
  { id: 'tripundra-bhasma', name: 'Tripundra Bhasma & Trinetra', style: 'Sacred Ash', tags: ['tripundra', 'bhasma', 'trinetra', 'ash'] },
  { id: 'rudraksha-king', name: 'King of Yogis Rudraksha Aura', style: 'Rudraksha Mala', tags: ['rudraksha', 'king', 'mala', 'beads'] },
  { id: 'gangadharesha-flow', name: 'Gangadharesha Flowing Ganga', style: 'River Ganga', tags: ['ganga', 'flow', 'water', 'hair'] },
  { id: 'someshwara-glow', name: 'Someshwara Lunar Glow', style: 'Moonlit Peak', tags: ['someshwara', 'lunar', 'glow', 'night'] },
  { id: 'mrityunjaya-immortal', name: 'Mahamrityunjaya Immortal Light', style: 'Death Conqueror', tags: ['mrityunjaya', 'immortal', 'light', 'shiva'] },
  { id: 'tripurantaka-bow', name: 'Tripurantaka Cosmic Bow', style: 'Archer Shiva', tags: ['tripurantaka', 'bow', 'arrow', 'space'] },
  { id: 'dakshinamurthy-guru', name: 'Dakshinamurthy Cosmic Guru', style: 'Guru Murthy', tags: ['dakshinamurthy', 'guru', 'wisdom', 'banyan'] },
  { id: 'pashupati-lord', name: 'Pashupati Lord of Beasts', style: 'Wildlife Guardian', tags: ['pashupati', 'beasts', 'forest', 'nature'] },
  { id: 'bhairava-dog', name: 'Bhairava & Divine Swana', style: 'Bhairava Guardian', tags: ['bhairava', 'guardian', 'dog', 'night'] },
  { id: 'mahakal-inferno', name: 'Mahakal Raudra Agni Inferno', style: 'Firestorm', tags: ['mahakal', 'inferno', 'agni', 'fire'] },
  { id: 'kailash-aurora', name: 'Kailash Northern Aurora Sky', style: 'Aurora Kailash', tags: ['aurora', 'kailash', 'night', 'stars'] },
  { id: 'trishul-lightning', name: 'Trishul Vajra Lightning Strike', style: 'Lightning Storm', tags: ['lightning', 'trishul', 'vajra', 'storm'] },
  { id: 'omkara-resonance', name: 'Omkara 432Hz Sonic Vibration', style: 'Sonic Waves', tags: ['omkara', 'resonance', 'waves', 'sound'] },
  { id: 'cosmic-shivshakti', name: 'Cosmic Shivshakti Eternal Union', style: 'Eternal Union', tags: ['shivshakti', 'union', 'cosmic', 'eternal'] },
];

const HALOS: ShivaArtworkHalo[] = [
  { id: 'full-moon', name: 'Full Moon Disc', kind: 'disc' },
  { id: 'sunburst-36', name: '36-Ray Golden Sunburst', kind: 'rays' },
  { id: 'prabhamandala', name: 'Prabhamandala Ring of Fire', kind: 'ring' },
  { id: 'lotus-12', name: '12-Petal Lotus Mandala', kind: 'lotus' },
  { id: 'sri-yantra', name: 'Interlocking Sri Yantra Triangles', kind: 'yantra' },
  { id: 'rudraksha-108', name: '108 Rudraksha Bead Circle', kind: 'beads' },
  { id: 'sonic-ripples', name: '432Hz Sonic Frequency Ripples', kind: 'ripples' },
  { id: 'twin-crescent', name: 'Twin Crescent Aura', kind: 'crescent' },
  { id: 'vajra-lightning', name: 'Vajra Lightning Crown', kind: 'lightning' },
  { id: 'kailash-horizon', name: 'Himalayan Kailash Horizon', kind: 'mountain' },
  { id: 'nakshatra-stars', name: 'Nakshatra Star Ring', kind: 'stars' },
  { id: 'pitch-spotlight', name: 'Pitch-Black Spotlight', kind: 'spotlight' },
];

const PALETTES: ShivaArtworkPalette[] = [
  { id: 'imperial-gold', name: 'Imperial Gold & Pitch Black', bgInner: '#120B04', bgOuter: '#05060B', primary: '#FFD700', secondary: '#FFA500', accent: '#FFFDF5', skin: '#141722', glow: '#FFB800' },
  { id: 'neelakantha-cyan', name: 'Neelakantha Cyan & Midnight', bgInner: '#041424', bgOuter: '#04060C', primary: '#00F0FF', secondary: '#38BDF8', accent: '#E0F2FE', skin: '#0C1629', glow: '#22D3EE' },
  { id: 'rudra-agni', name: 'Rudra Agni Crimson & Obsidian', bgInner: '#1F0604', bgOuter: '#05060B', primary: '#FF5500', secondary: '#E11D48', accent: '#FEF08A', skin: '#180B09', glow: '#FF7B29' },
  { id: 'cosmic-violet', name: 'Cosmic Violet & Astral Gold', bgInner: '#17072B', bgOuter: '#05060C', primary: '#C084FC', secondary: '#EC4899', accent: '#FDF4FF', skin: '#1B1642', glow: '#D8B4FE' },
];

// Signature Halo & Palette pair per archetype so switching archetypes always produces an iconic distinct look
const ARCHETYPE_SIGNATURE: Record<string, { haloId: string; paletteId: string }> = {
  'golden-yogi': { haloId: 'full-moon', paletteId: 'imperial-gold' },
  'neelakantha-cyan': { haloId: 'sonic-ripples', paletteId: 'neelakantha-cyan' },
  'chandrashekhar-moon': { haloId: 'lotus-12', paletteId: 'neelakantha-cyan' },
  'raudra-neon': { haloId: 'vajra-lightning', paletteId: 'rudra-agni' },
  'nataraja-tandav': { haloId: 'prabhamandala', paletteId: 'rudra-agni' },
  'adiyogi-kailash': { haloId: 'kailash-horizon', paletteId: 'neelakantha-cyan' },
  'jyotirlinga-sanctum': { haloId: 'sunburst-36', paletteId: 'imperial-gold' },
  'vajra-damru': { haloId: 'vajra-lightning', paletteId: 'imperial-gold' },
  'pranava-om': { haloId: 'sri-yantra', paletteId: 'imperial-gold' },
  'kalabhairava-fury': { haloId: 'prabhamandala', paletteId: 'rudra-agni' },
  'ardhanarishvara-dual': { haloId: 'twin-crescent', paletteId: 'cosmic-violet' },
  'tripundra-bhasma': { haloId: 'pitch-spotlight', paletteId: 'rudra-agni' },
  'rudraksha-king': { haloId: 'rudraksha-108', paletteId: 'imperial-gold' },
  'gangadharesha-flow': { haloId: 'sonic-ripples', paletteId: 'neelakantha-cyan' },
  'someshwara-glow': { haloId: 'full-moon', paletteId: 'neelakantha-cyan' },
  'mrityunjaya-immortal': { haloId: 'lotus-12', paletteId: 'imperial-gold' },
  'tripurantaka-bow': { haloId: 'sunburst-36', paletteId: 'rudra-agni' },
  'dakshinamurthy-guru': { haloId: 'rudraksha-108', paletteId: 'imperial-gold' },
  'pashupati-lord': { haloId: 'kailash-horizon', paletteId: 'cosmic-violet' },
  'bhairava-dog': { haloId: 'nakshatra-stars', paletteId: 'rudra-agni' },
  'mahakal-inferno': { haloId: 'prabhamandala', paletteId: 'rudra-agni' },
  'kailash-aurora': { haloId: 'kailash-horizon', paletteId: 'neelakantha-cyan' },
  'trishul-lightning': { haloId: 'vajra-lightning', paletteId: 'neelakantha-cyan' },
  'omkara-resonance': { haloId: 'sonic-ripples', paletteId: 'cosmic-violet' },
  'cosmic-shivshakti': { haloId: 'nakshatra-stars', paletteId: 'cosmic-violet' },
};

function generateFullCatalog(): ShivaArtworkItem[] {
  const catalog: ShivaArtworkItem[] = [];
  let index = 0;
  for (let a = 0; a < ARCHETYPES.length; a++) {
    for (let h = 0; h < HALOS.length; h++) {
      for (let p = 0; p < PALETTES.length; p++) {
        index += 1;
        const arch = ARCHETYPES[a];
        const halo = HALOS[h];
        const pal = PALETTES[p];
        const code = `#${String(index).padStart(4, '0')}`;
        catalog.push({
          index,
          code,
          id: `${arch.id}__${halo.id}__${pal.id}`,
          title: `${arch.name}`,
          subtitle: `${halo.name} · ${pal.name}`,
          archetype: arch,
          halo,
          palette: pal,
        });
      }
    }
  }
  return catalog;
}

export const SHIVA_1200_CATALOG = generateFullCatalog();

export function getSignatureArtworkForArchetype(archetypeId: string): ShivaArtworkItem {
  const sig = ARCHETYPE_SIGNATURE[archetypeId];
  if (sig) {
    const exact = SHIVA_1200_CATALOG.find(
      (item) =>
        item.archetype.id === archetypeId &&
        item.halo.id === sig.haloId &&
        item.palette.id === sig.paletteId
    );
    if (exact) return exact;
  }
  return (
    SHIVA_1200_CATALOG.find((item) => item.archetype.id === archetypeId) || SHIVA_1200_CATALOG[0]
  );
}

export const SHIVA_1200_ENGINE: ShivaArtworkStudioEngine = {
  version: '3.0.0',
  totalArtworks: SHIVA_1200_CATALOG.length,
  catalog: SHIVA_1200_CATALOG,
  archetypes: ARCHETYPES,
  halos: HALOS,
  palettes: PALETTES,
  getArtworkByIndex(i: number): ShivaArtworkItem {
    const idx = Math.max(0, Math.min(SHIVA_1200_CATALOG.length - 1, i));
    return SHIVA_1200_CATALOG[idx];
  },
  pickUniqueArtworkForSong(topic: string, style: string, usedIds: string[]): ShivaArtworkItem {
    const unused = SHIVA_1200_CATALOG.filter((item) => !usedIds.includes(item.id));
    const pool = unused.length > 0 ? unused : SHIVA_1200_CATALOG;
    const cleanTopic = (topic || '').toLowerCase();
    const matched = pool.filter(
      (item) =>
        item.archetype.tags.some((tag) => cleanTopic.includes(tag)) ||
        item.archetype.style.toLowerCase().includes(style.toLowerCase())
    );
    const targetPool = matched.length > 0 ? matched : pool;
    let seed = 0;
    for (let i = 0; i < cleanTopic.length; i++) {
      seed = (seed * 31 + cleanTopic.charCodeAt(i)) % 999999;
    }
    return targetPool[Math.abs(seed) % targetPool.length];
  },
  renderArtworkToCanvas(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    artworkOrIndex: ShivaArtworkItem | number,
    audioData: { bass: number; mid?: number; treble?: number },
    time: number
  ): void {
    const artwork =
      typeof artworkOrIndex === 'number'
        ? SHIVA_1200_ENGINE.getArtworkByIndex(artworkOrIndex)
        : artworkOrIndex || SHIVA_1200_CATALOG[0];

    const cx = width * 0.5;
    const cy = height * 0.41;
    const minDim = Math.min(width, height);
    const bass = Math.max(0, Math.min(1, audioData.bass || 0));
    const mid = Math.max(0, Math.min(1, audioData.mid || 0));
    const bassPulse = 1 + bass * 0.08;

    ctx.save();

    // 1. Signature Cosmic Background Gradient
    const bg = ctx.createRadialGradient(
      cx,
      cy,
      minDim * 0.05,
      cx,
      cy,
      Math.max(width, height) * 0.78
    );
    bg.addColorStop(0, artwork.palette.bgInner);
    bg.addColorStop(0.55, artwork.palette.bgInner);
    bg.addColorStop(1, artwork.palette.bgOuter);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 2. Distinct Sacred Halo (all 12 halo.kind geometries) + Central Figure
    renderArtworkForegroundToCanvas(ctx, width, height, artwork, audioData, time);

    ctx.restore();
  },
};

export function renderArtworkForegroundToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  artworkOrIndex: ShivaArtworkItem | number,
  audioData: { bass: number; mid?: number; treble?: number },
  time: number
): void {
  const artwork =
    typeof artworkOrIndex === 'number'
      ? SHIVA_1200_ENGINE.getArtworkByIndex(artworkOrIndex)
      : artworkOrIndex || SHIVA_1200_CATALOG[0];

  const cx = width * 0.5;
  const cy = height * 0.41;
  const minDim = Math.min(width, height);
  const bass = Math.max(0, Math.min(1, audioData.bass || 0));
  const mid = Math.max(0, Math.min(1, audioData.mid || 0));
  const bassPulse = 1 + bass * 0.08;

  // Distinct Sacred Halo (all 12 halo.kind geometries)
  const haloRadius = minDim * 0.275 * bassPulse;
  drawDistinctSacredHalo(ctx, cx, cy, haloRadius, minDim, artwork, bass, mid, time);

  // Distinct Central Shiva Archetype Figure & Iconography (all 25 archetypes)
  const s = minDim * 0.175 * bassPulse;
  drawDistinctArchetypeFigure(ctx, cx, cy, s, width, height, minDim, artwork, bass, mid, time);

  // Subtle Artwork Code / Title Tag (top-right subtle badge above main typography)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = `600 ${Math.max(11, Math.round(minDim * 0.017))}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(`${artwork.code} · ${artwork.archetype.name}`, width - 20, 16);
  ctx.restore();
}

function drawDistinctSacredHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  haloRadius: number,
  minDim: number,
  artwork: ShivaArtworkItem,
  bass: number,
  mid: number,
  time: number
): void {
  const { primary, secondary, accent } = artwork.palette;
  const kind = artwork.halo.kind;

  ctx.save();
  ctx.translate(cx, cy);

  // Base Radial Divine Aura
  const haloGrad = ctx.createRadialGradient(0, 0, haloRadius * 0.15, 0, 0, haloRadius * 1.55);
  haloGrad.addColorStop(0, hexToRgba(primary, 0.42 + bass * 0.28));
  haloGrad.addColorStop(0.55, hexToRgba(secondary, 0.16));
  haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(0, 0, haloRadius * 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = primary;
  ctx.lineWidth = Math.max(2, minDim * 0.0032);
  ctx.shadowColor = primary;
  ctx.shadowBlur = 12 + bass * 12;

  switch (kind) {
    case 'disc': {
      // Full Moon Disc: luminous silver-gold celestial sphere + delicate inner orbital ring
      const moonGrad = ctx.createRadialGradient(-haloRadius * 0.2, -haloRadius * 0.2, haloRadius * 0.05, 0, 0, haloRadius * 0.92);
      moonGrad.addColorStop(0, hexToRgba(accent, 0.34 + bass * 0.15));
      moonGrad.addColorStop(0.65, hexToRgba(primary, 0.16));
      moonGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.92, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(accent, 0.55);
      ctx.lineWidth = Math.max(1.5, minDim * 0.002);
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 1.06, time * 0.15, time * 0.15 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }

    case 'rays': {
      // 36-Ray Golden Sunburst
      ctx.save();
      ctx.rotate(time * 0.25);
      const rays = 36;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        const inner = i % 2 === 0 ? haloRadius * 0.52 : haloRadius * 0.68;
        const outer = i % 2 === 0 ? haloRadius * (1.28 + bass * 0.18) : haloRadius * 1.04;
        ctx.strokeStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'ring': {
      // Prabhamandala Ring of Fire (blazing ring with outer flame tongues)
      ctx.save();
      ctx.rotate(time * 0.35);
      ctx.lineWidth = Math.max(3, minDim * 0.005);
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.95, 0, Math.PI * 2);
      ctx.stroke();

      const flames = 24;
      for (let i = 0; i < flames; i++) {
        const a = (i / flames) * Math.PI * 2;
        const flicker = 1 + 0.18 * Math.sin(time * 8 + i * 1.7) + bass * 0.22;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = i % 2 === 0 ? hexToRgba(primary, 0.72) : hexToRgba(secondary, 0.72);
        ctx.beginPath();
        ctx.moveTo(-haloRadius * 0.06, -haloRadius * 0.95);
        ctx.quadraticCurveTo(0, -haloRadius * (1.28 * flicker), haloRadius * 0.06, -haloRadius * 0.95);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'lotus': {
      // 12-Petal Sacred Lotus Mandala
      ctx.save();
      ctx.rotate(-time * 0.18);
      const petals = 12;
      ctx.fillStyle = hexToRgba(secondary, 0.22);
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -haloRadius * 0.42);
        ctx.quadraticCurveTo(haloRadius * 0.22, -haloRadius * 0.85, 0, -haloRadius * 1.24);
        ctx.quadraticCurveTo(-haloRadius * 0.22, -haloRadius * 0.85, 0, -haloRadius * 0.42);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'yantra': {
      // Interlocking Sri Yantra Triangles
      ctx.save();
      ctx.rotate(time * 0.14);
      const scales = [1.12, 0.88, 0.65];
      scales.forEach((sc, idx) => {
        const r = haloRadius * sc;
        ctx.strokeStyle = idx % 2 === 0 ? primary : secondary;
        // Upward triangle
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const ang = -Math.PI / 2 + (k * Math.PI * 2) / 3;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();

        // Downward triangle
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const ang = Math.PI / 2 + (k * Math.PI * 2) / 3;
          const x = Math.cos(ang) * r;
          const y = Math.sin(ang) * r;
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'beads': {
      // 108 Rudraksha Bead Circle (represented cleanly by glowing beads around dual rings)
      ctx.save();
      ctx.rotate(time * 0.12);
      const beadCount = 36;
      const r = haloRadius * 0.98;
      ctx.strokeStyle = hexToRgba(secondary, 0.45);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < beadCount; i++) {
        const a = (i / beadCount) * Math.PI * 2;
        const bx = Math.cos(a) * r;
        const by = Math.sin(a) * r;
        ctx.fillStyle = i % 3 === 0 ? accent : primary;
        ctx.beginPath();
        ctx.arc(bx, by, minDim * 0.011, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3B180A';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'ripples': {
      // 432Hz Sonic Frequency Ripples
      const rings = 5;
      for (let i = 0; i < rings; i++) {
        const phase = ((time * 0.5 + i / rings) % 1);
        const rr = haloRadius * (0.45 + phase * 0.95);
        ctx.strokeStyle = hexToRgba(i % 2 === 0 ? primary : secondary, (1 - phase) * 0.85);
        ctx.lineWidth = Math.max(1.5, minDim * 0.003 * (1 - phase * 0.5));
        ctx.beginPath();
        const segs = 72;
        for (let sIdx = 0; sIdx <= segs; sIdx++) {
          const ang = (sIdx / segs) * Math.PI * 2;
          const wave = Math.sin(ang * 8 + time * 4) * minDim * 0.008 * (0.4 + mid + bass);
          const px = Math.cos(ang) * (rr + wave);
          const py = Math.sin(ang) * (rr + wave);
          if (sIdx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }

    case 'crescent': {
      // Twin Crescent Aura
      ctx.save();
      ctx.strokeStyle = primary;
      ctx.fillStyle = hexToRgba(primary, 0.25);
      // Left crescent
      ctx.beginPath();
      ctx.arc(-haloRadius * 0.25, 0, haloRadius * 0.9, 0.55 * Math.PI, 1.45 * Math.PI);
      ctx.arc(-haloRadius * 0.05, 0, haloRadius * 0.78, 1.42 * Math.PI, 0.58 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right crescent
      ctx.fillStyle = hexToRgba(secondary, 0.25);
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.arc(haloRadius * 0.25, 0, haloRadius * 0.9, -0.45 * Math.PI, 0.45 * Math.PI);
      ctx.arc(haloRadius * 0.05, 0, haloRadius * 0.78, 0.42 * Math.PI, -0.42 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'lightning': {
      // Vajra Lightning Crown
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.85, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(primary, 0.55);
      ctx.stroke();

      const bolts = 10;
      for (let i = 0; i < bolts; i++) {
        const a = (i / bolts) * Math.PI * 2 + Math.floor(time * 4) * 0.25;
        ctx.save();
        ctx.rotate(a);
        ctx.strokeStyle = i % 2 === 0 ? accent : primary;
        ctx.lineWidth = Math.max(2, minDim * 0.003);
        ctx.beginPath();
        ctx.moveTo(0, -haloRadius * 0.72);
        ctx.lineTo(-haloRadius * 0.08, -haloRadius * 0.95);
        ctx.lineTo(haloRadius * 0.07, -haloRadius * 1.12);
        ctx.lineTo(-haloRadius * 0.04, -haloRadius * (1.34 + bass * 0.15));
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      break;
    }

    case 'mountain': {
      // Himalayan Kailash Horizon behind Shiva
      ctx.save();
      ctx.fillStyle = hexToRgba(secondary, 0.16);
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-haloRadius * 1.45, haloRadius * 0.65);
      ctx.lineTo(-haloRadius * 0.85, -haloRadius * 0.25);
      ctx.lineTo(-haloRadius * 0.45, haloRadius * 0.15);
      ctx.lineTo(0, -haloRadius * 1.12); // Central Kailash Peak
      ctx.lineTo(haloRadius * 0.48, haloRadius * 0.12);
      ctx.lineTo(haloRadius * 0.92, -haloRadius * 0.32);
      ctx.lineTo(haloRadius * 1.45, haloRadius * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Snow ridge highlights
      ctx.strokeStyle = hexToRgba(accent, 0.75);
      ctx.beginPath();
      ctx.moveTo(-haloRadius * 0.18, -haloRadius * 0.65);
      ctx.lineTo(0, -haloRadius * 1.12);
      ctx.lineTo(haloRadius * 0.2, -haloRadius * 0.6);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'stars': {
      // Nakshatra Star Ring (27 constellations / diamond stars)
      ctx.save();
      ctx.rotate(time * 0.12);
      const stars = 27;
      for (let i = 0; i < stars; i++) {
        const a = (i / stars) * Math.PI * 2;
        const r = i % 2 === 0 ? haloRadius * 1.08 : haloRadius * 0.88;
        const sx = Math.cos(a) * r;
        const sy = Math.sin(a) * r;
        const sz = i % 3 === 0 ? minDim * 0.014 : minDim * 0.008;
        ctx.fillStyle = i % 2 === 0 ? accent : primary;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz);
        ctx.lineTo(sx + sz * 0.4, sy);
        ctx.lineTo(sx, sy + sz);
        ctx.lineTo(sx - sz * 0.4, sy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = hexToRgba(secondary, 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.98, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'spotlight':
    default: {
      // Pitch-Black Spotlight beam + subtle double rim
      const spot = ctx.createRadialGradient(0, -haloRadius * 0.2, haloRadius * 0.05, 0, 0, haloRadius * 1.2);
      spot.addColorStop(0, hexToRgba(accent, 0.32));
      spot.addColorStop(0.5, hexToRgba(primary, 0.16));
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hexToRgba(primary, 0.72);
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawDistinctArchetypeFigure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  width: number,
  height: number,
  minDim: number,
  artwork: ShivaArtworkItem,
  bass: number,
  mid: number,
  time: number
): void {
  const id = artwork.archetype.id;
  const { primary, secondary, accent, skin } = artwork.palette;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Helper to draw base meditating Shiva torso/head
  const drawMeditatingBody = (scale = 1, outline = primary, fill = skin) => {
    ctx.save();
    ctx.scale(scale, scale);
    ctx.fillStyle = fill;
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(3, s * 0.085);
    ctx.shadowColor = outline;
    ctx.shadowBlur = 14 + bass * 10;

    // Jatta topknot bun
    ctx.beginPath();
    ctx.arc(0, -s * 0.76, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.50, s * 0.21, s * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Neck & Broad Shoulders + Cross-legged Lotus Posture
    ctx.beginPath();
    ctx.moveTo(-s * 0.11, -s * 0.28);
    ctx.quadraticCurveTo(-s * 0.45, -s * 0.22, -s * 0.62, s * 0.26);
    ctx.quadraticCurveTo(-s * 0.85, s * 0.65, -s * 0.92, s * 0.92);
    ctx.lineTo(s * 0.92, s * 0.92);
    ctx.quadraticCurveTo(s * 0.85, s * 0.65, s * 0.62, s * 0.26);
    ctx.quadraticCurveTo(s * 0.45, -s * 0.22, s * 0.11, -s * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  // Helper to draw iconic Trishul
  const drawTrishul = (tx: number, ty: number, scale = 1, color = accent) => {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(scale, scale);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = Math.max(2.5, s * 0.065);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.42);
    ctx.lineTo(0, s * 0.75);
    ctx.moveTo(-s * 0.38, -s * 1.02);
    ctx.quadraticCurveTo(-s * 0.42, -s * 0.68, 0, -s * 0.72);
    ctx.quadraticCurveTo(s * 0.42, -s * 0.68, s * 0.38, -s * 1.02);
    ctx.stroke();
    ctx.restore();
  };

  // Helper to draw Crescent Moon + Tripundra + Third Eye
  const drawSacredFaceMarks = (scale = 1, blazeEye = false) => {
    ctx.save();
    ctx.scale(scale, scale);

    // Crescent Moon on Jatta
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(s * 0.16, -s * 0.80, s * 0.16, 0.4 * Math.PI, 1.8 * Math.PI);
    ctx.arc(s * 0.24, -s * 0.80, s * 0.13, 1.7 * Math.PI, 0.5 * Math.PI, true);
    ctx.closePath();
    ctx.fill();

    // Tripundra Tilak (3 glowing white Bhasma bars)
    ctx.fillStyle = '#FFFFFF';
    for (const yOff of [-s * 0.62, -s * 0.55, -s * 0.48]) {
      ctx.fillRect(-s * 0.13, yOff, s * 0.26, s * 0.032);
    }

    // Glowing Third Eye (Trinetra)
    ctx.fillStyle = blazeEye ? '#FF3B00' : primary;
    ctx.shadowColor = blazeEye ? '#FF5500' : primary;
    ctx.shadowBlur = blazeEye ? 22 : 12;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.55, s * 0.048, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.025, 0, Math.PI * 2);
    ctx.fill();

    if (blazeEye) {
      // Radiating fiery Third-Eye beam flare
      ctx.strokeStyle = hexToRgba('#FDE047', 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.55);
      ctx.lineTo(s * 0.45, -s * 0.55);
      ctx.moveTo(0, -s * 0.88);
      ctx.lineTo(0, -s * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  };

  switch (id) {
    case 'nataraja-tandav': {
      // Nataraja Dancing Shiva inside Cosmic Fire Ring
      ctx.strokeStyle = secondary;
      ctx.lineWidth = Math.max(3, s * 0.07);
      ctx.shadowColor = primary;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, -s * 0.1, s * 1.12, 0, Math.PI * 2);
      ctx.stroke();

      // Lotus pedestal base
      ctx.fillStyle = hexToRgba(primary, 0.35);
      ctx.beginPath();
      ctx.ellipse(0, s * 0.96, s * 0.65, s * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dynamic Dancing Silhouette
      ctx.fillStyle = skin;
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(3, s * 0.07);
      // Head & flowing jatta locks flaring left/right
      ctx.beginPath();
      ctx.arc(0, -s * 0.66, s * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * s * 0.14, -s * 0.68);
        ctx.quadraticCurveTo(dir * s * 0.45, -s * 0.78, dir * s * 0.72, -s * 0.62);
        ctx.stroke();
      }
      // Curved dancing torso
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.48);
      ctx.quadraticCurveTo(s * 0.18, -s * 0.1, 0, s * 0.28);
      ctx.quadraticCurveTo(-s * 0.16, -s * 0.1, 0, -s * 0.48);
      ctx.fill();
      ctx.stroke();
      // Four arms (Damru + Agni + Abhaya + Gajahasta)
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, -s * 0.32);
      ctx.lineTo(-s * 0.68, -s * 0.56); // Upper left (Agni)
      ctx.moveTo(s * 0.12, -s * 0.32);
      ctx.lineTo(s * 0.68, -s * 0.56); // Upper right (Damru)
      ctx.moveTo(-s * 0.1, -s * 0.22);
      ctx.quadraticCurveTo(s * 0.15, -s * 0.05, s * 0.48, s * 0.12); // Crossed arm
      ctx.moveTo(s * 0.1, -s * 0.22);
      ctx.lineTo(s * 0.46, -s * 0.18);
      ctx.stroke();
      // Damru & Fire flame emblems on upper hands
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-s * 0.72, -s * 0.60, s * 0.09, 0, Math.PI * 2); // Flame orb
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.62, -s * 0.64);
      ctx.lineTo(s * 0.78, -s * 0.50);
      ctx.lineTo(s * 0.62, -s * 0.50);
      ctx.lineTo(s * 0.78, -s * 0.64);
      ctx.closePath();
      ctx.fill();

      // Standing bent right leg + raised left leg across
      ctx.beginPath();
      ctx.moveTo(0, s * 0.26);
      ctx.lineTo(s * 0.18, s * 0.56);
      ctx.lineTo(s * 0.02, s * 0.88);
      ctx.moveTo(0, s * 0.26);
      ctx.quadraticCurveTo(-s * 0.22, s * 0.44, -s * 0.52, s * 0.22);
      ctx.stroke();
      drawSacredFaceMarks(0.82, false);
      break;
    }

    case 'tripurantaka-bow': {
      // Tripurantaka Warrior Shiva with Cosmic Pinaka Bow & Blazing Arrow
      drawTrishul(-s * 0.45, 0, 0.85, secondary);
      drawMeditatingBody(0.95);
      // Giant Golden Pinaka Bow arching on left-front
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 16;
      ctx.lineWidth = Math.max(4, s * 0.08);
      ctx.beginPath();
      ctx.arc(-s * 0.15, -s * 0.1, s * 1.15, -0.45 * Math.PI, 0.45 * Math.PI);
      ctx.stroke();
      // Bowstring
      ctx.strokeStyle = hexToRgba(accent, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(-0.45 * Math.PI) * s * 1.15 - s * 0.15, Math.sin(-0.45 * Math.PI) * s * 1.15 - s * 0.1);
      ctx.lineTo(-s * 0.45, -s * 0.1);
      ctx.lineTo(Math.cos(0.45 * Math.PI) * s * 1.15 - s * 0.15, Math.sin(0.45 * Math.PI) * s * 1.15 - s * 0.1);
      ctx.stroke();
      // Cosmic Pashupata Arrow aimed right-upward
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(3.5, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.1);
      ctx.lineTo(s * 1.25, -s * 0.35);
      ctx.lineTo(s * 1.08, -s * 0.45);
      ctx.moveTo(s * 1.25, -s * 0.35);
      ctx.lineTo(s * 1.12, -s * 0.22);
      ctx.stroke();
      // Three floating Tripura cities (orbs) shattered
      for (const [ox, oy] of [[s * 1.15, -s * 0.85], [s * 1.35, -s * 0.58], [s * 1.22, -s * 0.15]]) {
        ctx.fillStyle = hexToRgba(secondary, 0.6);
        ctx.beginPath();
        ctx.arc(ox, oy, s * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      drawSacredFaceMarks(0.95, true);
      break;
    }

    case 'gangadharesha-flow': {
      // Gangadharesha with flowing river Ganga waves cascading from topknot
      drawMeditatingBody(0.95);
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.shadowColor = '#00F0FF';
      ctx.shadowBlur = 14;
      ctx.lineWidth = Math.max(3, s * 0.06);
      // Cascading Ganga stream from Jatta topknot down right/left
      for (let stream = 0; stream < 3; stream++) {
        const offset = (stream - 1) * s * 0.08;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.88);
        ctx.bezierCurveTo(
          s * 0.55 + offset,
          -s * 1.15,
          s * 0.85 + offset,
          -s * 0.15,
          s * 0.95 + offset,
          s * 0.82
        );
        ctx.stroke();
      }
      // Flowing river ripples across base
      for (let r = 0; r < 3; r++) {
        const ry = s * (0.76 + r * 0.12);
        ctx.beginPath();
        for (let x = -s * 1.35; x <= s * 1.35; x += s * 0.15) {
          const y = ry + Math.sin(x * 0.04 + time * 4 + r) * s * 0.05;
          if (x === -s * 1.35) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      drawSacredFaceMarks(0.95, false);
      break;
    }

    case 'someshwara-glow':
    case 'chandrashekhar-moon': {
      // Luminous Full Moon Disc + Blooming Lotus Throne + Large Crescent Moon
      ctx.save();
      // Giant luminous crescent & full moon halo behind head
      ctx.fillStyle = hexToRgba(accent, 0.28);
      ctx.shadowColor = accent;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(0, -s * 0.52, s * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Lotus petals throne below knees
      ctx.fillStyle = hexToRgba(secondary, 0.35);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      for (let p = -3; p <= 3; p++) {
        ctx.save();
        ctx.translate(p * s * 0.22, s * 0.95);
        ctx.rotate(p * 0.18);
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.12, s * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      drawMeditatingBody(0.95);
      // Extra giant glowing crescent moon crowning the head
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(-s * 0.32, -s * 0.95, s * 0.32, 0.25 * Math.PI, 1.65 * Math.PI);
      ctx.arc(-s * 0.12, -s * 0.95, s * 0.26, 1.55 * Math.PI, 0.35 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawSacredFaceMarks(0.95, false);
      break;
    }

    case 'jyotirlinga-sanctum': {
      // Radiant Jyotirlinga Sanctum (Shiva Lingam + Yoni Peetham + Cosmic Light Pillar)
      ctx.save();
      // Vertical pillar of divine light shooting upward
      const pillarGrad = ctx.createLinearGradient(-s * 0.28, 0, s * 0.28, 0);
      pillarGrad.addColorStop(0, 'rgba(0,0,0,0)');
      pillarGrad.addColorStop(0.5, hexToRgba(accent, 0.55 + bass * 0.25));
      pillarGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pillarGrad;
      ctx.fillRect(-s * 0.32, -height * 0.5, s * 0.64, height);

      // Yoni Peetham Base
      ctx.fillStyle = skin;
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(3, s * 0.08);
      ctx.shadowColor = primary;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(-s * 0.95, s * 0.65);
      ctx.lineTo(s * 0.95, s * 0.65);
      ctx.lineTo(s * 0.72, s * 0.95);
      ctx.lineTo(-s * 0.72, s * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sacred Shiva Lingam Dome
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.65);
      ctx.lineTo(-s * 0.34, -s * 0.35);
      ctx.arc(0, -s * 0.35, s * 0.34, Math.PI, 0);
      ctx.lineTo(s * 0.34, s * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing Tripundra across the Lingam
      ctx.fillStyle = '#FFFFFF';
      for (const yOff of [-s * 0.22, -s * 0.12, -s * 0.02]) {
        ctx.fillRect(-s * 0.22, yOff, s * 0.44, s * 0.045);
      }
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, -s * 0.12, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'pranava-om':
    case 'omkara-resonance': {
      // Pranava Sacred Crest Emblem over subtle meditative halo (vector geometry, zero emoji boxes)
      drawMeditatingBody(0.75, hexToRgba(primary, 0.55), hexToRgba(skin, 0.75));
      ctx.save();
      ctx.shadowColor = primary;
      ctx.shadowBlur = 24 + bass * 14;
      drawVectorSacredCrest(ctx, 0, -s * 0.05, s * 1.4, primary, accent);
      ctx.restore();
      break;
    }

    case 'vajra-damru':
    case 'trishul-lightning': {
      // Monumental Vajra Trishul + Hourglass Damru + Lightning
      drawMeditatingBody(0.85, hexToRgba(primary, 0.75));
      drawTrishul(0, 0, 1.22, accent);
      // Giant Hourglass Damru tied below Trident prongs
      ctx.save();
      ctx.translate(s * 0.38, -s * 0.15);
      ctx.rotate(Math.sin(time * 6) * 0.12);
      ctx.fillStyle = secondary;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, -s * 0.18);
      ctx.lineTo(s * 0.24, -s * 0.18);
      ctx.lineTo(0, 0);
      ctx.lineTo(s * 0.24, s * 0.18);
      ctx.lineTo(-s * 0.24, s * 0.18);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawSacredFaceMarks(0.85, id === 'trishul-lightning');
      break;
    }

    case 'adiyogi-kailash':
    case 'kailash-aurora': {
      // Monumental Adiyogi Bust over Jagged Kailash Peaks
      ctx.save();
      // Sweeping Aurora ribbon for kailash-aurora
      if (id === 'kailash-aurora') {
        const aur = ctx.createLinearGradient(-s * 1.8, -s * 1.3, s * 1.8, -s * 0.5);
        aur.addColorStop(0, 'rgba(0, 240, 255, 0)');
        aur.addColorStop(0.5, hexToRgba(primary, 0.35));
        aur.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = aur;
        ctx.beginPath();
        ctx.moveTo(-s * 1.8, -s * 0.9);
        ctx.quadraticCurveTo(0, -s * 1.5, s * 1.8, -s * 0.8);
        ctx.lineTo(s * 1.8, -s * 0.4);
        ctx.quadraticCurveTo(0, -s * 1.0, -s * 1.8, -s * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      // Kailash Triangle Mountain Silhouette behind shoulders
      ctx.fillStyle = hexToRgba(skin, 0.95);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-s * 1.5, s * 0.95);
      ctx.lineTo(0, -s * 0.3);
      ctx.lineTo(s * 1.5, s * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Adiyogi Broad Iconic Bust
      drawMeditatingBody(1.04, primary, skin);
      // Vasuki Serpent coiled around neck
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(3, s * 0.055);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.16, s * 0.24, s * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawSacredFaceMarks(1.04, false);
      break;
    }

    case 'neelakantha-cyan': {
      // Neelakantha Vector Bust with luminous Cyan Blue Throat Chakra + Rudraksha Mala
      drawTrishul(s * 0.55, 0, 0.95, accent);
      drawMeditatingBody(1.02, primary, skin);
      // Luminous Blue Vishuddha Throat Chakra
      ctx.save();
      ctx.fillStyle = '#00F0FF';
      ctx.shadowColor = '#00F0FF';
      ctx.shadowBlur = 22 + bass * 12;
      ctx.beginPath();
      ctx.arc(0, -s * 0.19, s * 0.10, 0, Math.PI * 2);
      ctx.fill();
      // Rudraksha Necklace Beads
      ctx.fillStyle = primary;
      for (let a = 0.15 * Math.PI; a <= 0.85 * Math.PI; a += 0.14 * Math.PI) {
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 0.28, -s * 0.22 + Math.sin(a) * s * 0.18, s * 0.036, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      drawSacredFaceMarks(1.02, false);
      break;
    }

    case 'rudraksha-king':
    case 'mrityunjaya-immortal': {
      // King of Yogis / Mahamrityunjaya with Heavy Rudraksha Malas & Glowing Lotus Heart
      drawTrishul(0, 0, 1.0, accent);
      drawMeditatingBody(1.0, primary, skin);
      ctx.save();
      // Multi-strand Rudraksha beads around chest
      for (let strand = 0; strand < 2; strand++) {
        const rad = s * (0.28 + strand * 0.14);
        for (let b = 0; b <= 8; b++) {
          const ang = (0.12 + (b / 8) * 0.76) * Math.PI;
          ctx.fillStyle = b % 2 === 0 ? accent : primary;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * rad, -s * 0.20 + Math.sin(ang) * rad * 0.85, s * 0.034, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Immortal Prana Kalasha / Lotus Light at heart center
      ctx.fillStyle = accent;
      ctx.shadowColor = primary;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, s * 0.35, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawSacredFaceMarks(1.0, false);
      break;
    }

    case 'ardhanarishvara-dual':
    case 'cosmic-shivshakti': {
      // Dual Shiva-Shakti Energy Silhouette (Left Cyan/Blue Shiva, Right Crimson/Gold Shakti)
      drawTrishul(-s * 0.45, 0, 0.9, '#38BDF8');
      ctx.save();
      // Left half (Shiva)
      ctx.save();
      ctx.beginPath();
      ctx.rect(-width, -height, width, height * 2);
      ctx.clip();
      drawMeditatingBody(1.0, '#38BDF8', '#0C1629');
      ctx.restore();

      // Right half (Shakti)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, -height, width, height * 2);
      ctx.clip();
      drawMeditatingBody(1.0, '#EC4899', '#240B1E');
      ctx.restore();

      // Central vertical cosmic lightning seam
      ctx.strokeStyle = '#FEF08A';
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.0);
      ctx.lineTo(0, s * 0.95);
      ctx.stroke();
      ctx.restore();
      drawSacredFaceMarks(1.0, true);
      break;
    }

    case 'dakshinamurthy-guru':
    case 'pashupati-lord': {
      // Dakshinamurthy beneath Sacred Banyan Tree / Pashupati Horned Crown
      ctx.save();
      ctx.strokeStyle = secondary;
      ctx.lineWidth = Math.max(2.5, s * 0.05);
      if (id === 'dakshinamurthy-guru') {
        // Sacred Banyan canopy arch above Guru
        ctx.beginPath();
        ctx.arc(0, -s * 0.35, s * 1.15, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        for (const rx of [-s * 0.78, -s * 0.45, s * 0.45, s * 0.78]) {
          ctx.beginPath();
          ctx.moveTo(rx, -s * 1.15);
          ctx.lineTo(rx, s * 0.25);
          ctx.stroke();
        }
      } else {
        // Pashupati Horned Crescent Diadem
        ctx.beginPath();
        ctx.arc(0, -s * 0.78, s * 0.46, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
      ctx.restore();
      drawMeditatingBody(0.95, primary, skin);
      // Chin Mudra Halo orb in center
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s * 0.28, s * 0.25, s * 0.11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawSacredFaceMarks(0.95, false);
      break;
    }

    case 'tripundra-bhasma':
    case 'raudra-neon':
    case 'kalabhairava-fury':
    case 'bhairava-dog':
    case 'mahakal-inferno': {
      // Fierce Raudra / Mahakal / Bhairava with Crossed Twin Trishuls & Blazing Third Eye
      drawTrishul(-s * 0.42, 0, 0.96, secondary);
      drawTrishul(s * 0.42, 0, 0.96, primary);
      drawMeditatingBody(1.02, primary, skin);
      if (id === 'bhairava-dog') {
        // Loyal Divine Swana silhouette beside Bhairava
        ctx.save();
        ctx.translate(-s * 0.82, s * 0.56);
        ctx.fillStyle = skin;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.24, s * 0.14, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(s * 0.18, -s * 0.16, s * 0.10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      drawSacredFaceMarks(1.02, true);
      break;
    }

    case 'golden-yogi':
    default: {
      drawTrishul(0, 0, 1.0, accent);
      drawMeditatingBody(1.0, primary, skin);
      drawSacredFaceMarks(1.0, false);
      break;
    }
  }

  ctx.restore();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) || 255;
  const g = parseInt(clean.substring(2, 4), 16) || 215;
  const b = parseInt(clean.substring(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function pickUniqueArtworkForSong(
  topic: string,
  style: string,
  usedIds: string[]
): ShivaArtworkItem {
  return SHIVA_1200_ENGINE.pickUniqueArtworkForSong(topic, style, usedIds);
}

export function renderShiva1200Artwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  artwork: ShivaArtworkItem,
  audioData: { bass: number; mid?: number; treble?: number },
  time: number
): void {
  SHIVA_1200_ENGINE.renderArtworkToCanvas(ctx, width, height, artwork, audioData, time);
}
