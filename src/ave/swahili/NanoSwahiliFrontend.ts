/**
 * Pure TypeScript port of drmhse/nano-edge-tts-swahili-3M v2 frontend & inference helpers
 * (`sw_frontend.py` + `onnx_tts.py`, Apache-2.0 upstream code).
 *
 * Zero Python, zero PyTorch, zero espeak-ng dependencies.
 */

import { applyKenyanSwahiliPronunciation } from '../pronunciation/KenyanPronunciationDictionary';

export const NANO_SW_SAMPLE_RATE = 24000;
export const NANO_SW_HOP = 300;
export const NANO_SW_MAX_PHONEMES = 400;
export const NANO_SW_SPACE_ID = 16;
export const NANO_SW_PUNCT_IDS = new Set([1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14, 15]);
export const NANO_SW_STRESS_IDS = new Set([156, 157]);
export const NANO_SW_VOWEL_IDS = new Set([43, 47, 51, 57, 63, 69, 70, 71, 72, 76, 83, 86, 87, 101, 102, 135, 138]);

const CLAUSE_MAP: Record<number, number> = { 4: 1, 6: 2, 5: 3, 3: 4, 1: 5, 2: 5 };
const WH_WORDS = ['wapi', 'lini', 'nani', 'nini', 'ŋɡapi', 'vipi', 'ɡani', 'mbona', 'kwani', 'jupi', 'aʤe'];
const ID_TO_LETTER: Record<number, string> = {
  43: 'a', 44: 'b', 46: 'd', 47: 'e', 48: 'f', 50: 'h', 51: 'i', 52: 'j', 53: 'k', 54: 'l',
  55: 'm', 56: 'n', 57: 'o', 58: 'p', 61: 's', 62: 't', 63: 'u', 64: 'v', 65: 'w', 68: 'z',
  82: 'ʤ', 92: 'ɡ', 112: 'ŋ', 114: 'ɲ', 125: 'ɾ', 131: 'ʃ', 133: 'ʧ',
};

const DIGRAPHS: Array<[string, string]> = [
  ["ng'", 'ŋ'], ['ng', 'ŋɡ'], ['ny', 'ɲ'], ['ch', 'ʧ'], ['sh', 'ʃ'],
  ['th', 'θ'], ['dh', 'ð'], ['gh', 'ɣ'], ['kh', 'x'],
];
const SINGLE_MAP: Record<string, string> = {
  j: 'ʤ', y: 'j', r: 'ɾ', g: 'ɡ', c: 'k', q: 'k', x: 'ks',
};
const SWAHILI_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const PRENASAL: Record<string, Set<string>> = {
  m: new Set(['b', 'v']),
  n: new Set(['d', 'ʤ', 'z']),
  ŋ: new Set(['ɡ']),
};

const UNITS = ['sifuri', 'moja', 'mbili', 'tatu', 'nne', 'tano', 'sita', 'saba', 'nane', 'tisa'];
const TENS = ['', 'kumi', 'ishirini', 'thelathini', 'arobaini', 'hamsini', 'sitini', 'sabini', 'themanini', 'tisini'];

const TITLES: Record<string, string> = {
  Dkt: 'Daktari', Dk: 'Daktari', Dak: 'Daktari', Dr: 'Daktari', Bw: 'Bwana', Bi: 'Bi',
  Prof: 'Profesa', Mhe: 'Mheshimiwa', Mh: 'Mheshimiwa', Mwl: 'Mwalimu', Mch: 'Mchungaji',
  Sen: 'Seneta', Jen: 'Jenerali', Kap: 'Kapteni',
};
const PHRASES: Record<string, string> = {
  'n.k.': 'na kadhalika', 'k.m.': 'kwa mfano', 'k.v.': 'kadhalika', 'y.a.': 'yaani',
};
const UNITS_OF: Record<string, string> = {
  'km/h': 'kilomita kwa saa', km: 'kilomita', kg: 'kilo', cm: 'sentimita', mm: 'milimita',
};
const WORD_ACRONYMS: Record<string, string> = {
  COVID: 'kovid', NASA: 'nasa', KANU: 'kanu', FIFA: 'fifa', KEMRI: 'kem ri', NATO: 'nato',
  UNESCO: 'yunesko', UNICEF: 'yunisef', OPEC: 'opek', AIDS: 'eids', UKIMWI: 'ukimwi',
  KEFRI: 'kefri', KEMSA: 'kem sa', KEBS: 'kebs', KENHA: 'ken ha', KURA: 'kura', KERRA: 'kera',
  NEMA: 'nema', KUPPET: 'kupeti', KNUT: 'kanuti', SACCO: 'sako', HELB: 'helbu', NARC: 'naki',
  ISIS: 'aisis', UEFA: 'yuefa',
};
const LETTER_NAMES: Record<string, string> = {
  A: 'ei', B: 'bii', C: 'sii', D: 'dii', E: 'ii', F: 'ef', G: 'jii', H: 'eich', I: 'ai',
  J: 'jei', K: 'kei', L: 'el', M: 'em', N: 'en', O: 'ou', P: 'pii', Q: 'kiu', R: 'aa',
  S: 'es', T: 'tii', U: 'yuu', V: 'vii', W: 'dabliu', X: 'eks', Y: 'wai', Z: 'zed',
};
const CLOCK_PART: Record<string, number[]> = {
  asubuhi: [6, 7, 8, 9, 10, 11],
  mchana: [12, 13, 14, 15],
  alasiri: [15, 16, 17],
  jioni: [16, 17, 18, 19],
  usiku: [19, 20, 21, 22, 23, 0, 1, 2, 3],
  alfajiri: [4, 5, 6],
};

