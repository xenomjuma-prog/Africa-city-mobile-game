/**
 * Dedicated speech-only Kenyan pronunciation dictionary & lexicon.
 *
 * CRITICAL: Original dialogue text is ALWAYS preserved verbatim for subtitles,
 * AFI memory, and conversation logs. These entries are applied solely to the
 * text fed into speech synthesis frontends (Piper English / Nano Swahili).
 */

export interface KenyanLexiconEntry {
  term: string;
  category:
    | 'district'
    | 'character'
    | 'name'
    | 'transport'
    | 'currency'
    | 'expression'
    | 'sheng';
  /** Gentle spoken form for English phonemizers (Piper espeak-ng) */
  englishSpoken?: string;
  /** Spoken form for Swahili rule-based G2P (Nano Swahili frontend) */
  swahiliSpoken?: string;
}

export const KENYAN_PRONUNCIATION_ENTRIES: readonly KenyanLexiconEntry[] = [
  // === Mji Mkuu & Nairobi Districts / Landmarks ===
  { term: 'Mji Mkuu', category: 'district', englishSpoken: 'Mji Mkuu', swahiliSpoken: 'mji mkuu' },
  { term: 'Westlands', category: 'district', swahiliSpoken: 'westilands' },
  { term: 'Westgate', category: 'district', swahiliSpoken: 'westigeiti' },
  { term: 'Kilimani', category: 'district', swahiliSpoken: 'kilimani' },
  { term: 'Kileleshwa', category: 'district', swahiliSpoken: 'kileleshwa' },
  { term: "Lang'ata", category: 'district', englishSpoken: 'Langata', swahiliSpoken: "lang'ata" },
  { term: 'Kibera', category: 'district', swahiliSpoken: 'kibera' },
  { term: 'Kasarani', category: 'district', swahiliSpoken: 'kasarani' },
  { term: 'Embakasi', category: 'district', swahiliSpoken: 'embakasi' },
  { term: 'Muthurwa', category: 'district', swahiliSpoken: 'muthurwa' },
  { term: 'Ngara', category: 'district', englishSpoken: 'Ngara', swahiliSpoken: 'ngara' },
  { term: 'Eastleigh', category: 'district', englishSpoken: 'Eastlee', swahiliSpoken: 'istilii' },
  { term: 'Parklands', category: 'district', swahiliSpoken: 'pakilands' },
  { term: 'Upper Hill', category: 'district', swahiliSpoken: 'apa hili' },
  { term: 'Karen', category: 'district', swahiliSpoken: 'karen' },
  { term: 'Nyayo', category: 'district', englishSpoken: 'Nyah-yo', swahiliSpoken: 'nyayo' },
  { term: 'Uhuru Plaza', category: 'district', swahiliSpoken: 'uhuru plaza' },
  { term: 'Central Grand Station', category: 'district', swahiliSpoken: 'sentro grand stesheni' },
  { term: 'Duka Row', category: 'district', swahiliSpoken: 'duka roo' },
  { term: 'Pwani', category: 'district', swahiliSpoken: 'pwani' },
  { term: 'Mombasa', category: 'district', swahiliSpoken: 'mombasa' },
  { term: 'Kisumu', category: 'district', swahiliSpoken: 'kisumu' },
  { term: 'Nakuru', category: 'district', swahiliSpoken: 'nakuru' },
  { term: 'Eldoret', category: 'district', swahiliSpoken: 'eldoreti' },
  { term: 'Thika', category: 'district', englishSpoken: 'Tee-ka', swahiliSpoken: 'thika' },
  { term: 'Machakos', category: 'district', swahiliSpoken: 'machakos' },
  { term: 'Nairobi', category: 'district', swahiliSpoken: 'nairobi' },
  { term: 'CBD', category: 'district', englishSpoken: 'C B D', swahiliSpoken: 'sii bii dii' },

  // === Seven Main Cast Characters ===
  { term: 'Juma', category: 'character', englishSpoken: 'Juma', swahiliSpoken: 'juma' },
  { term: 'Malik Omondi', category: 'character', englishSpoken: 'Malik Omondi', swahiliSpoken: 'malik omondi' },
  { term: 'Malik', category: 'character', englishSpoken: 'Malik', swahiliSpoken: 'malik' },
  { term: 'Nadia', category: 'character', englishSpoken: 'Nadia', swahiliSpoken: 'nadia' },
  { term: 'Amina', category: 'character', englishSpoken: 'Amina', swahiliSpoken: 'amina' },
  { term: 'Victor Mbele', category: 'character', englishSpoken: 'Victor Mbele', swahiliSpoken: 'vikta mbele' },
  { term: 'Kito', category: 'character', englishSpoken: 'Kito', swahiliSpoken: 'kito' },
  { term: 'Mama Zawadi', category: 'character', englishSpoken: 'Mama Zawadi', swahiliSpoken: 'mama zawadi' },

  // === Kenyan Personal Names & Common Surnames ===
  { term: 'Omondi', category: 'name', englishSpoken: 'Omondi', swahiliSpoken: 'omondi' },
  { term: 'Mwangi', category: 'name', englishSpoken: 'Mwangi', swahiliSpoken: 'mwangi' },
  { term: 'Kamau', category: 'name', englishSpoken: 'Ka-mau', swahiliSpoken: 'kamau' },
  { term: 'Njoroge', category: 'name', englishSpoken: 'Njo-ro-ge', swahiliSpoken: 'njoroge' },
  { term: 'Otieno', category: 'name', englishSpoken: 'O-tie-no', swahiliSpoken: 'otieno' },
  { term: 'Ochieng', category: 'name', englishSpoken: 'O-chieng', swahiliSpoken: 'ochieng' },
  { term: 'Kiprop', category: 'name', englishSpoken: 'Kip-rop', swahiliSpoken: 'kiprop' },
  { term: 'Wambui', category: 'name', englishSpoken: 'Wam-boo-ee', swahiliSpoken: 'wambui' },
  { term: 'Wairimu', category: 'name', englishSpoken: 'Wai-ree-moo', swahiliSpoken: 'wairimu' },
  { term: 'Wanjiku', category: 'name', englishSpoken: 'Wan-jee-koo', swahiliSpoken: 'wanjiku' },
  { term: 'Njeri', category: 'name', englishSpoken: 'Nje-ree', swahiliSpoken: 'njeri' },
  { term: 'Chebet', category: 'name', englishSpoken: 'Che-bet', swahiliSpoken: 'chebet' },
  { term: 'Akinyi', category: 'name', englishSpoken: 'A-keen-yee', swahiliSpoken: 'akinyi' },
  { term: 'Muthoni', category: 'name', englishSpoken: 'Moo-tho-nee', swahiliSpoken: 'muthoni' },
  { term: 'Kariuki', category: 'name', englishSpoken: 'Ka-rioo-kee', swahiliSpoken: 'kariuki' },
  { term: 'Karanja', category: 'name', englishSpoken: 'Ka-ran-ja', swahiliSpoken: 'karanja' },
  { term: 'Mutua', category: 'name', englishSpoken: 'Moo-too-a', swahiliSpoken: 'mutua' },
  { term: 'Nyambura', category: 'name', englishSpoken: 'Nyam-boo-ra', swahiliSpoken: 'nyambura' },
  { term: 'Odhiambo', category: 'name', englishSpoken: 'O-dhiam-bo', swahiliSpoken: 'odhiambo' },
  { term: 'Baraka', category: 'name', englishSpoken: 'Ba-ra-ka', swahiliSpoken: 'baraka' },

  // === Transport, Streets & Terminology ===
  { term: 'matatu', category: 'transport', englishSpoken: 'mah-tah-too', swahiliSpoken: 'matatu' },
  { term: 'Nganya', category: 'transport', englishSpoken: 'nganya', swahiliSpoken: 'nganya' },
  { term: 'nduthi', category: 'transport', englishSpoken: 'n-doo-thee', swahiliSpoken: 'nduthi' },
  { term: 'boda boda', category: 'transport', englishSpoken: 'bo-da bo-da', swahiliSpoken: 'boda boda' },
  { term: 'ma3', category: 'transport', englishSpoken: 'mah-three', swahiliSpoken: 'matatu' },
  { term: 'SACCO', category: 'transport', englishSpoken: 'sacco', swahiliSpoken: 'sako' },
  { term: 'PSV', category: 'transport', englishSpoken: 'P S V', swahiliSpoken: 'pii es vii' },
  { term: 'M.K.I.A.', category: 'transport', englishSpoken: 'M K I A', swahiliSpoken: 'em kei ai ei' },

  // === Currency & Fintech ===
  { term: 'M-Pesa', category: 'currency', englishSpoken: 'em pesa', swahiliSpoken: 'em pesa' },
  { term: 'Mpesa', category: 'currency', englishSpoken: 'em pesa', swahiliSpoken: 'em pesa' },
  { term: 'KSh', category: 'currency', englishSpoken: 'shillings', swahiliSpoken: 'shilingi' },
  { term: 'KES', category: 'currency', englishSpoken: 'shillings', swahiliSpoken: 'shilingi' },

  // === Common Kiswahili Expressions ===
  { term: 'karibu', category: 'expression', swahiliSpoken: 'karibu' },
  { term: 'shikamoo', category: 'expression', englishSpoken: 'shee-ka-mo', swahiliSpoken: 'shikamoo' },
  { term: 'marahaba', category: 'expression', englishSpoken: 'ma-ra-ha-ba', swahiliSpoken: 'marahaba' },
  { term: 'asante sana', category: 'expression', swahiliSpoken: 'asante sana' },
  { term: 'tafadhali', category: 'expression', englishSpoken: 'ta-fa-dha-lee', swahiliSpoken: 'tafadhali' },
  { term: 'samahani', category: 'expression', swahiliSpoken: 'samahani' },
  { term: 'tutaonana', category: 'expression', swahiliSpoken: 'tutaonana' },

  // === Common Nairobi Sheng Vocabulary ===
  { term: 'niaje', category: 'sheng', englishSpoken: 'nee-ah-jeh', swahiliSpoken: 'niaje' },
  { term: 'mtaa', category: 'sheng', englishSpoken: 'm-tah', swahiliSpoken: 'mtaa' },
  { term: 'mbogi', category: 'sheng', englishSpoken: 'm-bo-gee', swahiliSpoken: 'mbogi' },
  { term: 'ndugu', category: 'sheng', englishSpoken: 'n-doo-goo', swahiliSpoken: 'ndugu' },
  { term: 'bazenga', category: 'sheng', swahiliSpoken: 'bazenga' },
  { term: 'mutura', category: 'sheng', swahiliSpoken: 'mutura' },
  { term: 'chapo', category: 'sheng', swahiliSpoken: 'chapo' },
  { term: 'mandazi', category: 'sheng', swahiliSpoken: 'mandazi' },
  { term: 'nyama choma', category: 'sheng', swahiliSpoken: 'nyama choma' },
  { term: 'kibanda', category: 'sheng', swahiliSpoken: 'kibanda' },
  { term: 'wasee', category: 'sheng', englishSpoken: 'wah-seh', swahiliSpoken: 'wasee' },
  { term: 'msee', category: 'sheng', englishSpoken: 'm-seh', swahiliSpoken: 'msee' },
  { term: 'doh', category: 'sheng', englishSpoken: 'doe', swahiliSpoken: 'doo' },
];

