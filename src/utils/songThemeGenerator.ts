import { GoogleGenAI, Type } from '@google/genai';
import { MOOD_PRESETS } from '../presets/moodPresets';
import {
  AiSetupResponse,
  GeometryMotif,
  MoodPresetId,
  ShivaMusicStyle,
  StudioSettings,
  ThemePalette,
  VisualizerStyle,
} from '../types/studio';
import { getPresetForShivaStyle } from './audioStyleDetector';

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
    suggestedVisualizer: 'circular',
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
    suggestedVisualizer: 'circular',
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
    suggestedVisualizer: 'circular',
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
    suggestedVisualizer: 'circular',
    suggestedMantra: 'नटराज तांडव नृत्य',
  },
];

export const DEFAULT_MAIN_TOPIC = 'Mahakal Ka Raudra Roop';
export const DEFAULT_SHIVA_STYLE: ShivaMusicStyle = 'Heavy Bass Trap';

export function buildLiveYouTubeTitle(
  mainTopic: string,
  style: ShivaMusicStyle = DEFAULT_SHIVA_STYLE
): string {
  const topic = mainTopic.trim() || DEFAULT_MAIN_TOPIC;
  return `🔱 ${topic} | ${style} | SHIVA FREQUENCY`;
}

export const SHIVA_MASTER_TAGS: string[] = [
  'Shiva Frequency',
  'The 100 Sounds of Mahadev',
  'Mahakal Song',
  'Shiv Tandav Bass Boosted',
  'Har Har Mahadev',
  'Adiyogi Music',
  'Shiv Puran Katha',
  'Spiritual Trap Music',
  'Mahadev Rap',
  'Shiva 432Hz Meditation',
  'Rudra Tandav Trance',
  'Bholenath Status',
  'Shivratri Special Song',
  'Lord Shiva Psytrance',
  'Mahakal Workout Music',
  'Shiva Stotram Remix',
  'Cosmic Shiva Vibration',
  'Devotional Bass Music',
  'Shiv Shankar Song',
  'Mahadev Tandav Beat',
  'Om Namah Shivaya Trance',
  'Shiv Bhakti Music',
];

export const SHIVA_MASTER_HASHTAGS: string[] = [
  '#ShivaFrequency',
  '#HarHarMahadev',
  '#Mahakal',
  '#LordShiva',
  '#Adiyogi',
  '#ShivTandav',
  '#Mahadev',
  '#100SoundsOfMahadev',
  '#SpiritualTrap',
  '#432Hz',
  '#ShivPuran',
  '#Bholenath',
  '#DevotionalBass',
  '#ShivaMusic',
  '#OmNamahShivaya',
];

export const SHIVA_MASTER_HASHTAGS_LINE = SHIVA_MASTER_HASHTAGS.join(' ');

export const SHIVA_MASTER_DESCRIPTION_BODY = `Welcome to SHIVA FREQUENCY — Ancient Divine Energy × Modern Sound × Cosmic Vibration. 🔱🌌

We are a modern spiritual music label bringing the authentic stories, cosmic power, and timeless wisdom of Lord Shiva from the Shiv Puran and Vedas into the modern era. Here, ancient devotion meets world-class sound design—fusing Cinematic Orchestral, Spiritual Trap, Deep Bass Rap, Psy-Trance, Rock, and 432Hz Meditation frequencies.

⏱️ Chapters:
00:00 Sacred Invocation
00:30 Cosmic Bass Drop & Tandav Resonance
02:00 Divine Climax & Meditation Fade

🔥 Flagship Project: THE 100 SOUNDS OF MAHADEV
• Adiyogi & Cosmic Origin
• Authentic Shiv Puran Gathayein
• Dwadash Jyotirlinga & Rudra Avatars
• Maha-Stotram & Mantra Fusions
• Yogic Vigyan, Kundalini & Moksha

🎧 Perfect for workout motivation, deep focus, meditation, or pure devotional energy. Plug in your headphones and feel the vibration.

🔔 Subscribe to SHIVA FREQUENCY and turn on notifications to experience every chapter of Mahadev's cosmic frequency.

Har Har Mahadev 🔱`;

const TITLE_LINE_SUFFIX = '— Official Audio & Visualizer | SHIVA FREQUENCY';

export function formatDescriptionTitleLine(title: string): string {
  const cleaned = (title || DEFAULT_MAIN_TOPIC)
    .replace(/\s*\|\s*shiva\s+frequency\s*$/i, '')
    .replace(/^[🔱🔥⚡🌌🕉️\s]+/, '')
    .replace(/\s*—\s*Official Audio & Visualizer.*$/i, '')
    .trim();
  const displayTitle = cleaned || DEFAULT_MAIN_TOPIC;
  return `🔱 ${displayTitle} ${TITLE_LINE_SUFFIX}`;
}

