import { getHousingById } from '../../game/economy/HousingCatalog';
import type { AFIContextSnapshot, AFILanguage } from '../types/AFITypes';

export interface MissionHintEntry {
  missionId: string;
  title: string;
  hintsByObjective: Record<string, Record<AFILanguage, string>>;
  generalHint: Record<AFILanguage, string>;
}

const CHRON_MISSION_HINTS: MissionHintEntry[] = [
  {
    missionId: 'chron_s1_01',
    title: 'Return to Mji Mkuu',
    generalHint: {
      en: 'Settle into an affordable place in Kilimani first, then meet Malik inside Central Grand Station Café.',
      sw: 'Pata chumba kinacholingana na bajeti yako Kilimani kwanza, kisha mkutane Malik ndani ya Station Café.',
      sheng: 'Shika keja affordable pale Kilimani first, alafu uingie Central Station Café uongee na Malik.',
    },
    hintsByObjective: {
      chron_01_rent_home: {
        en: 'Open the Housing Board to compare the Kariokor Bedsitter (KSh 1,200) and Kilimani Studio (KSh 2,100) within your starting KSh 2,500 budget.',
        sw: 'Fungua Bodi ya Nyumba ulinganishe chumba cha Kariokor (KSh 1,200) na Studio ya Kilimani (KSh 2,100) kwa akiba yako ya KSh 2,500.',
        sheng: 'Fungua Housing Board uangalie Bedsitter ya KSh 1,200 ama Studio ya KSh 2,100 zinazoingia kwa KSh 2,500 yako.',
      },
      chron_01_visit_home: {
        en: 'Head south to your rented apartment in Kilimani and step through the doorway to settle in.',
        sw: 'Elekea kusini hadi nyumba yako mpya Kilimani uingie ndani kujipanga.',
        sheng: 'Shuka Kilimani uingie ndani ya keja yako mpya uchecki vile iko.',
      },
      chron_01_meet_malik: {
        en: 'Follow the golden beacon to Central Grand Station and speak with Malik at his dispatch post.',
        sw: 'Fuata alama ya dhahabu hadi Central Grand Station ukutane na Malik.',
        sheng: 'Fuata beacon hadi Central Grand Station uongee na Malik.',
      },
      chron_01_station_cafe: {
        en: 'Step inside Central Station Café beside the concourse and join Malik at his corner booth.',
        sw: 'Ingia ndani ya Central Station Café ukae mezani na Malik.',
        sheng: 'Ingia Central Station Café uketi na Malik mpige stori.',
      },
    },
  },
  {
    missionId: 'chron_s1_02',
    title: 'The Matatu Line',
    generalHint: {
      en: 'Head west to Westgate Galleria to meet strategist Nadia and inspect Kibo Tower’s commercial zoning desk.',
      sw: 'Nenda magharibi hadi Westgate Galleria ukutane na Nadia kuhusu vibali vya biashara.',
      sheng: 'Enda Westgate Galleria ukutane na Nadia muangalie mambo ya permits na matatu routes.',
    },
    hintsByObjective: {
      chron_02_meet_nadia: {
        en: 'Look for Nadia outside Westgate Galleria on the western avenue.',
        sw: 'Mtafute Nadia nje ya Westgate Galleria upande wa magharibi.',
        sheng: 'Pata Nadia hapo nje ya Westgate Galleria.',
      },
      chron_02_review_permits: {
        en: 'Inspect the commercial zoning posting board outside Kibo Holdings near Westgate.',
        sw: 'Kagua ubao wa mipango ya biashara nje ya Kibo Holdings.',
        sheng: 'Checki ile posting board nje ya Kibo Tower hapo Westgate.',
      },
    },
  },
  {
    missionId: 'chron_s1_03',
    title: 'Westlands Boardroom',
    generalHint: {
      en: 'Check in with Amina and trace the disputed Westlands deeds around Acacia Avenue.',
      sw: 'Ongea na Amina mfuatilie hati za Westlands zinazobishaniwa.',
      sheng: 'Ongea na Amina mchecki hizo deeds za Westlands.',
    },
    hintsByObjective: {},
  },
  {
    missionId: 'chron_s1_04',
    title: 'The Developer’s Proposal',
    generalHint: {
      en: 'Weigh Victor Mbele’s Upper Hill tower proposal carefully against Malik and Nadia’s independent transit plan.',
      sw: 'Pima ofa ya Victor Mbele kule Upper Hill ukilinganisha na mpango wa Malik na Nadia.',
      sheng: 'Pima deal ya Victor Mbele vs plan ya Malik na Nadia kabla uamue.',
    },
    hintsByObjective: {},
  },
  {
    missionId: 'chron_s1_05',
    title: 'Night Over Mji Mkuu',
    generalHint: {
      en: 'Close out Season 1 by rallying with your chosen allies beneath Mji Mkuu Tower at Uhuru Plaza.',
      sw: 'Kamilisha Msimu wa Kwanza kwa kukutana na washirika wako Uhuru Plaza chini ya Mnara wa Mji Mkuu.',
      sheng: 'Malizia Season 1 pale Uhuru Plaza chini ya Mji Mkuu Tower.',
    },
    hintsByObjective: {},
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

  const entry = CHRON_MISSION_HINTS.find((m) => m.missionId === activeId);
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
