import { normalizeTextForAVE } from './AVETextNormalizer';
import { getAVECharacterBinding } from './AVEVoiceRegistry';
import type {
  AVELanguageCode,
  AVELanguageRoutingPlan,
  AVELanguageSegment,
  AVEVoiceModelId,
} from './types/AVEVoiceTypes';

const SWAHILI_TOKENS = new Set([
  'karibu',
  'habari',
  'hujambo',
  'sijambo',
  'asante',
  'nakushukuru',
  'shukrani',
  'samahani',
  'sawa',
  'leo',
  'kesho',
  'jana',
  'hapa',
  'pale',
  'kule',
  'nini',
  'kazi',
  'nyumbani',
  'nyumba',
  'rafiki',
  'mwenzangu',
  'ndugu',
  'kituo',
  'kituoni',
  'jambo',
  'mji',
  'mkuu',
  'mzee',
  'dada',
  'kaka',
  'mama',
  'baba',
  'twende',
  'tukutane',
  'tupatane',
  'nimefika',
  'vipi',
  'shikamoo',
  'marahaba',
  'kweli',
  'kabisa',
  'sana',
  'bado',
  'hakuna',
  'kuna',
  'yako',
  'yangu',
  'yetu',
  'wetu',
  'wako',
  'wangu',
  'tuko',
  'niko',
  'uko',
  'yuko',
  'asubuhi',
  'mchana',
  'jioni',
  'usiku',
  'tafadhali',
  'pole',
  'usijali',
  'hongera',
  'barabara',
  'gari',
  'treni',
  'biashara',
  'pesa',
  'fedha',
  'soko',
  'duka',
  'hii',
  'ile',
  'hiyo',
  'haya',
  'ndio',
  'hapana',
  'lazima',
  'lakini',
  'kwani',
  'tena',
  'sasa',
  'nzuri',
  'njema',
  'salama',
  'kujua',
  'kuona',
  'kwenda',
  'kuja',
  'tutaonana',
  'baadaye',
  'kiongozi',
  'vijana',
  'watu',
  'mambo',
  'shule',
]);

const SHENG_TOKENS = new Set([
  'sasa',
  'poa',
  'mtaa',
  'rada',
  'niaje',
  'fiti',
  'buda',
  'maze',
  'manze',
  'mbogi',
  'doh',
  'nduthi',
  'nganya',
  'matatu',
  'boda',
  'ma3',
  'gava',
  'chapo',
  'choma',
  'mandazi',
  'chai',
  'mambo',
  'vipi',
  'safi',
  'form',
  'gani',
  'bro',
  'msee',
  'wasee',
  'maboys',
  'pande',
  'kiwanja',
  'mwendo',
  'jamaa',
  'kibanda',
  'mutura',
  'bazenga',
  'cheza',
  'piga',
  'stori',
  'kwa',
  'shwari',
]);

function tokenizeWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9']+/g) || []).filter(Boolean);
}

export function classifyClauseLanguage(
  clause: string,
  hint: AVELanguageCode = 'auto'
): { lang: 'en' | 'sw' | 'sheng'; swRatio: number; shengCount: number; swCount: number } {
  const words = tokenizeWords(clause);
  if (words.length === 0) {
    return { lang: hint === 'sw' ? 'sw' : hint === 'sheng' ? 'sheng' : 'en', swRatio: 0, shengCount: 0, swCount: 0 };
  }

  let swCount = 0;
  let shengCount = 0;
  for (const w of words) {
    if (SHENG_TOKENS.has(w)) shengCount += 1;
    if (SWAHILI_TOKENS.has(w)) swCount += 1;
  }

  const combinedRatio = (swCount + shengCount) / Math.max(1, words.length);

  if (hint === 'sheng' || (shengCount >= 1 && combinedRatio >= 0.25)) {
    return { lang: 'sheng', swRatio: combinedRatio, shengCount, swCount };
  }
  if (hint === 'sw' || combinedRatio >= 0.45 || swCount >= 2) {
    return { lang: 'sw', swRatio: combinedRatio, shengCount, swCount };
  }
  return { lang: 'en', swRatio: combinedRatio, shengCount, swCount };
}

/**
 * Splits a sentence at commas ONLY when adjacent clauses genuinely switch between
 * English and Kiswahili/Sheng (preserving natural English phrasing on English commas).
 */
