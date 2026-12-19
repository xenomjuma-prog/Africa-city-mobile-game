import type {
  AVECharacterVoiceBinding,
  AVEMainCharacterId,
  AVEVoiceModelId,
  AVEVoiceModelSpec,
} from './types/AVEVoiceTypes';

const HF_PIPER_VOICES_BASE =
  'https://huggingface.co/rhasspy/piper-voices/resolve/main';

export const AVE_VOICE_MODELS: Record<AVEVoiceModelId, AVEVoiceModelSpec> = {
  // === PHASE 1 TESTED & PROTECTED MODELS (UNCHANGED) ===
  'en_US-joe-medium': {
    modelId: 'en_US-joe-medium',
    displayName: 'Joe (US English · Medium)',
    voiceDescription:
      'Single adult male US English speaker from OHF Voice Datasets — clear, natural, grounded tone.',
    languageTag: 'en-US',
    routerLanguage: 'en',
    regionDialectLabel: 'US English (en-us)',
    gender: 'male',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63221984,
    jsonBytes: 6284,
    sha256Onnx: 'abf4b998e34045cbd00eaf050de2de620f81ded6eb8b85a24b022a1c2b3f08d2',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/joe/medium/en_US-joe-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/joe/medium/en_US-joe-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/joe/medium/MODEL_CARD`,
    defaultNoiseScale: 0.5,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.333,
    license: {
      label: 'CC0 1.0 (Public Domain Dedication)',
      attributionRequired: false,
      attributionText: 'OHF-Voice/voice-datasets — en_US-joe-medium (CC0)',
      datasetUrl: 'https://github.com/OHF-Voice/voice-datasets',
      commercialNote: 'Permissive CC0 public domain waiver — suitable for offline commercial & non-commercial builds.',
    },
    experimental: false,
    honestLimitations:
      'US English phonemizer; East African proper names and Kiswahili loanwords are read with an American accent unless routed separately.',
  },
  'en_US-john-medium': {
    modelId: 'en_US-john-medium',
    displayName: 'John (US English · Medium)',
    voiceDescription:
      'Distinct single adult male speaker (12.5h LibriVox audiobook recordings) — warmer, slightly deeper conversational timbre distinct from Joe.',
    languageTag: 'en-US',
    routerLanguage: 'en',
    regionDialectLabel: 'US English (en / LibriVox)',
    gender: 'male',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63531379,
    jsonBytes: 4965,
    sha256Onnx: '789c6c875726e627ddee93d51d8727859abe9c091c3d141591f4b83c2072e988',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/john/medium/en_US-john-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/john/medium/en_US-john-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/john/medium/MODEL_CARD`,
    defaultNoiseScale: 0.667,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.8,
    license: {
      label: 'Public Domain (LibriVox)',
      attributionRequired: false,
      attributionText: 'Bryce Beattie / LibriVox.org — en_US-john-medium (Public Domain)',
      datasetUrl: 'https://librivox.org',
      commercialNote: 'Public domain recordings — safe for offline commercial & PWA distribution.',
    },
    experimental: false,
    honestLimitations:
      'US English audiobook cadence; distinct speaker from Joe, though both share American vowel coloring.',
  },
  'en_GB-cori-medium': {
    modelId: 'en_GB-cori-medium',
    displayName: 'Cori (UK English · Medium)',
    voiceDescription:
      'Articulate single female British RP voice (27.3h clean studio subset voiced by Cori Samuel for NVIDIA Hi-Fi TTS).',
    languageTag: 'en-GB',
    routerLanguage: 'en',
    regionDialectLabel: 'British English RP (en-gb-x-rp)',
    gender: 'female',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63221984,
    jsonBytes: 6354,
    sha256Onnx: '2e0a55e140de672aa19b182602b407607bd2e6c35fc6020c0b1516053c02e995',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_GB/cori/medium/en_GB-cori-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_GB/cori/medium/en_GB-cori-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_GB/cori/medium/MODEL_CARD`,
    defaultNoiseScale: 0.5,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.333,
    license: {
      label: 'CC BY 4.0 (NVIDIA Hi-Fi TTS / Cori Samuel)',
      attributionRequired: true,
      attributionText:
        'Cori Samuel (LibriVox) / NVIDIA Hi-Fi Multi-Speaker English TTS Dataset (OpenSLR 109), CC BY 4.0',
      datasetUrl: 'https://www.openslr.org/109/',
      commercialNote: 'Commercial use permitted with CC BY 4.0 attribution (displayed in AVE credits/diagnostics).',
    },
    experimental: false,
    honestLimitations:
      'British RP phonemizer; strong clear female voice for English strategy dialogue, not Kenyan-accented.',
  },

  // === PHASE 2 MAIN CAST EXPANSION MODELS ===
  'en_GB-alba-medium': {
    modelId: 'en_GB-alba-medium',
    displayName: 'Alba (UK Scottish English · Medium)',
    voiceDescription:
      'Warm, composed single female speaker from University of Edinburgh DataShare (~200 Hz median F0) — clearly distinct from Cori.',
    languageTag: 'en-GB',
    routerLanguage: 'en',
    regionDialectLabel: 'Scottish / UK English (en-gb-x-rp)',
    gender: 'female',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63221984,
    jsonBytes: 6295,
    sha256Onnx: '1f9da809b6da1ef4190bb5dd6cce4f4af803274539e9cf9e0693085150bac3d7',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_GB/alba/medium/en_GB-alba-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_GB/alba/medium/en_GB-alba-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_GB/alba/medium/MODEL_CARD`,
    defaultNoiseScale: 0.5,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.333,
    license: {
      label: 'CC BY 4.0 (University of Edinburgh DataShare)',
      attributionRequired: true,
      attributionText: 'University of Edinburgh DataShare (handle 10283/3270) — en_GB-alba-medium, CC BY 4.0',
      datasetUrl: 'https://datashare.ed.ac.uk/handle/10283/3270',
      commercialNote: 'Commercial use permitted with CC BY 4.0 attribution (displayed in AVE credits/diagnostics).',
    },
    experimental: false,
    honestLimitations:
      'UK/Scottish phonemizer; warm articulate English delivery, but East African proper names and Kiswahili loanwords carry Western vowel coloring.',
  },
  'en_US-norman-medium': {
    modelId: 'en_US-norman-medium',
    displayName: 'Norman (US English · Medium)',
    voiceDescription:
      'Deep, resonant mature male speaker (15.5h LibriVox audiobook recordings, ~99 Hz median F0) — authoritative boardroom timbre distinct from Joe and John.',
    languageTag: 'en-US',
    routerLanguage: 'en',
    regionDialectLabel: 'US English (en / LibriVox)',
    gender: 'male',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63531379,
    jsonBytes: 4968,
    sha256Onnx: 'b9739443232a80a59c7d18810dd856899bf16a7964725f5ab81ea49b1351cb71',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/norman/medium/en_US-norman-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/norman/medium/en_US-norman-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/norman/medium/MODEL_CARD`,
    defaultNoiseScale: 0.667,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.8,
    license: {
      label: 'Public Domain (LibriVox)',
      attributionRequired: false,
      attributionText: 'Bryce Beattie / LibriVox.org — en_US-norman-medium (Public Domain)',
      datasetUrl: 'https://librivox.org',
      commercialNote: 'Public domain recordings — safe for offline commercial & PWA distribution.',
    },
    experimental: false,
    honestLimitations:
      'US English audiobook cadence; deep measured delivery, not Kenyan-accented.',
  },
  'en_US-mike-medium': {
    modelId: 'en_US-mike-medium',
    displayName: 'Mike (US English · Medium)',
    voiceDescription:
      'Crisp, upbeat single male speaker from OHF Voice Datasets (~126 Hz median F0) — energetic conversational rhythm distinct from Joe, John, and Norman.',
    languageTag: 'en-US',
    routerLanguage: 'en',
    regionDialectLabel: 'US English (en-us)',
    gender: 'male',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63221984,
    jsonBytes: 6282,
    sha256Onnx: '6876866e3dfadc7f044bc5e4fbac16c47b5a1e79eaec04e3bb0c2c6e9da8a857',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/mike/medium/en_US-mike-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/mike/medium/en_US-mike-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/mike/medium/MODEL_CARD`,
    defaultNoiseScale: 0.5,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.333,
    license: {
      label: 'CC0 1.0 (Public Domain Dedication)',
      attributionRequired: false,
      attributionText: 'OHF-Voice/voice-datasets — en_US-mike-medium (CC0)',
      datasetUrl: 'https://github.com/OHF-Voice/voice-datasets',
      commercialNote: 'Permissive CC0 public domain waiver — suitable for offline commercial & non-commercial builds.',
    },
    experimental: false,
    honestLimitations:
      'US English phonemizer; authentic Nairobi Sheng slang cadence is approximate when spoken in English mode.',
  },
  'en_US-kristin-medium': {
    modelId: 'en_US-kristin-medium',
    displayName: 'Kristin (US English · Medium)',
    voiceDescription:
      'Warm, lower-register mature female narrator (11.5h LibriVox recordings, ~135 Hz median F0) — reassuring elder timbre distinct from Cori and Alba.',
    languageTag: 'en-US',
    routerLanguage: 'en',
    regionDialectLabel: 'US English (en / LibriVox)',
    gender: 'female',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63531379,
    jsonBytes: 4968,
    sha256Onnx: '5849957f929cbf720c258f8458692d6103fff2f0e3d3b19c8259474bb06a18d4',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/kristin/medium/en_US-kristin-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/kristin/medium/en_US-kristin-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/en/en_US/kristin/medium/MODEL_CARD`,
    defaultNoiseScale: 0.667,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.8,
    license: {
      label: 'Public Domain (LibriVox)',
      attributionRequired: false,
      attributionText: 'Bryce Beattie / LibriVox.org — en_US-kristin-medium (Public Domain)',
      datasetUrl: 'https://librivox.org',
      commercialNote: 'Public domain recordings — safe for offline commercial & PWA distribution.',
    },
    experimental: false,
    honestLimitations:
      'US English audiobook cadence; does not natively speak Kenyan coastal or Nairobi Kiswahili.',
  },

  // === OPTIONAL EXPERIMENTAL SWAHILI MODEL (CONGOLESE sw_CD, NOT KENYAN) ===
  'sw_CD-lanfrica-medium': {
    modelId: 'sw_CD-lanfrica-medium',
    displayName: 'Lanfrica Swahili (DRC · Experimental)',
    voiceDescription:
      'Single-speaker Congolese Swahili (sw_CD) Piper model fine-tuned from Belgian Dutch rdh base.',
    languageTag: 'sw-CD',
    routerLanguage: 'sw_CD',
    regionDialectLabel: 'Congolese Swahili (sw_CD · DRC, NOT Kenyan Kiswahili)',
    gender: 'male',
    quality: 'medium',
    sampleRate: 22050,
    onnxBytes: 63221984,
    jsonBytes: 6135,
    sha256Onnx: '24c66f055c046d9c6ca550178aecfec016259a5b9c64d4c56724efeeea4b2ed5',
    onnxUrl: `${HF_PIPER_VOICES_BASE}/sw/sw_CD/lanfrica/medium/sw_CD-lanfrica-medium.onnx`,
    jsonUrl: `${HF_PIPER_VOICES_BASE}/sw/sw_CD/lanfrica/medium/sw_CD-lanfrica-medium.onnx.json`,
    modelCardUrl: `${HF_PIPER_VOICES_BASE}/sw/sw_CD/lanfrica/medium/MODEL_CARD`,
    defaultNoiseScale: 0.5,
    defaultLengthScale: 1.0,
    defaultNoiseW: 0.333,
    license: {
      label: 'Dataset License: See Lanfrica URL (Requires Review)',
      attributionRequired: true,
      attributionText: 'Lanfrica Kiswahili TTS Dataset (sw_CD) — verify upstream license before commercial store release',
      datasetUrl: 'https://lanfrica.com/record/kiswahili-tts-dataset',
      commercialNote:
        'Upstream MODEL_CARD specifies "License: See URL" — optional prototype evaluation download only.',
    },
    experimental: true,
    honestLimitations:
      'Trained on Congolese Swahili (sw_CD) speakers and fine-tuned from a Flemish (nl_BE) checkpoint. Pronunciation differs noticeably from Kenyan/Nairobi Kiswahili and Sheng.',
  },
};

/**
 * Protected Phase 1 character voice bindings — kept unchanged from physical Tecno Spark 20 Pro+ verification.
 */
export const AVE_PHASE1_CHARACTER_BINDINGS: Record<'juma' | 'malik' | 'nadia', AVECharacterVoiceBinding> = {
  juma: {
    characterId: 'juma',
    displayName: 'Juma',
    gender: 'male',
    modelId: 'en_US-joe-medium',
    speedScale: 1.0,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Protagonist · Natural grounded male neural model (Joe · CC0)',
    protectedPhase1: true,
  },
  malik: {
    characterId: 'malik',
    displayName: 'Malik Omondi',
    gender: 'male',
    modelId: 'en_US-john-medium',
    speedScale: 0.98,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Transit founder · Distinct mature male neural model (John · Public Domain)',
    protectedPhase1: true,
  },
  nadia: {
    characterId: 'nadia',
    displayName: 'Nadia',
    gender: 'female',
    modelId: 'en_GB-cori-medium',
    speedScale: 1.0,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Westgate strategist · Articulate female neural model (Cori · CC BY 4.0)',
    protectedPhase1: true,
  },
};

/**
 * Complete Phase 2 registry covering all 7 main Mji Mkuu Chronicles characters.
 * Each character owns a unique pretrained single-speaker ONNX model (zero shared models).
 */
export const AVE_CHARACTER_BINDINGS: Record<AVEMainCharacterId, AVECharacterVoiceBinding> = {
  ...AVE_PHASE1_CHARACTER_BINDINGS,
  amina: {
    characterId: 'amina',
    displayName: 'Amina',
    gender: 'female',
    modelId: 'en_GB-alba-medium',
    speedScale: 0.97,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Neighborhood host · Warm, composed female neural model (Alba · CC BY 4.0)',
    protectedPhase1: false,
  },
  victor: {
    characterId: 'victor',
    displayName: 'Victor Mbele',
    gender: 'male',
    modelId: 'en_US-norman-medium',
    speedScale: 0.91,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Boardroom executive · Deep, measured male neural model (Norman · Public Domain)',
    protectedPhase1: false,
  },
  kito: {
    characterId: 'kito',
    displayName: 'Kito',
    gender: 'male',
    modelId: 'en_US-mike-medium',
    speedScale: 1.06,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Childhood friend · Crisp, energetic male neural model (Mike · CC0)',
    protectedPhase1: false,
  },
  mama_zawadi: {
    characterId: 'mama_zawadi',
    displayName: 'Mama Zawadi',
    gender: 'female',
    modelId: 'en_US-kristin-medium',
    speedScale: 0.89,
    languageSupportLabel: 'EN (native) · SW/Sheng (exp.)',
    personaNotes: 'Community elder · Warm, unhurried contralto female model (Kristin · Public Domain)',
    protectedPhase1: false,
  },
};

export const AVE_MAIN_CHARACTER_IDS: readonly AVEMainCharacterId[] = [
  'juma',
  'malik',
  'nadia',
  'amina',
  'victor',
  'kito',
  'mama_zawadi',
];

export const AVE_ENGLISH_MODEL_IDS: readonly AVEVoiceModelId[] = [
  'en_US-joe-medium',
  'en_US-john-medium',
  'en_GB-cori-medium',
  'en_GB-alba-medium',
  'en_US-norman-medium',
  'en_US-mike-medium',
  'en_US-kristin-medium',
];

export const AVE_ALL_MODEL_IDS: readonly AVEVoiceModelId[] = [
  ...AVE_ENGLISH_MODEL_IDS,
  'sw_CD-lanfrica-medium',
];

const CHARACTER_ALIASES: Record<string, AVEMainCharacterId> = {
  juma: 'juma',
  player: 'juma',
  malik: 'malik',
  'malik omondi': 'malik',
  malik_omondi: 'malik',
  'malik-omondi': 'malik',
  nadia: 'nadia',
  amina: 'amina',
  victor: 'victor',
  'victor mbele': 'victor',
  victor_mbele: 'victor',
  'victor-mbele': 'victor',
  kito: 'kito',
  mama_zawadi: 'mama_zawadi',
  'mama-zawadi': 'mama_zawadi',
  'mama zawadi': 'mama_zawadi',
  zawadi: 'mama_zawadi',
};

export function resolveAVECharacterId(speakerId: string): AVEMainCharacterId | null {
  const normalized = speakerId.trim().toLowerCase().replace(/\s+/g, ' ');
  return CHARACTER_ALIASES[normalized] ?? null;
}

export function getAVEModelSpec(modelId: AVEVoiceModelId): AVEVoiceModelSpec {
  return AVE_VOICE_MODELS[modelId];
}

/**
 * Resolves any of the 7 main Mji Mkuu Chronicles cast members (including safe aliases).
 * Secondary citizens return null so they stay on the existing VoiceService fallback cleanly.
 */
export function getAVECharacterBinding(speakerId: string): AVECharacterVoiceBinding | null {
  const canonical = resolveAVECharacterId(speakerId);
  if (!canonical) return null;
  return AVE_CHARACTER_BINDINGS[canonical];
}

export function listAVECharacterBindings(): AVECharacterVoiceBinding[] {
  return AVE_MAIN_CHARACTER_IDS.map((id) => AVE_CHARACTER_BINDINGS[id]);
}

export function listAVEModels(): AVEVoiceModelSpec[] {
  return AVE_ALL_MODEL_IDS.map((id) => AVE_VOICE_MODELS[id]);
}