export function buildMasterDescription(
  title: string,
  customHook?: string,
  customTimestamps?: string
): string {
  const sections: string[] = [formatDescriptionTitleLine(title)];

  const cleanHook = customHook?.trim();
  if (cleanHook) {
    sections.push(cleanHook);
  }

  const cleanTimestamps = customTimestamps?.trim();
  if (cleanTimestamps) {
    const formattedTs = /^⏱️|timestamps:/i.test(cleanTimestamps)
      ? cleanTimestamps
      : `⏱️ Track Timestamps:\n${cleanTimestamps}`;
    sections.push(formattedTs);
  }

  sections.push(SHIVA_MASTER_DESCRIPTION_BODY);
  sections.push(SHIVA_MASTER_HASHTAGS_LINE);

  return sections.join('\n\n');
}

export function syncDescriptionTitleLine(description: string, newTitle: string): string {
  const nextFirstLine = formatDescriptionTitleLine(newTitle);
  if (!description || !description.trim()) {
    return buildMasterDescription(newTitle);
  }
  const lines = description.split('\n');
  if (
    lines[0].trim().startsWith('🔱') ||
    lines[0].includes('Official Audio & Visualizer')
  ) {
    lines[0] = nextFirstLine;
    return lines.join('\n');
  }
  return `${nextFirstLine}\n\n${description}`;
}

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

/**
 * Cleans uploaded filenames or raw strings into a crisp, properly capitalized topic.
 * e.g. "goonja_bhramhanaad.mp4" -> "Goonja Bhramhanaad"
 */
