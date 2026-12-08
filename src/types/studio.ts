export type MoodPresetId =
  | 'tandav-fire'
  | 'mahakal-storm'
  | 'kailash-dhyan'
  | 'cosmic-neon';

export type VisualizerStyle = 'circular' | 'bars' | 'mirror' | 'both';

export type AspectRatioMode = '16:9' | '9:16';

export type ExportQualityMode = 'fast-hd' | 'full-hd';

export type ParticleBehavior = 'embers' | 'ash' | 'stardust' | 'orbit';

export type GeometryMotif =
  | 'trishul-lotus'
  | 'sri-yantra'
  | 'damaru-vortex'
  | 'kailash-chakra'
  | 'cosmic-orbit';

export type DivineSceneId =
  | 'mahakal-agni'
  | 'nataraja-tandav'
  | 'adiyogi-kailash'
  | 'jyotirlinga-temple'
  | 'cosmic-om-mandala'
  | 'trishul-storm'
  | 'kundalini-chakras'
  | 'kashi-ganga-aarti';

export type DivineSceneMode = 'auto' | DivineSceneId;

export interface CustomBackgroundAsset {
  id: string;
  name: string;
  url: string;
  image: HTMLImageElement;
}

export interface ShivaVaultArtworkMeta {
  id: string;
  name: string;
  addedAt: number;
  usedCount: number;
  lastUsedAt: number | null;
  hasDarkBg: boolean;
  blendMode?: 'normal' | 'screen';
}

export interface ShivaVaultStats {
  totalCount: number;
  unusedCount: number;
}

export interface LoadedVaultArtwork {
  meta: ShivaVaultArtworkMeta;
  image: HTMLImageElement;
  objectUrl: string;
}

export interface ShivaAssetEmblem {
  id: string;
  name: string;
  type: string;
  tags: string[];
}

export interface ShivaAssetBackground {
  id: string;
  name: string;
  mood: string;
  c1: string;
  c2: string;
  c3: string;
  glow: string;
}

export interface ShivaAssetParticle {
  id: string;
  name: string;
}

export interface ShivaAssetSelection {
  emblemId: string;
  backgroundId: string;
  particleId: string;
}

export interface ShivaAssetPackEngine {
  version: string;
  totalCombinations: number;
  emblems: ShivaAssetEmblem[];
  backgrounds: ShivaAssetBackground[];
  particles: ShivaAssetParticle[];
  matchAssetForSong: (
    topic: string,
    style: string
  ) => {
    emblem: ShivaAssetEmblem;
    background: ShivaAssetBackground;
    particle: ShivaAssetParticle;
  };
  renderCompositeFrame: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    selection: ShivaAssetSelection,
    audioData: { bass: number; mid: number; treble: number },
    time: number
  ) => void;
}

export interface ShivaArtworkPalette {
  id: string;
  name: string;
  bgInner: string;
  bgOuter: string;
  primary: string;
  secondary: string;
  accent: string;
  skin: string;
  glow: string;
}

export interface ShivaArtworkArchetype {
  id: string;
  name: string;
  style: string;
  tags: string[];
}

export interface ShivaArtworkHalo {
  id: string;
  name: string;
  kind: string;
}

export interface ShivaArtworkItem {
  index: number;
  code: string;
  id: string;
  title: string;
  subtitle: string;
  archetype: ShivaArtworkArchetype;
  halo: ShivaArtworkHalo;
  palette: ShivaArtworkPalette;
}

export interface ShivaArtworkStudioEngine {
  version: string;
  totalArtworks: number;
  catalog: ShivaArtworkItem[];
  archetypes: ShivaArtworkArchetype[];
  halos: ShivaArtworkHalo[];
  palettes: ShivaArtworkPalette[];
  getArtworkByIndex: (i: number) => ShivaArtworkItem;
  pickUniqueArtworkForSong: (
    topic: string,
    style: string,
    usedIds: string[]
  ) => ShivaArtworkItem;
  renderArtworkToCanvas: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    artworkOrIndex: ShivaArtworkItem | number,
    audioData: { bass: number; mid?: number; treble?: number },
    time: number
  ) => void;
}

export interface ThemePalette {
  themeLabel: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgGradientTop: string;
  bgGradientBottom: string;
}

export interface MoodPreset {
  id: MoodPresetId;
  name: string;
  genreTag: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgGradientTop: string;
  bgGradientBottom: string;
  particleBehavior: ParticleBehavior;
  defaultGeometry: GeometryMotif;
  defaultBassPulse: number;
  defaultParticleDensity: number;
  defaultGlowStrength: number;
  defaultVisualizer: VisualizerStyle;
  beatThreshold: number;
  cameraShakeAmount: number;
  lightningEnabled: boolean;
  mandalaSpeed: number;
}

export type MandalaFrameType =
  | 'sri-yantra'
  | 'lotus-12'
  | 'rudraksha-108'
  | 'kalabhairava-rings'
  | 'shockwave-ripples';

