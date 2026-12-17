import { getHousingById } from '../economy/HousingCatalog';
import { DECISIONS, ENDINGS, STORY_CHAPTERS, getRelationshipTier } from '../story/StoryCatalog';
import type {
  DecisionId,
  HudSnapshot,
  NpcId,
  NpcMemoryEntry,
  StoryState,
} from '../types';
import { AMBIENT_NPC_CATALOG, type AmbientNpcProfile, type AmbientOccupation } from './AmbientNpcCatalog';
import { getIndoorSpecialistById } from './IndoorNpcCatalog';
import {
  NPC_CATALOG,
  getLatestNpcDecisionReaction,
  getNpcById,
  matchOfflineReply,
  type NpcProfile,
  type OfflinePromptOption,
} from './NpcCatalog';

export type NpcArchetype =
  | 'shopkeeper'
  | 'passenger'
  | 'driver'
  | 'guard'
  | 'business_owner'
  | 'pedestrian'
  | 'story_ally';

export type ValidGeminiVoice = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export interface NpcIntelligenceMeta {
  name: string;
  archetype: NpcArchetype;
  occupation: string;
  districtName: string;
  personality: string;
  voiceName: ValidGeminiVoice;
  speechStyle: string;
}

export interface ResolvedNpcProfile {
  id: string;
  isAmbient: boolean;
  name: string;
  archetype: NpcArchetype;
  archetypeLabel: string;
  occupation: string;
  locationLabel: string;
  accentColor: string;
  voiceName: ValidGeminiVoice;
  hasShop?: 'wardrobe' | 'restaurant' | 'vehicles';
  greeting: string;
  quickPrompts: OfflinePromptOption[];
  decisionReaction: string | null;
  storyNpc?: NpcProfile;
  ambientNpc?: AmbientNpcProfile;
  meta: NpcIntelligenceMeta;
}

const VALID_VOICE_SET = new Set<ValidGeminiVoice>(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);

export function normalizeGeminiVoice(voice: string | undefined, gender: 'male' | 'female' = 'male'): ValidGeminiVoice {
  if (voice && VALID_VOICE_SET.has(voice as ValidGeminiVoice)) {
    return voice as ValidGeminiVoice;
  }
  return gender === 'female' ? 'Kore' : 'Puck';
}

const ARCHETYPE_LABELS: Record<NpcArchetype, string> = {
  shopkeeper: 'Shopkeeper',
  passenger: 'Commuter & Passenger',
  driver: 'Transit Operator',
  guard: 'Civic & Security',
  business_owner: 'Business & Executive',
  pedestrian: 'City Local',
  story_ally: 'Story Contact',
};

const STORY_ARCHETYPES: Record<NpcId, NpcArchetype> = {
  david: 'story_ally',
  brian: 'shopkeeper',
  amina: 'business_owner',
  kevin: 'driver',
  wanjiku: 'business_owner',
  neema: 'story_ally',
  hassan: 'business_owner',
  zuri: 'business_owner',
  baraka: 'story_ally',
  grace: 'guard',
  omar: 'business_owner',
  malik: 'driver',
  nadia: 'business_owner',
  victor: 'business_owner',
  kito: 'story_ally',
  mama_zawadi: 'story_ally',
  juma: 'story_ally',
};

function mapAmbientOccupationToArchetype(occ: AmbientOccupation): NpcArchetype {
  switch (occ) {
    case 'street_vendor':
    case 'trader':
    case 'waiter':
    case 'chef_staff':
      return 'shopkeeper';
    case 'commuter':
    case 'rail_passenger':
    case 'traveller':
      return 'passenger';
    case 'transport_worker':
    case 'dock_worker':
    case 'airport_staff':
      return 'driver';
    case 'security':
    case 'civil_servant':
      return 'guard';
    case 'office_worker':
    case 'lecturer':
      return 'business_owner';
    default:
      return 'pedestrian';
  }
}

