import type {
  AVECharacterVoiceBinding,
  AVEVoiceModelId,
  AVEVoiceModelSpec,
} from './types/AVEVoiceTypes';

const HF_PIPER_VOICES_BASE =
  'https://huggingface.co/rhasspy/piper-voices/resolve/main';

export const AVE_VOICE_MODELS: Record<AVEVoiceModelId, AVEVoiceModelSpec> = {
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

export const AVE_PHASE1_CHARACTER_BINDINGS: Record<'juma' | 'malik' | 'nadia', AVECharacterVoiceBinding> = {
  juma: {
    characterId: 'juma',
    displayName: 'Juma',
    gender: 'male',
    modelId: 'en_US-joe-medium',
    speedScale: 1.0,
    personaNotes: 'Protagonist · Natural grounded male neural model (Joe · CC0)',
  },
  malik: {
    characterId: 'malik',
    displayName: 'Malik Omondi',
    gender: 'male',
    modelId: 'en_US-john-medium',
    speedScale: 0.98,
    personaNotes: 'Transit founder · Distinct mature male neural model (John · Public Domain)',
  },
  nadia: {
    characterId: 'nadia',
    displayName: 'Nadia',
    gender: 'female',
    modelId: 'en_GB-cori-medium',
    speedScale: 1.0,
    personaNotes: 'Westgate strategist · Articulate female neural model (Cori · CC BY 4.0)',
  },
};

export const AVE_ENGLISH_MODEL_IDS: readonly AVEVoiceModelId[] = [
  'en_US-joe-medium',
  'en_US-john-medium',
  'en_GB-cori-medium',
];

export const AVE_ALL_MODEL_IDS: readonly AVEVoiceModelId[] = [
  'en_US-joe-medium',
  'en_US-john-medium',
  'en_GB-cori-medium',
  'sw_CD-lanfrica-medium',
];

export function getAVEModelSpec(modelId: AVEVoiceModelId): AVEVoiceModelSpec {
  return AVE_VOICE_MODELS[modelId];
}

/**
 * Phase 1 neural prototype intentionally covers ONLY Juma, Malik, and Nadia.
 * All other characters return null so they preserve existing VoiceService fallback cleanly
 * until Phase 1 passes physical Android testing.
 */
export function getAVECharacterBinding(speakerId: string): AVECharacterVoiceBinding | null {
  const key = speakerId.trim().toLowerCase();
  if (key === 'juma' || key === 'malik' || key === 'nadia') {
    return AVE_PHASE1_CHARACTER_BINDINGS[key];
  }
  return null;
}

export function listAVEModels(): AVEVoiceModelSpec[] {
  return AVE_ALL_MODEL_IDS.map((id) => AVE_VOICE_MODELS[id]);
}
