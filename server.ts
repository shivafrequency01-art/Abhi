import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { handleYoutubeAuth } from './api/youtube/auth.js';
import { handleYoutubeCallback } from './api/youtube/callback.js';
import { handleYoutubeStatus } from './api/youtube/status.js';
import { handleYoutubeRefresh } from './api/youtube/refresh.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/youtube/auth', (req, res) => {
    void handleYoutubeAuth(
      {
        method: req.method,
        headers: req.headers,
        query: req.query as Record<string, string | string[] | undefined>,
      },
      res
    );
  });

  app.get('/api/youtube/callback', (req, res) => {
    void handleYoutubeCallback(
      {
        method: req.method,
        headers: req.headers,
        query: req.query as Record<string, string | string[] | undefined>,
      },
      res
    );
  });

  app.get('/api/youtube/status', (req, res) => {
    void handleYoutubeStatus(
      {
        method: req.method,
        headers: req.headers,
        query: req.query as Record<string, string | string[] | undefined>,
      },
      res
    );
  });

  app.post('/api/youtube/refresh', (req, res) => {
    void handleYoutubeRefresh(
      {
        method: req.method,
        headers: req.headers,
        body: req.body,
      },
      res
    );
  });

  app.post('/api/ai-setup', async (req, res) => {
    const theme = typeof req.body?.theme === 'string' ? req.body.theme.trim() : '';
    const style =
      typeof req.body?.style === 'string' && req.body.style.trim()
        ? req.body.style.trim()
        : 'Heavy Bass Trap';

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
Analyze this track:
- Main Topic: "${theme}"
- Detected Audio Style: "${style}"

Choose the single best visual mood preset from these exact IDs:
- "tandav-fire" (Heavy Bass Trap / Cinematic Tandav Orchestral)
- "mahakal-storm" (Aggressive Hip-Hop & Rap / Dark Rudra lightning energy)
- "kailash-dhyan" (432Hz Deep Meditation / Calm Devotional)
- "cosmic-neon" (Cosmic Psy-Trance / Futuristic space energy)

Choose the best audio visualizer style from these exact values:
- "circular"
- "bars"
- "mirror"
- "both"

Generate song-specific YouTube SEO fields:
- trackTitle: Crisp uppercase Track Title for the video canvas overlay (2-5 impactful words).
- powerSubtitle: Punchy 3-6 word style & power subtitle incorporating "${style}" (e.g. "${style} Tandav Resonance").
- youtubeTitle: Strictly formatted as "🔥 ${theme.toUpperCase()} | {Detected Style & Power Subtitle} | SHIVA FREQUENCY" (under 95 chars).
- songHook: Exactly 2 energetic/emotional lines (Hinglish + English mix) tailored specifically to "${theme}" and "${style}".
- trackTimestamps: Clean 3-4 track timestamp lines tailored to "${theme}" starting with 00:00.
- youtubeTags: Exactly 2-3 concise song-specific search keywords tailored to "${theme}" (plain phrases without #).`,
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
              powerSubtitle: {
                type: Type.STRING,
                description: `Punchy 3-6 word power subtitle including "${style}".`,
              },
              youtubeTitle: {
                type: Type.STRING,
                description:
                  'Strict format: "🔥 MAIN TOPIC IN CAPS | Detected Style & Power Subtitle | SHIVA FREQUENCY".',
              },
              songHook: {
                type: Type.STRING,
                description:
                  '2-line Hinglish + English song-specific emotional/energetic hook.',
              },
              trackTimestamps: {
                type: Type.STRING,
                description: '3-4 clean track timestamp lines starting with 00:00.',
              },
              youtubeTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 concise song-specific search tags without #.',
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
        detectedStyle: style,
        powerSubtitle: String(parsed.powerSubtitle || ''),
        youtubeTitle: String(parsed.youtubeTitle || theme),
        songHook: String(parsed.songHook || ''),
        trackTimestamps: String(parsed.trackTimestamps || ''),
        youtubeDescription: String(parsed.songHook || ''),
        hashtags: [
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
        ],
        youtubeTags: Array.isArray(parsed.youtubeTags)
          ? parsed.youtubeTags.map((t: unknown) => String(t).replace(/^#/, '').trim()).filter(Boolean)
          : [],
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
