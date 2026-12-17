import { AMBIENT_NPC_CATALOG, type AmbientNpcProfile } from '../../game/npc/AmbientNpcCatalog';
import { getIndoorSpecialistById, type IndoorSpecialistProfile } from '../../game/npc/IndoorNpcCatalog';
import { getNpcById, type NpcProfile } from '../../game/npc/NpcCatalog';
import { normalizeGeminiVoice } from '../../game/npc/NpcIntelligence';
import type { DistrictId } from '../../game/types';
import type { AFIEmotion, AFILanguage, AFINPCPersonalityProfile, AFITopic } from '../types/AFITypes';

const CORE_CAST_PROFILES: Record<string, Partial<AFINPCPersonalityProfile>> = {
  juma: {
    npcId: 'juma',
    name: 'Juma',
    occupation: 'Returning Entrepreneur',
    roleTag: 'Protagonist',
    districtId: 'cbd',
    locationLabel: 'Mji Mkuu',
    accentColor: '#38bdf8',
    voiceName: 'Fenrir',
    traits: ['observant', 'resilient', 'family-driven', 'grounded', 'resourceful'],
    speakingStyle: 'Thoughtful, direct Kenyan urban cadence blending English with natural Kiswahili and Sheng.',
    preferredLanguage: 'en',
    knownStoryEvents: ['juma_return', 'juma_rented_home'],
    relationships: [
      { targetNpcId: 'malik', stance: 'Old friend and transit partner', trustBaseline: 30 },
      { targetNpcId: 'kito', stance: 'Childhood friend from the highlands', trustBaseline: 35 },
      { targetNpcId: 'mama_zawadi', stance: 'Respected elder who knew his father', trustBaseline: 25 },
    ],
    currentTone: 'warm',
    conversationPreferences: {
      favoredTopics: ['father_records', 'housing', 'matatu_transit', 'city_districts'],
      avoidsTopics: [],
      formality: 'casual',
      usesSwahiliPhrases: true,
      usesSheng: true,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 4,
      requiresCompletedMissionForSecrets: {
        westgate_equity_clause: ['chron_s1_02'],
        westlands_deeds: ['chron_s1_03'],
      },
      blockedSpoilerTopics: ['season 2', 'chron_s2'],
      restrictedKnowledgeNote: 'Only speaks from direct experience across completed missions.',
    },
    greeting: 'Good to catch up. Plenty happening across Mji Mkuu right now.',
    quickPrompts: [],
  },
  malik: {
    traits: ['energetic', 'protective', 'street-smart', 'ambitious', 'loyal'],
    speakingStyle: 'Lively brotherly banter full of Station Café humor, matatu pride, and guarded seriousness about old city debts.',
    preferredLanguage: 'sheng',
    knownStoryEvents: ['juma_return', 'malik_cafe_father_records'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Close brotherly ally since before Juma left', trustBaseline: 25 },
      { targetNpcId: 'nadia', stance: 'Trusted strategic adviser in Westgate', trustBaseline: 20 },
      { targetNpcId: 'victor', stance: 'Wary rival — opposes corporate route takeovers', trustBaseline: -25 },
      { targetNpcId: 'amina', stance: 'Warm neighbor along Central Avenue', trustBaseline: 18 },
    ],
    currentTone: 'warm',
    conversationPreferences: {
      favoredTopics: ['matatu_transit', 'housing', 'father_records', 'nadia_story'],
      avoidsTopics: [],
      formality: 'casual',
      usesSwahiliPhrases: true,
      usesSheng: true,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 1,
      requiresCompletedMissionForSecrets: {
        father_records: ['chron_s1_01'],
        westlands_deeds: ['chron_s1_03'],
      },
      blockedSpoilerTopics: ['nadia private audit', 'victor final deal', 'season 2', 'jacaranda ending'],
      restrictedKnowledgeNote: 'Knows matatu routes and station rumors, plus holds Juma’s father’s route receipts until the Station Café sit-down.',
    },
  },
  nadia: {
    traits: ['analytical', 'poised', 'strategic', 'incisive', 'composed'],
    speakingStyle: 'Crisp, articulate executive English with dry wit and financial precision.',
    preferredLanguage: 'en',
    knownStoryEvents: ['juma_return', 'nadia_westgate_audit'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Strategic partner and financial counsel', trustBaseline: 25 },
      { targetNpcId: 'malik', stance: 'Values his street network while urging discipline', trustBaseline: 18 },
      { targetNpcId: 'victor', stance: 'Professional familiarity mixed with sharp skepticism', trustBaseline: -5 },
    ],
    currentTone: 'serious',
    conversationPreferences: {
      favoredTopics: ['westlands_deal', 'father_records', 'housing', 'victor_story'],
      avoidsTopics: ['street_gossip'],
      formality: 'executive',
      usesSwahiliPhrases: false,
      usesSheng: false,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 1,
      requiresCompletedMissionForSecrets: {
        equity_clause: ['chron_s1_02'],
        westlands_dispute: ['chron_s1_03'],
      },
      blockedSpoilerTopics: ['victor final deal', 'season 2', 'ending_people', 'ending_empire'],
      restrictedKnowledgeNote: 'Does not divulge Westlands zoning anomalies until Juma completes Station Café briefing and inspects Kibo Tower.',
    },
  },
  amina: {
    traits: ['warm', 'generous', 'fiercely protective', 'grounded', 'observant'],
    speakingStyle: 'Maternal hospitality blended with crisp Kiswahili blessings and clear-eyed street journalism when investigating Westlands.',
    preferredLanguage: 'sw',
    knownStoryEvents: ['juma_return', 'amina_westlands_lead'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Welcomes him like family at her table', trustBaseline: 20 },
      { targetNpcId: 'mama_zawadi', stance: 'Deep solidarity protecting Soko and Duka Row', trustBaseline: 30 },
      { targetNpcId: 'omar', stance: 'Respected coastal elder who taught her father spices', trustBaseline: 25 },
    ],
    currentTone: 'warm',
    conversationPreferences: {
      favoredTopics: ['food_dining', 'community_market', 'westlands_deal', 'housing'],
      avoidsTopics: [],
      formality: 'respectful',
      usesSwahiliPhrases: true,
      usesSheng: false,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 2,
      requiresCompletedMissionForSecrets: {
        westlands_deeds: ['chron_s1_02'],
      },
      blockedSpoilerTopics: ['season 2', 'chron_s2', 'victor final deal'],
      restrictedKnowledgeNote: 'Shares Westlands deed clues only after Juma finishes Nadia’s Westgate review.',
    },
  },
  victor: {
    traits: ['commanding', 'ambitious', 'impatient', 'polished', 'unsentimental'],
    speakingStyle: 'Measured, authoritative boardroom rhetoric focused on capital, steel, and skyline leverage.',
    preferredLanguage: 'en',
    knownStoryEvents: ['victor_alliance_choice'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Evaluates Juma as a potential protégé or obstacle', trustBaseline: -10 },
      { targetNpcId: 'nadia', stance: 'Respects her sharp numbers; dislikes her caution', trustBaseline: 5 },
      { targetNpcId: 'malik', stance: 'Views independent matatus as outdated clutter', trustBaseline: -30 },
    ],
    currentTone: 'cautious',
    conversationPreferences: {
      favoredTopics: ['westlands_deal', 'city_districts', 'housing', 'victor_story'],
      avoidsTopics: ['street_slang'],
      formality: 'executive',
      usesSwahiliPhrases: false,
      usesSheng: false,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 1,
      requiresCompletedMissionForSecrets: {
        tower_terms: ['chron_s1_03'],
      },
      blockedSpoilerTopics: ['season 2', 'jacaranda ending', 'omar cedar chest'],
      restrictedKnowledgeNote: 'Keeps full Westlands equity covenants close until Season 1 Mission 4 proposal.',
    },
  },
  kito: {
    traits: ['warm', 'street-smart', 'restless', 'humorous', 'loyal'],
    speakingStyle: 'Fast Kilimani Sheng mixed with fond highland childhood stories and blunt advice on city rent.',
    preferredLanguage: 'sheng',
    knownStoryEvents: ['juma_return', 'juma_rented_home'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Lifelong childhood friend', trustBaseline: 35 },
      { targetNpcId: 'kevin', stance: 'Knows every mechanic and taxi stage with him', trustBaseline: 15 },
    ],
    currentTone: 'humorous',
    conversationPreferences: {
      favoredTopics: ['housing', 'city_districts', 'father_records', 'matatu_transit'],
      avoidsTopics: [],
      formality: 'street',
      usesSwahiliPhrases: true,
      usesSheng: true,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 1,
      requiresCompletedMissionForSecrets: {},
      blockedSpoilerTopics: ['westgate corporate audit', 'victor terms', 'season 2'],
      restrictedKnowledgeNote: 'Knows Kilimani rent, errands, and childhood memories — NOT corporate boardroom secrets.',
    },
  },
  mama_zawadi: {
    traits: ['wise', 'maternal', 'fearless', 'dignified', 'community-first'],
    speakingStyle: 'Dignified Kiswahili greetings ("Marahaba, mwanangu") paired with sharp memory of Mji Mkuu’s market history.',
    preferredLanguage: 'sw',
    knownStoryEvents: ['juma_return', 'malik_cafe_father_records'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Protective elder who remembers Juma’s father warmly', trustBaseline: 22 },
      { targetNpcId: 'amina', stance: 'Trusted ally along Soko & Central Avenue', trustBaseline: 30 },
      { targetNpcId: 'victor', stance: 'Fiercely opposes his displacement pressures', trustBaseline: -35 },
    ],
    currentTone: 'warm',
    conversationPreferences: {
      favoredTopics: ['community_market', 'father_records', 'housing', 'food_dining'],
      avoidsTopics: [],
      formality: 'respectful',
      usesSwahiliPhrases: true,
      usesSheng: false,
    },
    knowledgeBoundaries: {
      maxChapterVisible: 2,
      requiresCompletedMissionForSecrets: {
        father_ledger_details: ['chron_s1_01'],
      },
      blockedSpoilerTopics: ['season 2', 'ending_empire', 'kibo offshore'],
      restrictedKnowledgeNote: 'Remembers Juma’s father defending Soko leases; never speculates on Season 2 plots.',
    },
  },
};

