import {
  AudioStyleAnalysis,
  DivineEmblemType,
  DivineParticleMode,
  DivineSceneId,
  GenreVisualizerMode,
  MandalaFrameType,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  ShivaMusicStyle,
  ThemePalette,
  VisualDNA,
} from '../types/studio';

const RECENT_COMBOS_STORAGE_KEY = 'shiva_recent_visual_combos';
const MAX_RECENT_COMBOS = 5;

export interface BackdropGradientSpec {
  id: string;
  name: string;
  top: string;
  mid: string;
  bottom: string;
  halo: string;
}

export const COSMIC_BACKDROP_GRADIENTS: BackdropGradientSpec[] = [
  { id: 'rudra-agni', name: 'Rudra Firestorm', top: '#1A0402', mid: '#3A0B04', bottom: '#06050A', halo: '#FF5500' },
  { id: 'kailash-dawn', name: 'Kailash Himalayan Dawn', top: '#041226', mid: '#0D294D', bottom: '#050812', halo: '#38BDF8' },
  { id: 'mahakal-eclipse', name: 'Mahakal Void Eclipse', top: '#0C061F', mid: '#1E0D42', bottom: '#04050C', halo: '#8B5CF6' },
  { id: 'kashi-aarti', name: 'Kashi Ganga Aarti Dusk', top: '#1A0D03', mid: '#261436', bottom: '#05070F', halo: '#F59E0B' },
  { id: 'adiyogi-aurora', name: 'Adiyogi Cosmic Aurora', top: '#040F20', mid: '#121B42', bottom: '#04060E', halo: '#00F0FF' },
  { id: 'jyotirlinga-gold', name: 'Jyotirlinga Sacred Temple', top: '#170E03', mid: '#2B1B06', bottom: '#06070C', halo: '#FACC15' },
  { id: 'neelkanth-abyss', name: 'Neelkanth Cosmic Blue', top: '#03191B', mid: '#08323B', bottom: '#04070D', halo: '#10B981' },
  { id: 'aghor-shakti', name: 'Aghor Violet Nebula', top: '#1B0422', mid: '#300A3D', bottom: '#06050D', halo: '#D946EF' },
  { id: 'tandav-supernova', name: 'Nataraja Flame Ring', top: '#1D0608', mid: '#380E18', bottom: '#06060D', halo: '#FF6B00' },
  { id: 'kedarnath-glacier', name: 'Kedarnath Starry Peak', top: '#071429', mid: '#132A4A', bottom: '#050811', halo: '#60A5FA' },
  { id: 'bhairav-thunder', name: 'Kalabhairava Storm Sky', top: '#0A0B21', mid: '#1B1D4A', bottom: '#04050A', halo: '#6366F1' },
  { id: 'soma-moonlight', name: 'Chandrashekhar Moonlight', top: '#070E22', mid: '#142347', bottom: '#05070E', halo: '#93C5FD' },
  { id: 'kundalini-lotus', name: 'Kundalini Awakening', top: '#1B0518', mid: '#330D2E', bottom: '#06050C', halo: '#EC4899' },
  { id: 'shambhu-copper', name: 'Shambhu Solar Ember', top: '#1F0B02', mid: '#3D1906', bottom: '#07060B', halo: '#FB923C' },
  { id: 'pranava-space', name: 'Pranava Deep Cosmos', top: '#060618', mid: '#121036', bottom: '#03040A', halo: '#22D3EE' },
];

