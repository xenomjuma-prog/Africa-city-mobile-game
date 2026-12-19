import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients (never expose GEMINI_API_KEY to browser)
const getApiKey = () => process.env.GEMINI_API_KEY?.trim() || '';

let cachedApiKey = '';
let aiClient: GoogleGenAI | null = null;
let ttsClient: GoogleGenAI | null = null;
let ttsQuotaUntilMs = 0;
let ttsQuotaMessage =
  'Daily Gemini voice quota reached on the free tier. Using subtitles until quota resets or a billing-enabled API key is selected in Settings > Secrets.';

function syncApiKey(): string {
  const key = getApiKey();
  if (key !== cachedApiKey) {
    cachedApiKey = key;
    aiClient = null;
    ttsClient = null;
    ttsQuotaUntilMs = 0;
  }
  return key;
}

function getAi(): GoogleGenAI | null {
  const key = syncApiKey();
  if (!key) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

function getTtsAi(): GoogleGenAI | null {
  const key = syncApiKey();
  if (!key) return null;
  if (!ttsClient) {
    // speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
    ttsClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return ttsClient;
}

interface ParsedGeminiError {
  status: number;
  code: 'QUOTA_EXHAUSTED' | 'AUTH_ERROR' | 'API_ERROR';
  userMessage: string;
  retryAfterSeconds: number | null;
  isDailyQuota: boolean;
  logSummary: string;
}

function parseRetryDurationSeconds(text: string): number | null {
  const secMatch = text.match(/^(\d+(?:\.\d+)?)s$/i);
  if (secMatch) return Math.ceil(Number(secMatch[1]));

  const hmsMatch = text.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?(\d+(?:\.\d+)?)s/i);
  if (hmsMatch) {
    const h = Number(hmsMatch[1] || 0);
    const m = Number(hmsMatch[2] || 0);
    const s = Number(hmsMatch[3] || 0);
    return Math.ceil(h * 3600 + m * 60 + s);
  }
  return null;
}

function parseGeminiError(err: unknown, kind: 'chat' | 'tts'): ParsedGeminiError {
  const errorObj = err as { status?: number; code?: number; message?: string };
  const rawMessage = typeof errorObj?.message === 'string' ? errorObj.message : String(err ?? '');

  let parsedCode: number | undefined =
    typeof errorObj?.status === 'number'
      ? errorObj.status
      : typeof errorObj?.code === 'number'
      ? errorObj.code
      : undefined;
  let apiStatus = '';
  let detailMessage = rawMessage;
  let retryAfterSeconds: number | null = null;
  let isDailyQuota = false;

  const trimmed = rawMessage.trim();
  if (trimmed.startsWith('{')) {
    try {
      const payload = JSON.parse(trimmed) as {
        error?: {
          code?: number;
          status?: string;
          message?: string;
          details?: Array<{
            retryDelay?: string;
            violations?: Array<{ quotaId?: string; description?: string }>;
          }>;
        };
      };
      const inner = payload.error;
      if (inner) {
        if (typeof inner.code === 'number') parsedCode = inner.code;
        if (typeof inner.status === 'string') apiStatus = inner.status;
        if (typeof inner.message === 'string') detailMessage = inner.message;
        if (Array.isArray(inner.details)) {
          for (const d of inner.details) {
            if (typeof d?.retryDelay === 'string' && retryAfterSeconds === null) {
              retryAfterSeconds = parseRetryDurationSeconds(d.retryDelay);
            }
            if (Array.isArray(d?.violations)) {
              for (const v of d.violations) {
                const combined = `${v?.quotaId || ''} ${v?.description || ''}`;
                if (/PerDay|per day|FreeTier/i.test(combined)) {
                  isDailyQuota = true;
                }
              }
            }
          }
        }
      }
    } catch {
      // keep raw text fallback
    }
  }

  if (retryAfterSeconds === null) {
    retryAfterSeconds = parseRetryDurationSeconds(detailMessage);
  }
  if (!isDailyQuota && /PerDay|requests per day|GenerateRequestsPerDay/i.test(detailMessage)) {
    isDailyQuota = true;
  }

  const isQuota =
    parsedCode === 429 ||
    apiStatus === 'RESOURCE_EXHAUSTED' ||
    /RESOURCE_EXHAUSTED|quota exceeded|rate limit/i.test(detailMessage);

  if (isQuota) {
    const userMessage =
      kind === 'tts'
        ? isDailyQuota
          ? 'Daily Gemini voice quota reached on the free tier. Using subtitles until quota resets or a billing-enabled API key is selected in Settings > Secrets.'
          : 'Gemini voice service is temporarily rate-limited. Using subtitles for now.'
        : isDailyQuota
        ? 'Daily Gemini dialogue quota reached on the free tier. Switch to offline lines or select a billing-enabled API key in Settings > Secrets.'
        : 'Gemini dialogue is temporarily rate-limited. Please wait a moment and try again.';
    const retryNote = retryAfterSeconds ? ` (retry in ~${retryAfterSeconds}s)` : '';
    return {
      status: 429,
      code: 'QUOTA_EXHAUSTED',
      userMessage,
      retryAfterSeconds,
      isDailyQuota,
      logSummary: `429 RESOURCE_EXHAUSTED${isDailyQuota ? ' [daily free-tier limit]' : ''}${retryNote}`,
    };
  }

  const isAuth =
    parsedCode === 401 ||
    parsedCode === 403 ||
    apiStatus === 'PERMISSION_DENIED' ||
    apiStatus === 'UNAUTHENTICATED' ||
    /API_KEY_INVALID|API key not valid/i.test(detailMessage);

  if (isAuth) {
    const status = parsedCode === 401 ? 401 : 403;
    return {
      status,
      code: 'AUTH_ERROR',
      userMessage: 'Gemini API key is invalid or unauthorized. Check your key in Settings > Secrets.',
      retryAfterSeconds: null,
      isDailyQuota: false,
      logSummary: `${status} ${apiStatus || 'AUTH_ERROR'}`,
    };
  }

  const status =
    typeof parsedCode === 'number' && parsedCode >= 400 && parsedCode < 600 ? parsedCode : 500;
  const firstLine = detailMessage.split('\n')[0].trim().slice(0, 180);
  const safeUserMessage =
    status < 500 && firstLine && !firstLine.startsWith('{')
      ? firstLine
      : kind === 'tts'
      ? 'Failed to synthesize NPC voice.'
      : 'Failed to generate NPC dialogue.';

  return {
    status,
    code: 'API_ERROR',
    userMessage: safeUserMessage,
    retryAfterSeconds: null,
    isDailyQuota: false,
    logSummary: `${status} ${apiStatus || 'ERROR'}: ${firstLine || 'Unknown error'}`,
  };
}

interface NpcServerProfile {
  name: string;
  occupation: string;
  personality: string;
  background: string;
  voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  voiceStyle: string;
}

const NPC_PROFILES: Record<string, NpcServerProfile> = {
  brian: {
    name: 'Brian',
    occupation: 'Friendly Shopkeeper at Brian’s Duka',
    personality: 'Warm, upbeat, entrepreneurial, mixes natural English, Kiswahili, and light Nairobi Sheng.',
    background: 'Runs Brian’s Duka near the central plaza in Mji Mkuu, selling stylish urban outfits, kitenge shirts, cold sodas, and everyday essentials.',
    voiceName: 'Puck',
    voiceStyle: 'Friendly, enthusiastic young East African shopkeeper, warm smile in voice',
  },
  amina: {
    name: 'Amina',
    occupation: 'Restaurant Owner at Amina’s Kitchen',
    personality: 'Generous, welcoming, proud of her cooking, motherly warmth with lively humor.',
    background: 'Owns Amina’s Kitchen, famous across Mji Mkuu for nyama choma, spiced coastal pilau, chai tangawizi, and fresh mandazi.',
    voiceName: 'Kore',
    voiceStyle: 'Warm, expressive East African woman, welcoming restaurant host',
  },
  kevin: {
    name: 'Kevin',
    occupation: 'Taxi Operator at Central Taxi Rank',
    personality: 'Street-smart, calm, witty, knows every shortcut, matatu route, and fuel station in town.',
    background: 'Drives a yellow-stripe cab in Mji Mkuu’s Central District. Also helps newcomers find sedans, SUVs, and boda bodas around the city.',
    voiceName: 'Charon',
    voiceStyle: 'Relaxed, confident, street-smart East African taxi driver, deep conversational tone',
  },
  wanjiku: {
    name: 'Wanjiku',
    occupation: 'Fashion Designer & City Resident',
    personality: 'Creative, observant, energetic, proud of Mji Mkuu’s modern architecture and jacaranda trees.',
    background: 'Lives in Kilimani Heights apartments and frequents the Soko open-air market for fabrics and fresh fruit.',
    voiceName: 'Zephyr',
    voiceStyle: 'Bright, articulate, upbeat East African young woman',
  },
  david: {
    name: 'David',
    occupation: 'City Mentor & Mission Guide',
    personality: 'Grounded, encouraging, sharp, welcoming to newcomers arriving in Mji Mkuu — quietly carrying guilt from a coerced signature ten years ago.',
    background: 'Coordinates community intros from Uhuru Plaza beside Mji Mkuu Tower. Worked with Juma’s late uncle Samuel before Kibo Holdings absorbed the co-op.',
    voiceName: 'Fenrir',
    voiceStyle: 'Steady, authoritative yet warm East African mentor, clear cadence',
  },
  neema: {
    name: 'Neema',
    occupation: 'Investigative Journalist & Juma’s Sister',
    personality: 'Fearless, articulate, sharp-witted, protective sister dedicated to public accountability.',
    background: 'Runs Jacaranda Ridge Press in Karen-Ridge Suburbs, investigating Kibo Holdings’ eviction plans and the missing Jacaranda Ledger belonging to Uncle Samuel.',
    voiceName: 'Zephyr',
    voiceStyle: 'Sharp, determined, warm young East African investigative journalist',
  },
  hassan: {
    name: 'Hassan Karanja',
    occupation: 'CEO of Kibo Holdings',
    personality: 'Charismatic, immaculate, persuasive corporate visionary who believes bold modernization justifies ruthless leverage.',
    background: 'Leads Kibo Holdings from Westgate Commercial District’s golden glass tower. Wants to redevelop Duka Row and Soko Market for the Ring-Road expansion.',
    voiceName: 'Fenrir',
    voiceStyle: 'Smooth, commanding, cultured East African executive, unhurried confidence',
  },
  zuri: {
    name: 'Zuri Odhiambo',
    occupation: 'Director of Enterprise Freight Co-op',
    personality: 'Direct, fearless, pragmatic engineer who speaks honestly and defends working-class drivers.',
    background: 'Heads the independent Matatu & Freight Co-op in Enterprise Industrial District, keeping Samuel’s cooperative spirit alive against Kibo’s buyouts.',
    voiceName: 'Kore',
    voiceStyle: 'Confident, grounded, energetic East African woman engineer and leader',
  },
  baraka: {
    name: 'Baraka Mwangi',
    occupation: 'Harbor Broker & Coastal Fixer',
    personality: 'Cool, enigmatic, poetic negotiator who favors quiet compromises and leverage over open conflict.',
    background: 'Operates off Old Dhow Pier along Pwani Coastal Strip, tracking freight manifests between Enterprise siding and the Indian Ocean.',
    voiceName: 'Charon',
    voiceStyle: 'Smooth, relaxed, mysterious coastal East African negotiator',
  },
  grace: {
    name: 'Inspector Grace',
    occupation: 'Municipal Land & Customs Investigator',
    personality: 'Composed, incorruptible, sharp prosecutor who demands hard documentary evidence.',
    background: 'Leads the municipal taskforce at Westgate Civic Annex right across from Kibo Holdings, refusing bribes while hunting the original Jacaranda Ledger.',
    voiceName: 'Kore',
    voiceStyle: 'Firm, poised, professional East African investigator, crisp articulation',
  },
  omar: {
    name: 'Omar Bakari',
    occupation: 'Master Boatbuilder & Elder',
    personality: 'Serene, poetic, wise Swahili craftsman steeped in coastal hospitality and memory.',
    background: 'Lifelong friend of Juma’s late uncle Samuel. Carves wooden dhows in Pwani Coastal Strip near the Spice Café and guarded the locked cedar chest for ten years.',
    voiceName: 'Puck',
    voiceStyle: 'Gentle, warm, wise Swahili coastal elder with calm storytelling cadence',
  },
  malik: {
    name: 'Malik',
    occupation: 'Transport Entrepreneur at Central Grand Station',
    personality: 'Energetic, ambitious, loyal to drivers and street commuters, protective friend of Juma.',
    background: 'Built an expanding matatu and regional transit network around Central Grand Station and works closely with Juma while standing up against corporate buyouts.',
    voiceName: 'Puck',
    voiceStyle: 'Warm, energetic, charismatic young East African transit founder, conversational brotherly tone',
  },
  nadia: {
    name: 'Nadia',
    occupation: 'Business Strategist in Westgate',
    personality: 'Sharp, analytical, sophisticated strategist who sees through municipal shell games.',
    background: 'Advises Juma on property leases, logistics contracts, and historical records while balancing Westgate corporate pressures.',
    voiceName: 'Zephyr',
    voiceStyle: 'Articulate, poised, confident young East African strategist',
  },
  victor: {
    name: 'Victor Mbele',
    occupation: 'Chairman of Mbele Developments',
    personality: 'Commanding, impatient with sentimentality, architectural visionary.',
    background: 'Develops steel-and-glass towers across Westlands and Upper Hill and seeks control over prime transport and market corridors.',
    voiceName: 'Charon',
    voiceStyle: 'Commanding, polished, authoritative East African property executive',
  },
  kito: {
    name: 'Kito',
    occupation: 'Childhood Friend in Kilimani',
    personality: 'Warm, street-smart, loyal to old memories and realistic about city rent.',
    background: 'Grew up with Juma in the highlands before moving to Kilimani Heights, helping locals with errands and deliveries.',
    voiceName: 'Puck',
    voiceStyle: 'Upbeat, friendly young Kenyan street ally',
  },
  mama_zawadi: {
    name: 'Mama Zawadi',
    occupation: 'Soko Market Community Elder',
    personality: 'Wise, maternal, fearless advocate for vendors and ordinary families.',
    background: 'Chairs the Soko Market and Duka Row Vendors Association and knew Juma’s father when they defended local leases together.',
    voiceName: 'Kore',
    voiceStyle: 'Warm, wise, dignified East African elder woman',
  },
  juma: {
    name: 'Juma',
    occupation: 'Protagonist returning to Mji Mkuu',
    personality: 'Thoughtful, resilient, determined young Kenyan building a new life and uncovering his father’s business records.',
    background: 'Returned to Mji Mkuu after years away, securing his first modest home and reconnecting with childhood friend Malik.',
    voiceName: 'Fenrir',
    voiceStyle: 'Grounded, earnest, reflective young East African man',
  },
};

interface CachedTtsPayload {
  audioBase64: string;
  mimeType: string;
  sampleRate: number;
  channels: number;
}

// Simple in-memory TTS cache & in-flight deduplication to conserve latency and API quota
const ttsCache = new Map<string, CachedTtsPayload>();
const ttsInFlight = new Map<string, Promise<CachedTtsPayload>>();
const MAX_TTS_CACHE = 80;

function buildWavHeader(pcmByteLength: number, sampleRate: number, channels: number, bitsPerSample = 16): Buffer {
  const header = Buffer.alloc(44);
  const blockAlign = (channels * bitsPerSample) >> 3;
  const byteRate = sampleRate * blockAlign;
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmByteLength, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmByteLength, 40);
  return header;
}

