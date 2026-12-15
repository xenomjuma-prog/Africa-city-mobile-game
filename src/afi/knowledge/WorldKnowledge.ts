import { HOUSING_CATALOG, getHousingById } from '../../game/economy/HousingCatalog';
import type { DistrictId } from '../../game/types';
import type { AFIContextSnapshot, AFILanguage } from '../types/AFITypes';

export interface DistrictGuide {
  id: DistrictId;
  name: string;
  directionFromCbd: string;
  highlights: string[];
  summary: Record<AFILanguage, string>;
}

export const WORLD_DISTRICTS: Record<DistrictId, DistrictGuide> = {
  cbd: {
    id: 'cbd',
    name: 'Central Business District',
    directionFromCbd: 'Center of Mji Mkuu around Uhuru Plaza',
    highlights: [
      'Mji Mkuu Tower & Uhuru Plaza',
      'Central Grand Station & Station Café',
      'Brian’s Duka & Amina’s Kitchen',
      'Soko Market Row',
    ],
    summary: {
      en: 'CBD is the beating heart of Mji Mkuu — Uhuru Plaza, Brian’s Duka, Amina’s Kitchen, and Central Grand Station all sit along Central Avenue.',
      sw: 'CBD ndio moyo wa Mji Mkuu — Uhuru Plaza, Duka la Brian, Mgahawa wa Amina, na Central Grand Station zote ziko hapa.',
      sheng: 'CBD ndio center ya mji — Uhuru Plaza, kwa Brian, kwa Amina, na Central Station zote ziko hapa karibu.',
    },
  },
  residential: {
    id: 'residential',
    name: 'Kilimani Residential',
    directionFromCbd: 'South of CBD along Jacaranda Boulevard',
    highlights: ['Kariokor Quiet Bedsitter', 'Kilimani Courtyard Studio', 'Kilimani Terrace Apartments'],
    summary: {
      en: 'Kilimani sits right south of Central Station, lined with purple jacarandas and apartments ranging from starter bedsitters to terrace flats.',
      sw: 'Kilimani iko kusini mwa Central Station, ina miti ya jakaranda na nyumba za kupanga kuanzia bedsitter hadi vyumba vikubwa.',
      sheng: 'Kilimani iko south ya station — ni mtaa tulivu yenye makeja poa za kuanza life.',
    },
  },
  commercial: {
    id: 'commercial',
    name: 'Westgate Commercial',
    directionFromCbd: 'West along the main boulevard',
    highlights: ['Westgate Galleria', 'Kibo Holdings Tower', 'Civic Annex'],
    summary: {
      en: 'Head straight west from Uhuru Plaza to reach Westgate Galleria and Kibo Holdings Tower.',
      sw: 'Nenda moja kwa moja magharibi kutoka Uhuru Plaza kufika Westgate Galleria na Kibo Tower.',
      sheng: 'Shika road ya west kutoka Uhuru Plaza ufike Westgate Galleria na Kibo Tower.',
    },
  },
  industrial: {
    id: 'industrial',
    name: 'Enterprise Industrial',
    directionFromCbd: 'East past the rail siding',
    highlights: ['Enterprise Freight Co-op', 'Enterprise Auto Garage', 'Warehouse Seven'],
    summary: {
      en: 'Follow the East Highway past Central Station to reach Enterprise Freight Co-op, workshops, and the repair garage.',
      sw: 'Fuata barabara ya mashariki kufika Enterprise Freight Co-op na gereji ya magari.',
      sheng: 'Shika East Highway ufike Enterprise Depot na garage ya kutengeneza gari.',
    },
  },
  suburban: {
    id: 'suburban',
    name: 'Karen-Ridge Suburbs',
    directionFromCbd: 'Northwest highlands past Westgate',
    highlights: ['Jacaranda Ridge Press', 'Quiet highland residences'],
    summary: {
      en: 'Karen-Ridge lies in the leafy northwestern highlands beyond Westgate.',
      sw: 'Karen-Ridge iko nyanda za juu kaskazini-magharibi baada ya Westgate.',
      sheng: 'Karen-Ridge iko huko juu northwest baada ya kupita Westgate.',
    },
  },
  coastal: {
    id: 'coastal',
    name: 'Pwani Coastal Strip',
    directionFromCbd: 'Far south past Kilimani',
    highlights: ['Spice Café', 'Old Dhow Pier', 'Coral Lantern Shrine', 'Pwani Hotel'],
    summary: {
      en: 'Drive south past Kilimani down the coastal avenue to feel the Indian Ocean breeze at Old Dhow Pier and Spice Café.',
      sw: 'Enda kusini kupita Kilimani kufika pwani, Spice Café, na gati la majahazi.',
      sheng: 'Teremka south upite Kilimani ufike Pwani kula upepo wa bahari.',
    },
  },
  westlands: {
    id: 'westlands',
    name: 'Westlands District',
    directionFromCbd: 'Northwest commercial growth hub',
    highlights: ['Acacia Roundabout', 'Westlands Boardroom Towers'],
    summary: {
      en: 'Westlands is northwest of CBD around Acacia Roundabout — rapidly filling with corporate towers and media studios.',
      sw: 'Westlands iko kaskazini-magharibi mwa mji karibu na Acacia Roundabout.',
      sheng: 'Westlands iko northwest kwa Acacia Roundabout — towers mpya zinapanda kila siku.',
    },
  },
  upper_hill: {
    id: 'upper_hill',
    name: 'Upper Hill Financial District',
    directionFromCbd: 'Southwest ridge overlooking Mji Mkuu',
    highlights: ['Prism Diagrid Plaza', 'Acacia Executive Loft', 'Banking towers'],
    summary: {
      en: 'Upper Hill rises southwest of the center, crowned by Prism Diagrid Plaza and banking monoliths.',
      sw: 'Upper Hill iko kusini-magharibi, maarufu kwa majengo marefu ya kifedha.',
      sheng: 'Upper Hill iko southwest — ndio mtaa ya mabank na ma-tycoon.',
    },
  },
  eastlands: {
    id: 'eastlands',
    name: 'Eastlands Quarter',
    directionFromCbd: 'Far east transit corridors',
    highlights: ['Busy Matatu stages', 'Vibrant street markets'],
    summary: {
      en: 'Eastlands stretches east with dense matatu terminals, music stages, and neighborhood traders.',
      sw: 'Eastlands iko mashariki na ina vituo vingi vya matatu na masoko hai.',
      sheng: 'Eastlands ndio home ya ma-Nganya kali na vibes za mtaa.',
    },
  },
  university_north: {
    id: 'university_north',
    name: 'University North',
    directionFromCbd: 'Due north from Uhuru Plaza',
    highlights: ['Mji Mkuu Campus', 'National Heritage Museum'],
    summary: {
      en: 'Head north from Uhuru Plaza toward the University campus and museum grounds.',
      sw: 'Elekea kaskazini kutoka Uhuru Plaza kufika chuo kikuu na makumbusho.',
      sheng: 'Pitia north kutoka Uhuru Plaza ufike campus na museum.',
    },
  },
};

