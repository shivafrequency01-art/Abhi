import { MOOD_PRESETS } from '../presets/moodPresets';
import {
  GeometryMotif,
  MoodPresetId,
  StudioSettings,
  ThemePalette,
  VisualizerStyle,
} from '../types/studio';

interface CuratedSongPalette extends ThemePalette {
  suggestedPreset: MoodPresetId;
  suggestedMotif: GeometryMotif;
  suggestedVisualizer: VisualizerStyle;
  suggestedMantra: string;
}

const CURATED_PALETTES: CuratedSongPalette[] = [
  {
    themeLabel: 'Rudra Saffron & Crimson',
    primaryColor: '#FF6B00',
    secondaryColor: '#E11D48',
    accentColor: '#FACC15',
    bgGradientTop: '#1D0504',
    bgGradientBottom: '#07090F',
    suggestedPreset: 'tandav-fire',
    suggestedMotif: 'trishul-lotus',
    suggestedVisualizer: 'both',
    suggestedMantra: 'ॐ नमः शिवाय · हर हर महादेव',
  },
  {
    themeLabel: 'Bhairav Storm Indigo',
    primaryColor: '#6366F1',
    secondaryColor: '#38BDF8',
    accentColor: '#E2E8F0',
    bgGradientTop: '#0B0E28',
    bgGradientBottom: '#05060C',
    suggestedPreset: 'mahakal-storm',
    suggestedMotif: 'damaru-vortex',
    suggestedVisualizer: 'bars',
    suggestedMantra: 'ॐ कालभैरवाय नमः',
  },
  {
    themeLabel: 'Kailash Glacier Gold',
    primaryColor: '#38BDF8',
    secondaryColor: '#F59E0B',
    accentColor: '#F0F9FF',
    bgGradientTop: '#071B30',
    bgGradientBottom: '#06080F',
    suggestedPreset: 'kailash-dhyan',
    suggestedMotif: 'kailash-chakra',
    suggestedVisualizer: 'circular',
    suggestedMantra: 'ॐ त्र्यम्बकं यजामहे',
  },
  {
    themeLabel: 'Adiyogi Cosmic Cyan',
    primaryColor: '#00F0FF',
    secondaryColor: '#A855F7',
    accentColor: '#60A5FA',
    bgGradientTop: '#080C24',
    bgGradientBottom: '#04060D',
    suggestedPreset: 'cosmic-neon',
    suggestedMotif: 'cosmic-orbit',
    suggestedVisualizer: 'both',
    suggestedMantra: 'शिवोहम शिवोहम · SHIVOHAM',
  },
  {
    themeLabel: 'Agni Copper & Ember',
    primaryColor: '#F97316',
    secondaryColor: '#DC2626',
    accentColor: '#FDE047',
    bgGradientTop: '#210703',
    bgGradientBottom: '#08070B',
    suggestedPreset: 'tandav-fire',
    suggestedMotif: 'sri-yantra',
    suggestedVisualizer: 'mirror',
    suggestedMantra: 'जय श्री महाकाल',
  },
  {
    themeLabel: 'Neelkanth Emerald & Teal',
    primaryColor: '#10B981',
    secondaryColor: '#06B6D4',
    accentColor: '#FBBF24',
    bgGradientTop: '#041E1B',
    bgGradientBottom: '#05080F',
    suggestedPreset: 'kailash-dhyan',
    suggestedMotif: 'trishul-lotus',
    suggestedVisualizer: 'circular',
    suggestedMantra: 'ॐ तत्पुरुषाय विद्महे',
  },
  {
    themeLabel: 'Aghor Violet & Magenta',
    primaryColor: '#C026D3',
    secondaryColor: '#7C3AED',
    accentColor: '#22D3EE',
    bgGradientTop: '#1A0626',
    bgGradientBottom: '#06060E',
    suggestedPreset: 'cosmic-neon',
    suggestedMotif: 'damaru-vortex',
    suggestedVisualizer: 'mirror',
    suggestedMantra: 'अघोरेश्वर महादेव',
  },
  {
    themeLabel: 'Shambhu Solar Gold',
    primaryColor: '#EAB308',
    secondaryColor: '#EA580C',
    accentColor: '#FEF08A',
    bgGradientTop: '#1E1202',
    bgGradientBottom: '#07080E',
    suggestedPreset: 'tandav-fire',
    suggestedMotif: 'kailash-chakra',
    suggestedVisualizer: 'both',
    suggestedMantra: 'हर हर शम्भू',
  },
  {
    themeLabel: 'Trinetra Plasma Blue',
    primaryColor: '#2563EB',
    secondaryColor: '#00F0FF',
    accentColor: '#F43F5E',
    bgGradientTop: '#06102B',
    bgGradientBottom: '#04060C',
    suggestedPreset: 'mahakal-storm',
    suggestedMotif: 'sri-yantra',
    suggestedVisualizer: 'bars',
    suggestedMantra: 'ॐ रुद्राय नमः',
  },
  {
    themeLabel: 'Nataraja Rose & Amber',
    primaryColor: '#F43F5E',
    secondaryColor: '#FF6B00',
    accentColor: '#FDE68A',
    bgGradientTop: '#220512',
    bgGradientBottom: '#07080F',
    suggestedPreset: 'tandav-fire',
    suggestedMotif: 'cosmic-orbit',
    suggestedVisualizer: 'both',
    suggestedMantra: 'नटराज तांडव नृत्य',
  },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateThemeForSong(
  songName: string,
  durationSec: number,
  salt = 0
): Partial<StudioSettings> {
  const lower = songName.toLowerCase();
  const seed = hashString(`${lower}|${Math.round(durationSec)}|${salt}`);

  let candidates = CURATED_PALETTES;

  if (
    /tandav|rap|hip|bass|phonk|trap|kaal|bhairav|aghor|rudra|mahakal|angry|fast|rock|drill/.test(
      lower
    )
  ) {
    candidates = CURATED_PALETTES.filter(
      (p) => p.suggestedPreset === 'tandav-fire' || p.suggestedPreset === 'mahakal-storm'
    );
  } else if (
    /dhyan|meditat|calm|peace|om|mantra|kailash|flute|bansuri|ambient|chill|lofi|bhajan|aarti/.test(
      lower
    )
  ) {
    candidates = CURATED_PALETTES.filter((p) => p.suggestedPreset === 'kailash-dhyan');
  } else if (/psy|trance|edm|techno|cosmic|neon|shakti|space|future|dj|remix|beat/.test(lower)) {
    candidates = CURATED_PALETTES.filter((p) => p.suggestedPreset === 'cosmic-neon');
  }

  const chosen =
    candidates[seed % candidates.length] || CURATED_PALETTES[seed % CURATED_PALETTES.length];
  const preset = MOOD_PRESETS[chosen.suggestedPreset];

  const motifs: GeometryMotif[] = [
    'trishul-lotus',
    'sri-yantra',
    'damaru-vortex',
    'kailash-chakra',
    'cosmic-orbit',
  ];
  const visualizers: VisualizerStyle[] = ['circular', 'bars', 'mirror', 'both'];

  const geometryMotif =
    salt === 0 ? chosen.suggestedMotif : motifs[(seed + salt) % motifs.length];
  const visualizerStyle =
    salt === 0 ? chosen.suggestedVisualizer : visualizers[(seed + salt * 3) % visualizers.length];

  return {
    presetId: preset.id,
    geometryMotif,
    visualizerStyle,
    mantraCaption: chosen.suggestedMantra,
    customPalette: {
      themeLabel: chosen.themeLabel,
      primaryColor: chosen.primaryColor,
      secondaryColor: chosen.secondaryColor,
      accentColor: chosen.accentColor,
      bgGradientTop: chosen.bgGradientTop,
      bgGradientBottom: chosen.bgGradientBottom,
    },
    bassPulseIntensity: preset.defaultBassPulse,
    particleDensity: preset.defaultParticleDensity,
    glowStrength: preset.defaultGlowStrength,
    enableGodRays: true,
    enableWarpTunnel: true,
    enableChromaticDrop: true,
    enableReactiveFrame: true,
  };
}
