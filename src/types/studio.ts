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

export interface StudioSettings {
  presetId: MoodPresetId;
  aspectRatio: AspectRatioMode;
  exportQuality: ExportQualityMode;
  geometryMotif: GeometryMotif;
  customPalette: ThemePalette | null;
  bassPulseIntensity: number; // 0 to 2
  particleDensity: number; // 0.1 to 2
  glowStrength: number; // 0 to 2
  visualizerStyle: VisualizerStyle;
  trackTitle: string;
  channelSubtitle: string;
  mantraCaption: string;
  showOverlay: boolean;
  useSourceVideoBg: boolean;
  enableGodRays: boolean;
  enableWarpTunnel: boolean;
  enableChromaticDrop: boolean;
  enableReactiveFrame: boolean;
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
