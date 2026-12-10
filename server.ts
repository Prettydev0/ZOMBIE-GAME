import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const narrationCache = new Map<string, string>();
const claimedSpinTokens = new Map<string, { segmentId: string; claimedAt: number }>();
let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedAiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasGeminiKey: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  app.post('/api/spin-wheel/claim', (req: Request, res: Response) => {
    const body = req.body as { tokenId?: unknown; segmentId?: unknown };
    const tokenId = typeof body?.tokenId === 'string' ? body.tokenId.trim() : '';
    const segmentId = typeof body?.segmentId === 'string' ? body.segmentId.trim() : '';
    if (!tokenId || tokenId.length > 96 || !segmentId || segmentId.length > 64) {
      res.status(400).json({ ok: false, error: 'Invalid spin claim payload.' });
      return;
    }
    if (claimedSpinTokens.has(tokenId)) {
      res.status(409).json({ ok: false, duplicate: true, error: 'Spin reward already claimed.' });
      return;
    }
    if (claimedSpinTokens.size >= 2000) {
      const oldestKey = claimedSpinTokens.keys().next().value;
      if (oldestKey) claimedSpinTokens.delete(oldestKey);
    }
    const record = { segmentId, claimedAt: Date.now() };
    claimedSpinTokens.set(tokenId, record);
    res.json({ ok: true, tokenId, ...record });
  });

  app.post('/api/intro-narration', async (req: Request, res: Response) => {
    try {
      const body = req.body as { lineIndex?: unknown; text?: unknown };
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      const lineIndex = typeof body?.lineIndex === 'number' ? body.lineIndex : 0;

      if (!text || text.length > 400) {
        res.status(400).json({ error: 'Invalid narration line text.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is missing. Add it in Settings -> Secrets to enable voice narration.',
        });
        return;
      }

      const cacheKey = `${lineIndex}:${text}`;
      const hit = narrationCache.get(cacheKey);
      if (hit) {
        res.json({ mimeType: 'audio/wav', audioBase64: hit, cached: true });
        return;
      }

      const styleDirection =
        'Calm, deep, grave, heroic weathered male survivor narrator with slight grit and measured cinematic pacing';

      let response;
      try {
        response = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text,
                  speechMetadata: {
                    style: styleDirection,
                  },
                } as Record<string, unknown>,
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: 'Charon',
                },
              },
            },
          },
        });
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : '';
        if (
          primaryMsg.includes('speechConfig') ||
          primaryMsg.includes('speechMetadata') ||
          primaryMsg.includes('Unknown name')
        ) {
          response = await ai.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Read aloud calmly as a deep grave male survivor narrator: ${text}`,
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
            },
          });
        } else {
          throw primaryErr;
        }
      }

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const audioBase64 = inlineData?.data;
      const mimeType = inlineData?.mimeType || 'audio/wav';

      if (!audioBase64) {
        res.status(502).json({ error: 'TTS response returned empty audio data.' });
        return;
      }

      narrationCache.set(cacheKey, audioBase64);
      res.json({ mimeType, audioBase64, cached: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate intro narration audio.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Vite 8 still emits transport.connect(createHMRHandler(handleMessage)) inside /@vite/client
    // even when hmr: false, causing unhandled "WebSocket closed without opened." errors behind proxies.
    app.get('/@vite/client', async (req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest(req.originalUrl);
        if (!result) {
          next();
          return;
        }
        const patched = result.code.replace(
          /transport\.connect\(createHMRHandler\([^)]*\)\);?/g,
          '/* HMR WebSocket transport disabled */',
        );
        res.status(200).type('application/javascript').send(patched);
      } catch {
        next();
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} (distExists=${fs.existsSync(DIST_DIR)})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
