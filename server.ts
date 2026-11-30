import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AllowedSpecies = 'orchid' | 'fern' | 'monstera' | 'vine';

interface EncyclopediaEntry {
  species: AllowedSpecies;
  commonName: string;
  scientificName: string;
  nativeOrigin: string;
  facts: string[];
  sources: Array<{ title: string; uri: string }>;
}

const SPECIES_CATALOG: Record<AllowedSpecies, { commonName: string; querySubject: string }> = {
  orchid: {
    commonName: 'Phalaenopsis Orchid',
    querySubject: 'Phalaenopsis orchid (moth orchid) tropical epiphyte',
  },
  fern: {
    commonName: 'Tropical Sword Fern',
    querySubject: 'Nephrolepis exaltata (tropical sword fern / Boston fern)',
  },
  monstera: {
    commonName: 'Monstera Deliciosa',
    querySubject: 'Monstera deliciosa (Swiss cheese plant) tropical vine',
  },
  vine: {
    commonName: 'Climbing Philodendron',
    querySubject: 'Philodendron hederaceum (heartleaf philodendron) tropical rainforest vine',
  },
};

function isAllowedSpecies(value: unknown): value is AllowedSpecies {
  return (
    typeof value === 'string' &&
    (value === 'orchid' || value === 'fern' || value === 'monstera' || value === 'vine')
  );
}

function parseLabeledResponse(
  rawText: string,
  fallbackCommonName: string,
): Omit<EncyclopediaEntry, 'species' | 'sources'> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let scientificName = '';
  let nativeOrigin = '';
  const facts: string[] = [];

  for (const line of lines) {
    const cleaned = line.replace(/^\*\*|\*\*$/g, '').trim();
    if (/^SCIENTIFIC_NAME\s*:/i.test(cleaned)) {
      scientificName = cleaned.replace(/^SCIENTIFIC_NAME\s*:/i, '').replace(/\*/g, '').trim();
    } else if (/^ORIGIN\s*:/i.test(cleaned)) {
      nativeOrigin = cleaned.replace(/^ORIGIN\s*:/i, '').replace(/\*/g, '').trim();
    } else if (/^FACT_\d+\s*:/i.test(cleaned)) {
      const fact = cleaned.replace(/^FACT_\d+\s*:/i, '').replace(/\*/g, '').trim();
      if (fact) facts.push(fact);
    } else if (/^[-•*]\s+/.test(cleaned) || /^\d+\.\s+/.test(cleaned)) {
      const fact = cleaned.replace(/^([-•*]|\d+\.)\s+/, '').replace(/\*/g, '').trim();
      if (fact) facts.push(fact);
    }
  }

  if (facts.length === 0 && rawText.trim().length > 0) {
    const sentences = rawText
      .replace(/\*/g, '')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 15);
    facts.push(...sentences.slice(0, 3));
  }

  return {
    commonName: fallbackCommonName,
    scientificName: scientificName || fallbackCommonName,
    nativeOrigin: nativeOrigin || 'Tropical rainforests',
    facts: facts.slice(0, 3),
  };
}

const entryCache = new Map<AllowedSpecies, EncyclopediaEntry>();
const inFlightRequests = new Map<AllowedSpecies, Promise<EncyclopediaEntry>>();

interface ParsedGeminiError {
  httpStatus: number;
  apiStatus: string;
  message: string;
}

function parseGeminiError(err: unknown): ParsedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  let code =
    typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 0;
  let apiStatus = '';
  let extractedMsg = rawMessage;

  // @google/genai often serializes JSON error payloads inside Error.message
  const jsonStart = rawMessage.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
        code?: number;
        message?: string;
        status?: string;
      };
      const inner = parsed.error ?? parsed;
      if (typeof inner.code === 'number') code = inner.code;
      if (typeof inner.status === 'string') apiStatus = inner.status;
      if (typeof inner.message === 'string' && inner.message.trim()) {
        extractedMsg = inner.message.trim();
      }
    } catch {
      // Keep rawMessage when not valid JSON
    }
  }

  if (/GEMINI_API_KEY/i.test(rawMessage)) {
    return {
      httpStatus: 503,
      apiStatus: 'API_KEY_MISSING',
      message:
        'API key Gemini belum dikonfigurasi. Periksa atau pilih API key di panel Settings > Secrets.',
    };
  }

  if (code === 403 || /PERMISSION_DENIED/i.test(apiStatus) || /PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      httpStatus: 403,
      apiStatus: 'PERMISSION_DENIED',
      message:
        'Akses Gemini API ditolak (403 PERMISSION_DENIED). Periksa API key Anda di panel Settings > Secrets.',
    };
  }

  if (code === 400 || /API_KEY_INVALID/i.test(apiStatus) || /API_KEY_INVALID/i.test(rawMessage)) {
    return {
      httpStatus: 400,
      apiStatus: 'API_KEY_INVALID',
      message:
        'API key Gemini tidak valid (400 API_KEY_INVALID). Periksa API key di panel Settings > Secrets.',
    };
  }

  if (code === 429 || /RESOURCE_EXHAUSTED|quota|rate[- ]?limit/i.test(`${apiStatus} ${extractedMsg}`)) {
    return {
      httpStatus: 429,
      apiStatus: 'RESOURCE_EXHAUSTED',
      message:
        'Kuota Gemini API terlampaui sementara (429 RESOURCE_EXHAUSTED). Tunggu beberapa saat lalu coba lagi, atau pilih API key berbayar di panel Settings > Secrets.',
    };
  }

  if (code === 404 || /NOT_FOUND/i.test(apiStatus)) {
    return {
      httpStatus: 404,
      apiStatus: 'NOT_FOUND',
      message: 'Model Botanical Encyclopedia tidak ditemukan (404 NOT_FOUND).',
    };
  }

  if (code === 503 || /UNAVAILABLE|overloaded/i.test(`${apiStatus} ${extractedMsg}`)) {
    return {
      httpStatus: 503,
      apiStatus: 'UNAVAILABLE',
      message: 'Layanan Botanical Encyclopedia sedang sibuk (503). Silakan coba lagi sebentar lagi.',
    };
  }

  return {
    httpStatus: code >= 400 && code < 600 ? code : 502,
    apiStatus: apiStatus || 'UPSTREAM_ERROR',
    message: extractedMsg.slice(0, 260) || 'Gagal menghubungi layanan Botanical Encyclopedia.',
  };
}