export const KENYAN_SWAHILI_LEXICON_TOKENS = new Set([
  'karibu', 'habari', 'hujambo', 'sijambo', 'asante', 'nakushukuru', 'shukrani',
  'samahani', 'sawa', 'leo', 'kesho', 'jana', 'hapa', 'pale', 'kule', 'nini',
  'kazi', 'nyumbani', 'nyumba', 'rafiki', 'mwenzangu', 'ndugu', 'kituo', 'kituoni',
  'jambo', 'mji', 'mkuu', 'mzee', 'dada', 'kaka', 'mama', 'baba', 'twende',
  'tukutane', 'tupatane', 'nimefika', 'vipi', 'shikamoo', 'marahaba', 'kweli',
  'kabisa', 'sana', 'bado', 'hakuna', 'kuna', 'yako', 'yangu', 'yetu', 'wetu',
  'wako', 'wangu', 'tuko', 'niko', 'uko', 'yuko', 'asubuhi', 'mchana', 'jioni',
  'usiku', 'alasiri', 'alfajiri', 'tafadhali', 'pole', 'usijali', 'hongera',
  'barabara', 'gari', 'treni', 'biashara', 'pesa', 'fedha', 'soko', 'duka', 'hii',
  'ile', 'hiyo', 'haya', 'ndio', 'hapana', 'lazima', 'lakini', 'kwani', 'tena',
  'sasa', 'nzuri', 'njema', 'salama', 'kujua', 'kuona', 'kwenda', 'kuja',
  'tutaonana', 'baadaye', 'kiongozi', 'vijana', 'watu', 'mambo', 'shule',
  'shilingi', 'daktari', 'bwana', 'mama', 'kwa', 'na', 'ya', 'wa', 'za', 'la',
  'cha', 'vya', 'ni', 'si', 'au', 'pia', 'hadi', 'kutoka', 'mpaka', 'kupitia',
  'mbona', 'wapi', 'lini', 'nani', 'ngapi', 'gani', 'nchi', 'hewa', 'hali',
  'habari', 'karibuni', 'tunashukuru', 'tunaenda', 'tuko', 'subiri', 'haraka',
  'polepole', 'bei', 'fedha', 'malipo', 'mkutano', 'barua', 'rekodi', 'safari',
  'kitambo', 'leo', 'kesho', 'sana', 'wengine', 'mwingine', 'mpya', 'zamani',
]);

