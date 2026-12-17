import { getNPCPersonalityProfile } from '../npc/NPCPersonality';
import type { AFILanguage } from '../types/AFITypes';
import type { VoiceCharacterProfile, VoiceSpeakMeta } from './VoiceTypes';

const CORE_VOICE_PROFILES: Record<string, VoiceCharacterProfile> = {
  // === PRIMARY CHRONICLES CAST ===
  juma: {
    speakerId: 'juma',
    displayName: 'Juma',
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 0,
    pitch: 0.94,
    rate: 0.99,
    langHint: 'en-KE',
    speechStyle: 'Young adult male: natural, grounded, earnest and confident East African cadence',
  },
  malik: {
    speakerId: 'malik',
    displayName: 'Malik Omondi',
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 1,
    pitch: 0.99,
    rate: 1.02,
    langHint: 'en-KE',
    speechStyle: 'Adult male: warm, mature, charismatic East African transit founder',
  },
  nadia: {
    speakerId: 'nadia',
    displayName: 'Nadia',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 0,
    pitch: 1.09,
    rate: 1.02,
    langHint: 'en-KE',
    speechStyle: 'Adult female: confident, expressive, incisive Westgate strategist',
  },
  amina: {
    speakerId: 'amina',
    displayName: 'Amina',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 1,
    pitch: 1.01,
    rate: 0.96,
    langHint: 'en-KE',
    speechStyle: 'Adult female: composed, articulate, warm neighborhood host',
  },
  victor: {
    speakerId: 'victor',
    displayName: 'Victor Mbele',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 2,
    pitch: 0.79,
    rate: 0.91,
    langHint: 'en-GB',
    speechStyle: 'Mature male: deep, authoritative, measured boardroom executive',
  },
  kito: {
    speakerId: 'kito',
    displayName: 'Kito',
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 3,
    pitch: 1.08,
    rate: 1.07,
    langHint: 'en-KE',
    speechStyle: 'Young male: energetic, quick-witted, loyal street friend',
  },
  mama_zawadi: {
    speakerId: 'mama_zawadi',
    displayName: 'Mama Zawadi',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 2,
    pitch: 0.91,
    rate: 0.89,
    langHint: 'sw-KE',
    speechStyle: 'Mature female: warm, unhurried, reassuring community elder',
  },

  // === EXTENDED NAMED MJI MKUU CAST ===
  brian: {
    speakerId: 'brian',
    displayName: 'Brian',
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 4,
    pitch: 1.04,
    rate: 1.04,
    langHint: 'en-KE',
    speechStyle: 'Young male entrepreneur: friendly, enthusiastic CBD duka owner',
  },
  kevin: {
    speakerId: 'kevin',
    displayName: 'Kevin',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 5,
    pitch: 0.91,
    rate: 0.98,
    langHint: 'en-KE',
    speechStyle: 'Adult male: relaxed, dry-humored street-smart cab driver',
  },
  wanjiku: {
    speakerId: 'wanjiku',
    displayName: 'Wanjiku',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 3,
    pitch: 1.15,
    rate: 1.05,
    langHint: 'en-KE',
    speechStyle: 'Young female designer: bright, joyful, vibrant artistic rhythm',
  },
  david: {
    speakerId: 'david',
    displayName: 'David',
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 6,
    pitch: 0.87,
    rate: 0.94,
    langHint: 'en-KE',
    speechStyle: 'Older male mentor: steady, reflective, candid Uhuru Plaza veteran',
  },
  neema: {
    speakerId: 'neema',
    displayName: 'Neema',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 4,
    pitch: 1.05,
    rate: 1.01,
    langHint: 'en-KE',
    speechStyle: 'Adult female journalist: crisp, focused, determined investigative reporter',
  },
  hassan: {
    speakerId: 'hassan',
    displayName: 'Hassan Karanja',
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 7,
    pitch: 0.84,
    rate: 0.96,
    langHint: 'en-GB',
    speechStyle: 'Mature male CEO: smooth, controlled, calculating corporate voice',
  },
  zuri: {
    speakerId: 'zuri',
    displayName: 'Zuri Odhiambo',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 5,
    pitch: 0.97,
    rate: 0.99,
    langHint: 'en-KE',
    speechStyle: 'Adult female engineer: direct, sturdy, no-nonsense depot leader',
  },
  baraka: {
    speakerId: 'baraka',
    displayName: 'Baraka Mwangi',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 8,
    pitch: 0.89,
    rate: 0.92,
    langHint: 'sw-KE',
    speechStyle: 'Adult male harbor broker: unhurried, enigmatic coastal baritone',
  },
  grace: {
    speakerId: 'grace',
    displayName: 'Inspector Grace',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 6,
    pitch: 0.99,
    rate: 0.95,
    langHint: 'en-GB',
    speechStyle: 'Adult female investigator: firm, composed, formal municipal prosecutor',
  },
  omar: {
    speakerId: 'omar',
    displayName: 'Omar Bakari',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 9,
    pitch: 0.83,
    rate: 0.87,
    langHint: 'sw-KE',
    speechStyle: 'Elder male craftsman: gentle, poetic, unhurried Swahili grandfather',
  },
  narrator: {
    speakerId: 'narrator',
    displayName: 'Chronicles Narrator',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 10,
    pitch: 0.81,
    rate: 0.94,
    langHint: 'en-KE',
    speechStyle: 'Cinematic East African feature-film narrator',
  },

  // === DEDICATED INDOOR BUILDING SPECIALISTS ===
  station_barista: {
    speakerId: 'station_barista',
    displayName: 'Tatu (Station Café)',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 7,
    pitch: 1.07,
    rate: 1.01,
    langHint: 'en-KE',
    speechStyle: 'Warm, brisk café barista welcoming travellers out of the rain',
  },
  bank_teller_sara: {
    speakerId: 'bank_teller_sara',
    displayName: 'Sara Wambui (Treasury Desk)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 8,
    pitch: 1.03,
    rate: 0.97,
    langHint: 'en-KE',
    speechStyle: 'Polished, courteous, precise senior banking officer',
  },
  officer_karanja: {
    speakerId: 'officer_karanja',
    displayName: 'Sgt. Karanja (Desk Officer)',
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 11,
    pitch: 0.88,
    rate: 0.95,
    langHint: 'en-KE',
    speechStyle: 'Calm, attentive municipal precinct desk sergeant',
  },
  doc_kiprop: {
    speakerId: 'doc_kiprop',
    displayName: 'Dr. Kiprop (Chief Physician)',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 12,
    pitch: 0.92,
    rate: 0.93,
    langHint: 'en-KE',
    speechStyle: 'Reassuring, steady, compassionate hospital medical officer',
  },
  nurse_akinyi: {
    speakerId: 'nurse_akinyi',
    displayName: 'Matron Akinyi',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 9,
    pitch: 0.96,
    rate: 0.94,
    langHint: 'en-KE',
    speechStyle: 'Warm, efficient, protective clinic charge nurse',
  },
  speaker_omondi: {
    speakerId: 'speaker_omondi',
    displayName: 'Hon. Clerk Omondi',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 13,
    pitch: 0.85,
    rate: 0.92,
    langHint: 'en-GB',
    speechStyle: 'Dignified, formal parliamentary civic clerk',
  },
  prof_mutua: {
    speakerId: 'prof_mutua',
    displayName: 'Prof. Mutua (Dean of History)',
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 14,
    pitch: 0.9,
    rate: 0.93,
    langHint: 'en-KE',
    speechStyle: 'Scholarly, enthusiastic university historian',
  },
  dj_shiku: {
    speakerId: 'dj_shiku',
    displayName: 'DJ Shiku (Benga Booth)',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 10,
    pitch: 1.12,
    rate: 1.06,
    langHint: 'en-KE',
    speechStyle: 'Vibrant, rhythmic, expressive nightlife selector',
  },
  station_master_otieno: {
    speakerId: 'station_master_otieno',
    displayName: 'Station Master Otieno',
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 15,
    pitch: 0.95,
    rate: 1.0,
    langHint: 'en-KE',
    speechStyle: 'Clear, brisk railway concourse dispatcher',
  },
  pilot_asha: {
    speakerId: 'pilot_asha',
    displayName: 'Capt. Asha (Flight Gate)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 11,
    pitch: 1.0,
    rate: 0.98,
    langHint: 'en-GB',
    speechStyle: 'Crisp, calm international aviation captain',
  },
  curator_nyambura: {
    speakerId: 'curator_nyambura',
    displayName: 'Curator Nyambura',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 12,
    pitch: 1.04,
    rate: 0.96,
    langHint: 'en-KE',
    speechStyle: 'Articulate, passionate National Museum archivist',
  },
  concierge_mwangi: {
    speakerId: 'concierge_mwangi',
    displayName: 'Mwangi (Savanna Concierge)',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 16,
    pitch: 0.93,
    rate: 0.97,
    langHint: 'en-KE',
    speechStyle: 'Gracious, attentive luxury hotel concierge',
  },

  // === EXISTING INDOOR BUILDING STAFF & PATRONS ===
  fortis_rec: {
    speakerId: 'fortis_rec',
    displayName: 'Faith Muthoni (Jacaranda One)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 13,
    pitch: 1.02,
    rate: 0.98,
    langHint: 'en-KE',
    speechStyle: 'Poised, welcoming Westgate executive concierge',
  },
  fortis_exec1: {
    speakerId: 'fortis_exec1',
    displayName: 'Daniel Ochieng (Finance Analyst)',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 17,
    pitch: 0.89,
    rate: 0.96,
    langHint: 'en-KE',
    speechStyle: 'Measured, analytical Westgate finance strategist',
  },
  fortis_exec2: {
    speakerId: 'fortis_exec2',
    displayName: 'Halima Bakari (Architect)',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 14,
    pitch: 1.06,
    rate: 1.0,
    langHint: 'en-KE',
    speechStyle: 'Expressive, enthusiastic Kenyan architectural designer',
  },
  mall_s1: {
    speakerId: 'mall_s1',
    displayName: 'Wambui Njeri (Galleria)',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 15,
    pitch: 1.11,
    rate: 1.03,
    langHint: 'en-KE',
    speechStyle: 'Upbeat, friendly Westgate weekend shopper',
  },
  mall_s2: {
    speakerId: 'mall_s2',
    displayName: 'Samuel Kiprop (Galleria)',
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 18,
    pitch: 0.97,
    rate: 1.0,
    langHint: 'en-KE',
    speechStyle: 'Relaxed, helpful tech consultant',
  },
  mall_sec: {
    speakerId: 'mall_sec',
    displayName: 'Sgt. Peter Mwangi (Galleria)',
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 19,
    pitch: 0.86,
    rate: 0.94,
    langHint: 'en-KE',
    speechStyle: 'Firm, courteous mall security supervisor',
  },
  mall_up: {
    speakerId: 'mall_up',
    displayName: 'Aisha Hassan (Stylist)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 16,
    pitch: 1.04,
    rate: 0.99,
    langHint: 'en-KE',
    speechStyle: 'Graceful coastal fashion stylist',
  },
  apt_caretaker: {
    speakerId: 'apt_caretaker',
    displayName: 'Mercy Wairimu (Kilimani Apt)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 17,
    pitch: 0.98,
    rate: 0.95,
    langHint: 'en-KE',
    speechStyle: 'Warm, attentive Kilimani residence host',
  },
  hotel_rec: {
    speakerId: 'hotel_rec',
    displayName: 'Salim Rashid (Pwani Hotel)',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 20,
    pitch: 0.88,
    rate: 0.92,
    langHint: 'sw-KE',
    speechStyle: 'Smooth, unhurried Swahili coast resort director',
  },
  hotel_guest: {
    speakerId: 'hotel_guest',
    displayName: 'Atieno Okello (Pwani Hotel)',
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 18,
    pitch: 1.08,
    rate: 1.02,
    langHint: 'en-KE',
    speechStyle: 'Bright, relaxed coastal traveller',
  },
  kibo_rec: {
    speakerId: 'kibo_rec',
    displayName: 'Beatrice Chebet (Kibo Holdings)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 19,
    pitch: 1.01,
    rate: 0.98,
    langHint: 'en-KE',
    speechStyle: 'Crisp, decisive Westgate fleet director',
  },
  kibo_broker: {
    speakerId: 'kibo_broker',
    displayName: 'Kamau Njoroge (Corporate Counsel)',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 21,
    pitch: 0.82,
    rate: 0.93,
    langHint: 'en-GB',
    speechStyle: 'Cool, guarded corporate legal counsel',
  },
  kit_chef: {
    speakerId: 'kit_chef',
    displayName: "Chef Musa (Amina's Kitchen)",
    gender: 'male',
    voiceName: 'Fenrir',
    voiceSlot: 22,
    pitch: 0.9,
    rate: 0.97,
    langHint: 'sw-KE',
    speechStyle: 'Jovial, hearty nyama choma grill master',
  },
  kit_server: {
    speakerId: 'kit_server',
    displayName: "Esther Nduta (Amina's Kitchen)",
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 20,
    pitch: 1.1,
    rate: 1.03,
    langHint: 'en-KE',
    speechStyle: 'Cheerful, welcoming CBD dining hostess',
  },
  duka_clerk: {
    speakerId: 'duka_clerk',
    displayName: "Lucy Mwende (Brian's Duka)",
    gender: 'female',
    voiceName: 'Zephyr',
    voiceSlot: 21,
    pitch: 1.13,
    rate: 1.04,
    langHint: 'en-KE',
    speechStyle: 'Lively Duka Row fashion assistant',
  },
  duka_cust: {
    speakerId: 'duka_cust',
    displayName: "Dennis Kariuki (Brian's Duka)",
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 23,
    pitch: 1.03,
    rate: 1.03,
    langHint: 'en-KE',
    speechStyle: 'Chill, stylish urban shopper',
  },
  cafe_barista: {
    speakerId: 'cafe_barista',
    displayName: 'Zainab Ali (Pwani Spice Café)',
    gender: 'female',
    voiceName: 'Kore',
    voiceSlot: 22,
    pitch: 0.99,
    rate: 0.94,
    langHint: 'sw-KE',
    speechStyle: 'Serene, gracious Swahili coffee barista',
  },
  cafe_patron: {
    speakerId: 'cafe_patron',
    displayName: 'Farid Juma (Pwani Spice Café)',
    gender: 'male',
    voiceName: 'Puck',
    voiceSlot: 24,
    pitch: 0.94,
    rate: 0.95,
    langHint: 'en-KE',
    speechStyle: 'Poetic, unhurried coastal essayist',
  },
  stncafe_guest: {
    speakerId: 'stncafe_guest',
    displayName: 'Bramwel Ochieng (Station Café)',
    gender: 'male',
    voiceName: 'Charon',
    voiceSlot: 25,
    pitch: 0.9,
    rate: 0.96,
    langHint: 'en-KE',
    speechStyle: 'Friendly, grounded daily rail commuter',
  },
};