const DNA_PALETTES: ThemePalette[] = [
  { themeLabel: 'Rudra Saffron & Ember', primaryColor: '#FF6B00', secondaryColor: '#E11D48', accentColor: '#FACC15', bgGradientTop: '#1D0504', bgGradientBottom: '#07090F' },
  { themeLabel: 'Kailash Glacier Cyan', primaryColor: '#38BDF8', secondaryColor: '#A855F7', accentColor: '#F0F9FF', bgGradientTop: '#071B30', bgGradientBottom: '#050811' },
  { themeLabel: 'Bhairav Storm Indigo', primaryColor: '#6366F1', secondaryColor: '#22D3EE', accentColor: '#E2E8F0', bgGradientTop: '#0B0E28', bgGradientBottom: '#05060C' },
  { themeLabel: 'Jyotirlinga Temple Gold', primaryColor: '#FACC15', secondaryColor: '#EA580C', accentColor: '#FEF9C3', bgGradientTop: '#1E1202', bgGradientBottom: '#07080E' },
  { themeLabel: 'Adiyogi Cosmic Neon', primaryColor: '#00F0FF', secondaryColor: '#C084FC', accentColor: '#93C5FD', bgGradientTop: '#080C24', bgGradientBottom: '#04060D' },
  { themeLabel: 'Kundalini Rose & Cyan', primaryColor: '#EC4899', secondaryColor: '#22D3EE', accentColor: '#FBCFE8', bgGradientTop: '#1A0626', bgGradientBottom: '#06060E' },
  { themeLabel: 'Neelkanth Emerald Wave', primaryColor: '#10B981', secondaryColor: '#06B6D4', accentColor: '#FBBF24', bgGradientTop: '#041E1B', bgGradientBottom: '#05080F' },
  { themeLabel: 'Agni Copper Inferno', primaryColor: '#F97316', secondaryColor: '#DC2626', accentColor: '#FDE047', bgGradientTop: '#210703', bgGradientBottom: '#08070B' },
  { themeLabel: 'Trinetra Plasma Blue', primaryColor: '#3B82F6', secondaryColor: '#8B5CF6', accentColor: '#38BDF8', bgGradientTop: '#06112B', bgGradientBottom: '#04060D' },
  { themeLabel: 'Aghor Violet Flame', primaryColor: '#C026D3', secondaryColor: '#7C3AED', accentColor: '#22D3EE', bgGradientTop: '#1B0628', bgGradientBottom: '#06050D' },
];

const MANDALA_FRAMES: MandalaFrameType[] = [
  'sri-yantra',
  'lotus-12',
  'rudraksha-108',
  'kalabhairava-rings',
  'shockwave-ripples',
];

const EMBLEM_TYPES: Array<{ type: DivineEmblemType; label: string; tags: string[] }> = [
  { type: 'trishul-damru', label: 'Trishul & Damru', tags: ['trishul', 'damru', 'damaru', 'bholenath', 'vajra', 'mahadev'] },
  { type: 'pranava-om', label: 'Pranava Om (ॐ)', tags: ['om', 'pranava', 'mantra', 'cosmic', 'namah', 'shivay'] },
  { type: 'trinetra-tripundra', label: 'Trinetra & Tripundra', tags: ['mahakal', 'raudra', 'rudra', 'trinetra', 'tripundra', 'bhairav', 'kaal'] },
  { type: 'nataraja-fire', label: 'Nataraja Fire Ring', tags: ['tandav', 'nataraja', 'agni', 'fire', 'dance', 'prabhamandala'] },
  { type: 'jyotirlinga-pillar', label: 'Jyotirlinga Pillar', tags: ['jyotirlinga', 'shivling', 'lingam', 'temple', 'somnath', 'mahakaleshwar'] },
  { type: 'adiyogi-kailash', label: 'Adiyogi Kailash Peak', tags: ['adiyogi', 'kailash', 'kedarnath', 'himalaya', 'meditation', 'dhyan', '432'] },
  { type: 'chandrashekhar-moon', label: 'Chandrashekhar Moon', tags: ['chandra', 'moon', 'ganga', 'kashi', 'aarti', 'soma', 'night'] },
  { type: 'vasuki-kundalini', label: 'Vasuki Kundalini', tags: ['kundalini', 'chakra', 'vasuki', 'neelkanth', 'aghor', 'psy', 'trance'] },
];

const ALL_SCENES: DivineSceneId[] = [
  'mahakal-agni',
  'nataraja-tandav',
  'adiyogi-kailash',
  'jyotirlinga-temple',
  'cosmic-om-mandala',
  'trishul-storm',
  'kundalini-chakras',
  'kashi-ganga-aarti',
];

const PARTICLE_MODES: DivineParticleMode[] = [
  'rudra-embers',
  'cosmic-stardust',
  'vajra-lightning',
  'golden-diyas',
];

export interface RecentVisualComboRecord {
  dnaKey: string;
  emblemType: DivineEmblemType;
  mandalaFrame: MandalaFrameType;
  backdropGradientIndex: number;
  paletteLabel: string;
  assetPackSignature?: string;
}