export function cleanSongFilename(raw: string): string {
  if (!raw) return '';
  const withoutExt = raw.trim().replace(/\.[^/.]+$/, '');
  const spaced = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!spaced) return '';

  return spaced
    .split(' ')
    .map((word) => {
      if (!word) return '';
      if (/^\d+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .filter(Boolean)
    .join(' ');
}

export function resolveClientGeminiKey(userSavedKey?: string): string {
  const manual = userSavedKey?.trim() || '';
  if (manual && manual !== 'MY_GEMINI_API_KEY') return manual;

  const viteEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as { env?: Record<string, string | undefined> }).env
      : undefined;
  const viteKey = viteEnv?.VITE_GEMINI_API_KEY?.trim() || '';
  if (viteKey && viteKey !== 'MY_GEMINI_API_KEY') return viteKey;

  const procEnv = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const procKey = procEnv?.GEMINI_API_KEY?.trim() || '';
  if (procKey && procKey !== 'MY_GEMINI_API_KEY') return procKey;

  return '';
}

function mergeMasterAndSongTags(rawSongTags: string[], maxChars = 489): string[] {
  const masterSet = new Set(SHIVA_MASTER_TAGS.map((t) => t.toLowerCase()));
  const extraPool: string[] = [];
  const seenExtra = new Set<string>();

  for (const raw of rawSongTags) {
    const cleaned = raw.replace(/^#+/, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (masterSet.has(key) || seenExtra.has(key)) continue;
    seenExtra.add(key);
    extraPool.push(cleaned);
  }

  const songSpecific = extraPool.slice(0, 3);
  const masterWorking = [...SHIVA_MASTER_TAGS];
  const calcLen = (arr: string[]) => arr.join(', ').length;

  const fittedExtras: string[] = [];
  for (const extra of songSpecific) {
    while (
      masterWorking.length > 10 &&
      calcLen([...masterWorking, ...fittedExtras, extra]) > maxChars
    ) {
      masterWorking.pop();
    }
    if (calcLen([...masterWorking, ...fittedExtras, extra]) <= maxChars) {
      fittedExtras.push(extra);
    }
  }

  const combined = [...masterWorking, ...fittedExtras];
  while (combined.length > 1 && calcLen(combined) > maxChars) {
    combined.pop();
  }
  return combined;
}

function formatViralShivaTitle(
  topic: string,
  style: ShivaMusicStyle,
  rawPowerSubtitle: string,
  rawFallbackTitle?: string
): string {
  const suffix = ' | SHIVA FREQUENCY';
  const mainCaps = (topic || DEFAULT_MAIN_TOPIC)
    .replace(/[🔥🔱⚡]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  // Extract a clean power subtitle combining detected style + vibe
  let subtitle = rawPowerSubtitle
    .replace(/[🔥🔱]/g, '')
    .replace(/\|\s*shiva\s+frequency/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!subtitle && rawFallbackTitle) {
    const segments = rawFallbackTitle
      .split('|')
      .map((s) => s.trim())
      .filter((s) => s && !/shiva\s+frequency/i.test(s));
    if (segments.length >= 2) {
      subtitle = segments[1];
    }
  }

  if (!subtitle) {
    subtitle = `${style} Tandav Resonance`;
  } else if (!subtitle.toLowerCase().includes(style.toLowerCase().split(' ')[0])) {
    subtitle = `${style} · ${subtitle}`;
  }

  const prefix = `🔥 ${mainCaps} | `;
  const maxSubtitleLen = Math.max(12, 100 - prefix.length - suffix.length);
  if (subtitle.length > maxSubtitleLen) {
    subtitle = subtitle.slice(0, maxSubtitleLen).trim();
  }

  const candidate = `${prefix}${subtitle}${suffix}`;
  if (candidate.length <= 100) return candidate;

  const trimmedMain = mainCaps.slice(0, Math.max(12, 100 - suffix.length - style.length - 6)).trim();
  return `🔥 ${trimmedMain} | ${style}${suffix}`;
}

function normalizeProSeoResponse(
  parsed: Record<string, unknown>,
  fallbackTopic: string,
  style: ShivaMusicStyle = DEFAULT_SHIVA_STYLE
): AiSetupResponse {
  const validPresets: MoodPresetId[] = [
    'tandav-fire',
    'mahakal-storm',
    'kailash-dhyan',
    'cosmic-neon',
  ];
  const validVisualizers: VisualizerStyle[] = ['circular', 'bars', 'mirror', 'both'];

  const stylePreset = getPresetForShivaStyle(style);
  const presetId = validPresets.includes(parsed.presetId as MoodPresetId)
    ? (parsed.presetId as MoodPresetId)
    : stylePreset.presetId;

  const visualizerStyle = validVisualizers.includes(parsed.visualizerStyle as VisualizerStyle)
    ? (parsed.visualizerStyle as VisualizerStyle)
    : stylePreset.visualizerStyle;

  const trackTitle = String(parsed.trackTitle || fallbackTopic)
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);

  const youtubeTitle = formatViralShivaTitle(
    fallbackTopic,
    style,
    String(parsed.powerSubtitle || ''),
    String(parsed.youtubeTitle || '')
  );

  const songHook =
    String(parsed.songHook || '').trim() ||
    `Har dhadkan mein Mahadev ki dhwani, jab ${fallbackTopic} ki resonance rooh tak utarti hai.\nExperience this ${style} cosmic journey exclusively on SHIVA FREQUENCY.`;

  const trackTimestamps =
    String(parsed.trackTimestamps || '').trim() ||
    `⏱️ Track Timestamps:\n00:00 Intro — Sacred Invocation (${fallbackTopic})\n00:30 Drop — ${style} Resonance\n01:45 Climax — Mahadev Frequency`;

  const youtubeDescription = buildMasterDescription(youtubeTitle, songHook, trackTimestamps);

  const rawSongTags = Array.isArray(parsed.youtubeTags)
    ? parsed.youtubeTags.map((t) => String(t))
    : [];

  const youtubeTags = mergeMasterAndSongTags(rawSongTags, 489);

  return {
    presetId,
    trackTitle,
    visualizerStyle,
    detectedStyle: style,
    youtubeTitle,
    youtubeDescription,
    hashtags: SHIVA_MASTER_HASHTAGS,
    youtubeTags,
  };
}

export const PRO_SEO_SYSTEM_PROMPT = `You are a viral YouTube Music SEO strategist & devotional cinematic producer for the channel "SHIVA FREQUENCY".`;

export function buildProSeoUserPrompt(
  topic: string,
  style: ShivaMusicStyle = DEFAULT_SHIVA_STYLE
): string {
  const mappedPreset = getPresetForShivaStyle(style).presetId;
  return `Analyze this track:
- Main Topic: "${topic}"
- Detected Audio Style: "${style}"
- Recommended Visual Preset: "${mappedPreset}"

1. Confirm or choose the best visual mood preset from these exact IDs:
- "tandav-fire" (Heavy Bass Trap / Cinematic Tandav Orchestral)
- "mahakal-storm" (Aggressive Hip-Hop & Rap / Dark Rudra lightning energy)
- "kailash-dhyan" (432Hz Deep Meditation / Calm Devotional)
- "cosmic-neon" (Cosmic Psy-Trance / Futuristic space energy)

2. Choose the best audio visualizer style from: "circular", "bars", "mirror", "both".

3. Generate song-specific YouTube SEO fields:
- trackTitle: Short, impactful uppercase title for the video canvas overlay (2–5 words).
- powerSubtitle: A punchy 3–6 word style & power subtitle incorporating "${style}" (e.g. "${style} Tandav Vibration").
- youtubeTitle: Strictly formatted as "🔥 ${topic.toUpperCase()} | {Detected Style & Power Subtitle} | SHIVA FREQUENCY" (under 95 chars).
- songHook: Exactly 2 energetic/emotional lines (Hinglish + English mix) tailored specifically to "${topic}" and "${style}".
- trackTimestamps: Clean 3–4 track timestamp lines tailored to "${topic}" starting with 00:00.
- youtubeTags: Exactly 2–3 concise song-specific search keywords tailored to "${topic}" (plain phrases without #).`;
}

const PRIMARY_GEMINI_MODEL = 'gemini-3.7-flash';
const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

function isModelNotFoundError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === 'string') {
    return /404|NOT_FOUND|model.*not found|not found for API version|not supported for generateContent/i.test(
      err
    );
  }
  if (typeof err === 'object') {
    const obj = err as { status?: unknown; code?: unknown; message?: unknown };
    if (obj.status === 404 || obj.code === 404) return true;
    const msg = typeof obj.message === 'string' ? obj.message : String(err);
    return /404|NOT_FOUND|model.*not found|not found for API version|not supported for generateContent/i.test(
      msg
    );
  }
  return false;
}

