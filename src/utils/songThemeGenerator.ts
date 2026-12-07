import { GoogleGenAI, Type } from '@google/genai';
import { MOOD_PRESETS } from '../presets/moodPresets';
import {
  AiSetupResponse,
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

const DEFAULT_FALLBACK_TAGS = [
  'Shiva Frequency',
  'Mahakal Tandav Bass',
  'Shiv Tandav Song',
  'Har Har Mahadev',
  'Bholenath DJ Remix',
  'Om Namah Shivaya',
  'Shiv Bhajan Bass',
  'Mahadev Trance',
  'Devotional EDM',
  'Shivratri Special Song',
  'Rudra Tandav',
  'Agni Tandav Beat',
  'Shiva Meditation Music',
  'Mahakal Status Song',
  'Indian Psytrance',
  'Lord Shiva Music',
];

function fitTagsUnderLimit(rawTags: string[], maxChars = 475, maxCount = 20): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  let runningLength = 0;

  const tryPush = (candidate: string) => {
    if (result.length >= maxCount) return;
    const cleaned = candidate.replace(/^#+/, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;

    const addedLen = result.length === 0 ? cleaned.length : cleaned.length + 2; // ", "
    if (runningLength + addedLen > maxChars) return;

    seen.add(key);
    result.push(cleaned);
    runningLength += addedLen;
  };

  for (const tag of rawTags) {
    tryPush(tag);
  }
  if (result.length < 15) {
    for (const fallback of DEFAULT_FALLBACK_TAGS) {
      tryPush(fallback);
      if (result.length >= 16) break;
    }
  }

  return result;
}

function normalizeYouTubeTitle(rawTitle: string, topic: string): string {
  let title = (rawTitle || `🔥 ${topic.toUpperCase()} | Heavy Bass Mahakal Trance | Shiva Frequency`)
    .replace(/\s+/g, ' ')
    .trim();

  if (!/shiva frequency/i.test(title)) {
    const suffix = ' | Shiva Frequency';
    if (title.length + suffix.length <= 95) {
      title = `${title}${suffix}`;
    } else {
      title = `${title.slice(0, 95 - suffix.length).trim()}${suffix}`;
    }
  }

  if (title.length > 95) {
    const idx = title.toLowerCase().lastIndexOf('| shiva frequency');
    if (idx > 20) {
      const suffix = ' | Shiva Frequency';
      const head = title.slice(0, idx).trim();
      title = `${head.slice(0, 95 - suffix.length).trim()}${suffix}`;
    } else {
      title = title.slice(0, 95).trim();
    }
  }

  return title;
}

function normalizeProSeoResponse(
  parsed: Record<string, unknown>,
  fallbackTopic: string
): AiSetupResponse {
  const validPresets: MoodPresetId[] = [
    'tandav-fire',
    'mahakal-storm',
    'kailash-dhyan',
    'cosmic-neon',
  ];
  const validVisualizers: VisualizerStyle[] = ['circular', 'bars', 'mirror', 'both'];

  const presetId = validPresets.includes(parsed.presetId as MoodPresetId)
    ? (parsed.presetId as MoodPresetId)
    : 'tandav-fire';

  const visualizerStyle = validVisualizers.includes(parsed.visualizerStyle as VisualizerStyle)
    ? (parsed.visualizerStyle as VisualizerStyle)
    : 'both';

  const trackTitle = String(parsed.trackTitle || fallbackTopic)
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);

  const youtubeTitle = normalizeYouTubeTitle(String(parsed.youtubeTitle || ''), fallbackTopic);

  const rawHashtags = Array.isArray(parsed.hashtags)
    ? parsed.hashtags
        .map((h) => {
          const s = String(h).trim().replace(/\s+/g, '');
          if (!s) return '';
          return s.startsWith('#') ? s : `#${s}`;
        })
        .filter(Boolean)
    : [];

  const defaultHashtags = [
    '#ShivaFrequency',
    '#Mahakal',
    '#HarHarMahadev',
    '#ShivTandav',
    '#Bholenath',
    '#OmNamahShivaya',
    '#Mahadev',
  ];

  const hashtags = Array.from(
    new Set(rawHashtags.length >= 6 ? rawHashtags : [...rawHashtags, ...defaultHashtags])
  ).slice(0, 8);

  let youtubeDescription = String(parsed.youtubeDescription || '').trim();
  if (!youtubeDescription) {
    youtubeDescription = `Mahakal ki aisi dhwani jo har dhadkan mein Shiva ki shakti jaga de. Feel the cosmic vibration of ${fallbackTopic} on SHIVA FREQUENCY.\n\n🎧 Best experienced with headphones or deep bass speakers for full 3D resonance.\n\n⏱️ Timestamps:\n00:00 Intro — Sacred Mantra Awakening\n00:30 Bass Drop — Tandav Frequency\n01:30 Cosmic Resonance — Climax\n\n🔔 Subscribe to SHIVA FREQUENCY and hit the bell icon for daily devotional bass & cosmic trance drops!`;
  }
  if (!/#\w+/.test(youtubeDescription)) {
    youtubeDescription = `${youtubeDescription}\n\n${hashtags.join(' ')}`;
  }

  const rawTags = Array.isArray(parsed.youtubeTags)
    ? parsed.youtubeTags.map((t) => String(t))
    : hashtags.map((h) => h.replace(/^#/, ''));

  const youtubeTags = fitTagsUnderLimit(rawTags, 475, 20);

  return {
    presetId,
    trackTitle,
    visualizerStyle,
    youtubeTitle,
    youtubeDescription,
    hashtags,
    youtubeTags,
  };
}

export const PRO_SEO_SYSTEM_PROMPT = `You are a viral YouTube Music SEO strategist & devotional cinematic producer for the channel "SHIVA FREQUENCY".`;

export function buildProSeoUserPrompt(topic: string): string {
  return `Analyze this song topic / title: "${topic}"

1. Choose the best visual mood preset from these exact IDs:
- "tandav-fire" (Heavy Bass / Rap / Hip-Hop / Intense Tandav energy)
- "mahakal-storm" (Aggressive Trap / Dark / Rudra / Kaal Bhairav lightning energy)
- "kailash-dhyan" (Calm Devotional / Ambient / Om Namah Shivaya / Meditation)
- "cosmic-neon" (Psytrance / Futuristic / Shiv Shakti / Cosmic space energy)

2. Choose the best audio visualizer style from: "circular", "bars", "mirror", "both".

3. Generate viral-ready YouTube Music SEO metadata:
- trackTitle: Short, impactful uppercase title for the video canvas overlay (2–5 words).
- youtubeTitle: 60–95 characters total. High-CTR YouTube Music title with power words + 1–2 relevant emojis + ending with "| Shiva Frequency" (e.g. "🔥 GOONJA BRAHMNAAD | Heavy Bass Mahakal Tandav Trance | Shiva Frequency").
- youtubeDescription: Full structured, engaging description containing:
  * 2-line emotional/energetic Hinglish + English hook
  * Track vibe & headphones recommendation (e.g. "🎧 Best experienced with headphones...")
  * Clean timestamps (00:00 Intro, 00:30 Bass Drop, 01:30 Climax)
  * Subscribe & Bell CTA for SHIVA FREQUENCY
  * 6–8 targeted hashtags at the bottom (#ShivaFrequency #Mahakal #HarHarMahadev ...)
- hashtags: 6–8 targeted hashtags starting with #.
- youtubeTags: 15–20 high-search keywords mixing Hindi/Hinglish and English (plain phrases without #), keeping the comma-separated total strictly under 480 characters.`;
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
  userApiKey?: string;
}): Promise<AiSetupResponse> {
  const cleanTopic = options.topic.trim();
  if (!cleanTopic) {
    throw new Error('Please enter a song theme or upload an audio/video file first.');
  }

  const clientApiKey = resolveClientGeminiKey(options.userApiKey);

  if (clientApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: clientApiKey });
      const requestBase = {
        contents: buildProSeoUserPrompt(cleanTopic),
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
              youtubeTitle: {
                type: Type.STRING,
                description:
                  '60-95 char high-CTR YouTube Music title with 1-2 emojis ending with "| Shiva Frequency".',
              },
              youtubeDescription: {
                type: Type.STRING,
                description:
                  'Structured description with 2-line Hinglish+English hook, headphones recommendation, timestamps, SHIVA FREQUENCY Subscribe CTA, and 6-8 hashtags at the bottom.',
              },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '6-8 targeted hashtags starting with #.',
              },
              youtubeTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '15-20 Hindi/Hinglish and English high-search keywords under 480 characters total.',
              },
            },
            required: [
              'presetId',
              'trackTitle',
              'visualizerStyle',
              'youtubeTitle',
              'youtubeDescription',
              'hashtags',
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
      return normalizeProSeoResponse(parsed, cleanTopic);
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
      body: JSON.stringify({ theme: cleanTopic }),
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

    return normalizeProSeoResponse(data, cleanTopic);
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
