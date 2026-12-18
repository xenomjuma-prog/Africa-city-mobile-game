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
  'asante',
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
  'hongera',
  'barabara',
  'gari',
  'treni',
  'biashara',
  'pesa',
  'fedha',
  'soko',
  'duka',
  'rafiki',
  'ndugu',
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
  'maze',
  'bro',
  'msee',
  'wasee',
  'maboys',
  'pande',
  'kiwanja',
  'mwendo',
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
 * Evaluates text WITHOUT rewriting or translating dialogue and produces an honest routing plan.
 * Supports:
 * - English -> Character's primary English Piper voice model
 * - Kiswahili -> Optional sw_CD-lanfrica-medium (explicitly flagged as Congolese Swahili, NOT Kenyan)
 * - Sheng -> Preserves original text and performs clause-level English / Swahili code-switch routing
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
        `Character '${speakerId}' uses existing VoiceService synthesis in Phase 1 (AVE Phase 1 covers Juma, Malik, and Nadia).`,
    };
  }

  const englishInstalled = installedModelIds.has(binding.modelId);
  const swahiliInstalled = installedModelIds.has('sw_CD-lanfrica-medium');

  // Split at sentence/clause punctuation while preserving natural cadence
  const rawClauses = text
    .split(/(?<=[.!?])\s+|(?<=—)\s*|(?<=;)\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const clauses = rawClauses.length > 0 ? rawClauses : [text.trim()];
  const segments: AVELanguageSegment[] = [];
  const warnings: string[] = [];

  let anySw = false;
  let anyEn = false;
  let anySheng = false;

  for (const clause of clauses) {
    const info = classifyClauseLanguage(clause, requestedLanguage);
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
            'Experimental routing via Congolese Swahili (sw_CD-lanfrica-medium) — not trained on Kenyan coastal or Nairobi Kiswahili.',
        });
      } else {
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: 'sw',
          targetModelId: binding.modelId,
          supportedNaturally: false,
          limitationReason:
            'Kiswahili line cannot be naturally synthesized by English Piper models and experimental sw_CD model is not downloaded (and no Kenyan Kiswahili Piper model exists yet).',
        });
      }
    } else {
      // Sheng: preserve original text verbatim and code-switch honestly
      anySheng = true;
      if (info.swRatio < 0.45 && englishInstalled) {
        // Light English-dominant Sheng (e.g. "Sasa boss, let's check the matatu stage")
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
            'Heavy Sheng/Kiswahili clause cannot be pronounced cleanly without a native Kenyan Swahili/Sheng voice model; falling back transparently.',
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

  const detectedLanguage: 'en' | 'sw' | 'sheng' = anySheng
    ? 'sheng'
    : anySw && !anyEn
    ? 'sw'
    : anySw && anyEn
    ? 'sheng'
    : 'en';

  const codeSwitched =
    new Set(segments.map((s) => s.targetModelId)).size > 1 || (anySw && anyEn) || anySheng;

  return {
    characterId: speakerId,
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