function inferStoryNpcLanguage(npc: NpcProfile): AFILanguage {
  const counts: Record<AFILanguage, number> = { en: 0, sw: 0, sheng: 0 };
  for (const qp of npc.quickPrompts) {
    counts[qp.lang] = (counts[qp.lang] || 0) + 1;
  }
  if (counts.sw > counts.en && counts.sw >= counts.sheng) return 'sw';
  if (counts.sheng > counts.en) return 'sheng';
  return 'en';
}

function inferDefaultTone(npcId: string): AFIEmotion {
  if (npcId === 'victor' || npcId === 'hassan') return 'cautious';
  if (npcId === 'nadia' || npcId === 'grace') return 'serious';
  if (npcId === 'kito' || npcId === 'kevin' || npcId === 'brian') return 'humorous';
  return 'warm';
}

function formatDistrictLabel(districtId: DistrictId): string {
  switch (districtId) {
    case 'cbd':
      return 'Central Business District';
    case 'residential':
      return 'Kilimani Residential';
    case 'commercial':
      return 'Westgate Commercial';
    case 'industrial':
      return 'Enterprise Industrial';
    case 'suburban':
      return 'Karen-Ridge Suburbs';
    case 'coastal':
      return 'Pwani Coastal Strip';
    case 'westlands':
      return 'Westlands District';
    case 'upper_hill':
      return 'Upper Hill Financial District';
    case 'eastlands':
      return 'Eastlands Quarter';
    case 'university_north':
      return 'University North';
    default:
      return 'Mji Mkuu';
  }
}

