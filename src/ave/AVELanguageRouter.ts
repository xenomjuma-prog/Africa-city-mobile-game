import { normalizeTextForAVE } from './AVETextNormalizer';
import { getAVECharacterBinding } from './AVEVoiceRegistry';
import {
  KENYAN_SPECIFIC_MARKERS,
  KENYAN_SWAHILI_LEXICON_TOKENS,
  NAIROBI_SHENG_TOKENS,
} from './pronunciation/KenyanPronunciationDictionary';
import { resolveNanoSwahiliVoiceForGender } from './providers/NanoSwahiliProvider';
import { NANO_SW_MODEL_ID } from './swahili/NanoSwahiliModelManager';
import type {
  AVELanguageCode,
  AVELanguageProviderKind,
  AVELanguageRoutingPlan,
  AVELanguageSegment,
  AVELanguageTag,
  AVEVoiceModelId,
} from './types/AVEVoiceTypes';

function tokenizeWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9']+/g) || []).filter(Boolean);
}

export function classifyClauseLanguage(
  clause: string,
  hint: AVELanguageCode = 'auto'
): {
  lang: 'en' | 'sw_standard' | 'sw_ke' | 'sheng';
  swRatio: number;
  shengCount: number;
  swCount: number;
  keMarkerCount: number;
  wordCount: number;
} {
  const words = tokenizeWords(clause);
  if (words.length === 0) {
    return {
      lang: hint === 'sw' ? 'sw_ke' : hint === 'sheng' ? 'sheng' : 'en',
      swRatio: 0,
      shengCount: 0,
      swCount: 0,
      keMarkerCount: 0,
      wordCount: 0,
    };
  }

  let swCount = 0;
  let shengCount = 0;
  let keMarkerCount = 0;
  for (const w of words) {
    const clean = w.replace(/^'+|'+$/g, '');
    if (NAIROBI_SHENG_TOKENS.has(clean)) shengCount += 1;
    if (KENYAN_SWAHILI_LEXICON_TOKENS.has(clean)) swCount += 1;
    if (KENYAN_SPECIFIC_MARKERS.has(clean)) keMarkerCount += 1;
  }

  const combinedRatio = (swCount + shengCount) / Math.max(1, words.length);
  const swOnlyRatio = swCount / Math.max(1, words.length);

  if (hint === 'sheng') {
    return { lang: 'sheng', swRatio: combinedRatio, shengCount, swCount, keMarkerCount, wordCount: words.length };
  }
  if (hint === 'sw') {
    return {
      lang: keMarkerCount > 0 || shengCount > 0 ? 'sw_ke' : 'sw_standard',
      swRatio: combinedRatio,
      shengCount,
      swCount,
      keMarkerCount,
      wordCount: words.length,
    };
  }

  // Everyday Kenyan Kiswahili loan/culture nouns should NOT flip a full Kiswahili sentence into Sheng
  const EVERYDAY_KE_SWAHILI_NOUNS = new Set([
    'matatu', 'boda', 'chai', 'chapo', 'choma', 'mandazi', 'mutura', 'kibanda',
  ]);
  const pureShengHits = words.filter((w) => {
    const c = w.replace(/^'+|'+$/g, '');
    return (
      NAIROBI_SHENG_TOKENS.has(c) &&
      !KENYAN_SWAHILI_LEXICON_TOKENS.has(c) &&
      !EVERYDAY_KE_SWAHILI_NOUNS.has(c)
    );
  }).length;

  if (pureShengHits >= 1 && (combinedRatio >= 0.25 || shengCount >= 2)) {
    return { lang: 'sheng', swRatio: combinedRatio, shengCount, swCount, keMarkerCount, wordCount: words.length };
  }

  if (swOnlyRatio >= 0.45 || swCount >= 2) {
    return {
      lang: keMarkerCount > 0 ? 'sw_ke' : 'sw_standard',
      swRatio: combinedRatio,
      shengCount,
      swCount,
      keMarkerCount,
      wordCount: words.length,
    };
  }

  if (shengCount >= 2 && combinedRatio >= 0.35) {
    return { lang: 'sheng', swRatio: combinedRatio, shengCount, swCount, keMarkerCount, wordCount: words.length };
  }

  return { lang: 'en', swRatio: combinedRatio, shengCount, swCount, keMarkerCount, wordCount: words.length };
}