const SWAHILI_WORD_RE = /^(?:[mn]?(?:ng'|ng|ny|ch|sh|th|dh|gh|kh|[bcdfghjklmnprstvwyz])?[wy]?[aeiou])+$/;
const EN_FULL: Record<string, string> = {
  A: 'ei', I: 'ai', Q: 'ou', O: 'ou', W: 'au', Y: 'oi', æ: 'a', a: 'a', ɑ: 'a', ʌ: 'a',
  ɜ: 'a', ɐ: 'a', ɒ: 'o', ɔ: 'o', ɛ: 'e', e: 'e', i: 'i', ɪ: 'i', u: 'u', ʊ: 'u',
  ə: 'a', ᵊ: 'e', ɚ: 'a', ɝ: 'a',
};
const EN_REDUCED = new Set(['ə', 'ᵊ', 'ɐ', 'ɪ', 'ɚ']);
const EN_CONS: Record<string, string> = {
  ɹ: 'ɾ', r: 'ɾ', ɾ: 't', T: 't', ʔ: 't', ʒ: 'ʃ', g: 'ɡ', 'ː': '', 'ʲ': '',
};
const BRANDS: Record<string, string> = {
  WhatsApp: 'wˈotsˌap', Whatsapp: 'wˈotsˌap', iPhone: 'ˈaifˌoun', TikTok: 'tˈiktˌok', Tiktok: 'tˈiktˌok',
};
const SWAHILI_KEEP = new Set([
  'rais', 'naam', 'salaam', 'bin', 'binti', 'imam', 'islam', 'kadhalika', 'zanzibar',
  'askari', 'said', 'amir', 'turkana', 'marsabit', 'juma', 'malik', 'nadia', 'amina',
  'kito', 'zawadi', 'omondi', 'mbele', 'nairobi', 'mombasa', 'kisumu', 'nakuru',
]);

export interface NanoSwahiliConfig {
  version: string;
  synthesis: {
    pause_at: string[];
    frication_voiceless: string[];
    frication_voiced: string[];
    voiced_frication_scale: number;
    sentence_gap_s: number;
    level_db: number;
  };
  vocab: Record<string, number>;
}

export function swahiliNumber(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (!Number.isFinite(num)) return '';
  if (num < 10) return UNITS[num];
  if (num < 100) {
    return TENS[Math.floor(num / 10)] + (num % 10 === 0 ? '' : ` na ${UNITS[num % 10]}`);
  }
  if (num < 1000) {
    const rest = num % 100;
    return `mia ${UNITS[Math.floor(num / 100)]}` + (rest === 0 ? '' : ` na ${swahiliNumber(rest)}`);
  }
  for (const [size, name] of [[1_000_000_000, 'bilioni'], [1_000_000, 'milioni'], [1000, 'elfu']] as const) {
    if (num >= size) {
      const rest = num % size;
      return `${name} ${swahiliNumber(Math.floor(num / size))}` +
        (rest === 0 ? '' : `${rest < 100 ? ' na ' : ' '}${swahiliNumber(rest)}`);
    }
  }
  return String(num);
}

function partOfDay(h: number): string {
  if (h < 4) return 'usiku';
  if (h < 6) return 'alfajiri';
  if (h < 12) return 'asubuhi';
  if (h < 16) return 'mchana';
  if (h < 19) return 'jioni';
  return 'usiku';
}

function swahiliHour(sh: number, m: number): string {
  const say = (x: number) => swahiliNumber(((x - 1) % 12) + 1);
  if (m === 0) return say(sh);
  if (m === 15) return `${say(sh)} na robo`;
  if (m === 30) return `${say(sh)} na nusu`;
  if (m === 45) return `${say(sh + 1)} kasorobo`;
  if (m > 30) return `${say(sh + 1)} kasoro dakika ${swahiliNumber(60 - m)}`;
  return `${say(sh)} na dakika ${swahiliNumber(m)}`;
}

export function normalizeSwahiliText(raw: string): string {
  let text = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019`]/g, "'");

  // Apply Kenyan city, cast, transport, and Sheng pronunciation hints before numeric rules
  text = applyKenyanSwahiliPronunciation(text);

  // Durations m:ss.cc
  text = text.replace(/(\bdakika\s+)?(\d{1,2}):(\d{2})\.(\d{1,2})\b/g, (_m, _d, min, sec, cc) => {
    const frac = String(cc).split('').map((c) => swahiliNumber(Number(c))).join(' ');
    return ` dakika ${swahiliNumber(Number(min))} na sekunde ${swahiliNumber(Number(sec))} nukta ${frac} `;
  });

  // Clock times (Swahili time convention)
  text = text.replace(
    /(\bsaa\s+)?\b(\d{1,2})([:.])(\d{2})\b(?:\s*(a\.m\.|p\.m\.|am\b|pm\b|asubuhi\b|mchana\b|alasiri\b|jioni\b|usiku\b|alfajiri\b|utc\b|gmt\b|eat\b))?/gi,
    (full, saa, hStr, sep, mStr, partRaw) => {
      const h = Number(hStr);
      const m = Number(mStr);
      const lowPart = (partRaw || '').toLowerCase();
      const zone = lowPart === 'utc' || lowPart === 'gmt' || lowPart === 'eat' ? lowPart.toUpperCase() : '';
      const part = zone ? '' : lowPart.replace(/\./g, '');
      if (h > 23 || m > 59 || !(saa || part || zone || (sep === ':' && (h > 12 || m === 0)))) {
        return full;
      }
      let clock: number;
      if (part === 'am' || part === 'pm') {
        clock = (h % 12) + (part === 'pm' ? 12 : 0);
      } else if (part) {
        const range = CLOCK_PART[part] || [];
        const fits = (h > 12 ? [h] : [h, h + 12]).filter((c) => range.includes(c));
        if (fits.length === 0) {
          return ` saa ${swahiliHour(h, m)} ${part} `;
        }
        clock = fits[0];
      } else if (h > 12 || zone || !saa) {
        clock = h;
      } else {
        return ` saa ${swahiliHour(h, m)} `;
      }
      const word = part && part !== 'am' && part !== 'pm'
        ? part
        : part || h > 12 || zone
        ? partOfDay(clock)
        : '';
      return ` saa ${swahiliHour(((clock + 6) % 12) || 12, m)} ${word} ${zone} `;
    }
  );

  // Currency & percentages
  text = text.replace(/\b(?:KShs?|Kshs?|KES|Shs?)\.?\s?(?=\d)/g, ' shilingi ');
  text = text.replace(/(?:US)?\$\s?(?=\d)/g, ' dola ');
  text = text.replace(/€\s?(?=\d)/g, ' yuro ').replace(/£\s?(?=\d)/g, ' pauni ');
  text = text.replace(/(\d)\s?\/=/g, '$1');
  text = text.replace(/\basilimia\s+(?=\d[\d.,]*\s?%)/gi, '');
  text = text.replace(/(\d+(?:[.,]\d+)?)\s?%/g, ' asilimia $1 ');

  // Units
  for (const [k, v] of Object.entries(UNITS_OF)) {
    const escaped = k.replace('/', '\\/');
    text = text.replace(new RegExp(`(?:(?<=\\d)|\\b)${escaped}\\b`, 'g'), ` ${v} `);
  }
  text = text.replace(/(\d+(?:[.,]\d+)?)\s*(kilomita kwa saa|kilomita|kilo|sentimita|milimita)\b/g, '$2 $1');

  for (const [k, v] of Object.entries(PHRASES)) {
    text = text.split(k).join(v);
  }
  const titleKeys = Object.keys(TITLES).join('|');
  text = text.replace(new RegExp(`\\b(${titleKeys})\\.(?=\\s|$)`, 'g'), (_m, t) => TITLES[t] || t);
  text = text.replace(/&/g, ' na ');
  text = text.replace(/\bM-?Pesa\b/gi, 'em pesa');

  // Acronyms (skip all-caps headlines)
  const alphaWords = text.match(/[A-Za-z]{2,}/g) || [];
  const allCapsRatio = alphaWords.length > 0
    ? alphaWords.filter((w) => w === w.toUpperCase()).length / alphaWords.length
    : 0;
  if (!(alphaWords.length >= 4 && allCapsRatio > 0.8)) {
    text = text.replace(/\b[A-Z]{2,6}\b/g, (w) => {
      return WORD_ACRONYMS[w] || w.split('').map((c) => LETTER_NAMES[c] || c).join(' ');
    });
  }

  // Numbers
  text = text.replace(/(\d)[,.](\d{3})\b/g, '$1$2');
  text = text.replace(/(\d)\.(\d+)/g, (_m, a, b) => {
    return `${a} nukta ${String(b).split('').map((c) => swahiliNumber(Number(c))).join(' ')} `;
  });
  text = text.replace(/\d+/g, (m) => ` ${swahiliNumber(Number(m))} `);
  text = text.replace(/[-–—/]/g, ' ');
  text = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  return text.replace(/\s+/g, ' ').trim();
}

export function splitSwahiliSentences(text: string): string[] {
  const parts = text.trim().split(/(?<=[.?!”])\s+(?=[A-Z“])/);
  const titleRe = new RegExp(`\\b(?:${Object.keys(TITLES).join('|')})\\.$`);
  const out: string[] = [];
  for (const p of parts) {
    if (out.length > 0 && titleRe.test(out[out.length - 1])) {
      out[out.length - 1] += ` ${p}`;
    } else if (p.trim()) {
      out.push(p.trim());
    }
  }
  return out;
}

function segments(word: string): string[] {
  const w = word.toLowerCase();
  const raw: string[] = [];
  let i = 0;
  while (i < w.length) {
    let matched = false;
    for (const [g, p] of DIGRAPHS) {
      if (w.startsWith(g, i)) {
        if (p === 'ŋɡ') raw.push('ŋ', 'ɡ');
        else raw.push(p);
        i += g.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      const c = w[i++];
      if (/[a-z]/.test(c)) {
        const mapped = SINGLE_MAP[c] ?? c;
        for (const q of mapped) raw.push(q);
      }
    }
  }
  return raw.map((s, k) => (s === 'n' && k + 1 < raw.length && (raw[k + 1] === 'k' || raw[k + 1] === 'ɡ') ? 'ŋ' : s));
}

function syllables(seg: string[]): Array<{ onset: string[]; nucleus: string }> {
  const nv = seg.filter((s) => SWAHILI_VOWELS.has(s)).length;
  const syl: Array<{ onset: string[]; nucleus: string }> = [];
  let onset: string[] = [];
  let i = 0;
  while (i < seg.length) {
    const s = seg[i];
    if (SWAHILI_VOWELS.has(s)) {
      syl.push({ onset, nucleus: s });
      onset = [];
    } else if (s === 'ŋ' && syl.length > 0 && onset.length === 0 && i + 1 < seg.length && seg[i + 1] === 'k') {
      syl[syl.length - 1].nucleus += s;
    } else if (
      (s === 'm' || s === 'n' || s === 'ŋ') &&
      i + 1 < seg.length &&
      !SWAHILI_VOWELS.has(seg[i + 1]) &&
      seg[i + 1] !== 'j' &&
      seg[i + 1] !== 'w' &&
      onset.length === 0
    ) {
      const nxt = seg[i + 1];
      if (!PRENASAL[s]?.has(nxt) || nv === 1) {
        syl.push({ onset: [], nucleus: s });
      } else {
        onset.push(s);
      }
    } else {
      onset.push(s);
    }
    i++;
  }
  if (onset.length > 0) {
    if (syl.length > 0) {
      syl[syl.length - 1].nucleus += onset.join('');
    } else {
      syl.push({ onset, nucleus: '' });
    }
  }
  return syl;
}

export function swahiliWordToPhonemes(word: string, mode: 'penult' | 'none' | 'all2' | 'all2p' = 'all2p'): string {
  const syl = syllables(segments(word));
  const stress = syl.length >= 2 ? syl.length - 2 : -1;
  let out = '';
  for (let j = 0; j < syl.length; j++) {
    out += syl[j].onset.join('');
    const mark =
      mode === 'penult'
        ? j === stress ? 'ˈ' : ''
        : mode === 'all2'
        ? syl.length > 1 ? 'ˌ' : ''
        : mode === 'all2p'
        ? syl.length > 1 ? (j === stress ? 'ˈ' : 'ˌ') : ''
        : '';
    out += mark + syl[j].nucleus;
  }
  return out;
}

function lookupEnglishInSwahiliSet(
  w: string,
  lexicon: Map<string, string> | null,
  mode: 'all2p' | 'none'
): string | null {
  if (SWAHILI_KEEP.has(w.toLowerCase())) return null;
  if (BRANDS[w]) {
    return mode === 'none' ? BRANDS[w].replace(/[ˈˌ]/g, '') : BRANDS[w];
  }
  if (!lexicon) return null;
  const ps = lexicon.get(w) || lexicon.get(w.toLowerCase()) || lexicon.get(w[0].toUpperCase() + w.slice(1).toLowerCase());
  if (!ps || ps.includes(' ')) return null;
  const groups = w.toLowerCase().match(/[aeiouy]+/g) || [];
  const psChars = Array.from(ps);
  const nucleiCount = psChars.filter((c) => c in EN_FULL).length;
  const useSpelling = groups.length === nucleiCount;

  let out = '';
  let k = 0;
  let mark = '';
  for (const c of psChars) {
    if (c === 'ˈ' || c === 'ˌ') {
      mark = c;
      continue;
    }
    if (c in EN_FULL) {
      let v = EN_FULL[c];
      if (EN_REDUCED.has(c) && useSpelling && !mark) {
        const g = groups[k];
        if (k === groups.length - 1 && /(er|or|ar|re)$/.test(w.toLowerCase())) {
          v = 'a';
        } else {
          const picked = g.startsWith('i') && g.length > 1 ? g[1] : g[0];
          v = picked === 'y' ? 'i' : picked;
        }
      }
      if (mode !== 'none') out += mark || 'ˌ';
      out += v;
      mark = '';
      k++;
    } else {
      out += EN_CONS[c] ?? c;
    }
  }
  return out;
}

export function g2pSwahili(
  text: string,
  lexicon: Map<string, string> | null = null,
  mode: 'all2p' | 'none' = 'all2p'
): string {
  const norm = normalizeSwahiliText(text);
  const tokens = norm.match(/[A-Za-z']+|[.,!?;:]/g) || [];
  const out: string[] = [];
  for (const tok of tokens) {
    if (/[.,!?;:]/.test(tok)) {
      if (out.length > 0) out[out.length - 1] += tok;
      continue;
    }
    const w = tok.toLowerCase() === "ng'" ? tok : tok.replace(/^'+|'+$/g, '');
    if (!w) continue;
    let p: string | null = null;
    if (!SWAHILI_WORD_RE.test(w.toLowerCase()) && w.length >= 3) {
      p = lookupEnglishInSwahiliSet(w, lexicon, mode);
    }
    if (!p) p = swahiliWordToPhonemes(w, mode);
    if (p) out.push(p);
  }
  return out.join(' ');
}

export function phonemizeSwahiliChunks(
  text: string,
  vocab: Record<string, number>,
  lexicon: Map<string, string> | null = null
): number[][] {
  const chunks: number[][] = [];
  for (const sentence of splitSwahiliSentences(text)) {
    let ph = Array.from(g2pSwahili(sentence, lexicon, 'all2p'))
      .filter((c) => Object.prototype.hasOwnProperty.call(vocab, c))
      .join('');
    while (ph.length > 0) {
      let cut = ph.length;
      if (ph.length > NANO_SW_MAX_PHONEMES) {
        const commaIdx = ph.lastIndexOf(', ', NANO_SW_MAX_PHONEMES);
        const spaceIdx = ph.lastIndexOf(' ', NANO_SW_MAX_PHONEMES);
        cut = Math.max(commaIdx >= 0 ? commaIdx + 1 : 0, spaceIdx >= 0 ? spaceIdx : 0) || NANO_SW_MAX_PHONEMES;
      }
      const part = ph.slice(0, cut).trim();
      ph = ph.slice(cut).trim();
      if (part) {
        chunks.push([0, ...Array.from(part).map((c) => vocab[c]), 0]);
      }
    }
  }
  return chunks;
}

export function buildProsodyTags(ids: number[]): [number[], number[], number[], number[]] {
  const n = ids.length;
  const ct = new Array<number>(n).fill(1);
  const de = new Array<number>(n).fill(0);
  const ds = new Array<number>(n).fill(0);

  const words: Array<{ indices: number[]; isPunct: boolean; pid: number }> = [];
  let cur: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = ids[i];
    if (t === 0 || t === NANO_SW_SPACE_ID) {
      if (cur.length > 0) {
        words.push({ indices: cur, isPunct: false, pid: 0 });
        cur = [];
      }
    } else if (NANO_SW_PUNCT_IDS.has(t)) {
      if (cur.length > 0) {
        words.push({ indices: cur, isPunct: false, pid: 0 });
        cur = [];
      }
      words.push({ indices: [i], isPunct: true, pid: t });
    } else {
      cur.push(i);
    }
  }
  if (cur.length > 0) words.push({ indices: cur, isPunct: false, pid: 0 });

  const nw = words.filter((w) => !w.isPunct).length;
  const ub = nw <= 1 ? 0 : nw === 2 ? 1 : nw <= 4 ? 2 : nw <= 8 ? 3 : nw <= 14 ? 4 : nw <= 24 ? 5 : 6;

  const clauses: Array<{ cw: number[][]; p: number[]; c: number }> = [];
  let cw: number[][] = [];
  for (const w of words) {
    if (!w.isPunct) {
      cw.push(w.indices);
      continue;
    }
    let c = CLAUSE_MAP[w.pid] ?? 1;
    if (c === 2) {
      const hasWh = cw.some((x) => {
        const s = x.map((idx) => ID_TO_LETTER[ids[idx]] ?? '').join('');
        return WH_WORDS.some((wh) => s === wh || s.endsWith(wh));
      });
      if (hasWh) c = 0;
    }
    clauses.push({ cw, p: w.indices, c });
    cw = [];
  }
  if (cw.length > 0) clauses.push({ cw, p: [], c: 1 });

  for (const { cw: clauseWords, p, c } of clauses) {
    for (let k = 0; k < clauseWords.length; k++) {
      for (const idx of clauseWords[k]) {
        ct[idx] = c;
        ds[idx] = Math.min(k, 15);
        de[idx] = Math.min(clauseWords.length - 1 - k, 15);
      }
    }
    for (const idx of p) {
      ct[idx] = c;
      ds[idx] = Math.min(clauseWords.length, 15);
      de[idx] = 0;
    }
  }

  return [ct, de, ds, new Array<number>(n).fill(ub)];
}

export function computeTokenFrames(
  ids: number[],
  logDur: Float32Array,
  pause: Float32Array,
  pauseIds: Set<number>,
  speed = 1.0
): BigInt64Array {
  const n = ids.length;
  const safeSpeed = Math.max(0.75, Math.min(1.35, speed || 1.0));
  const dur = new BigInt64Array(n);
  let nonGapSeen = 0;

  for (let i = 0; i < n; i++) {
    const t = ids[i];
    const isPause = pauseIds.has(t) && i < n - 2;
    const ld = isPause ? pause[i * 2 + 1] : t === NANO_SW_SPACE_ID ? 0 : logDur[i];
    const clampedLd = Math.max(-2.0, Math.min(5.0, ld));
    const raw = Math.round((Math.exp(clampedLd) - 1.0) / Math.max(safeSpeed, 0.25));
    const isStress = NANO_SW_STRESS_IDS.has(t);
    const isGap = t === NANO_SW_SPACE_ID || NANO_SW_PUNCT_IDS.has(t);

    let d: number;
    if (isStress) {
      d = 0;
    } else if (isGap) {
      d = Math.max(0, Math.min(100, raw));
    } else if (NANO_SW_VOWEL_IDS.has(t)) {
      d = Math.max(3, Math.min(120, raw));
    } else {
      d = Math.max(2, Math.min(120, raw));
    }

    if (!isStress && !isGap && t !== 0 && nonGapSeen < 2) {
      d = Math.max(d, 3);
      nonGapSeen++;
    }
    dur[i] = BigInt(d);
  }
  if (n > 0) dur[0] = BigInt(Math.max(3, Math.min(8, Number(dur[0]))));
  if (n > 1) dur[n - 1] = BigInt(Math.max(4, Math.min(10, Number(dur[n - 1]))));
  return dur;
}

export function finishContour(
  ids: number[],
  dur: BigInt64Array,
  f0In: Float32Array,
  energyIn: Float32Array
): { f0: Float32Array; energy: Float32Array; tok: Int32Array } {
  const T = f0In.length;
  const f0 = new Float32Array(T);
  const energy = new Float32Array(T);
  const tok = new Int32Array(T);
  const sil = new Uint8Array(T);

  const cum: number[] = [];
  let sum = 0;
  for (let i = 0; i < dur.length; i++) {
    sum += Number(dur[i]);
    cum.push(sum);
  }
  let ptr = 0;
  for (let t = 0; t < T; t++) {
    while (ptr < cum.length - 1 && cum[ptr] <= t) ptr++;
    const id = ids[ptr];
    tok[t] = id;
    const edge = id === 0;
    const nVal = Math.max(-9.5, Math.min(8.5, energyIn[t]));
    const isSil = edge || ((id === NANO_SW_SPACE_ID || NANO_SW_PUNCT_IDS.has(id)) && nVal < -3.0);
    sil[t] = isSil ? 1 : 0;
    f0[t] = isSil ? 0 : f0In[t];
    let eOut = nVal;
    if (edge) eOut = Math.min(eOut, -9.0);
    if (isSil) eOut = Math.min(eOut, -8.8);
    energy[t] = eOut;
  }

  // Fill single-frame voicing holes and drop isolated spikes
  if (T >= 3) {
    const tmp = new Float32Array(f0);
    for (let t = 1; t < T - 1; t++) {
      const vp = tmp[t - 1] > 50;
      const vc = tmp[t] > 50;
      const vn = tmp[t + 1] > 50;
      if (!vc && vp && vn && !sil[t]) f0[t] = 0.5 * (tmp[t - 1] + tmp[t + 1]);
    }
    const tmp2 = new Float32Array(f0);
    for (let t = 1; t < T - 1; t++) {
      const vp = tmp2[t - 1] > 50;
      const vc = tmp2[t] > 50;
      const vn = tmp2[t + 1] > 50;
      if (vc && !vp && !vn) f0[t] = 0;
    }
  }

  // Two passes of 3-tap smoothing on voiced regions
  if (T >= 5) {
    for (let pass = 0; pass < 2; pass++) {
      const src = new Float32Array(f0);
      for (let t = 1; t < T - 1; t++) {
        if (src[t - 1] > 50 && src[t] > 50 && src[t + 1] > 50) {
          f0[t] = 0.25 * src[t - 1] + 0.5 * src[t] + 0.25 * src[t + 1];
        }
      }
    }
  }
  return { f0, energy, tok };
}

export function applyFricationMask(
  mel: Float32Array,
  nMels: number,
  T: number,
  tok: Int32Array,
  f0: Float32Array,
  voicing: Float32Array,
  voicelessIds: Set<number>,
  voicedIds: Set<number>,
  voicedScale: number,
  th = -8.0,
  near = 6
): void {
  const highIdx: number[] = [];
  const lowIdx: number[] = [];
  const melMax = 2595 * Math.log10(1 + 12000 / 700);
  for (let m = 0; m < nMels; m++) {
    const melVal = ((m + 1) / (nMels + 1)) * melMax;
    const hz = 700 * (Math.pow(10, melVal / 2595) - 1);
    if (hz >= 3000) highIdx.push(m);
    else if (hz >= 100 && hz < 3000) lowIdx.push(m);
  }
  if (highIdx.length === 0 || lowIdx.length === 0) return;

  const nearestDist = (idSet: Set<number>, t: number): number => {
    let best = 1e9;
    const lo = Math.max(0, t - near - 1);
    const hi = Math.min(tok.length - 1, t + near + 1);
    for (let k = lo; k <= hi; k++) {
      if (idSet.has(tok[k])) {
        const d = Math.abs(t - k);
        if (d < best) best = d;
      }
    }
    return best;
  };

  for (let t = 0; t < Math.min(T, tok.length); t++) {
    let sumHi = 0;
    for (const m of highIdx) sumHi += Math.exp(mel[m * T + t]);
    let sumLo = 0;
    for (const m of lowIdx) sumLo += Math.exp(mel[m * T + t]);
    const r = 10 * Math.log10((sumHi / highIdx.length) / Math.max(sumLo / lowIdx.length, 1e-12));
    if (r <= th) continue;

    const dl = nearestDist(voicelessIds, t);
    const dv = nearestDist(voicedIds, t);
    if (dl <= near && dl <= dv) {
      f0[t] = 0;
      for (let b = 0; b < 4; b++) voicing[b * T + t] = 0;
    } else if (dv <= near) {
      for (let b = 0; b < 4; b++) voicing[b * T + t] *= voicedScale;
    }
  }
}

export function levelWaveform(y: Float32Array, refDb = -16.0): Float32Array {
  const n = Math.floor(y.length / NANO_SW_HOP);
  if (n === 0) return y;
  const fr = new Float32Array(n);
  let maxFr = 0;
  for (let i = 0; i < n; i++) {
    let sq = 0;
    const base = i * NANO_SW_HOP;
    for (let j = 0; j < NANO_SW_HOP; j++) sq += y[base + j] * y[base + j];
    const r = Math.sqrt(sq / NANO_SW_HOP + 1e-12);
    fr[i] = r;
    if (r > maxFr) maxFr = r;
  }
  const thresh = maxFr * Math.pow(10, -38 / 20);
  let activeSq = 0;
  let activeCnt = 0;
  for (let i = 0; i < n; i++) {
    if (fr[i] > thresh) {
      activeSq += fr[i] * fr[i];
      activeCnt++;
    }
  }
  const rms = activeCnt > 0 ? Math.sqrt(activeSq / activeCnt) : 1;
  const gain = Math.pow(10, refDb / 20) / Math.max(rms, 1e-6);
  const out = new Float32Array(y.length);
  for (let i = 0; i < y.length; i++) {
    const v = y[i] * gain;
    if (Math.abs(v) > 0.9) {
      out[i] = Math.sign(v) * (0.9 + 0.07 * Math.tanh((Math.abs(v) - 0.9) / 0.07));
    } else {
      out[i] = v;
    }
  }
  return out;
}

/** Deterministic Mulberry32 PRNG + Box-Muller normal samples for ONNX decoder z/noise inputs */
export function fillStandardNormal(target: Float32Array, seed = 0): void {
  let state = (seed >>> 0) || 0x9e3779b9;
  const rand = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < target.length; i += 2) {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    const mag = Math.sqrt(-2 * Math.log(u1));
    target[i] = mag * Math.cos(2 * Math.PI * u2);
    if (i + 1 < target.length) target[i + 1] = mag * Math.sin(2 * Math.PI * u2);
  }
}

export function parseSafetensorsFloat32(buf: ArrayBuffer): Record<string, Float32Array> {
  const view = new DataView(buf);
  const headerLen = Number(view.getBigUint64(0, true));
  const headerJson = new TextDecoder('utf-8').decode(new Uint8Array(buf, 8, headerLen));
  const header = JSON.parse(headerJson) as Record<string, { dtype?: string; shape?: number[]; data_offsets?: [number, number] }>;
  const dataBase = 8 + headerLen;
  const out: Record<string, Float32Array> = {};
  for (const [k, meta] of Object.entries(header)) {
    if (k === '__metadata__' || !meta?.data_offsets) continue;
    const [start, end] = meta.data_offsets;
    out[k] = new Float32Array(buf.slice(dataBase + start, dataBase + end));
  }
  return out;
}

export function parseEnglishLexiconTsv(tsvText: string): Map<string, string> {
  const map = new Map<string, string>();
  const lines = tsvText.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    if (!line) continue;
    const tab1 = line.indexOf('\t');
    const tab2 = tab1 >= 0 ? line.indexOf('\t', tab1 + 1) : -1;
    if (tab1 < 0 || tab2 < 0) continue;
    const word = line.slice(tab1 + 1, tab2);
    if (!word || map.has(word)) continue;
    const val = line.slice(tab2 + 1);
    if (val.startsWith('{')) {
      try {
        const parsed = JSON.parse(val) as { DEFAULT?: string };
        if (parsed.DEFAULT) map.set(word, parsed.DEFAULT);
      } catch {
        // skip malformed entry
      }
    } else {
      map.set(word, val);
    }
  }
  return map;
}