export function getDirectionHint(topicQuery: string, context: AFIContextSnapshot, lang: AFILanguage): string {
  const low = topicQuery.toLowerCase();
  if (low.includes('home') || low.includes('house') || low.includes('bedsitter') || low.includes('studio') || low.includes('nyumba') || low.includes('keja')) {
    const rented = getHousingById(context.rentedHomeId);
    if (rented) {
      return lang === 'sw'
        ? `Nyumba yako (${rented.name}) iko ${rented.neighborhood}, kusini mwa Central Grand Station.`
        : lang === 'sheng'
        ? `Keja yako (${rented.name}) iko hapo ${rented.neighborhood}, south ya Central Station.`
        : `Your residence (${rented.name}) is in ${rented.neighborhood}, just south of Central Grand Station.`;
    }
    const starter = HOUSING_CATALOG[0];
    return lang === 'sw'
      ? `Nyumba za kuanzia kama ${starter.name} (KSh ${starter.monthlyRentKsh.toLocaleString()}) ziko Kilimani, kusini mwa Central Grand Station.`
      : `Starter housing like ${starter.name} (KSh ${starter.monthlyRentKsh.toLocaleString()}) is just south of Central Station in Kilimani.`;
  }
  if (low.includes('westgate') || low.includes('nadia') || low.includes('kibo')) {
    return WORLD_DISTRICTS.commercial.summary[lang];
  }
  if (low.includes('upper hill') || low.includes('victor') || low.includes('prism')) {
    return WORLD_DISTRICTS.upper_hill.summary[lang];
  }
  if (low.includes('westlands') || low.includes('acacia')) {
    return WORLD_DISTRICTS.westlands.summary[lang];
  }
  if (low.includes('pwani') || low.includes('coast') || low.includes('beach') || low.includes('omar')) {
    return WORLD_DISTRICTS.coastal.summary[lang];
  }
  if (low.includes('enterprise') || low.includes('zuri') || low.includes('garage') || low.includes('repair')) {
    return WORLD_DISTRICTS.industrial.summary[lang];
  }
  if (low.includes('university') || low.includes('campus') || low.includes('museum')) {
    return WORLD_DISTRICTS.university_north.summary[lang];
  }
  if (low.includes('station') || low.includes('cafe') || low.includes('café') || low.includes('malik') || low.includes('train') || low.includes('matatu')) {
    return lang === 'sw'
      ? 'Central Grand Station na Station Café ziko kusini-mashariki mwa Central Avenue — huko utapata reli ya jiji na magari ya Matatu.'
      : lang === 'sheng'
      ? 'Central Grand Station na Station Café ziko hapo southeast ya Central Avenue — reli na ma-Nganya zinaanzia hapo.'
      : 'Central Grand Station and the Station Café sit southeast off Central Avenue, linking Metro-Rail trains and Matatu routes across town.';
  }
  if (low.includes('amina') || low.includes('food') || low.includes('chakula') || low.includes('pilau')) {
    return lang === 'sw'
      ? 'Mgahawa wa Amina uko upande wa mashariki wa Central Avenue; Brian’s Duka iko mkabala upande wa magharibi.'
      : 'Amina’s Kitchen is right on the east side of Central Avenue, directly across from Brian’s Duka.';
  }
  return WORLD_DISTRICTS[context.districtId]?.summary[lang] || WORLD_DISTRICTS.cbd.summary[lang];
}