/**
 * Splits multi-sentence lines and code-switched comma clauses while AVOIDING
 * choppy splitting on short 1-2 word greetings/interjections.
 */
function splitConversationalClauses(text: string): string[] {
  const trimmed = text.trim();
  if (tokenizeWords(trimmed).length <= 3) {
    return [trimmed];
  }

  const primary = trimmed
    .split(/(?<=[.!?])\s+|(?<=—)\s*|(?<=;)\s+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const base = primary.length > 0 ? primary : [trimmed];
  const result: string[] = [];

  for (const sentence of base) {
    if (!sentence.includes(',') || tokenizeWords(sentence).length <= 4) {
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
    const hasEnClause = tags.some((t) => t.lang === 'en' && t.wordCount >= 3);
    const hasSwClause = tags.some((t) => t.lang !== 'en' && t.wordCount >= 2);

    if (hasEnClause && hasSwClause) {
      let buffer = commaParts[0];
      let bufIsSw = tags[0].lang !== 'en';
      for (let i = 1; i < commaParts.length; i++) {
        const partWords = tags[i].wordCount;
        const partIsSw = tags[i].lang !== 'en';
        // Never isolate tiny 1-2 word fragments as standalone synthesized clips
        if (partIsSw === bufIsSw || partWords < 2) {
          buffer = `${buffer}, ${commaParts[i]}`;
        } else {
          result.push(buffer);
          buffer = commaParts[i];
          bufIsSw = partIsSw;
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
 * Evaluates dialogue text WITHOUT modifying or translating subtitles/memory and
 * produces an honest multi-provider routing plan:
 * - English ('en') -> Character's protected Phase 1/2 Piper voice model
 * - Kiswahili ('sw_standard' | 'sw_ke') -> drmhse/nano-edge-tts-swahili-3M (Baraka male / Zawadi female)
 *   when installed; optional Congolese sw_CD-lanfrica-medium ONLY as explicitly labeled secondary fallback
 *   when Nano Swahili is not downloaded.
 * - Sheng ('sheng') -> Preserves original text verbatim; routes heavy Sheng to Nano Swahili (if installed)
 *   and light English-anchored loanwords to the character's English voice with Kenyan pronunciation hints.
 * - Mixed ('mixed') -> Clause-level stitch preserving short phrases seamlessly.
 */
export function routeLanguageForAVE(params: {
  speakerId: string;
  text: string;
  requestedLanguage?: AVELanguageCode;
  installedModelIds: Set<AVEVoiceModelId>;
  nanoSwahiliInstalled?: boolean;
}): AVELanguageRoutingPlan {
  const {
    speakerId,
    text,
    requestedLanguage = 'auto',
    installedModelIds,
    nanoSwahiliInstalled = false,
  } = params;

  const binding = getAVECharacterBinding(speakerId);

  if (!binding) {
    return {
      characterId: speakerId,
      originalText: text,
      requestedLanguage,
      detectedLanguage: 'en',
      activeLanguageProvider: 'none',
      kenyanSwahiliAvailable: nanoSwahiliInstalled,
      shengRoutingStatus: nanoSwahiliInstalled
        ? 'Nano Swahili installed (approximate Nairobi Sheng)'
        : 'Kenyan Swahili pack not downloaded',
      codeSwitched: false,
      preservedOriginalText: true,
      canSynthesizeWithAVE: false,
      primaryModelId: null,
      segments: [],
      limitationWarning:
        `Character '${speakerId}' uses existing VoiceService synthesis (AVE covers all 7 main Mji Mkuu cast members).`,
    };
  }

  const englishInstalled = installedModelIds.has(binding.modelId);
  const swCdInstalled = installedModelIds.has('sw_CD-lanfrica-medium');
  const swGenderVoice = resolveNanoSwahiliVoiceForGender(binding.gender);
  const swVoiceLabel = `${NANO_SW_MODEL_ID} · ${swGenderVoice === 'zawadi' ? 'Zawadi (female)' : 'Baraka (male)'}`;

  const clauses = splitConversationalClauses(text);
  const segments: AVELanguageSegment[] = [];
  const warnings: string[] = [];

  let anyEn = false;
  let anySwStd = false;
  let anySwKe = false;
  let anySheng = false;

  for (const clause of clauses) {
    const clauseHint: AVELanguageCode =
      requestedLanguage === 'sheng' && clauses.length > 1 ? 'auto' : requestedLanguage;
    const info = classifyClauseLanguage(clause, clauseHint);

    if (info.lang === 'en') {
      anyEn = true;
      const normalizedText = normalizeTextForAVE(clause);
      if (!normalizedText) continue;
      segments.push({
        text: clause,
        normalizedText,
        detectedLang: 'en',
        providerKind: 'piper-english',
        targetModelId: binding.modelId,
        voiceLabel: `${binding.displayName} · ${binding.modelId}`,
        supportedNaturally: englishInstalled,
        limitationReason: englishInstalled
          ? null
          : `${binding.displayName}'s English model (${binding.modelId}) is not downloaded yet.`,
      });
      continue;
    }

    if (info.lang === 'sw_standard' || info.lang === 'sw_ke') {
      if (info.lang === 'sw_ke') anySwKe = true;
      else anySwStd = true;

      if (nanoSwahiliInstalled) {
        // Nano Swahili frontend performs its own Kenyan Swahili normalization & G2P
        segments.push({
          text: clause,
          normalizedText: clause.trim(),
          detectedLang: info.lang,
          providerKind: 'nano-swahili',
          targetModelId: binding.modelId,
          voiceLabel: swVoiceLabel,
          nanoSwahiliVoice: swGenderVoice,
          supportedNaturally: true,
          limitationReason:
            info.lang === 'sw_ke'
              ? 'Kenyan Kiswahili via drmhse/nano-edge-tts-swahili-3M (CC-BY-SA-4.0, speed-only prosody, no emotion control).'
              : null,
        });
      } else if (swCdInstalled) {
        const normalizedText = normalizeTextForAVE(clause);
        segments.push({
          text: clause,
          normalizedText,
          detectedLang: info.lang,
          providerKind: 'piper-sw_cd-experimental',
          targetModelId: 'sw_CD-lanfrica-medium',
          voiceLabel: 'sw_CD-lanfrica-medium (Congolese Swahili · DRC)',
          supportedNaturally: true,
          limitationReason:
            'Using optional Congolese Swahili (sw_CD-lanfrica-medium, DRC) — NOT Kenyan Kiswahili. Download Kenyan Swahili (Baraka/Zawadi, ~18.5 MB) for native Kenyan speech.',
        });
      } else {
        segments.push({
          text: clause,
          normalizedText: clause.trim(),
          detectedLang: info.lang,
          providerKind: 'fallback',
          targetModelId: binding.modelId,
          voiceLabel: 'Fallback (Swahili model missing)',
          supportedNaturally: false,
          limitationReason:
            'Kiswahili dialogue is NOT silently routed to an English voice model. Download Kenyan Swahili (drmhse/nano-edge-tts-swahili-3M, ~18.5 MB) for offline Kiswahili speech.',
        });
      }
      continue;
    }

    // Nairobi Sheng: preserve original text verbatim; route honestly
    anySheng = true;
    const heavySheng = info.swRatio >= 0.4 || info.shengCount >= 2;
    if (nanoSwahiliInstalled && heavySheng) {
      segments.push({
        text: clause,
        normalizedText: clause.trim(),
        detectedLang: 'sheng',
        providerKind: 'nano-swahili',
        targetModelId: binding.modelId,
        voiceLabel: swVoiceLabel,
        nanoSwahiliVoice: swGenderVoice,
        supportedNaturally: true,
        limitationReason:
          'Experimental Nairobi Sheng via Nano Swahili (Baraka/Zawadi) — slang cadence is approximate, no emotion control.',
      });
    } else if (!heavySheng && englishInstalled) {
      segments.push({
        text: clause,
        normalizedText: normalizeTextForAVE(clause),
        detectedLang: 'sheng',
        providerKind: 'piper-english',
        targetModelId: binding.modelId,
        voiceLabel: `${binding.displayName} · ${binding.modelId}`,
        supportedNaturally: true,
        limitationReason:
          'Light Sheng code-switch via English voice with Kenyan pronunciation dictionary — authentic Nairobi slang intonation is approximate.',
      });
    } else if (nanoSwahiliInstalled) {
      segments.push({
        text: clause,
        normalizedText: clause.trim(),
        detectedLang: 'sheng',
        providerKind: 'nano-swahili',
        targetModelId: binding.modelId,
        voiceLabel: swVoiceLabel,
        nanoSwahiliVoice: swGenderVoice,
        supportedNaturally: true,
        limitationReason:
          'Experimental Nairobi Sheng via Nano Swahili — slang cadence is approximate.',
      });
    } else if (swCdInstalled) {
      segments.push({
        text: clause,
        normalizedText: normalizeTextForAVE(clause),
        detectedLang: 'sheng',
        providerKind: 'piper-sw_cd-experimental',
        targetModelId: 'sw_CD-lanfrica-medium',
        voiceLabel: 'sw_CD-lanfrica-medium (Congolese Swahili · DRC)',
        supportedNaturally: true,
        limitationReason:
          'Sheng routed via experimental Congolese Swahili (sw_CD, DRC) — NOT Kenyan Kiswahili or native Sheng.',
      });
    } else {
      segments.push({
        text: clause,
        normalizedText: clause.trim(),
        detectedLang: 'sheng',
        providerKind: 'fallback',
        targetModelId: binding.modelId,
        voiceLabel: 'Fallback (Swahili model missing)',
        supportedNaturally: false,
        limitationReason:
          'Heavy Sheng/Kiswahili line cannot be pronounced naturally without the Kenyan Swahili voice pack (~18.5 MB).',
      });
    }
  }

  const allRunnable =
    segments.length > 0 &&
    segments.every((seg) => {
      if (!seg.supportedNaturally) return false;
      if (seg.providerKind === 'nano-swahili') return nanoSwahiliInstalled;
      if (seg.providerKind === 'piper-english' || seg.providerKind === 'piper-sw_cd-experimental') {
        return installedModelIds.has(seg.targetModelId);
      }
      return false;
    });

  for (const seg of segments) {
    if (seg.limitationReason && !warnings.includes(seg.limitationReason)) {
      warnings.push(seg.limitationReason);
    }
  }

  const hasAnySw = anySwStd || anySwKe;
  const distinctProviders = new Set(segments.map((s) => s.providerKind));
  const detectedLanguage: AVELanguageTag =
    hasAnySw && anyEn
      ? 'mixed'
      : anySheng && anyEn
      ? 'mixed'
      : anySheng
      ? 'sheng'
      : anySwKe
      ? 'sw_ke'
      : anySwStd
      ? 'sw_standard'
      : 'en';

  const activeLanguageProvider: AVELanguageProviderKind = segments[0]?.providerKind ?? 'none';
  const codeSwitched =
    distinctProviders.size > 1 || (hasAnySw && anyEn) || (anySheng && anyEn);

  const shengRoutingStatus = nanoSwahiliInstalled
    ? 'Hybrid active: heavy Sheng → Nano Swahili (approximate), light loans → English + Kenyan dictionary'
    : swCdInstalled
    ? 'Experimental fallback: Congolese sw_CD (NOT Kenyan)'
    : 'English + Kenyan dictionary only (download Nano Swahili for Kenyan Kiswahili/Sheng)';

  return {
    characterId: binding.characterId,
    originalText: text,
    requestedLanguage,
    detectedLanguage,
    activeLanguageProvider,
    kenyanSwahiliAvailable: nanoSwahiliInstalled,
    shengRoutingStatus,
    codeSwitched,
    preservedOriginalText: true,
    canSynthesizeWithAVE: allRunnable,
    primaryModelId: segments[0]?.targetModelId ?? binding.modelId,
    segments,
    limitationWarning: warnings.length > 0 ? warnings.join(' ') : null,
  };
}