export const KENYAN_SPECIFIC_MARKERS = new Set([
  'mji', 'mkuu', 'shilingi', 'mpesa', 'sacco', 'daktari', 'kemri', 'matatu',
  'nganya', 'boda', 'nduthi', 'mtaa', 'westlands', 'kilimani', 'kileleshwa',
  'kasarani', 'embakasi', 'muthurwa', 'eastleigh', 'ngara', 'langata', 'nairobi',
  'mombasa', 'kisumu', 'nakuru', 'eldoret', 'thika', 'machakos', 'nyayo',
  'mheshimiwa', 'mwalimu', 'mchungaji', 'kasorobo', 'alasiri', 'alfajiri',
]);

export const NAIROBI_SHENG_TOKENS = new Set([
  'sasa', 'poa', 'mtaa', 'rada', 'niaje', 'fiti', 'buda', 'maze', 'manze',
  'mbogi', 'doh', 'nduthi', 'nganya', 'matatu', 'boda', 'ma3', 'gava', 'chapo',
  'choma', 'mandazi', 'chai', 'mambo', 'vipi', 'safi', 'form', 'gani', 'bro',
  'msee', 'wasee', 'maboys', 'pande', 'kiwanja', 'mwendo', 'jamaa', 'kibanda',
  'mutura', 'bazenga', 'cheza', 'piga', 'stori', 'shwari', 'mresh', 'bazu',
  'kushikwa', 'mjengo', 'mahewa', 'danda', 'kupiga', 'tushow', 'cheki', 'noma',
  'sijui', 'wazi', 'fika', 'kujia', 'kuom', 'seti', 'kawa', 'kawaida', 'bana',
]);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Pre-sort longest-first so multi-word names/terms ("Mama Zawadi", "boda boda") match before sub-words.
const SORTED_ENTRIES = [...KENYAN_PRONUNCIATION_ENTRIES].sort(
  (a, b) => b.term.length - a.term.length
);

