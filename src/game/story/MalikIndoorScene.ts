import type { CharacterExpression } from '../player/CharacterRig';

export type MalikCafeCameraAngle =
  | 'two_shot_booth'
  | 'over_shoulder_malik'
  | 'over_shoulder_juma'
  | 'closeup_malik'
  | 'closeup_juma'
  | 'cafe_wide';

export type MalikSceneStage = 'stage_a' | 'stage_b' | 'stage_c_choice' | 'stage_c_response' | 'stage_d';

export interface MalikSceneBeat {
  id: string;
  stage: MalikSceneStage;
  speakerId: 'malik' | 'juma';
  speakerName: string;
  speakerRole: string;
  accentColor: string;
  expression: CharacterExpression;
  cameraAngle: MalikCafeCameraAngle;
  pauseBeforeSec: number;
  durationSec: number;
  text: string;
  swahiliTag?: string;
}

export interface MalikChoiceOption {
  id: string;
  label: string;
  spokenLine: string;
  subtext: string;
}

export const MALIK_STAGE_C_CHOICE: {
  prompt: string;
  hint: string;
  options: MalikChoiceOption[];
} = {
  prompt:
    'Malik sets his steaming chai mug down on the wooden table and waits for your question.',
  hint: 'Ask Malik directly to learn why your family name still carries weight in Mji Mkuu.',
  options: [
    {
      id: 'ask_father_direct',
      label: 'Ask Malik about my late father',
      spokenLine:
        'Hold on, Malik. You just mentioned my family. What do you know about my late father and his old records?',
      subtext: 'Press Malik calmly for the truth about your father’s business papers.',
    },
    {
      id: 'ask_father_whispers',
      label: 'Ask why people still fear his records',
      spokenLine:
        'Who in Mji Mkuu is still afraid of my father’s name after all these years, and where are those business files?',
      subtext: 'Find out who remembers the old cooperative ledger — and why it matters now.',
    },
  ],
};

/**
 * Stage A (~42s, 6 auto beats): Humorous teasing, Mji Mkuu growth, rent, traffic & Nganya laughter.
 */
export const MALIK_SCENE_STAGE_A: MalikSceneBeat[] = [
  {
    id: 'malik_a1',
    stage: 'stage_a',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur · Station Café',
    accentColor: '#e59a24',
    expression: 'warm',
    cameraAngle: 'two_shot_booth',
    pauseBeforeSec: 0.9,
    durationSec: 6.8,
    swahiliTag: 'Karibu nyumbani!',
    text: 'Look at you, Juma — stepped off the coach with dusty shoes and that exact same stubborn grin after five years away.',
  },
  {
    id: 'malik_a2',
    stage: 'stage_a',
    speakerId: 'juma',
    speakerName: 'Juma',
    speakerRole: 'Returning Home',
    accentColor: '#38bdf8',
    expression: 'laugh',
    cameraAngle: 'over_shoulder_juma',
    pauseBeforeSec: 0.6,
    durationSec: 6.6,
    text: 'Five years away and Mji Mkuu already acts like I owe it back rent! Tell me how a single bedsitter costs more than a lorry.',
  },
  {
    id: 'malik_a3',
    stage: 'stage_a',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'laugh',
    cameraAngle: 'over_shoulder_malik',
    pauseBeforeSec: 0.7,
    durationSec: 7.4,
    text: 'Haha! Just wait until rush hour at Kenyatta stage — a Nganya rolled past here with bass so heavy it rattled the sugar bowl off my table!',
  },
  {
    id: 'malik_a4',
    stage: 'stage_a',
    speakerId: 'juma',
    speakerName: 'Juma',
    speakerRole: 'Returning Home',
    accentColor: '#38bdf8',
    expression: 'happy',
    cameraAngle: 'closeup_juma',
    pauseBeforeSec: 0.5,
    durationSec: 6.5,
    text: 'Good to see some spirit never changes. Bigger glass towers, wider expressways, and everybody hustling twice as fast.',
  },
  {
    id: 'malik_a5',
    stage: 'stage_a',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'laugh',
    cameraAngle: 'two_shot_booth',
    pauseBeforeSec: 0.6,
    durationSec: 7.2,
    text: 'Twice as fast, twice as loud. Honestly though, man — Mji Mkuu missed having a real laugh across this booth.',
  },
  {
    id: 'malik_a6',
    stage: 'stage_a',
    speakerId: 'juma',
    speakerName: 'Juma',
    speakerRole: 'Returning Home',
    accentColor: '#38bdf8',
    expression: 'warm',
    cameraAngle: 'closeup_juma',
    pauseBeforeSec: 0.5,
    durationSec: 6.6,
    swahiliTag: 'Chai tamu sana',
    text: 'Same here, Malik. Cardamom tea in this corner still beats anything I found upcountry.',
  },
];

/**
 * Stage B (~27s, 4 auto beats): Warm laughter fades into serious reflection & guarded family hint.
 */