const VALID_GEMINI_VOICES = new Set<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>([
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Zephyr',
]);

function hashSpeaker(id: string): number {
  let hash = 5381;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) + hash + id.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function resolveCharacterVoiceProfile(
  speakerId: string,
  meta?: VoiceSpeakMeta,
  language?: AFILanguage
): VoiceCharacterProfile {
  const known = CORE_VOICE_PROFILES[speakerId];
  if (known) {
    const langHint =
      language === 'sw'
        ? 'sw-KE'
        : language === 'sheng'
        ? 'en-KE'
        : known.langHint;
    return {
      ...known,
      langHint,
      speechStyle: meta?.speechStyle || known.speechStyle,
    };
  }

  const afiProfile = getNPCPersonalityProfile(speakerId);
  const rawVoice = meta?.voiceName || afiProfile?.voiceName;
  let gender: 'male' | 'female' | 'neutral' = meta?.gender || 'male';

  if (!meta?.gender) {
    if (rawVoice === 'Kore' || rawVoice === 'Zephyr') gender = 'female';
    else if (rawVoice === 'Charon' || rawVoice === 'Fenrir' || rawVoice === 'Puck') gender = 'male';
    else {
      // Infer cleanly if meta omitted both gender and voiceName
      const nameLow = `${meta?.name || ''} ${speakerId}`.toLowerCase();
      if (/\b(female|woman|mama|mrs|ms|lady|faith|sara|zuri|asha|njeri|wanjiku|akinyi|halima|fatuma|mary|grace|rehema|chebet|wambui)\b/.test(nameLow)) {
        gender = 'female';
      }
    }
  }

  const defaultVoiceForGender: VoiceCharacterProfile['voiceName'] =
    gender === 'female' ? 'Kore' : 'Puck';
  const voiceName =
    rawVoice && VALID_GEMINI_VOICES.has(rawVoice as VoiceCharacterProfile['voiceName'])
      ? (rawVoice as VoiceCharacterProfile['voiceName'])
      : defaultVoiceForGender;

  const h = hashSpeaker(speakerId);
  const voiceSlot = 20 + (h % 64);

  const basePitch =
    gender === 'female'
      ? voiceName === 'Zephyr'
        ? 1.09
        : 1.01
      : voiceName === 'Charon'
      ? 0.85
      : voiceName === 'Fenrir'
      ? 0.91
      : 0.98;

  // Deterministic variation across citizens while staying strictly natural
  const pitchOffset = ((h % 9) - 4) * 0.016;
  const rateOffset = (((h >> 4) % 5) - 2) * 0.018;
  const baseRate = voiceName === 'Charon' ? 0.95 : voiceName === 'Zephyr' ? 1.01 : 0.99;

  return {
    speakerId,
    displayName: meta?.name || afiProfile?.name || 'Mji Mkuu Citizen',
    gender,
    voiceName,
    voiceSlot,
    pitch: Number(Math.max(0.76, Math.min(1.24, basePitch + pitchOffset)).toFixed(3)),
    rate: Number(Math.max(0.86, Math.min(1.12, baseRate + rateOffset)).toFixed(3)),
    langHint: language === 'sw' ? 'sw-KE' : 'en-KE',
    speechStyle:
      meta?.speechStyle ||
      afiProfile?.speakingStyle ||
      `Natural East African ${gender} conversational voice`,
  };
}