function splitConversationalClauses(text: string): string[] {
  const primary = text
    .split(/(?<=[.!?])\s+|(?<=—)\s*|(?<=;)\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const base = primary.length > 0 ? primary : [text.trim()];
  const result: string[] = [];

  for (const sentence of base) {
    if (!sentence.includes(',')) {
      result.push(sentence);
      continue;
    }
    const commaParts = sentence
      .split(/\s*,\s*/)
      .map((p) => p.trim())
      .filter(Boolean);

    if (commaParts.length < 2) {
      result.push(sentence);
      continue;
    }

    const tags = commaParts.map((part) => classifyClauseLanguage(part, 'auto'));
    const hasEnglishClause = tags.some((t) => t.lang === 'en' && t.swCount === 0 && t.shengCount === 0 && tokenizeWords(commaParts[tags.indexOf(t)]).length >= 3);
    const hasSwahiliClause = tags.some((t) => t.lang === 'sw' || t.swRatio >= 0.5);

    if (hasEnglishClause && hasSwahiliClause) {
      // Group consecutive same-language comma clauses to avoid choppy 1-word splits
      let buffer = commaParts[0];
      let bufLang = tags[0].lang === 'en' ? 'en' : 'sw';
      for (let i = 1; i < commaParts.length; i++) {
        const partLang = tags[i].lang === 'en' ? 'en' : 'sw';
        if (partLang === bufLang) {
          buffer = `${buffer}, ${commaParts[i]}`;
        } else {
          result.push(buffer);
          buffer = commaParts[i];
          bufLang = partLang;
        }
      }
      result.push(buffer);
    } else {
      result.push(sentence);
    }
  }

  return result.filter(Boolean);
}

/**
 * Evaluates text WITHOUT rewriting or translating dialogue and produces an honest routing plan.
 * Supports:
 * - English -> Character's unique primary English Piper voice model
 * - Kiswahili -> Optional sw_CD-lanfrica-medium (explicitly flagged as Congolese Swahili, NOT Kenyan)
 * - Sheng -> Preserves original text and performs conversational clause-level code-switch routing
 */
export function routeLanguageForAVE(params: {
  speakerId: string;
  text: string;
  requestedLanguage?: AVELanguageCode;
  installedModelIds: Set<AVEVoiceModelId>;
}): AVELanguageRoutingPlan {
  const { speakerId, text, requestedLanguage = 'auto', installedModelIds } = params;
  const binding = getAVECharacterBinding(speakerId);

  if (!binding) {
    return {
      characterId: speakerId,
      originalText: text,
      requestedLanguage,
      detectedLanguage: 'en',
      codeSwitched: false,
      preservedOriginalText: true,
      canSynthesizeWithAVE: false,
      primaryModelId: null,
      segments: [],
      limitationWarning:
        `Character '${speakerId}' uses existing VoiceService synthesis (AVE Phase 2 covers all 7 main Mji Mkuu cast members).`,
    };
  }

  const englishInstalled = installedModelIds.has(binding.modelId);
  const swahiliInstalled = installedModelIds.has('sw_CD-lanfrica-medium');

  const clauses = splitConversationalClauses(text);
  const segments: AVELanguageSegment[] = [];
  const warnings: string[] = [];

  let anySw = false;
  let anyEn = false;
  let anySheng = false;

  for (const clause of clauses) {
    // Allow auto code-switch detection inside multi-clause Sheng lines
    const clauseHint: AVELanguageCode =
      requestedLanguage === 'sheng' && clauses.length > 1 ? 'auto' : requestedLanguage;
    const info = classifyClauseLanguage(clause, clauseHint);
    const normalizedText = normalizeTextForAVE(clause);
    if (!normalizedText) continue;

    if (info.lang === 'en') {
      anyEn = true;
      segments.push({
        text: clause,
        normalizedText,
        detectedLang: 'en',
        targetModelId: binding.modelId,
        supportedNaturally: englishInstalled,
        limitationReason: englishInstalled
          ? null
          : `${binding.displayName}'s English model (${binding.modelId}) is not downloaded yet.`,
      });
    } else if (info.lang === 'sw') {
      anySw = true;
      if (swahiliInstalled) {
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: 'sw',
          targetModelId: 'sw_CD-lanfrica-medium',
          supportedNaturally: true,
          limitationReason:
            'Experimental Kiswahili via Congolese Swahili (sw_CD-lanfrica-medium, DRC) — no native Kenyan Kiswahili (sw-KE) Piper model is published yet.',
        });
      } else {
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: 'sw',
          targetModelId: binding.modelId,
          supportedNaturally: false,
          limitationReason:
            'Kiswahili dialogue is NOT silently routed to an English voice model. Download optional experimental sw_CD-lanfrica-medium (Congolese Swahili) or use fallback speech until a native Kenyan Kiswahili model is available.',
        });
      }
    } else {
      // Sheng: preserve original text verbatim and code-switch conversationally
      anySheng = true;
      if (info.swRatio < 0.45 && englishInstalled) {
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: 'sheng',
          targetModelId: binding.modelId,
          supportedNaturally: true,
          limitationReason:
            'Experimental Sheng code-switch via English phonemizer — authentic Nairobi Sheng slang cadence is approximate.',
        });
      } else if (swahiliInstalled) {
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: 'sheng',
          targetModelId: 'sw_CD-lanfrica-medium',
          supportedNaturally: true,
          limitationReason:
            'Experimental Sheng routing via Congolese sw_CD model — Nairobi Sheng intonation is approximate.',
        });
      } else {
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: 'sheng',
          targetModelId: binding.modelId,
          supportedNaturally: false,
          limitationReason:
            'Heavy Sheng/Kiswahili clause cannot be pronounced naturally without a native Kenyan Swahili/Sheng voice model; falling back transparently.',
        });
      }
    }
  }

  const allRunnable =
    segments.length > 0 &&
    segments.every((seg) => installedModelIds.has(seg.targetModelId) && seg.supportedNaturally);

  for (const seg of segments) {
    if (seg.limitationReason && !warnings.includes(seg.limitationReason)) {
      warnings.push(seg.limitationReason);
    }
  }

  const detectedLanguage: 'en' | 'sw' | 'sheng' =
    requestedLanguage === 'sheng'
      ? 'sheng'
      : anySheng
      ? 'sheng'
      : anySw && !anyEn
      ? 'sw'
      : anySw && anyEn
      ? 'sheng'
      : 'en';

  const codeSwitched =
    new Set(segments.map((s) => s.targetModelId)).size > 1 || (anySw && anyEn) || anySheng;

  return {
    characterId: binding.characterId,
    originalText: text,
    requestedLanguage,
    detectedLanguage,
    codeSwitched,
    preservedOriginalText: true,
    canSynthesizeWithAVE: allRunnable,
    primaryModelId: segments[0]?.targetModelId ?? binding.modelId,
    segments,
    limitationWarning: warnings.length > 0 ? warnings.join(' ') : null,
  };
}