function safeHostname(uri: string): string {
  try {
    return new URL(uri).hostname;
  } catch {
    return 'Source';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function fetchBotanicalEntry(species: AllowedSpecies): Promise<EncyclopediaEntry> {
  const meta = SPECIES_CATALOG[species];
  const ai = getGeminiClient();

  const systemInstruction = [
    'You are a concise botanical curator for a Victorian Wardian glass terrarium.',
    'Provide accurate botanical taxonomy, native range, and ecological traits.',
    'Output EXACTLY 5 plain-text lines using this exact format with no markdown bolding or extra commentary:',
    'SCIENTIFIC_NAME: <Latin binomial>',
    'ORIGIN: <Concise native tropical region in 2 to 6 words>',
    'FACT_1: <One short, engaging sentence (max 22 words) about its anatomy or survival adaptation>',
    'FACT_2: <One short, engaging sentence (max 22 words) about its pollination, roots, or leaves>',
    'FACT_3: <One short, engaging sentence (max 22 words) about its terrarium care or Victorian history>',
  ].join('\n');

  const attempts: Array<{ model: string; useSearch: boolean; thinkingLevel?: ThinkingLevel }> = [
    { model: 'gemini-4-hydrogen', useSearch: true, thinkingLevel: ThinkingLevel.LOW },
    { model: 'gemini-3.1-flash-lite', useSearch: true },
    { model: 'gemini-4-hydrogen', useSearch: false, thinkingLevel: ThinkingLevel.LOW },
    { model: 'gemini-3.1-flash-lite', useSearch: false },
  ];

  let lastError: unknown = null;

  for (let i = 0; i < attempts.length; i++) {
    const attempt = attempts[i];
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: `Provide concise, fascinating botanical encyclopedia notes about ${meta.querySubject} for a glass terrarium visitor.`,
        config: {
          ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
          ...(attempt.thinkingLevel
            ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } }
            : {}),
          systemInstruction,
        },
      });

      const text = response.text ?? '';
      if (!text.trim()) {
        throw new Error('Botanical lookup returned an empty response.');
      }

      const parsed = parseLabeledResponse(text, meta.commonName);

      // Extract Google Search grounding sources when available
      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      for (const chunk of rawChunks) {
        const uri = chunk.web?.uri;
        const title = chunk.web?.title;
        if (typeof uri === 'string' && /^https?:\/\//i.test(uri) && !seenUris.has(uri)) {
          seenUris.add(uri);
          sources.push({
            title: typeof title === 'string' && title.trim() ? title.trim() : safeHostname(uri),
            uri,
          });
          if (sources.length >= 3) break;
        }
      }

      return {
        species,
        ...parsed,
        sources,
      };
    } catch (err) {
      lastError = err;
      const parsedErr = parseGeminiError(err);
      // Do not retry/fallback on invalid or missing API key
      if (
        parsedErr.httpStatus === 400 ||
        parsedErr.httpStatus === 403 ||
        parsedErr.apiStatus === 'API_KEY_MISSING'
      ) {
        throw err;
      }
      if (i < attempts.length - 1) {
        await sleep(300 * (i + 1));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to fetch botanical encyclopedia.');
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.post('/api/encyclopedia', async (req, res) => {
    const species = req.body?.species;
    const refresh = Boolean(req.body?.refresh);

    if (!isAllowedSpecies(species)) {
      res.status(400).json({ error: 'Invalid or unsupported botanical species.' });
      return;
    }

    if (!refresh && entryCache.has(species)) {
      res.json(entryCache.get(species));
      return;
    }

    try {
      let pending = !refresh ? inFlightRequests.get(species) : undefined;
      if (!pending) {
        pending = fetchBotanicalEntry(species)
          .then((entry) => {
            entryCache.set(species, entry);
            return entry;
          })
          .finally(() => {
            if (inFlightRequests.get(species) === pending) {
              inFlightRequests.delete(species);
            }
          });
        inFlightRequests.set(species, pending);
      }

      const entry = await pending;
      res.json(entry);
    } catch (err) {
      const parsedErr = parseGeminiError(err);
      res.status(parsedErr.httpStatus).json({ error: parsedErr.message, code: parsedErr.apiStatus });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Wardian Conservatory server listening on port ${port}`);
  });
}

startServer();
