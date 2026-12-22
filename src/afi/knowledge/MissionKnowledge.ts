import { getHousingById } from '../../game/economy/HousingCatalog';
import {
  ACTIVE_CAMPAIGN_SHORT_TITLE,
  ACTIVE_ENTRY_MISSION_ID,
} from '../../game/story/StoryCatalog';
import type { AFIContextSnapshot, AFILanguage } from '../types/AFITypes';

export interface MissionHintEntry {
  missionId: string;
  title: string;
  hintsByObjective: Record<string, Record<AFILanguage, string>>;
  generalHint: Record<AFILanguage, string>;
}

const ECHOES_MISSION_HINTS: MissionHintEntry[] = [
  {
    missionId: ACTIVE_ENTRY_MISSION_ID,
    title: 'Begin the Investigation',
    generalHint: {
      en: `Explore Mji Mkuu freely while ${ACTIVE_CAMPAIGN_SHORT_TITLE} awaits the full canonical story bible chapters.`,
      sw: `Tembelea wilaya zote za Mji Mkuu kwa uhuru wakati sura kamili za ${ACTIVE_CAMPAIGN_SHORT_TITLE} zikisubiriwa.`,
      sheng: `Tembea Mji Mkuu kwa free-roam wakati story bible kamili ya ${ACTIVE_CAMPAIGN_SHORT_TITLE} inasubiriwa.`,
    },
    hintsByObjective: {
      echoes_01_orient: {
        en: 'Central Grand Station, all 10 districts, housing, vehicles, Metro-Rail, and flights are open for exploration.',
        sw: 'Central Grand Station, wilaya zote 10, nyumba, magari, reli na ndege zote ziko wazi.',
        sheng: 'Station, districts zote 10, keja, magari, train na ndege zote ziko open.',
      },
    },
  },
];

export function getMissionHintForContext(
  context: AFIContextSnapshot,
  language: AFILanguage
): string {
  const activeId = context.missionId;
  if (!activeId) {
    return language === 'sw'
      ? 'Jiji lote la Mji Mkuu liko wazi — tembelea wilaya mbalimbali au ongea na wenyeji kupata kazi.'
      : language === 'sheng'
      ? 'Mtaa yote iko open — tembea districts zote ama uongee na wenyeji upate ma-gigs.'
      : 'Mji Mkuu is open for exploration — check your Mission List anytime or chat with locals across all ten districts.';
  }

  const entry = ECHOES_MISSION_HINTS.find((m) => m.missionId === activeId);
  if (entry) {
    const objId = context.objectiveId || '';
    if (objId && entry.hintsByObjective[objId]) {
      return entry.hintsByObjective[objId][language];
    }
    return entry.generalHint[language];
  }

  const rented = getHousingById(context.rentedHomeId);
  const objText = context.objectiveLabel || context.missionTitle || 'Explore Mji Mkuu';
  if (language === 'sw') {
    return `Kazi ya sasa (${context.missionTitle || activeId}): ${objText}.${rented ? ` Ukimaliza unaweza kupumzika ${rented.name}.` : ''}`;
  }
  if (language === 'sheng') {
    return `Mission ya saa hii (${context.missionTitle || activeId}): ${objText}.`;
  }
  return `Right now your focus (${context.missionTitle || activeId}) is: ${objText}.`;
}