function normalizeGeminiAudioPayload(base64Data: string, rawMimeType?: string): CachedTtsPayload {
  const rawBytes = Buffer.from(base64Data, 'base64');
  if (rawBytes.length < 32) {
    throw Object.assign(new Error('Gemini TTS returned an empty audio buffer.'), { status: 502 });
  }

  // Already a valid RIFF/WAVE container
  if (
    rawBytes.length >= 44 &&
    rawBytes.toString('ascii', 0, 4) === 'RIFF' &&
    rawBytes.toString('ascii', 8, 12) === 'WAVE'
  ) {
    const channels = Math.max(1, Math.min(2, rawBytes.readUInt16LE(22) || 1));
    const sampleRate = Math.max(8000, Math.min(96000, rawBytes.readUInt32LE(24) || 24000));
    return {
      audioBase64: rawBytes.toString('base64'),
      mimeType: 'audio/wav',
      sampleRate,
      channels,
    };
  }

  const lowerMime = (rawMimeType || '').toLowerCase();
  if (lowerMime.includes('audio/mpeg') || lowerMime.includes('audio/mp3') || lowerMime.includes('audio/ogg') || lowerMime.includes('audio/webm')) {
    return {
      audioBase64: base64Data,
      mimeType: lowerMime.split(';')[0].trim(),
      sampleRate: 24000,
      channels: 1,
    };
  }

  // Raw PCM (e.g. audio/L16;codec=pcm;rate=24000): wrap in a 44-byte RIFF/WAV header
  const rateMatch = lowerMime.match(/rate=(\d+)/);
  const chanMatch = lowerMime.match(/channels=(\d+)/);
  const sampleRate = rateMatch ? Math.max(8000, Math.min(96000, Number(rateMatch[1]))) : 24000;
  const channels = chanMatch ? Math.max(1, Math.min(2, Number(chanMatch[1]))) : 1;
  // Ensure even byte length for 16-bit PCM frames
  const alignedPcm = rawBytes.length % 2 === 1 ? rawBytes.subarray(0, rawBytes.length - 1) : rawBytes;
  const wavBuffer = Buffer.concat([buildWavHeader(alignedPcm.length, sampleRate, channels, 16), alignedPcm]);

  return {
    audioBase64: wavBuffer.toString('base64'),
    mimeType: 'audio/wav',
    sampleRate,
    channels,
  };
}