export async function generateProYouTubeSeo(options: {
  topic: string;
  style?: ShivaMusicStyle;
  userApiKey?: string;
}): Promise<AiSetupResponse> {
  const cleanTopic = options.topic.trim() || DEFAULT_MAIN_TOPIC;
  const style = options.style || DEFAULT_SHIVA_STYLE;
  const clientApiKey = resolveClientGeminiKey(options.userApiKey);

  if (clientApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: clientApiKey });
      const requestBase = {
        contents: buildProSeoUserPrompt(cleanTopic, style),
        config: {
          systemInstruction: PRO_SEO_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              presetId: {
                type: Type.STRING,
                description:
                  'One of: tandav-fire, mahakal-storm, kailash-dhyan, cosmic-neon',
              },
              trackTitle: {
                type: Type.STRING,
                description: 'Short uppercase title for the video canvas overlay (2-5 words).',
              },
              visualizerStyle: {
                type: Type.STRING,
                description: 'One of: circular, bars, mirror, both',
              },
              powerSubtitle: {
                type: Type.STRING,
                description: `Short 3-6 word power subtitle including "${style}".`,
              },
              youtubeTitle: {
                type: Type.STRING,
                description:
                  'Strict format: "🔥 MAIN TOPIC IN CAPS | Detected Style & Power Subtitle | SHIVA FREQUENCY".',
              },
              songHook: {
                type: Type.STRING,
                description:
                  '2-line emotional/energetic Hinglish + English song-specific hook.',
              },
              trackTimestamps: {
                type: Type.STRING,
                description:
                  '3-4 clean track timestamp lines starting with 00:00.',
              },
              youtubeTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '2-3 concise song-specific search tags (plain phrases without #).',
              },
            },
            required: [
              'presetId',
              'trackTitle',
              'visualizerStyle',
              'powerSubtitle',
              'youtubeTitle',
              'songHook',
              'trackTimestamps',
              'youtubeTags',
            ],
          },
        },
      };

      let response;
      try {
        response = await ai.models.generateContent({
          model: PRIMARY_GEMINI_MODEL,
          ...requestBase,
        });
      } catch (primaryErr) {
        if (!isModelNotFoundError(primaryErr)) {
          throw primaryErr;
        }
        response = await ai.models.generateContent({
          model: FALLBACK_GEMINI_MODEL,
          ...requestBase,
        });
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response. Please try again.');
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      return normalizeProSeoResponse(parsed, cleanTopic, style);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini API request failed.';
      if (/api key|403|401|permission/i.test(msg)) {
        throw new Error(
          `Gemini API error: ${msg}. Check your Gemini API key in "Gemini API Key" settings below.`
        );
      }
      throw new Error(`Gemini SEO failed: ${msg}`);
    }
  }

  // Fallback to backend /api/ai-setup if running on full-stack server with GEMINI_API_KEY
  try {
    const res = await fetch('/api/ai-setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: cleanTopic, style }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        'Gemini API key is missing. Open "Gemini API Key (Vercel / Custom)" below, paste your Gemini API key, and click Save.'
      );
    }

    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      const serverErr = typeof data?.error === 'string' ? data.error : '';
      if (
        res.status === 500 &&
        serverErr.toLowerCase().includes('gemini api key is not configured')
      ) {
        throw new Error(
          'Gemini API key is missing. Open "Gemini API Key (Vercel / Custom)" below, paste your key, and click Save (or set VITE_GEMINI_API_KEY).'
        );
      }
      throw new Error(serverErr || `SEO generation failed (${res.status}).`);
    }

    return normalizeProSeoResponse(data, cleanTopic, style);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message.includes('Failed to fetch')) {
        throw new Error(
          'Gemini API key is missing or server is unreachable. Paste your Gemini API key below to run directly in browser.'
        );
      }
      throw err;
    }
    throw new Error('Failed to generate YouTube SEO metadata.');
  }
}
