import {
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaArtworkArchetype,
  ShivaArtworkHalo,
  ShivaArtworkPalette,
} from '../types/studio';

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
  { id: 'imperial-gold', name: 'Imperial Gold & Pitch Black', bgInner: '#120B04', bgOuter: '#05060B', primary: '#FFD700', secondary: '#FFA500', accent: '#FFFDF5', skin: '#1A1E29', glow: '#FFB800' },
  { id: 'neelakantha-cyan', name: 'Neelakantha Cyan & Midnight', bgInner: '#04121F', bgOuter: '#04060C', primary: '#00F0FF', secondary: '#38BDF8', accent: '#E0F2FE', skin: '#0F172A', glow: '#22D3EE' },
  { id: 'rudra-agni', name: 'Rudra Agni Crimson & Obsidian', bgInner: '#1D0504', bgOuter: '#05060B', primary: '#FF5500', secondary: '#E11D48', accent: '#FEF08A', skin: '#180B09', glow: '#FF7B29' },
  { id: 'cosmic-violet', name: 'Cosmic Violet & Astral Gold', bgInner: '#150626', bgOuter: '#05060C', primary: '#C084FC', secondary: '#EC4899', accent: '#FDF4FF', skin: '#1E1B4B', glow: '#D8B4FE' },
];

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

export const SHIVA_1200_ENGINE: ShivaArtworkStudioEngine = {
  version: '2.5.0',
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
    const cy = height * 0.44;
    const minDim = Math.min(width, height);
    const bass = Math.max(0, Math.min(1, audioData.bass || 0));
    const bassPulse = 1 + bass * 0.08;

    ctx.save();
    // 1. Signature Background Gradient
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, artwork.palette.bgInner);
    bg.addColorStop(0.6, artwork.palette.bgInner);
    bg.addColorStop(1, artwork.palette.bgOuter);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // 2. Halo / Backdrop Geometry
    ctx.save();
    ctx.translate(cx, cy);
    const haloRadius = minDim * 0.28 * bassPulse;
    const haloGrad = ctx.createRadialGradient(0, 0, haloRadius * 0.2, 0, 0, haloRadius * 1.5);
    haloGrad.addColorStop(0, hexToRgba(artwork.palette.primary, 0.35 + bass * 0.25));
    haloGrad.addColorStop(0.6, hexToRgba(artwork.palette.secondary, 0.12));
    haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Halo Render based on kind
    ctx.strokeStyle = artwork.palette.primary;
    ctx.lineWidth = Math.max(2, minDim * 0.003);
    if (artwork.halo.kind === 'rays') {
      ctx.save();
      ctx.rotate(time * 0.3);
      const rays = 36;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * haloRadius * 0.6, Math.sin(a) * haloRadius * 0.6);
        ctx.lineTo(Math.cos(a) * haloRadius * 1.25, Math.sin(a) * haloRadius * 1.25);
        ctx.stroke();
      }
      ctx.restore();
    } else if (artwork.halo.kind === 'lotus') {
      ctx.save();
      ctx.rotate(-time * 0.2);
      const petals = 12;
      ctx.fillStyle = hexToRgba(artwork.palette.secondary, 0.18);
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, -haloRadius * 0.85, haloRadius * 0.18, haloRadius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Central Shiva Archetype Silhouette & Iconography
    ctx.save();
    ctx.translate(cx, cy);
    const s = minDim * 0.18 * bassPulse;

    // Pitch-black / deep obsidian yogi silhouette with glowing golden/cyan outline
    ctx.fillStyle = artwork.palette.skin;
    ctx.strokeStyle = artwork.palette.primary;
    ctx.lineWidth = Math.max(3, s * 0.12);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Meditating Yogic Torso & Shoulders
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.45); // Head top
    ctx.quadraticCurveTo(s * 0.35, -s * 0.35, s * 0.65, s * 0.35); // Right shoulder
    ctx.lineTo(s * 0.85, s * 0.95); // Right knee
    ctx.lineTo(-s * 0.85, s * 0.95); // Left knee
    ctx.lineTo(-s * 0.65, s * 0.35); // Left shoulder
    ctx.quadraticCurveTo(-s * 0.35, -s * 0.35, 0, -s * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Trishul behind head
    ctx.strokeStyle = artwork.palette.accent;
    ctx.lineWidth = Math.max(2.5, s * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.35);
    ctx.lineTo(0, s * 0.65);
    ctx.moveTo(-s * 0.4, -s * 0.95);
    ctx.quadraticCurveTo(-s * 0.45, -s * 0.65, 0, -s * 0.68);
    ctx.quadraticCurveTo(s * 0.45, -s * 0.65, s * 0.4, -s * 0.95);
    ctx.stroke();

    // Crescent Moon (Chandrashekhar)
    ctx.fillStyle = artwork.palette.accent;
    ctx.beginPath();
    ctx.arc(-s * 0.35, -s * 0.92, s * 0.32, 0.3 * Math.PI, 1.7 * Math.PI);
    ctx.arc(-s * 0.15, -s * 0.92, s * 0.26, 1.6 * Math.PI, 0.4 * Math.PI, true);
    ctx.closePath();
    ctx.fill();

    // Tripundra Tilak (Three Bhasma horizontal stripes)
    ctx.fillStyle = '#FFFFFF';
    for (const yOff of [-s * 0.62, -s * 0.52, -s * 0.42]) {
      ctx.fillRect(-s * 0.22, yOff, s * 0.44, s * 0.05);
    }

    // Glowing Third Eye (Trinetra)
    ctx.fillStyle = artwork.palette.primary;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.52, s * 0.07, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, -s * 0.52, s * 0.035, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 4. Artwork Title / Watermark
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${artwork.code} · ${artwork.title}`, cx, height - 24);
    ctx.restore();

    ctx.restore();
  },
};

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
