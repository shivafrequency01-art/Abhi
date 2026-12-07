import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai-setup', async (req, res) => {
    const theme = typeof req.body?.theme === 'string' ? req.body.theme.trim() : '';

    if (!theme) {
      res.status(400).json({ error: 'Please enter a song name or Shiv Puran theme.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(500).json({
        error: 'Gemini API key is not configured. Please verify your key in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const requestBase = {
        contents: `You are a viral YouTube Music SEO strategist & devotional cinematic producer for the channel "SHIVA FREQUENCY".
Analyze this song topic / title: "${theme}"

Choose the single best visual mood preset from these exact IDs:
- "tandav-fire" (Heavy Bass / Rap / Hip-Hop / Intense Tandav energy)
- "mahakal-storm" (Aggressive Trap / Dark / Rudra / Kaal Bhairav lightning energy)
- "kailash-dhyan" (Calm Devotional / Ambient / Om Namah Shivaya / Meditation)
- "cosmic-neon" (Psytrance / Futuristic / Shiv Shakti / Cosmic space energy)

Choose the best audio visualizer style from these exact values:
- "circular"
- "bars"
- "mirror"
- "both"

Generate viral-ready YouTube Music SEO metadata:
- trackTitle: Crisp uppercase Track Title for the video canvas overlay (2-5 impactful words).
- youtubeTitle: 60-95 characters total. High-CTR YouTube Music title with power words + 1-2 relevant emojis + ending with "| Shiva Frequency" (e.g. "🔥 GOONJA BRAHMNAAD | Heavy Bass Mahakal Tandav Trance | Shiva Frequency").
- youtubeDescription: Full structured description containing:
  1) 2-line emotional/energetic Hinglish + English hook
  2) Track vibe & headphones recommendation
  3) Clean timestamps (00:00 Intro, 00:30 Bass Drop, 01:30 Climax)
  4) Subscribe & Bell CTA for SHIVA FREQUENCY
  5) 6-8 targeted hashtags at the bottom (#ShivaFrequency #Mahakal #HarHarMahadev ...)
- hashtags: 6-8 targeted hashtags starting with #.
- youtubeTags: 15-20 high-search Hindi/Hinglish and English keywords (plain phrases without #), keeping total comma-separated length strictly under 480 characters.`,
        config: {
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
                description: 'Short, impactful uppercase title for the video canvas overlay.',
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
                  'Structured Hinglish/English description with hook, headphones rec, timestamps, SHIVA FREQUENCY CTA, and 6-8 hashtags.',
              },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'List of 6-8 YouTube hashtags starting with #.',
              },
              youtubeTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Array of 15-20 Hindi/Hinglish and English search tags under 480 characters total.',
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

      const isModelNotFoundError = (err: unknown): boolean => {
        if (!err || typeof err !== 'object') {
          return (
            typeof err === 'string' &&
            /404|NOT_FOUND|model.*not found|not found for API version|not supported for generateContent/i.test(
              err
            )
          );
        }
        const obj = err as { status?: unknown; code?: unknown; message?: unknown };
        if (obj.status === 404 || obj.code === 404) return true;
        const msg = typeof obj.message === 'string' ? obj.message : String(err);
        return /404|NOT_FOUND|model.*not found|not found for API version|not supported for generateContent/i.test(
          msg
        );
      };

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.7-flash',
          ...requestBase,
        });
      } catch (primaryErr) {
        if (!isModelNotFoundError(primaryErr)) {
          throw primaryErr;
        }
        response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          ...requestBase,
        });
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const validPresets = ['tandav-fire', 'mahakal-storm', 'kailash-dhyan', 'cosmic-neon'];
      const validVisualizers = ['circular', 'bars', 'mirror', 'both'];

      res.json({
        presetId: validPresets.includes(parsed.presetId) ? parsed.presetId : 'tandav-fire',
        trackTitle: String(parsed.trackTitle || theme).toUpperCase().slice(0, 48),
        visualizerStyle: validVisualizers.includes(parsed.visualizerStyle)
          ? parsed.visualizerStyle
          : 'both',
        youtubeTitle: String(parsed.youtubeTitle || theme),
        youtubeDescription: String(parsed.youtubeDescription || ''),
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.map((h: unknown) => {
              const s = String(h).trim();
              return s.startsWith('#') ? s : `#${s}`;
            })
          : ['#ShivaFrequency', '#Mahakal', '#HarHarMahadev'],
        youtubeTags: Array.isArray(parsed.youtubeTags)
          ? parsed.youtubeTags.map((t: unknown) => String(t).replace(/^#/, '').trim()).filter(Boolean)
          : ['Shiva Frequency', 'Mahakal Tandav', 'Shiv Bass Boosted', 'Devotional Music'],
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to generate AI setup.';
      console.error('Gemini AI Setup Error:', error);
      res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SHIVA FREQUENCY Studio running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