/**
 * Applies speech-only Kenyan pronunciation hints for English phonemizers (Piper).
 * Leaves ordinary English wording and punctuation untouched.
 */
export function applyKenyanEnglishPronunciation(text: string): string {
  let out = text;

  // Currency amounts first so "KSh 2,500" reads "2500 shillings"
  out = out.replace(/\b(?:K[Ss]h|KES|Sh)\.?\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+)\b/g, (_m, num) => {
    return `${String(num).replace(/,/g, '')} shillings`;
  });

  // Apply explicit non-identity English spoken hints only (keep Juma/Malik/Nadia/etc. exact unless mapped)
  for (const entry of SORTED_ENTRIES) {
    if (!entry.englishSpoken || entry.englishSpoken === entry.term) continue;
    if (entry.term === 'KSh' || entry.term === 'KES' || entry.term === 'CBD' || entry.term === 'M.K.I.A.') continue;
    const re = new RegExp(`\\b${escapeRegExp(entry.term)}\\b`, entry.term === 'SACCO' ? 'g' : 'gi');
    out = out.replace(re, entry.englishSpoken);
  }

  return out;
}

/**
 * Applies speech-only Kenyan pronunciation hints for Swahili rule-based G2P (Nano Swahili).
 */
export function applyKenyanSwahiliPronunciation(text: string): string {
  let out = text;
  for (const entry of SORTED_ENTRIES) {
    if (!entry.swahiliSpoken) continue;
    if (entry.term === 'KSh' || entry.term === 'KES') continue; // handled by Swahili currency normalizer
    const re = new RegExp(`\\b${escapeRegExp(entry.term)}\\b`, 'gi');
    out = out.replace(re, entry.swahiliSpoken);
  }
  return out;
}