function hashString32(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getRecentVisualCombos(): RecentVisualComboRecord[] {
  try {
    const raw = localStorage.getItem(RECENT_COMBOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT_COMBOS) : [];
  } catch {
    return [];
  }
}

function saveRecentVisualCombo(record: RecentVisualComboRecord): void {
  try {
    const existing = getRecentVisualCombos().filter((r) => r.dnaKey !== record.dnaKey);
    const next = [record, ...existing].slice(0, MAX_RECENT_COMBOS);
    localStorage.setItem(RECENT_COMBOS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function inferVisualizerGenreMode(style: ShivaMusicStyle): GenreVisualizerMode {
  if (style === '432Hz Deep Meditation') return 'meditation-rings';
  if (style === 'Cosmic Psy-Trance') return 'psy-spirals';
  if (style === 'Cinematic Tandav Orchestral') return 'tandav-halos';
  return 'vajra-bars';
}

function buildChapterSceneSequence(
  primaryScene: DivineSceneId,
  style: ShivaMusicStyle,
  seed: number
): [DivineSceneId, DivineSceneId, DivineSceneId, DivineSceneId] {
  const climaxPool: Record<ShivaMusicStyle, DivineSceneId[]> = {
    'Heavy Bass Trap': ['mahakal-agni', 'nataraja-tandav', 'trishul-storm'],
    'Aggressive Hip-Hop & Rap': ['trishul-storm', 'mahakal-agni', 'nataraja-tandav'],
    'Cosmic Psy-Trance': ['cosmic-om-mandala', 'kundalini-chakras', 'nataraja-tandav'],
    'Cinematic Tandav Orchestral': ['nataraja-tandav', 'jyotirlinga-temple', 'mahakal-agni'],
    '432Hz Deep Meditation': ['adiyogi-kailash', 'cosmic-om-mandala', 'kashi-ganga-aarti'],
  };

  const buildupCandidates = ALL_SCENES.filter((s) => s !== primaryScene);
  const buildupScene = buildupCandidates[seed % buildupCandidates.length];
  const climaxChoices = climaxPool[style].filter((s) => s !== buildupScene);
  const climaxScene =
    climaxChoices.length > 0
      ? climaxChoices[(seed >> 3) % climaxChoices.length]
      : ALL_SCENES[(seed + 3) % ALL_SCENES.length];
  const outroCandidates: DivineSceneId[] = ['kashi-ganga-aarti', 'adiyogi-kailash', 'cosmic-om-mandala', 'jyotirlinga-temple'];
  const outroScene = outroCandidates[(seed >> 5) % outroCandidates.length];

  return [primaryScene, buildupScene, climaxScene, outroScene];
}

export function selectAntiRepeatAssetCombo(
  pack: ShivaAssetPackEngine,
  topic: string,
  style: ShivaMusicStyle,
  seed: number,
  recentCombos: RecentVisualComboRecord[]
): ShivaAssetSelection {
  const semantic = pack.matchAssetForSong(topic, style);
  const recentAssetSigs = new Set(
    recentCombos.map((r) => r.assetPackSignature).filter(Boolean) as string[]
  );

  const semanticSig = `${semantic.emblem.id}|${semantic.background.id}|${semantic.particle.id}`;
  if (!recentAssetSigs.has(semanticSig)) {
    return {
      emblemId: semantic.emblem.id,
      backgroundId: semantic.background.id,
      particleId: semantic.particle.id,
    };
  }

  const embLen = Math.max(1, pack.emblems.length);
  const bgLen = Math.max(1, pack.backgrounds.length);
  const partLen = Math.max(1, pack.particles.length);

  for (let offset = 1; offset <= 24; offset++) {
    const embIdx = (seed + offset * 3) % embLen;
    const bgIdx = ((seed >> 4) + offset * 5) % bgLen;
    const partIdx = ((seed >> 8) + offset) % partLen;

    const eId = pack.emblems[embIdx].id;
    const bId = pack.backgrounds[bgIdx].id;
    const pId = pack.particles[partIdx].id;
    const sig = `${eId}|${bId}|${pId}`;

    if (!recentAssetSigs.has(sig)) {
      return { emblemId: eId, backgroundId: bId, particleId: pId };
    }
  }

  return {
    emblemId: pack.emblems[(seed + 1) % embLen].id,
    backgroundId: pack.backgrounds[(seed + 2) % bgLen].id,
    particleId: pack.particles[(seed + 1) % partLen].id,
  };
}

export function computeSongVisualDNA(params: {
  topic: string;
  filename?: string | null;
  style: ShivaMusicStyle;
  analysis?: AudioStyleAnalysis | null;
  assetPack?: ShivaAssetPackEngine | null;
  recordHistory?: boolean;
  forceSalt?: number;
}): {
  dna: VisualDNA;
  primarySceneId: DivineSceneId;
  assetPackSelection: ShivaAssetSelection | null;
} {
  const {
    topic,
    filename = '',
    style,
    analysis = null,
    assetPack = null,
    recordHistory = true,
    forceSalt = 0,
  } = params;

  const combinedText = `${topic} ${filename || ''}`.trim().toLowerCase();
  const bpm = analysis?.bpm ?? 124;
  const subBass = analysis?.subBassEnergy ?? 0.55;
  const brightness = analysis?.dynamicRange ?? 0.48;
  const baseSeedInput = `${combinedText}|${style}|${Math.round(bpm)}|${Math.round(
    subBass * 100
  )}|${forceSalt}`;
  const baseSeed = hashString32(baseSeedInput);

  const recentCombos = getRecentVisualCombos();
  const recentEmblems = new Set(recentCombos.map((r) => r.emblemType));
  const recentFrames = new Set(recentCombos.map((r) => r.mandalaFrame));
  const recentBackdrops = new Set(recentCombos.map((r) => r.backdropGradientIndex));
  const recentPalettes = new Set(recentCombos.map((r) => r.paletteLabel));

  // Semantic keyword preferences
  const keywordMatchedEmblems = EMBLEM_TYPES.filter((e) =>
    e.tags.some((t) => combinedText.includes(t))
  ).map((e) => e.type);

  const preferredSceneByStyle: Record<ShivaMusicStyle, DivineSceneId> = {
    'Heavy Bass Trap': 'mahakal-agni',
    'Aggressive Hip-Hop & Rap': 'trishul-storm',
    'Cosmic Psy-Trance': 'cosmic-om-mandala',
    'Cinematic Tandav Orchestral': 'nataraja-tandav',
    '432Hz Deep Meditation': 'adiyogi-kailash',
  };

  let chosenSalt = 0;
  let chosenEmblem = EMBLEM_TYPES[0];
  let chosenFrame: MandalaFrameType = 'sri-yantra';
  let chosenBackdropIdx = 0;
  let chosenPalette = DNA_PALETTES[0];

  for (let salt = 0; salt < 20; salt++) {
    const s = hashString32(`${baseSeed}|salt:${salt}`);

    const candidateEmblem =
      salt === 0 && keywordMatchedEmblems.length > 0
        ? EMBLEM_TYPES.find((e) => e.type === keywordMatchedEmblems[s % keywordMatchedEmblems.length]) ||
          EMBLEM_TYPES[s % EMBLEM_TYPES.length]
        : EMBLEM_TYPES[(s + salt) % EMBLEM_TYPES.length];

    const candidateFrame = MANDALA_FRAMES[((s >> 3) + salt) % MANDALA_FRAMES.length];
    const candidateBackdropIdx = ((s >> 6) + salt * 3) % COSMIC_BACKDROP_GRADIENTS.length;
    const candidatePalette = DNA_PALETTES[((s >> 9) + salt * 2) % DNA_PALETTES.length];

    chosenSalt = salt;
    chosenEmblem = candidateEmblem;
    chosenFrame = candidateFrame;
    chosenBackdropIdx = candidateBackdropIdx;
    chosenPalette = candidatePalette;

    const repeatedTooMuch =
      recentEmblems.has(candidateEmblem.type) ||
      recentFrames.has(candidateFrame) ||
      recentBackdrops.has(candidateBackdropIdx) ||
      recentPalettes.has(candidatePalette?.themeLabel ?? 'Rudra Saffron & Ember');

    if (!repeatedTooMuch) {
      break;
    }
  }

  const finalSeed = hashString32(`${baseSeed}|chosen:${chosenSalt}`);

  // Pick Particle Physics based on audio spectral energy + semantic style + anti-repeat seed
  let particleMode: DivineParticleMode;
  if (style === 'Aggressive Hip-Hop & Rap' || (subBass > 0.68 && chosenSalt % 2 === 1)) {
    particleMode = chosenSalt % 2 === 0 ? 'vajra-lightning' : 'rudra-embers';
  } else if (style === 'Heavy Bass Trap') {
    particleMode = PARTICLE_MODES[(finalSeed % 2 === 0 ? 0 : 2)];
  } else if (style === '432Hz Deep Meditation') {
    particleMode = finalSeed % 2 === 0 ? 'cosmic-stardust' : 'golden-diyas';
  } else if (style === 'Cinematic Tandav Orchestral') {
    particleMode = finalSeed % 2 === 0 ? 'golden-diyas' : 'rudra-embers';
  } else {
    particleMode = PARTICLE_MODES[finalSeed % PARTICLE_MODES.length];
  }

  // Primary Scene alignment
  const emblemToScene: Record<DivineEmblemType, DivineSceneId> = {
    'trishul-damru': 'trishul-storm',
    'pranava-om': 'cosmic-om-mandala',
    'trinetra-tripundra': 'mahakal-agni',
    'nataraja-fire': 'nataraja-tandav',
    'jyotirlinga-pillar': 'jyotirlinga-temple',
    'adiyogi-kailash': 'adiyogi-kailash',
    'chandrashekhar-moon': 'kashi-ganga-aarti',
    'vasuki-kundalini': 'kundalini-chakras',
  };

  const primarySceneId =
    chosenSalt === 0 && keywordMatchedEmblems.length === 0
      ? preferredSceneByStyle[style]
      : emblemToScene[chosenEmblem.type] || preferredSceneByStyle[style];

  const sceneSequence = buildChapterSceneSequence(primarySceneId, style, finalSeed);
  const visualizerGenreMode = inferVisualizerGenreMode(style);

  const dnaKey = `${chosenEmblem.type}:${chosenFrame}:${chosenBackdropIdx}:${chosenPalette?.themeLabel ?? 'Rudra Saffron & Ember'}:${finalSeed % 997}`;

  const dna: VisualDNA = {
    dnaKey,
    titleSeed: finalSeed,
    style,
    sceneSequence,
    mandalaFrame: chosenFrame,
    emblemType: chosenEmblem.type,
    visualizerGenreMode,
    particleMode,
    backdropGradientIndex: chosenBackdropIdx,
    palette: chosenPalette,
    emblemLabel: chosenEmblem.label,
    energySignature: {
      bpm,
      subBass,
      brightness,
      tempoMultiplier: Math.max(0.65, Math.min(1.65, bpm / 115)),
    },
  };

  const assetPackSelection = assetPack
    ? selectAntiRepeatAssetCombo(assetPack, topic, style, finalSeed, recentCombos)
    : null;

  if (recordHistory) {
    saveRecentVisualCombo({
      dnaKey,
      emblemType: chosenEmblem.type,
      mandalaFrame: chosenFrame,
      backdropGradientIndex: chosenBackdropIdx,
      paletteLabel: chosenPalette?.themeLabel ?? 'Rudra Saffron & Ember',
      assetPackSignature: assetPackSelection
        ? `${assetPackSelection.emblemId}|${assetPackSelection.backgroundId}|${assetPackSelection.particleId}`
        : undefined,
    });
  }

  return {
    dna,
    primarySceneId,
    assetPackSelection,
  };
}

export interface ChapterEvolutionState {
  chapterIndex: 0 | 1 | 2 | 3;
  chapterName: 'Intro' | 'Build-Up' | 'Bass Drop / Climax' | 'Outro';
  sceneA: DivineSceneId;
  sceneB: DivineSceneId;
  blendB: number;
  rotationSpeedMultiplier: number;
  particleIntensityMultiplier: number;
  glowBoost: number;
  secondaryAccentAlpha: number;
  backdropShiftIndex: number;
}

export function getChapterEvolution(
  progress01: number,
  bassEnergy: number,
  dna: VisualDNA | null | undefined,
  fallbackSceneId: DivineSceneId,
  autoEvolve: boolean
): ChapterEvolutionState {
  const seq = dna?.sceneSequence ?? [
    fallbackSceneId,
    fallbackSceneId,
    fallbackSceneId,
    fallbackSceneId,
  ];

  const spikeBoost = bassEnergy > 0.65 ? (bassEnergy - 0.65) * 0.65 : 0;

  if (!autoEvolve) {
    return {
      chapterIndex: 1,
      chapterName: 'Build-Up',
      sceneA: fallbackSceneId,
      sceneB: fallbackSceneId,
      blendB: 0,
      rotationSpeedMultiplier: 1 + spikeBoost * 0.45,
      particleIntensityMultiplier: 1 + spikeBoost * 0.4,
      glowBoost: 1 + spikeBoost * 0.35,
      secondaryAccentAlpha: 0.35 + spikeBoost * 0.5,
      backdropShiftIndex: dna?.backdropGradientIndex ?? 0,
    };
  }

  const p = Math.max(0, Math.min(1, progress01));
  const smoothstep = (x: number) => {
    const t = Math.max(0, Math.min(1, x));
    return t * t * (3 - 2 * t);
  };

  // Chapter boundaries:
  // 0.00 - 0.22: Intro
  // 0.22 - 0.52: Build-Up
  // 0.52 - 0.84: Bass Drop / Climax
  // 0.84 - 1.00: Outro
  let chapterIndex: 0 | 1 | 2 | 3 = 0;
  let chapterName: ChapterEvolutionState['chapterName'] = 'Intro';
  let sceneA = seq[0];
  let sceneB = seq[0];
  let blendB = 0;
  let rotationSpeedMultiplier = 0.72;
  let particleIntensityMultiplier = 0.75;
  let glowBoost = 0.88;
  let secondaryAccentAlpha = 0.2;

  if (p < 0.22) {
    chapterIndex = 0;
    chapterName = 'Intro';
    if (p > 0.16) {
      blendB = smoothstep((p - 0.16) / 0.06);
      sceneB = seq[1];
    }
    rotationSpeedMultiplier = 0.72 + (p / 0.22) * 0.28;
    particleIntensityMultiplier = 0.75 + (p / 0.22) * 0.25;
    glowBoost = 0.88 + (p / 0.22) * 0.14;
    secondaryAccentAlpha = 0.18 + (p / 0.22) * 0.22;
  } else if (p < 0.52) {
    chapterIndex = 1;
    chapterName = 'Build-Up';
    sceneA = seq[1];
    sceneB = seq[1];
    if (p > 0.45) {
      blendB = smoothstep((p - 0.45) / 0.07);
      sceneB = seq[2];
    }
    const local = (p - 0.22) / 0.3;
    rotationSpeedMultiplier = 1.0 + local * 0.42;
    particleIntensityMultiplier = 1.0 + local * 0.32;
    glowBoost = 1.02 + local * 0.24;
    secondaryAccentAlpha = 0.4 + local * 0.32;
  } else if (p < 0.84) {
    chapterIndex = 2;
    chapterName = 'Bass Drop / Climax';
    sceneA = seq[2];
    sceneB = seq[2];
    if (p > 0.77) {
      blendB = smoothstep((p - 0.77) / 0.07);
      sceneB = seq[3];
    }
    rotationSpeedMultiplier = 1.58;
    particleIntensityMultiplier = 1.48;
    glowBoost = 1.38;
    secondaryAccentAlpha = 0.86;
  } else {
    chapterIndex = 3;
    chapterName = 'Outro';
    sceneA = seq[3];
    sceneB = seq[3];
    const local = (p - 0.84) / 0.16;
    rotationSpeedMultiplier = 1.2 - local * 0.45;
    particleIntensityMultiplier = 1.15 - local * 0.38;
    glowBoost = 1.15 - local * 0.24;
    secondaryAccentAlpha = 0.65 - local * 0.35;
  }

  const baseBg = dna?.backdropGradientIndex ?? 0;
  const backdropShiftIndex =
    (baseBg + (chapterIndex === 2 ? 2 : chapterIndex === 1 ? 1 : chapterIndex === 3 ? 3 : 0)) %
    COSMIC_BACKDROP_GRADIENTS.length;

  return {
    chapterIndex,
    chapterName,
    sceneA,
    sceneB,
    blendB,
    rotationSpeedMultiplier: rotationSpeedMultiplier + spikeBoost * 0.65,
    particleIntensityMultiplier: particleIntensityMultiplier + spikeBoost * 0.55,
    glowBoost: glowBoost + spikeBoost * 0.45,
    secondaryAccentAlpha: Math.min(1, secondaryAccentAlpha + spikeBoost * 0.55),
    backdropShiftIndex,
  };
}