export type DivineEmblemType =
  | 'trishul-damru'
  | 'pranava-om'
  | 'trinetra-tripundra'
  | 'nataraja-fire'
  | 'jyotirlinga-pillar'
  | 'adiyogi-kailash'
  | 'chandrashekhar-moon'
  | 'vasuki-kundalini';

export type GenreVisualizerMode =
  | 'vajra-bars'
  | 'meditation-rings'
  | 'psy-spirals'
  | 'tandav-halos';

export type DivineParticleMode =
  | 'rudra-embers'
  | 'cosmic-stardust'
  | 'vajra-lightning'
  | 'golden-diyas';

export interface VisualDNA {
  dnaKey: string;
  titleSeed: number;
  style: ShivaMusicStyle;
  sceneSequence: [DivineSceneId, DivineSceneId, DivineSceneId, DivineSceneId];
  mandalaFrame: MandalaFrameType;
  emblemType: DivineEmblemType;
  visualizerGenreMode: GenreVisualizerMode;
  particleMode: DivineParticleMode;
  backdropGradientIndex: number;
  palette: ThemePalette;
  emblemLabel: string;
  energySignature: {
    bpm: number;
    subBass: number;
    brightness: number;
    tempoMultiplier: number;
  };
}

export interface StudioSettings {
  presetId: MoodPresetId;
  sceneMode: DivineSceneMode;
  resolvedSceneId: DivineSceneId;
  autoEvolveScenes: boolean;
  aspectRatio: AspectRatioMode;
  exportQuality: ExportQualityMode;
  geometryMotif: GeometryMotif;
  customPalette: ThemePalette | null;
  visualDna?: VisualDNA | null;
  bassPulseIntensity: number; // 0 to 2
  particleDensity: number; // 0.1 to 2
  glowStrength: number; // 0 to 2
  visualizerStyle: VisualizerStyle;
  trackTitle: string;
  channelSubtitle: string;
  mantraCaption: string;
  showOverlay: boolean;
  enableGodRays: boolean;
  enableWarpTunnel: boolean;
  enableChromaticDrop: boolean;
  enableReactiveFrame: boolean;
  enableCameraShake?: boolean;
  enableMandalaOverlay?: boolean;
  enableExtraParticles?: boolean;
}

export type ShivaMusicStyle =
  | 'Heavy Bass Trap'
  | 'Aggressive Hip-Hop & Rap'
  | 'Cosmic Psy-Trance'
  | 'Cinematic Tandav Orchestral'
  | '432Hz Deep Meditation';

export interface AudioStyleAnalysis {
  style: ShivaMusicStyle;
  presetId: MoodPresetId;
  visualizerStyle: VisualizerStyle;
  bpm: number;
  subBassEnergy: number;
  transientPunch: number;
  dynamicRange: number;
  source: 'audio-buffer' | 'filename-fallback';
}

export interface AudioMetrics {
  bass: number; // 0..1 normalized (20-150Hz)
  mid: number; // 0..1 normalized (150-2500Hz)
  treble: number; // 0..1 normalized (2500Hz+)
  overall: number; // 0..1 normalized
}

export interface AiSetupResponse {
  presetId: MoodPresetId;
  trackTitle: string;
  visualizerStyle: VisualizerStyle;
  detectedStyle?: ShivaMusicStyle;
  youtubeTitle: string;
  youtubeDescription: string;
  hashtags: string[];
  youtubeTags?: string[];
}

export type BatchScheduleInterval = '1d' | '2d' | '12h';

export type BatchQueueItemStatus =
  | 'pending'
  | 'rendering'
  | 'ready'
  | 'uploading'
  | 'scheduled'
  | 'error';

export interface BatchQueueSeo {
  title: string;
  description: string;
  tags: string[];
}

export interface BatchQueueItem {
  id: string;
  file: File;
  fileName: string;
  fileSizeBytes: number;
  mainTopic: string;
  detectedStyle: ShivaMusicStyle;
  artworkId: string | null;
  vaultArtworkId: string | null;
  visualSettings: StudioSettings;
  assetPackSelection: ShivaAssetSelection | null;
  scheduledAt: number; // Unix ms
  status: BatchQueueItemStatus;
  progress: number;
  stageLabel?: string;
  errorMessage?: string;
  renderedVideoBlob: Blob | null;
  renderedVideoFilename?: string;
  thumbnailBlob: Blob | null;
  thumbnailPreviewUrl?: string | null;
  seo?: BatchQueueSeo | null;
  videoId?: string;
  studioUrl?: string;
  watchUrl?: string;
}

export interface BatchPreparedItemResult {
  videoBlob: Blob;
  filename: string;
  thumbnailBlob: Blob;
  thumbnailPreviewUrl: string;
  seo: BatchQueueSeo;
}