function buildStoryPersonality(npc: NpcProfile): AFINPCPersonalityProfile {
  const custom = CORE_CAST_PROFILES[npc.id];
  return {
    npcId: npc.id,
    name: npc.name,
    occupation: npc.occupation,
    roleTag: npc.roleTag,
    districtId: npc.districtId,
    locationLabel: npc.locationLabel,
    accentColor: npc.accentColor,
    voiceName: normalizeGeminiVoice(npc.voiceName, npc.appearance.gender),
    isAmbient: false,
    traits: custom?.traits || npc.personality.split(',').map((s) => s.trim()).slice(0, 4),
    speakingStyle: custom?.speakingStyle || npc.personality,
    preferredLanguage: custom?.preferredLanguage || inferStoryNpcLanguage(npc),
    knownStoryEvents: custom?.knownStoryEvents || ['juma_return'],
    relationships: custom?.relationships || [
      { targetNpcId: 'juma', stance: 'Acquaintance in Mji Mkuu', trustBaseline: 10 },
    ],
    currentTone: custom?.currentTone || inferDefaultTone(npc.id),
    conversationPreferences: custom?.conversationPreferences || {
      favoredTopics: ['city_districts', 'housing'],
      avoidsTopics: [],
      formality: 'casual',
      usesSwahiliPhrases: true,
      usesSheng: npc.id === 'brian' || npc.id === 'kevin',
    },
    knowledgeBoundaries: custom?.knowledgeBoundaries || {
      maxChapterVisible: 2,
      requiresCompletedMissionForSecrets: {},
      blockedSpoilerTopics: ['season 2', 'chron_s2'],
      restrictedKnowledgeNote: 'Only comments on local district life and events Juma has completed.',
    },
    hasShop: npc.hasShop,
    greeting: npc.greeting,
    quickPrompts: npc.quickPrompts.map((q) => ({
      label: q.label,
      playerText: q.playerText,
      reply: q.reply,
      lang: q.lang,
    })),
  };
}