function pickAmbientVoice(p: AmbientNpcProfile): ValidGeminiVoice {
  if (p.gender === 'female') {
    if (p.ageGroup === 'youth' || p.personality === 'energetic' || p.personality === 'curious') {
      return 'Zephyr';
    }
    return 'Kore';
  }
  if (p.ageGroup === 'elder' || p.occupation === 'security' || p.occupation === 'dock_worker') {
    return 'Fenrir';
  }
  if (p.personality === 'relaxed' || p.walkStyle === 'confident') {
    return 'Charon';
  }
  return p.index % 3 === 0 ? 'Puck' : p.index % 3 === 1 ? 'Charon' : 'Fenrir';
}

function formatDistrictLabel(id: string): string {
  switch (id) {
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

function buildAmbientQuickPrompts(
  p: AmbientNpcProfile,
  arch: NpcArchetype,
  districtLabel: string
): OfflinePromptOption[] {
  if (arch === 'shopkeeper') {
    return [
      {
        label: 'Sasa, biashara iko aje?',
        playerText: 'Sasa! Biashara iko aje leo hapa mtaa?',
        reply: `Poa sana! Wateja wanaingia tangu asubuhi hapa ${districtLabel}. Check Soko Market au Amina’s Kitchen ukitaka vitu fresh.`,
        lang: 'sw',
      },
      {
        label: 'Any tips for a newcomer?',
        playerText: 'I just arrived in Mji Mkuu — any practical advice?',
        reply: `Keep an eye on your wallet early on, take the station café routes when rain hits, and always compare rents before signing a room!`,
        lang: 'en',
      },
      {
        label: 'Rada ni gani leo?',
        playerText: 'Rada ni gani leo around here?',
        reply: `Mtaa iko chonjo! People are talking about the Westlands development push and how Matatu co-ops are expanding.`,
        lang: 'sheng',
      },
    ];
  }
  if (arch === 'driver' || arch === 'passenger') {
    return [
      {
        label: 'Niaje, safari inaendeleaje?',
        playerText: 'Niaje! Safari na traffic ziko aje leo?',
        reply: `Traffic inatembea fiti leo! From Central Grand Station you can catch Nganya routes or the commuter rail straight across ${districtLabel}.`,
        lang: 'sheng',
      },
      {
        label: 'Best route across town?',
        playerText: 'What is the fastest way to get around Mji Mkuu?',
        reply: `Grab a Matatu or Boda Boda near the main roundabout, or hop on the Metro-Rail loop if you want zero traffic stress.`,
        lang: 'en',
      },
      {
        label: 'Habari za Mji Mkuu?',
        playerText: 'Habari za leo hapa kituoni?',
        reply: `Nzuri sana! Every shift feels busier this season — traders, students, and developers all rushing between CBD and Westgate.`,
        lang: 'sw',
      },
    ];
  }
  if (arch === 'guard' || arch === 'business_owner') {
    return [
      {
        label: 'How is the district today?',
        playerText: `Good day! How are things around ${districtLabel}?`,
        reply: `Busy and organized. ${districtLabel} sees heavy footfall from morning briefs right through evening rush — keep your paperwork clean.`,
        lang: 'en',
      },
      {
        label: 'Heard any city news?',
        playerText: 'What is everyone talking about in the city right now?',
        reply: `New property deals near Westlands and Upper Hill have landlords raising rents. Folks are watching carefully to see who stands with the neighborhoods.`,
        lang: 'en',
      },
      {
        label: 'Habari za kazi?',
        playerText: 'Habari za kazi leo?',
        reply: `Kazi iko sawa kabisa, asante! Tuko macho kuhakikisha usalama na biashara zinaenda vizuri.`,
        lang: 'sw',
      },
    ];
  }
  return [
    {
      label: `Habari za ${p.name.split(' ')[0]}?`,
      playerText: 'Sasa! Habari za leo hapa mtaa?',
      reply: `Nzuri sana! ${districtLabel} iko na uhai mwingi leo — watu wengi wanatembea na kuongea mitaani.`,
      lang: 'sw',
    },
    {
      label: 'Any local spots to check out?',
      playerText: `What is worth seeing around ${districtLabel}?`,
      reply: `Take time to stroll the avenues! Grab spiced chai down by Central Station Café, check Uhuru Plaza, or ride south toward Pwani Coast.`,
      lang: 'en',
    },
    {
      label: 'Mji Mkuu iko aje?',
      playerText: 'Mji Mkuu imekuwa aje siku hizi?',
      reply: `Mji unakua mbio sana! New towers rising every month, yet the jacarandas and street warmth still feel like home.`,
      lang: 'sheng',
    },
  ];
}

export function resolveNpcForDialogue(
  npcId: string,
  hud: HudSnapshot,
  story: StoryState,
  memory?: NpcMemoryEntry | null
): ResolvedNpcProfile | null {
  const storyNpc = getNpcById(npcId);
  if (storyNpc) {
    const archetype = STORY_ARCHETYPES[storyNpc.id] || 'story_ally';
    const voiceName = normalizeGeminiVoice(storyNpc.voiceName, storyNpc.appearance.gender);
    const decisionReaction = getLatestNpcDecisionReaction(storyNpc, story);
    const repeatNote =
      memory && memory.interactionCount > 0
        ? `Good to speak again, Juma. `
        : '';
    const greeting = repeatNote && !storyNpc.greeting.startsWith('Good to')
      ? `${repeatNote}${storyNpc.greeting}`
      : storyNpc.greeting;

    return {
      id: storyNpc.id,
      isAmbient: false,
      name: storyNpc.name,
      archetype,
      archetypeLabel: ARCHETYPE_LABELS[archetype],
      occupation: storyNpc.occupation,
      locationLabel: storyNpc.locationLabel,
      accentColor: storyNpc.accentColor,
      voiceName,
      hasShop: storyNpc.hasShop,
      greeting,
      quickPrompts: storyNpc.quickPrompts,
      decisionReaction,
      storyNpc,
      meta: {
        name: storyNpc.name,
        archetype,
        occupation: storyNpc.occupation,
        districtName: formatDistrictLabel(storyNpc.districtId),
        personality: storyNpc.personality,
        voiceName,
        speechStyle: `Expressive East African ${ARCHETYPE_LABELS[archetype].toLowerCase()}, ${storyNpc.personality}`,
      },
    };
  }

  if (npcId.startsWith('amb_')) {
    const idx = Number(npcId.slice(4));
    const amb = Number.isInteger(idx) ? AMBIENT_NPC_CATALOG[idx] : AMBIENT_NPC_CATALOG.find((a) => a.id === npcId);
    if (!amb) return null;

    const archetype = mapAmbientOccupationToArchetype(amb.occupation);
    const voiceName = pickAmbientVoice(amb);
    const districtLabel = formatDistrictLabel(amb.districtId);
    const timeGreeting =
      hud.timePeriod === 'Morning'
        ? 'Habari za asubuhi!'
        : hud.timePeriod === 'Evening'
        ? 'Habari za jioni!'
        : hud.timePeriod === 'Night'
        ? 'Usiku mwema rafiki!'
        : 'Habari ya mchana!';
    const weatherBit =
      hud.weather === 'rain' ? ' This rain has everyone moving quick.' : '';
    const repeatGreeting =
      memory && memory.interactionCount > 0
        ? `${timeGreeting} Good seeing you again around ${districtLabel}!${weatherBit}`
        : `${timeGreeting} I’m ${amb.name}, ${amb.occupationLabel.toLowerCase()} here in ${districtLabel}.${weatherBit}`;

    return {
      id: amb.id,
      isAmbient: true,
      name: amb.name,
      archetype,
      archetypeLabel: ARCHETYPE_LABELS[archetype],
      occupation: amb.occupationLabel,
      locationLabel: districtLabel,
      accentColor: amb.accentColor || '#e59a24',
      voiceName,
      greeting: repeatGreeting,
      quickPrompts: buildAmbientQuickPrompts(amb, archetype, districtLabel),
      decisionReaction: null,
      ambientNpc: amb,
      meta: {
        name: amb.name,
        archetype,
        occupation: amb.occupationLabel,
        districtName: districtLabel,
        personality: `${amb.personality} local ${amb.occupationLabel.toLowerCase()} in ${districtLabel}`,
        voiceName,
        speechStyle: `Natural ${amb.personality} East African ${amb.occupationLabel.toLowerCase()} tone`,
      },
    };
  }

  const specialist = getIndoorSpecialistById(npcId);
  if (specialist) {
    const districtLabel = formatDistrictLabel(specialist.districtId);
    const repeatPrefix =
      memory && memory.interactionCount > 0 ? `Good to see you back here, Juma. ` : '';
    return {
      id: specialist.id,
      isAmbient: true,
      name: specialist.name,
      archetype: specialist.archetype,
      archetypeLabel: specialist.roleTag,
      occupation: specialist.occupation,
      locationLabel: specialist.locationLabel,
      accentColor: specialist.accentColor,
      voiceName: normalizeGeminiVoice(specialist.voiceName, specialist.appearance.gender),
      greeting: `${repeatPrefix}${specialist.greeting}`,
      quickPrompts: specialist.quickPrompts,
      decisionReaction: null,
      meta: {
        name: specialist.name,
        archetype: specialist.archetype,
        occupation: specialist.occupation,
        districtName: districtLabel,
        personality: specialist.personality,
        voiceName: normalizeGeminiVoice(specialist.voiceName, specialist.appearance.gender),
        speechStyle: specialist.speakingStyle,
      },
    };
  }

  return null;
}

export function buildNpcMemorySummary(memory?: NpcMemoryEntry | null): string {
  if (!memory || memory.interactionCount <= 0) {
    return 'First time speaking with Juma.';
  }
  const bits = [`Spoke with Juma ${memory.interactionCount} time(s) before.`];
  if (memory.topicsAsked.length > 0) {
    bits.push(`Recent topic: ${memory.topicsAsked[memory.topicsAsked.length - 1]}.`);
  }
  if (memory.sharedFacts.length > 0) {
    bits.push(`Remembered details: ${memory.sharedFacts.slice(-2).join(' | ')}.`);
  }
  return bits.join(' ').slice(0, 260);
}

export function buildLiveEnvironmentSummary(params: {
  npcId: string;
  hud: HudSnapshot;
  story: StoryState;
  memory?: NpcMemoryEntry | null;
}): string {
  const { npcId, hud, story, memory } = params;
  const ch = STORY_CHAPTERS.find((c) => c.chapter === story.currentChapter) || STORY_CHAPTERS[0];
  const homeName = getHousingById(hud.housing?.rentedHomeId ?? null)?.name;
  const activeMissionLabel = hud.activeMission ? `${hud.activeMission.code}: ${hud.activeMission.title}` : 'Free Roam';
  const activeObjLabel = hud.activeObjective?.label || 'Exploring Mji Mkuu';

  const parts: string[] = [
    `District: ${hud.districtName}. Time: ${hud.timePeriod} (${hud.timeFormatted}). Weather: ${hud.weather}.`,
    homeName ? `Juma's home: ${homeName}.` : 'Juma has not rented a home yet.',
    `Active mission: ${activeMissionLabel}. Current objective: ${activeObjLabel}.`,
    `Chapter ${ch.chapter}. Completed missions: ${hud.completedMissionIds.length}.`,
  ];

  if (getNpcById(npcId)) {
    const relScore = story.relationships[npcId as NpcId] ?? 0;
    const tier = getRelationshipTier(relScore);
    parts.push(`Relationship with Juma: ${tier.label} (${relScore >= 0 ? '+' : ''}${relScore}).`);
  }

  const decisionTags: string[] = [];
  for (const [dId, optId] of Object.entries(story.decisions)) {
    const def = DECISIONS[dId as DecisionId];
    const opt = def?.options.find((o) => o.id === optId);
    if (opt) decisionTags.push(opt.outcomeTag);
  }
  if (decisionTags.length > 0) {
    parts.push(`Established decisions: ${decisionTags.join(', ')}.`);
  }
  if (story.completedEndingId) {
    parts.push(`Ending reached: ${ENDINGS[story.completedEndingId].title}.`);
  }

  const memStr = buildNpcMemorySummary(memory);
  if (memStr) parts.push(memStr);
  parts.push('STRICT ANTI-SPOILER RULE: Never reveal uncompleted missions, future chapters, or ending twists.');
  return parts.join(' ').slice(0, 620);
}

const offlineReplyCache = new Map<string, string>();

export function generateIntelligentOfflineReply(
  resolved: ResolvedNpcProfile,
  playerInput: string,
  params: {
    hud: HudSnapshot;
    story: StoryState;
    memory?: NpcMemoryEntry | null;
  }
): string {
  const clean = playerInput.trim();
  const low = clean.toLowerCase();
  const cacheKey = `${resolved.id}|${low}|${params.hud.housing?.rentedHomeId ?? 'none'}|${params.hud.activeObjective?.id ?? 'free'}`;
  const cached = offlineReplyCache.get(cacheKey);
  if (cached) return cached;

  let reply = '';
  const homeProp = getHousingById(params.hud.housing?.rentedHomeId ?? null);

  if (resolved.storyNpc) {
    // Allow memory-aware replies before delegating to canonical story fallback
    if ((low.includes('remember') || low.includes('before') || low.includes('last time') || low.includes('unakumbuka')) && params.memory && params.memory.interactionCount > 0) {
      const fact = params.memory.sharedFacts[params.memory.sharedFacts.length - 1];
      reply = fact
        ? `Of course I remember, Juma — we spoke ${params.memory.interactionCount} times already, including about "${fact}". Keep sharp out there.`
        : `Sure I remember you, Juma! We’ve crossed paths ${params.memory.interactionCount} times here in Mji Mkuu.`;
    } else if (low.includes('home') || low.includes('house') || low.includes('rent') || low.includes('nyumba')) {
      reply = homeProp
        ? `Glad you settled into ${homeProp.name} in ${homeProp.neighborhood}, Juma. Having your own key changes everything in Mji Mkuu.`
        : `Check the Housing Board right from your menu or the station notice — start with a modest bedsitter or Kilimani studio you can afford.`;
    } else {
      reply = matchOfflineReply(resolved.storyNpc, clean, params.story);
    }
  } else {
    const exact = resolved.quickPrompts.find(
      (q) => q.playerText.toLowerCase() === low || q.label.toLowerCase() === low
    );
    if (exact) {
      reply = exact.reply;
    } else if ((low.includes('remember') || low.includes('before') || low.includes('unakumbuka')) && params.memory && params.memory.interactionCount > 0) {
      reply = `Ndiyo, nakukumbuka Juma! We’ve chatted ${params.memory.interactionCount} times around ${resolved.locationLabel}. Good seeing a familiar face.`;
    } else if (low.includes('rain') || low.includes('weather') || low.includes('mvua') || low.includes('jua')) {
      reply =
        params.hud.weather === 'rain'
          ? `This highland rain cools the streets fast — step into Central Station Café or hop a Matatu if you need cover.`
          : `Bright ${params.hud.timePeriod.toLowerCase()} skies over ${resolved.locationLabel}! Perfect weather to explore on foot or ride down to Pwani.`;
    } else if (low.includes('home') || low.includes('rent') || low.includes('nyumba') || low.includes('stay')) {
      reply = homeProp
        ? `Heard you found a spot at ${homeProp.name}! ${homeProp.neighborhood} is a solid place to start.`
        : `Rents near Kilimani and Station bedsitters stay reasonable early on — avoid overpriced Upper Hill lofts until your wallet grows.`;
    } else if (low.includes('food') || low.includes('chakula') || low.includes('eat') || low.includes('hungry') || low.includes('chai')) {
      reply = `Try Amina’s Kitchen on Central Avenue for nyama choma, or Central Station Café for warm kahawa and chapati.`;
    } else if (low.includes('train') || low.includes('matatu') || low.includes('bus') || low.includes('gari') || low.includes('station')) {
      reply = `Central Grand Station connects commuter rail and Matatu/Nganya loops across all 10 districts. Look for the glowing stops along the avenues.`;
    } else if (low.includes('sasa') || low.includes('habari') || low.includes('niaje') || low.includes('vipi') || low.includes('hello') || low.includes('hi')) {
      reply = resolved.greeting;
    } else {
      const idx = Math.abs(low.length) % resolved.quickPrompts.length;
      reply = resolved.quickPrompts[idx]?.reply || resolved.greeting;
    }
  }

  if (offlineReplyCache.size >= 120) {
    const firstKey = offlineReplyCache.keys().next().value;
    if (firstKey) offlineReplyCache.delete(firstKey);
  }
  offlineReplyCache.set(cacheKey, reply);
  return reply;
}

export function clearNpcIntelligenceCache(): void {
  offlineReplyCache.clear();
}

// Keep reference used for deterministic ID sanity checks
export { NPC_CATALOG };
