import type { LanguagePreference } from '../../game/types';
import type { AFIIntent, AFILanguage, AFITopic } from '../types/AFITypes';

export interface IntentRecognitionResult {
  intent: AFIIntent;
  topic: AFITopic;
  language: AFILanguage;
  confidence: number;
}

const SWAHILI_MARKERS = [
  'habari',
  'shikamoo',
  'marahaba',
  'asante',
  'karibu',
  'kwaheri',
  'natafuta',
  'chakula',
  'nyumba',
  'gari',
  'nguo',
  'safari',
  'unakumbuka',
  'wapi',
  'nzuri',
  'vipi',
  'sasa',
  'mwanangu',
  'kazi',
  'biashara',
  'mtaa',
  'mvua',
  'jua',
  'pesa',
  'rafiki',
];

const SHENG_MARKERS = [
  'niaje',
  'rade',
  'rada',
  'fiti',
  'poa',
  'mambo',
  'bro',
  'keja',
  'dooh',
  'nganya',
  'ma-nganya',
  'chapaa',
  'kijana',
  'msee',
  'mbogi',
  'chonjo',
  'safi kabisa',
  'checki',
];

export function detectLanguage(
  message: string,
  preference: LanguagePreference = 'auto',
  npcPreferred: AFILanguage = 'en'
): AFILanguage {
  if (preference === 'en' || preference === 'sw' || preference === 'sheng') {
    return preference;
  }
  const low = message.toLowerCase();
  let swHits = 0;
  let shengHits = 0;
  for (const w of SWAHILI_MARKERS) {
    if (low.includes(w)) swHits += 1;
  }
  for (const w of SHENG_MARKERS) {
    if (low.includes(w)) shengHits += 1;
  }
  if (shengHits > 0 && shengHits >= swHits) return 'sheng';
  if (swHits > 0) return 'sw';
  // If user didn't use explicit markers, lean on English unless message is pure greeting
  if (low.trim().length <= 2) return npcPreferred;
  return 'en';
}

export function detectTopic(message: string): AFITopic {
  const low = message.toLowerCase();
  if (
    low.includes('father') ||
    low.includes('dad') ||
    low.includes('baba') ||
    low.includes('record') ||
    low.includes('ledger') ||
    low.includes('deed') ||
    low.includes('legacy') ||
    low.includes('samuel') ||
    low.includes('kumbukumbu')
  ) {
    return 'father_records';
  }
  if (
    low.includes('home') ||
    low.includes('house') ||
    low.includes('rent') ||
    low.includes('bedsitter') ||
    low.includes('studio') ||
    low.includes('apartment') ||
    low.includes('nyumba') ||
    low.includes('keja')
  ) {
    return 'housing';
  }
  if (
    low.includes('matatu') ||
    low.includes('nganya') ||
    low.includes('bus') ||
    low.includes('train') ||
    low.includes('rail') ||
    low.includes('station') ||
    low.includes('taxi') ||
    low.includes('gari') ||
    low.includes('boda') ||
    low.includes('route')
  ) {
    return 'matatu_transit';
  }
  if (
    low.includes('westlands') ||
    low.includes('westgate') ||
    low.includes('kibo') ||
    low.includes('tower') ||
    low.includes('deal') ||
    low.includes('contract') ||
    low.includes('permit') ||
    low.includes('equity')
  ) {
    return 'westlands_deal';
  }
  if (
    low.includes('food') ||
    low.includes('eat') ||
    low.includes('hungry') ||
    low.includes('chakula') ||
    low.includes('pilau') ||
    low.includes('biryani') ||
    low.includes('nyama') ||
    low.includes('chai') ||
    low.includes('kahawa')
  ) {
    return 'food_dining';
  }
  if (
    low.includes('cloth') ||
    low.includes('outfit') ||
    low.includes('shirt') ||
    low.includes('kitenge') ||
    low.includes('nguo') ||
    low.includes('shop') ||
    low.includes('duka')
  ) {
    return 'clothing_shop';
  }
  if (
    low.includes('rain') ||
    low.includes('weather') ||
    low.includes('mvua') ||
    low.includes('jua') ||
    low.includes('night') ||
    low.includes('morning')
  ) {
    return 'weather_time';
  }
  if (low.includes('soko') || low.includes('market') || low.includes('vendor')) {
    return 'community_market';
  }
  if (low.includes('malik')) return 'malik_story';
  if (low.includes('nadia')) return 'nadia_story';
  if (low.includes('victor') || low.includes('mbele')) return 'victor_story';
  if (low.includes('amina')) return 'amina_story';
  if (low.includes('kito')) return 'kito_story';
  if (low.includes('zawadi')) return 'mama_zawadi_story';
  if (
    low.includes('pwani') ||
    low.includes('kilimani') ||
    low.includes('upper hill') ||
    low.includes('enterprise') ||
    low.includes('district') ||
    low.includes('city') ||
    low.includes('mji')
  ) {
    return 'city_districts';
  }
  return 'general';
}