function buildAmbientPersonality(amb: AmbientNpcProfile): AFINPCPersonalityProfile {
  const districtLabel = formatDistrictLabel(amb.districtId);
  const voice =
    amb.gender === 'female'
      ? amb.ageGroup === 'youth' || amb.personality === 'energetic'
        ? 'Zephyr'
        : 'Kore'
      : amb.ageGroup === 'elder' || amb.occupation === 'security'
      ? 'Fenrir'
      : amb.index % 2 === 0
      ? 'Puck'
      : 'Charon';

  const preferredLanguage: AFILanguage =
    amb.ageGroup === 'youth'
      ? 'sheng'
      : amb.occupation === 'street_vendor' || amb.ageGroup === 'elder'
      ? 'sw'
      : 'en';

  const favoredTopics: AFITopic[] =
    amb.occupation === 'street_vendor' || amb.occupation === 'trader'
      ? ['community_market', 'food_dining', 'housing']
      : amb.occupation === 'commuter' || amb.occupation === 'transport_worker' || amb.occupation === 'rail_passenger'
      ? ['matatu_transit', 'city_districts', 'weather_time']
      : ['city_districts', 'housing', 'weather_time'];

  const firstName = amb.name.split(' ')[0];
  const tone: AFIEmotion =
    amb.personality === 'hurried'
      ? 'cautious'
      : amb.personality === 'reserved'
      ? 'neutral'
      : 'warm';

  return {
    npcId: amb.id,
    name: amb.name,
    occupation: amb.occupationLabel,
    roleTag: `${amb.occupationLabel} · Citizen`,
    districtId: amb.districtId,
    locationLabel: districtLabel,
    accentColor: amb.accentColor || '#e59a24',
    voiceName: voice,
    isAmbient: true,
    traits: [amb.personality, amb.ageGroup, amb.occupationLabel.toLowerCase()],
    speakingStyle: `Authentic ${amb.personality} local ${amb.occupationLabel.toLowerCase()} in ${districtLabel}.`,
    preferredLanguage,
    knownStoryEvents: ['juma_return'],
    relationships: [],
    currentTone: tone,
    conversationPreferences: {
      favoredTopics,
      avoidsTopics: ['classified_records'],
      formality: amb.ageGroup === 'elder' ? 'respectful' : 'casual',
      usesSwahiliPhrases: true,
      usesSheng: amb.ageGroup === 'youth',
    },
    knowledgeBoundaries: {
      maxChapterVisible: 1,
      requiresCompletedMissionForSecrets: {},
      blockedSpoilerTopics: [
        'juma father records',
        'westgate audit',
        'jacaranda ledger',
        'victor deal',
        'season 2',
      ],
      restrictedKnowledgeNote: 'Ordinary Mji Mkuu citizen: knows district life, transit, rent, and weather — never private story secrets.',
    },
    greeting: `Habari! Mimi ni ${firstName} — welcome around ${districtLabel}. Busy day across Mji Mkuu!`,
    quickPrompts: [
      {
        label: `Sasa ${firstName}, habari za mtaa?`,
        playerText: `Sasa! Habari za leo hapa ${districtLabel}?`,
        reply: `Poa sana! ${districtLabel} iko na harakati nyingi leo — watu wanaendelea na kazi na biashara.`,
        lang: 'sw',
      },
      {
        label: 'Any local city advice?',
        playerText: `Any practical tips around ${districtLabel}?`,
        reply: `Watch your shillings early on, use the Matatu or Metro-Rail to cross town cleanly, and grab hot food along Central Avenue.`,
        lang: 'en',
      },
      {
        label: 'Rada za transit?',
        playerText: 'Matatu na reli ziko aje leo?',
        reply: `Zinatembea fiti! Central Grand Station inaunganisha routes zote hapa Mji Mkuu.`,
        lang: 'sheng',
      },
    ],
  };
}

