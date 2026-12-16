import { getNPCPersonalityProfile } from '../npc/NPCPersonality';
import type { AFILanguage } from '../types/AFITypes';
import type { VoiceCharacterProfile, VoiceSpeakMeta } from './VoiceTypes';

const CORE_VOICE_PROFILES: Record<string, VoiceCharacterProfile> = {
  malik: {
    speakerId: 'malik',
    displayName: 'Malik Omondi',
    gender: 'male',
    voiceName: 'Puck',
    pitch: 0.96,
    rate: 1.0,
    langHint: 'en-KE',
    speechStyle: 'Warm, energetic, charismatic young East African transit founder',
  },
  juma: {
    speakerId: 'juma',
    displayName: 'Juma',
    gender: 'male',
    voiceName: 'Fenrir',
    pitch: 0.9,
    rate: 0.97,
    langHint: 'en-KE',
    speechStyle: 'Grounded, earnest, reflective young East African protagonist',
  },
  nadia: {
    speakerId: 'nadia',
    displayName: 'Nadia',
    gender: 'female',
    voiceName: 'Zephyr',
    pitch: 1.08,
    rate: 1.02,
    langHint: 'en-KE',
    speechStyle: 'Articulate, poised, confident East African strategist',
  },
  amina: {
    speakerId: 'amina',
    displayName: 'Amina',
    gender: 'female',
    voiceName: 'Kore',
    pitch: 1.04,
    rate: 0.98,
    langHint: 'en-KE',
    speechStyle: 'Warm, expressive East African woman',
  },
  victor: {
    speakerId: 'victor',
    displayName: 'Victor Mbele',
    gender: 'male',
    voiceName: 'Charon',
    pitch: 0.82,
    rate: 0.94,
    langHint: 'en-GB',
    speechStyle: 'Commanding, polished East African property executive',
  },
  kito: {
    speakerId: 'kito',
    displayName: 'Kito',
    gender: 'male',
    voiceName: 'Puck',
    pitch: 1.03,
    rate: 1.04,
    langHint: 'en-KE',
    speechStyle: 'Upbeat, friendly young Kenyan street ally',
  },
  mama_zawadi: {
    speakerId: 'mama_zawadi',
    displayName: 'Mama Zawadi',
    gender: 'female',
    voiceName: 'Kore',
    pitch: 0.94,
    rate: 0.92,
    langHint: 'sw-KE',
    speechStyle: 'Warm, wise, dignified East African community elder',
  },
  brian: {
    speakerId: 'brian',
    displayName: 'Brian',
    gender: 'male',
    voiceName: 'Puck',
    pitch: 1.02,
    rate: 1.02,
    langHint: 'en-KE',
    speechStyle: 'Friendly, enthusiastic young East African shopkeeper',
  },
  kevin: {
    speakerId: 'kevin',
    displayName: 'Kevin',
    gender: 'male',
    voiceName: 'Charon',
    pitch: 0.88,
    rate: 0.98,
    langHint: 'en-KE',
    speechStyle: 'Relaxed, confident, street-smart East African taxi driver',
  },
  wanjiku: {
    speakerId: 'wanjiku',
    displayName: 'Wanjiku',
    gender: 'female',
    voiceName: 'Zephyr',
    pitch: 1.12,
    rate: 1.03,
    langHint: 'en-KE',
    speechStyle: 'Bright, articulate, upbeat East African designer',
  },
  david: {
    speakerId: 'david',
    displayName: 'David',
    gender: 'male',
    voiceName: 'Fenrir',
    pitch: 0.86,
    rate: 0.95,
    langHint: 'en-KE',
    speechStyle: 'Steady, authoritative yet warm East African mentor',
  },
  neema: {
    speakerId: 'neema',
    displayName: 'Neema',
    gender: 'female',
    voiceName: 'Zephyr',
    pitch: 1.06,
    rate: 1.01,
    langHint: 'en-KE',
    speechStyle: 'Sharp, determined investigative journalist',
  },
  hassan: {
    speakerId: 'hassan',
    displayName: 'Hassan Karanja',
    gender: 'male',
    voiceName: 'Fenrir',
    pitch: 0.84,
    rate: 0.95,
    langHint: 'en-GB',
    speechStyle: 'Smooth, commanding executive',
  },
  zuri: {
    speakerId: 'zuri',
    displayName: 'Zuri Odhiambo',
    gender: 'female',
    voiceName: 'Kore',
    pitch: 1.0,
    rate: 1.0,
    langHint: 'en-KE',
    speechStyle: 'Confident, grounded engineer and co-op leader',
  },
  baraka: {
    speakerId: 'baraka',
    displayName: 'Baraka Mwangi',
    gender: 'male',
    voiceName: 'Charon',
    pitch: 0.87,
    rate: 0.93,
    langHint: 'sw-KE',
    speechStyle: 'Smooth, relaxed coastal East African negotiator',
  },
  grace: {
    speakerId: 'grace',
    displayName: 'Inspector Grace',
    gender: 'female',
    voiceName: 'Kore',
    pitch: 1.02,
    rate: 0.99,
    langHint: 'en-GB',
    speechStyle: 'Firm, poised, professional investigator',
  },
  omar: {
    speakerId: 'omar',
    displayName: 'Omar Bakari',
    gender: 'male',
    voiceName: 'Puck',
    pitch: 0.85,
    rate: 0.9,
    langHint: 'sw-KE',
    speechStyle: 'Gentle, warm, wise Swahili coastal elder',
  },
  narrator: {
    speakerId: 'narrator',
    displayName: 'Chronicles Narrator',
    gender: 'male',
    voiceName: 'Charon',
    pitch: 0.84,
    rate: 0.95,
    langHint: 'en-KE',
    speechStyle: 'Cinematic East African feature-film narrator',
  },
};