const VALID_VOICES = new Set<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>([
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Zephyr',
]);

function resolveServerNpcProfile(npcId: string, rawMeta: unknown): NpcServerProfile | null {
  if (NPC_PROFILES[npcId]) return NPC_PROFILES[npcId];
  if (!npcId.startsWith('amb_') || !rawMeta || typeof rawMeta !== 'object') return null;

  const meta = rawMeta as Record<string, unknown>;
  const cleanStr = (v: unknown, fallback: string, maxLen: number) =>
    typeof v === 'string' && v.trim()
      ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen)
      : fallback;

  const voiceRaw = cleanStr(meta.voiceName, 'Puck', 16);
  const voiceName = VALID_VOICES.has(voiceRaw as NpcServerProfile['voiceName'])
    ? (voiceRaw as NpcServerProfile['voiceName'])
    : 'Puck';
  const name = cleanStr(meta.name, 'Mji Mkuu Citizen', 40);
  const occupation = cleanStr(meta.occupation, 'Local Resident', 48);
  const districtName = cleanStr(meta.districtName, 'Mji Mkuu', 48);
  const personality = cleanStr(meta.personality, 'Friendly, observant local resident', 140);
  const speechStyle = cleanStr(meta.speechStyle, 'Natural conversational East African tone', 120);

  return {
    name,
    occupation: `${occupation} (${districtName})`,
    personality,
    background: `Everyday citizen working and living in ${districtName}, Mji Mkuu.`,
    voiceName,
    voiceStyle: speechStyle,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      if (req.path.startsWith('/api/')) {
        return res.status(400).json({ error: 'Invalid JSON request body.' });
      }
      return res.status(400).send('Bad Request');
    }
    return next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(getApiKey()) });
  });

  app.post('/api/npc/chat', async (req, res) => {
    try {
      const { npcId, message, history, context, npcMeta } = req.body ?? {};
      const profile = typeof npcId === 'string' ? resolveServerNpcProfile(npcId, npcMeta) : null;
      if (!profile) {
        return res.status(400).json({ error: 'Unknown NPC profile requested.' });
      }
      if (typeof message !== 'string' || message.trim().length === 0 || message.length > 500) {
        return res.status(400).json({ error: 'Message must be between 1 and 500 characters.' });
      }

      const ai = getAi();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
          code: 'NO_API_KEY',
        });
      }

      const cleanCtx = (v: unknown, fallback: string, maxLen = 64): string =>
        typeof v === 'string' && v.trim()
          ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen)
          : fallback;

      const timeLabel = cleanCtx(context?.timeOfDay, 'Daytime', 24);
      const weatherLabel = cleanCtx(context?.weather, 'Clear', 24);
      const missionLabel = cleanCtx(context?.activeObjective, 'Exploring Mji Mkuu', 96);
      const playerName = cleanCtx(context?.playerName, 'Juma', 32);
      const rawCurrency = context?.currency;
      const playerCurrency =
        typeof rawCurrency === 'number' && Number.isFinite(rawCurrency)
          ? Math.max(0, Math.min(100_000_000, Math.round(rawCurrency)))
          : 2500;
      const languageHint = cleanCtx(context?.language, 'auto', 16);
      const storySummary = cleanCtx(context?.storySummary, '', 620);
      const memorySummary = cleanCtx(context?.memorySummary, '', 260);

      const systemInstruction = [
        `You are ${profile.name}, a ${profile.occupation} inside the fictional modern African metropolis of Mji Mkuu (inspired by Nairobi & coastal Kenya) in the open-world story game AFRICA CITY: The Mji Mkuu Chronicles.`,
        `Personality: ${profile.personality}`,
        `Background: ${profile.background}`,
        `City knowledge (all 10 connected playable districts): CBD (Uhuru Plaza, Central Grand Station & Station Café, Brian's Duka, Amina's Kitchen, Soko Market), Kilimani Residential (Kilimani Heights, starter bedsitter & studio rentals), Westgate Commercial (Kibo Holdings, Galleria Mall, Civic Annex), Enterprise Industrial (Enterprise Freight Co-op, Auto Garage, Warehouse Seven), Karen-Ridge Suburbs (Jacaranda Press, Highland Overlook), Pwani Coastal Strip (Spice Café, Coral Beach, Old Dhow Pier), Westlands District, Upper Hill Financial District (Prism Diagrid Plaza), Eastlands Quarter, and University North.`,
        `Current live game context: Time is ${timeLabel}, weather is ${weatherLabel}. Speaking with ${playerName} (wallet: KSh ${playerCurrency}). Current objective: "${missionLabel}".`,
        storySummary ? `Established live world & canon state: ${storySummary}` : '',
        memorySummary ? `Memory of past talks with ${playerName}: ${memorySummary}` : '',
        `Anti-spoiler rule: ONLY reference events Juma has already reached or is doing right now. NEVER spoil future missions, unvisited Season 1 twists, or story endings.`,
        `Language rule: Naturally support English, Kiswahili, and authentic Kenyan Sheng. Match whichever language ${playerName} writes in (preference hint: ${languageHint}).`,
        `Response rules: Stay strictly in character as a real city local. Keep responses concise and natural for spoken game dialogue (1 to 3 short sentences, under 45 words). No markdown formatting, no asterisks, no stage directions, no emoji.`,
      ].filter(Boolean).join('\n');

      const safeHistory = Array.isArray(history)
        ? history
            .slice(-8)
            .filter(
              (item): item is { role: 'player' | 'npc'; text: string } =>
                item &&
                (item.role === 'player' || item.role === 'npc') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0
            )
            .map((item) => ({
              role: item.role === 'player' ? 'user' : 'model',
              parts: [{ text: item.text.slice(0, 400) }],
            }))
        : [];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...safeHistory,
          { role: 'user', parts: [{ text: message.trim() }] },
        ],
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const reply = (response.text ?? '').replace(/[*_#`]/g, '').trim();
      if (!reply) {
        return res.status(502).json({ error: 'Gemini returned an empty response.' });
      }

      return res.json({
        reply,
        npcId,
        voiceName: profile.voiceName,
      });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err, 'chat');
      if (parsed.status === 429) {
        console.warn('[/api/npc/chat] rate limited:', parsed.logSummary);
        const retrySec = parsed.retryAfterSeconds
          ? Math.max(5, Math.min(3600, parsed.retryAfterSeconds))
          : 60;
        res.setHeader('Retry-After', String(retrySec));
        return res.status(429).json({
          error: parsed.userMessage,
          code: parsed.code,
          retryAfterSeconds: retrySec,
        });
      }
      console.error('[/api/npc/chat] error:', parsed.logSummary);
      return res.status(parsed.status).json({
        error: parsed.userMessage,
        code: parsed.code,
      });
    }
  });

  app.post('/api/npc/tts', async (req, res) => {
    try {
      const { npcId, text, npcMeta } = req.body ?? {};
      const profile = typeof npcId === 'string' ? resolveServerNpcProfile(npcId, npcMeta) : null;
      if (!profile) {
        return res.status(400).json({ error: 'Unknown NPC voice profile.' });
      }
      if (typeof text !== 'string' || text.trim().length === 0 || text.length > 420) {
        return res.status(400).json({ error: 'Text must be between 1 and 420 characters.' });
      }

      const cleanText = text.trim();
      const cacheKey = `${npcId}:${cleanText}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        return res.json({ ...cached, cached: true });
      }

      const ttsAi = getTtsAi();
      if (!ttsAi) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server.',
          code: 'NO_API_KEY',
        });
      }

      const now = Date.now();
      if (now < ttsQuotaUntilMs) {
        const remainingSec = Math.max(1, Math.ceil((ttsQuotaUntilMs - now) / 1000));
        res.setHeader('Retry-After', String(remainingSec));
        return res.status(429).json({
          error: ttsQuotaMessage,
          code: 'QUOTA_EXHAUSTED',
          retryAfterSeconds: remainingSec,
        });
      }

      const voiceName = VALID_VOICES.has(profile.voiceName) ? profile.voiceName : 'Puck';

      let pending = ttsInFlight.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const response = await ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: cleanText,
                    speechMetadata: {
                      style: profile.voiceStyle,
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
          });

          const parts = response.candidates?.[0]?.content?.parts || [];
          const audioPart = parts.find((p) => typeof p?.inlineData?.data === 'string' && p.inlineData.data.length > 0);
          const inlineData = audioPart?.inlineData;
          if (!inlineData?.data) {
            throw Object.assign(new Error('Gemini TTS returned no audio data.'), { status: 502 });
          }

          const normalized = normalizeGeminiAudioPayload(inlineData.data, inlineData.mimeType);
          if (ttsCache.size >= MAX_TTS_CACHE) {
            const oldest = ttsCache.keys().next().value;
            if (oldest) ttsCache.delete(oldest);
          }
          ttsCache.set(cacheKey, normalized);
          return normalized;
        })();
        ttsInFlight.set(cacheKey, pending);
        pending.finally(() => {
          if (ttsInFlight.get(cacheKey) === pending) {
            ttsInFlight.delete(cacheKey);
          }
        }).catch(() => {
          // handled by caller awaiting pending
        });
      }

      const payload = await pending;
      return res.json({ ...payload, cached: false });
    } catch (err: unknown) {
      const parsed = parseGeminiError(err, 'tts');
      if (parsed.status === 429) {
        // Cap server cooldown at 30 min so billing upgrades recover without restart
        const rawRetry = parsed.retryAfterSeconds ?? (parsed.isDailyQuota ? 1800 : 60);
        const cooldownSec = Math.max(15, Math.min(1800, rawRetry));
        ttsQuotaUntilMs = Date.now() + cooldownSec * 1000;
        ttsQuotaMessage = parsed.userMessage;
        console.warn('[/api/npc/tts] quota cooldown:', parsed.logSummary);
        res.setHeader('Retry-After', String(cooldownSec));
        return res.status(429).json({
          error: parsed.userMessage,
          code: 'QUOTA_EXHAUSTED',
          retryAfterSeconds: cooldownSec,
        });
      }
      console.error('[/api/npc/tts] error:', parsed.logSummary);
      return res.status(parsed.status).json({
        error: parsed.userMessage,
        code: parsed.code,
      });
    }
  });

  // Serve verified AVE WASM runtime binaries cleanly in both dev and production (no COOP/COEP needed)
  const AVE_RUNTIME_FILE_MAP: Record<string, { filePath: string; contentType: string }> = {
    'piper_phonemize.js': {
      filePath: path.resolve(__dirname, 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.js'),
      contentType: 'application/javascript; charset=utf-8',
    },
    'piper_phonemize.wasm': {
      filePath: path.resolve(__dirname, 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.wasm'),
      contentType: 'application/wasm',
    },
    'piper_phonemize.data': {
      filePath: path.resolve(__dirname, 'node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize.data'),
      contentType: 'application/octet-stream',
    },
    'ort-wasm-simd-threaded.wasm': {
      filePath: path.resolve(__dirname, 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'),
      contentType: 'application/wasm',
    },
    'ort-wasm-simd-threaded.mjs': {
      filePath: path.resolve(__dirname, 'node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs'),
      contentType: 'application/javascript; charset=utf-8',
    },
  };

  app.get('/ave-runtime/:file', (req, res) => {
    const entry = AVE_RUNTIME_FILE_MAP[req.params.file];
    if (!entry || !fs.existsSync(entry.filePath)) {
      return res.status(404).send('AVE runtime asset not found.');
    }
    res.setHeader('Content-Type', entry.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.sendFile(entry.filePath);
  });

  // Strict allowlist for user-initiated AVE model downloads when direct browser fetch encounters WebView CORS quirks
  const AVE_MODEL_URLS: Record<string, { onnx: string; json: string }> = {
    'en_US-joe-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/joe/medium/en_US-joe-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/joe/medium/en_US-joe-medium.onnx.json',
    },
    'en_US-john-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/john/medium/en_US-john-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/john/medium/en_US-john-medium.onnx.json',
    },
    'en_GB-cori-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/cori/medium/en_GB-cori-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/cori/medium/en_GB-cori-medium.onnx.json',
    },
    'en_GB-alba-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alba/medium/en_GB-alba-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alba/medium/en_GB-alba-medium.onnx.json',
    },
    'en_US-norman-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/norman/medium/en_US-norman-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/norman/medium/en_US-norman-medium.onnx.json',
    },
    'en_US-mike-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/mike/medium/en_US-mike-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/mike/medium/en_US-mike-medium.onnx.json',
    },
    'en_US-kristin-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/kristin/medium/en_US-kristin-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/kristin/medium/en_US-kristin-medium.onnx.json',
    },
    'sw_CD-lanfrica-medium': {
      onnx: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/sw/sw_CD/lanfrica/medium/sw_CD-lanfrica-medium.onnx',
      json: 'https://huggingface.co/rhasspy/piper-voices/resolve/main/sw/sw_CD/lanfrica/medium/sw_CD-lanfrica-medium.onnx.json',
    },
  };

  app.get('/api/ave/model/:modelId/:kind', async (req, res) => {
    const modelEntry = AVE_MODEL_URLS[req.params.modelId];
    const kind = req.params.kind;
    if (!modelEntry || (kind !== 'onnx' && kind !== 'json')) {
      return res.status(404).json({ error: 'Unknown AVE voice model asset requested.' });
    }
    try {
      const targetUrl = kind === 'onnx' ? modelEntry.onnx : modelEntry.json;
      const upstreamHeaders: Record<string, string> = {};
      if (typeof req.headers.range === 'string' && req.headers.range) {
        upstreamHeaders.Range = req.headers.range;
      }
      const upstream = await fetch(targetUrl, { headers: upstreamHeaders });
      res.status(upstream.status);
      for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (!upstream.body) {
        const ab = await upstream.arrayBuffer();
        return res.send(Buffer.from(ab));
      }
      const { Readable } = await import('stream');
      return Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to stream AVE voice model.',
      });
    }
  });

  // Strict allowlist for drmhse/nano-edge-tts-swahili-3M (CC-BY-SA-4.0) ONNX & frontend assets
  const HF_NANO_SW_BASE = 'https://huggingface.co/drmhse/nano-edge-tts-swahili-3M/resolve/main';
  const AVE_SWAHILI_ASSET_URLS: Record<string, string> = {
    'config.json': `${HF_NANO_SW_BASE}/config.json`,
    'voices.safetensors': `${HF_NANO_SW_BASE}/voices.safetensors`,
    'text_encoder.onnx': `${HF_NANO_SW_BASE}/onnx/text_encoder.onnx`,
    'text_encoder.onnx.data': `${HF_NANO_SW_BASE}/onnx/text_encoder.onnx.data`,
    'text_frames.onnx': `${HF_NANO_SW_BASE}/onnx/text_frames.onnx`,
    'text_frames.onnx.data': `${HF_NANO_SW_BASE}/onnx/text_frames.onnx.data`,
    'decoder.onnx': `${HF_NANO_SW_BASE}/onnx/decoder.onnx`,
    'decoder.onnx.data': `${HF_NANO_SW_BASE}/onnx/decoder.onnx.data`,
    'lexicon-gb.tsv.gz': `${HF_NANO_SW_BASE}/frontend/lexicon-gb.tsv.gz`,
  };

  app.get('/api/ave/swahili/:assetKey', async (req, res) => {
    const targetUrl = AVE_SWAHILI_ASSET_URLS[req.params.assetKey];
    if (!targetUrl) {
      return res.status(404).json({ error: 'Unknown Swahili voice asset requested.' });
    }
    try {
      const upstreamHeaders: Record<string, string> = {};
      if (typeof req.headers.range === 'string' && req.headers.range) {
        upstreamHeaders.Range = req.headers.range;
      }
      const upstream = await fetch(targetUrl, { headers: upstreamHeaders });
      res.status(upstream.status);
      for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      }
      if (!upstream.body) {
        const ab = await upstream.arrayBuffer();
        return res.send(Buffer.from(ab));
      }
      const { Readable } = await import('stream');
      return Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]).pipe(res);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to stream Swahili voice asset.',
      });
    }
  });

  // Return clean 404 JSON for unknown /api/* endpoints instead of falling through to index.html
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const httpServer = http.createServer(app);
  const distDir = path.resolve(__dirname, 'dist');
  if (IS_PROD && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    // Vite 8 still injects /@vite/client (required for dev CSS updateStyle/removeStyle)
    // and calls transport.connect() targeting port 24678 even when ws: false and hmr: false.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
          'const transport = { async connect() {}, async disconnect() {}, async send() {}, async invoke() {} };',
        );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        return res.send(patched);
      } catch (err) {
        return next(err);
      }
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AFRICA CITY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