export function recognizeIntent(
  message: string,
  languagePreference: LanguagePreference = 'auto',
  npcPreferred: AFILanguage = 'en'
): IntentRecognitionResult {
  const low = message.trim().toLowerCase();
  const language = detectLanguage(low, languagePreference, npcPreferred);
  const topic = detectTopic(low);

  // 1. Farewell
  if (
    /\b(bye|goodbye|later|see you|kwaheri|baadaye|tutaonana|asante sana)\b/.test(low) ||
    low === 'thanks' ||
    low === 'thank you' ||
    low === 'asante'
  ) {
    return { intent: 'farewell', topic, language, confidence: 0.92 };
  }

  // 2. Past events / memory
  if (
    low.includes('remember') ||
    low.includes('last time') ||
    low.includes('before') ||
    low.includes('earlier') ||
    low.includes('unakumbuka') ||
    low.includes('zamani') ||
    low.includes('tuliongea') ||
    low.includes('what did we talk')
  ) {
    return { intent: 'past_events', topic, language, confidence: 0.9 };
  }

  // 3. Directions
  if (
    low.includes('where is') ||
    low.includes('how do i get') ||
    low.includes('directions') ||
    low.includes('which way') ||
    low.includes('find ') ||
    low.includes('iko wapi') ||
    low.includes('natafuta') ||
    low.includes('njia ya') ||
    low.includes('fika wapi')
  ) {
    return { intent: 'directions', topic, language, confidence: 0.89 };
  }

  // 4. Mission discussion
  if (
    low.includes('mission') ||
    low.includes('objective') ||
    low.includes('what should i do') ||
    low.includes('next step') ||
    low.includes('nianze wapi') ||
    low.includes('kazi gani') ||
    low.includes('step') ||
    low.includes('plan')
  ) {
    return { intent: 'mission', topic, language, confidence: 0.88 };
  }

  // 5. Relationship inquiries
  if (
    low.includes('trust') ||
    low.includes('think of me') ||
    low.includes('friends') ||
    low.includes('alliance') ||
    low.includes('side') ||
    low.includes('between us') ||
    low.includes('know ') ||
    low.includes('relationship') ||
    low.includes('rafiki')
  ) {
    return { intent: 'relationship', topic, language, confidence: 0.84 };
  }

  // 6. Greeting (check word boundaries so phrases aren't misclassified when they ask a deeper question)
  if (
    /^(hi|hello|hey|sasa|mambo|habari|niaje|vipi|shikamoo|karibu|good morning|good evening|morning)\b/.test(low) &&
    low.split(/\s+/).length <= 5 &&
    !low.includes('?')
  ) {
    return { intent: 'greeting', topic, language, confidence: 0.91 };
  }

  // 7. Requesting specific information
  if (
    low.includes('tell me') ||
    low.includes('explain') ||
    low.includes('update') ||
    low.includes('advice') ||
    low.includes('tips') ||
    low.includes('recommend') ||
    low.includes('niambie') ||
    low.includes('bei') ||
    low.includes('how is') ||
    low.includes('iko aje')
  ) {
    return { intent: 'request_info', topic, language, confidence: 0.85 };
  }

  // 8. Questions
  if (
    low.includes('?') ||
    /^(what|who|why|how|when|where|can|do|did|is|are|unajua|nini|nani|kwa nini)\b/.test(low)
  ) {
    return { intent: 'question', topic, language, confidence: 0.82 };
  }

  // Greeting fallback if phrase contains greeting token
  if (/\b(sasa|habari|niaje|vipi|mambo|shikamoo|hello|hi)\b/.test(low)) {
    return { intent: 'greeting', topic, language, confidence: 0.78 };
  }

  return { intent: 'general', topic, language, confidence: 0.65 };
}