const VALID_GEMINI_VOICES = new Set<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>([
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Zephyr',
]);

export function resolveCharacterVoiceProfile(
  speakerId: string,
  meta?: VoiceSpeakMeta,
  language?: AFILanguage
): VoiceCharacterProfile {
  const known = CORE_VOICE_PROFILES[speakerId];
  if (known) {
    const langHint = language === 'sw' ? 'sw-KE' : known.langHint;
    return {
      ...known,
      langHint,
      speechStyle: meta?.speechStyle || known.speechStyle,
    };
  }

  const afiProfile = getNPCPersonalityProfile(speakerId);
  const rawVoice = meta?.voiceName || afiProfile?.voiceName || 'Puck';
  const voiceName = VALID_GEMINI_VOICES.has(rawVoice as VoiceCharacterProfile['voiceName'])
    ? (rawVoice as VoiceCharacterProfile['voiceName'])
    : 'Puck';

  const isFemale = voiceName === 'Kore' || voiceName === 'Zephyr';
  const pitch =
    voiceName === 'Zephyr'
      ? 1.08
      : voiceName === 'Kore'
      ? 1.02
      : voiceName === 'Charon'
      ? 0.86
      : voiceName === 'Fenrir'
      ? 0.9
      : 0.98;

  // Deterministic slight pitch variation per citizen ID so crowds feel distinct yet consistent
  let hash = 0;
  for (let i = 0; i < speakerId.length; i++) {
    hash = (hash * 31 + speakerId.charCodeAt(i)) | 0;
  }
  const offset = ((Math.abs(hash) % 7) - 3) * 0.015;

  return {
    speakerId,
    displayName: meta?.name || afiProfile?.name || 'Mji Mkuu Citizen',
    gender: isFemale ? 'female' : 'male',
    voiceName,
    pitch: Math.max(0.75, Math.min(1.25, pitch + offset)),
    rate: voiceName === 'Charon' ? 0.96 : 1.0,
    langHint: language === 'sw' ? 'sw-KE' : 'en-KE',
    speechStyle: meta?.speechStyle || afiProfile?.speakingStyle || 'Natural East African conversational voice',
  };
}