export const MALIK_SCENE_STAGE_B: MalikSceneBeat[] = [
  {
    id: 'malik_b1',
    stage: 'stage_b',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'neutral',
    cameraAngle: 'over_shoulder_malik',
    pauseBeforeSec: 1.1,
    durationSec: 6.6,
    text: 'Drink it while it is hot, brother. Because behind all that fresh chrome and glass, Mji Mkuu changed hard while you were gone.',
  },
  {
    id: 'malik_b2',
    stage: 'stage_b',
    speakerId: 'juma',
    speakerName: 'Juma',
    speakerRole: 'Returning Home',
    accentColor: '#38bdf8',
    expression: 'neutral',
    cameraAngle: 'closeup_juma',
    pauseBeforeSec: 0.7,
    durationSec: 5.4,
    text: 'Changed how? You only lower your voice like that when the numbers stop adding up.',
  },
  {
    id: 'malik_b3',
    stage: 'stage_b',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'serious',
    cameraAngle: 'closeup_malik',
    pauseBeforeSec: 0.9,
    durationSec: 7.2,
    text: 'Independent transport owners are getting boxed off the main avenues. Old licenses vanished quietly, and new syndicates bought the debt.',
  },
  {
    id: 'malik_b4',
    stage: 'stage_b',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'serious',
    cameraAngle: 'two_shot_booth',
    pauseBeforeSec: 0.7,
    durationSec: 7.2,
    text: 'And there is something unresolved from years back, Juma. Whenever those Westgate routes come up, quiet people still whisper your family name.',
  },
];

/**
 * Stage C Response (~19s, 3 beats): Triggered after player chooses to ask Malik about Juma's late father.
 */
export function buildMalikStageCResponse(chosen: MalikChoiceOption): MalikSceneBeat[] {
  return [
    {
      id: 'malik_c1',
      stage: 'stage_c_response',
      speakerId: 'juma',
      speakerName: 'Juma',
      speakerRole: 'Returning Home',
      accentColor: '#38bdf8',
      expression: 'serious',
      cameraAngle: 'closeup_juma',
      pauseBeforeSec: 0.4,
      durationSec: 5.6,
      text: chosen.spokenLine,
    },
    {
      id: 'malik_c2',
      stage: 'stage_c_response',
      speakerId: 'malik',
      speakerName: 'Malik Omondi',
      speakerRole: 'Transport Entrepreneur',
      accentColor: '#e59a24',
      expression: 'serious',
      cameraAngle: 'closeup_malik',
      pauseBeforeSec: 1.5,
      durationSec: 7.4,
      text: 'Your late father never walked away from Mji Mkuu Co-op the way rumor claimed. His original historical business records still exist.',
    },
    {
      id: 'malik_c3',
      stage: 'stage_c_response',
      speakerId: 'malik',
      speakerName: 'Malik Omondi',
      speakerRole: 'Transport Entrepreneur',
      accentColor: '#e59a24',
      expression: 'serious',
      cameraAngle: 'over_shoulder_malik',
      pauseBeforeSec: 0.7,
      durationSec: 6.8,
      text: 'Those ledgers prove who actually built those early corridors — and why certain big offices still get nervous whenever his signature is mentioned.',
    },
  ];
}

/**
 * Stage D (~28s, 4 auto beats): Story hook leading to Nadia at Westgate Galleria (chron_s1_02).
 */
export const MALIK_SCENE_STAGE_D: MalikSceneBeat[] = [
  {
    id: 'malik_d1',
    stage: 'stage_d',
    speakerId: 'juma',
    speakerName: 'Juma',
    speakerRole: 'Returning Home',
    accentColor: '#38bdf8',
    expression: 'serious',
    cameraAngle: 'closeup_juma',
    pauseBeforeSec: 0.6,
    durationSec: 5.8,
    text: 'If my father’s records survived, I am not leaving them in the dark. Where do I find them?',
  },
  {
    id: 'malik_d2',
    stage: 'stage_d',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'serious',
    cameraAngle: 'over_shoulder_malik',
    pauseBeforeSec: 0.7,
    durationSec: 7.4,
    text: 'Not from me directly — I only kept the route receipts safe. To trace the missing commercial filings, you need sharper eyes than mine.',
  },
  {
    id: 'malik_d3',
    stage: 'stage_d',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'warm',
    cameraAngle: 'two_shot_booth',
    pauseBeforeSec: 0.6,
    durationSec: 7.4,
    swahiliTag: 'Enda Westgate',
    text: 'Head west to Westgate Galleria and speak with business strategist Nadia. Tell her Malik sent you from Central Station.',
  },
  {
    id: 'malik_d4',
    stage: 'stage_d',
    speakerId: 'malik',
    speakerName: 'Malik Omondi',
    speakerRole: 'Transport Entrepreneur',
    accentColor: '#e59a24',
    expression: 'warm',
    cameraAngle: 'cafe_wide',
    pauseBeforeSec: 0.5,
    durationSec: 7.2,
    text: 'Nadia tracks every permit and corporate registry nobody else touches. Follow her lead — your real chapter in Mji Mkuu starts today.',
  },
];

export function estimateMalikSceneNormalDurationSec(): number {
  const defaultC = buildMalikStageCResponse(MALIK_STAGE_C_CHOICE.options[0]);
  const all = [
    ...MALIK_SCENE_STAGE_A,
    ...MALIK_SCENE_STAGE_B,
    ...defaultC,
    ...MALIK_SCENE_STAGE_D,
  ];
  return Math.round(all.reduce((sum, b) => sum + b.pauseBeforeSec + b.durationSec, 0));
}