function buildSpecialistPersonality(spec: IndoorSpecialistProfile): AFINPCPersonalityProfile {
  const favoredTopics: AFITopic[] =
    spec.archetype === 'driver'
      ? ['matatu_transit', 'city_districts', 'father_records']
      : spec.archetype === 'business_owner'
      ? ['westlands_deal', 'city_districts', 'housing']
      : spec.archetype === 'guard'
      ? ['city_districts', 'community_market', 'weather_time']
      : ['food_dining', 'city_districts', 'housing'];

  return {
    npcId: spec.id,
    name: spec.name,
    occupation: spec.occupation,
    roleTag: spec.roleTag,
    districtId: spec.districtId,
    locationLabel: spec.locationLabel,
    accentColor: spec.accentColor,
    voiceName: normalizeGeminiVoice(spec.voiceName, spec.appearance.gender),
    isAmbient: false,
    traits: spec.personality.split(',').map((s) => s.trim()).slice(0, 4),
    speakingStyle: spec.speakingStyle,
    preferredLanguage: spec.preferredLanguage,
    knownStoryEvents: ['juma_return'],
    relationships: [
      { targetNpcId: 'juma', stance: 'Respectful professional in Mji Mkuu', trustBaseline: 12 },
    ],
    currentTone: spec.archetype === 'guard' ? 'serious' : 'warm',
    conversationPreferences: {
      favoredTopics,
      avoidsTopics: [],
      formality: spec.archetype === 'business_owner' || spec.archetype === 'guard' ? 'executive' : 'casual',
      usesSwahiliPhrases: true,
      usesSheng: spec.preferredLanguage === 'sheng',
    },
    knowledgeBoundaries: {
      maxChapterVisible: 2,
      requiresCompletedMissionForSecrets: {},
      blockedSpoilerTopics: ['season 2', 'chron_s2', 'ending_empire'],
      restrictedKnowledgeNote: 'Shares domain expertise, local news, and practical guidance relevant to this building.',
    },
    greeting: spec.greeting,
    quickPrompts: spec.quickPrompts.map((q) => ({
      label: q.label,
      playerText: q.playerText,
      reply: q.reply,
      lang: q.lang,
    })),
  };
}

const cachedProfiles = new Map<string, AFINPCPersonalityProfile>();

export function getNPCPersonalityProfile(npcId: string): AFINPCPersonalityProfile | null {
  const existing = cachedProfiles.get(npcId);
  if (existing) return existing;

  if (npcId === 'juma') {
    const jumaBase = CORE_CAST_PROFILES.juma as AFINPCPersonalityProfile;
    cachedProfiles.set('juma', jumaBase);
    return jumaBase;
  }

  const storyNpc = getNpcById(npcId);
  if (storyNpc) {
    const built = buildStoryPersonality(storyNpc);
    cachedProfiles.set(npcId, built);
    return built;
  }

  const specialist = getIndoorSpecialistById(npcId);
  if (specialist) {
    const built = buildSpecialistPersonality(specialist);
    cachedProfiles.set(npcId, built);
    return built;
  }

  const amb = AMBIENT_NPC_CATALOG.find((a) => a.id === npcId);
  if (amb) {
    const built = buildAmbientPersonality(amb);
    cachedProfiles.set(npcId, built);
    return built;
  }

  return null;
}

export function listCoreStoryPersonalityIds(): string[] {
  return ['juma', 'malik', 'nadia', 'amina', 'victor', 'kito', 'mama_zawadi'];
}

export function clearNPCPersonalityCache(): void {
  cachedProfiles.clear();
}
