import { applyKenyanEnglishPronunciation } from './pronunciation/KenyanPronunciationDictionary';

/**
 * Speech-only text normalizer for Piper / espeak-ng phonemization.
 * NOTE: Original dialogue strings are ALWAYS preserved verbatim for subtitles,
 * AFI memory, and chat logs — normalization is strictly for local acoustic clarity.
 */

export function normalizeTextForAVE(rawText: string): string {
  let out = rawText
    .replace(/[*_`~#|<>]/g, ' ')
    .replace(/[—–]/g, ', ')
    .replace(/\u2026/g, '...')
    .replace(/[\r\n\t]+/g, ' ');

  // Normalize Kenyan shilling amounts cleanly without breaking prose
  out = out.replace(/\b(?:K[Ss]h|KES|Sh)\.?\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+)\b/g, (_m, num) => {
    const cleanNum = String(num).replace(/,/g, '');
    return `${cleanNum} shillings`;
  });

  // Expand common spoken city/transit acronyms and titles gently for clearer phonemization
  out = out
    .replace(/\bCBD\b/g, 'C B D')
    .replace(/\bM\.K\.I\.A\.?\b/gi, 'M K I A')
    .replace(/\bSACCO\b/g, 'sacco')
    .replace(/\bMr\./g, 'Mister')
    .replace(/\bMrs\./g, 'Missus')
    .replace(/\bDr\./g, 'Doctor')
    .replace(/\bHon\./g, 'Honorable')
    .replace(/\bStn\./gi, 'Station')
    .replace(/\bAve\./gi, 'Avenue')
    .replace(/\bRd\./gi, 'Road');

  // Apply Kenyan districts, names, surnames, transport, M-Pesa, and Sheng pronunciation hints
  out = applyKenyanEnglishPronunciation(out);

  // Clean comma separators inside numbers like 2,500 -> 2500 so espeak reads whole integers
  out = out.replace(/(\d),(\d{3})\b/g, '$1$2');

  // Strip stray emoji / non-BMP symbols that cause espeak phonemizer warnings
  out = out.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');

  return out.replace(/\s{2,}/g, ' ').trim();
}
