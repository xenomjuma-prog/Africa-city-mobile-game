import type { DistrictId, TimePeriod } from '../types';

export type PublicHubCategory =
  | 'cbd_streets'
  | 'shopping_mall'
  | 'bus_terminal'
  | 'railway_station'
  | 'airport'
  | 'university'
  | 'stadium'
  | 'market'
  | 'beach'
  | 'restaurants'
  | 'parks'
  | 'government_business';

export type AmbientAgeGroup = 'youth' | 'adult' | 'middle' | 'elder';
export type AmbientBodyType = 'slim' | 'average' | 'athletic' | 'broad';
export type AmbientHairStyle = 'fade' | 'short_crop' | 'locs' | 'afro' | 'bun' | 'headwrap' | 'cap';
export type AmbientFaceHair = 'none' | 'mustache' | 'beard';
export type AmbientPersonality =
  | 'friendly'
  | 'hurried'
  | 'relaxed'
  | 'curious'
  | 'reserved'
  | 'energetic';
export type AmbientWalkStyle = 'brisk' | 'casual' | 'confident' | 'stroll' | 'elderly';
export type AmbientIdleStyle =
  | 'breathing'
  | 'phone_check'
  | 'look_around'
  | 'arms_relaxed'
  | 'talking'
  | 'vendor_call';
export type AmbientPropType =
  | 'none'
  | 'briefcase'
  | 'shopping_bag'
  | 'backpack'
  | 'suitcase'
  | 'tray'
  | 'basket';

export type AmbientOccupation =
  | 'office_worker'
  | 'shopper'
  | 'street_vendor'
  | 'commuter'
  | 'transport_worker'
  | 'rail_passenger'
  | 'traveller'
  | 'airport_staff'
  | 'student'
  | 'lecturer'
  | 'spectator'
  | 'trader'
  | 'beach_visitor'
  | 'tourist'
  | 'waiter'
  | 'chef_staff'
  | 'park_walker'
  | 'security'
  | 'civil_servant'
  | 'dock_worker'
  | 'retiree'
  | 'family_parent';

export interface AmbientScheduleSlot {
  /** 0..1 likelihood that this NPC is out in public during this time period */
  activeWeight: number;
  /** Primary preferred activity during this period */
  primaryActivity:
    | 'walk'
    | 'bench'
    | 'talk'
    | 'queue'
    | 'venue'
    | 'vendor'
    | 'building'
    | 'cheer';
}

export interface AmbientNpcProfile {
  id: string;
  index: number;
  name: string;
  gender: 'male' | 'female';
  ageGroup: AmbientAgeGroup;
  bodyType: AmbientBodyType;
  occupation: AmbientOccupation;
  occupationLabel: string;
  homeHub: PublicHubCategory;
  districtId: DistrictId;
  personality: AmbientPersonality;
  walkStyle: AmbientWalkStyle;
  idleStyle: AmbientIdleStyle;
  baseSpeed: number;
  heightScale: number;
  widthScale: number;
  depthScale: number;
  skinColor: string;
  hairStyle: AmbientHairStyle;
  hairColor: string;
  headwrapColor: string;
  hatColor: string;
  topColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  hasApron: boolean;
  apronColor: string;
  hasVest: boolean;
  vestColor: string;
  hasGlasses: boolean;
  faceHair: AmbientFaceHair;
  propType: AmbientPropType;
  propColor: string;
  /** Distinct visual signature key used to prevent identical neighbours */
  styleSignature: string;
  schedule: Record<TimePeriod, AmbientScheduleSlot>;
}

/** Deterministic fast PRNG (Mulberry32) so profiles are consistent across sessions */
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Excludes all 11 named story NPC names (David, Brian, Amina, Kevin, Wanjiku, Neema, Hassan, Zuri, Baraka, Grace, Omar) and Juma
const MALE_FIRST_NAMES = [
  'Kamau', 'Otieno', 'Mwangi', 'Kipchoge', 'Omondi', 'Njoroge', 'Rashid', 'Jafar',
  'Mutua', 'Kibet', 'Simiyu', 'Kariuki', 'Maina', 'Wasike', 'Ndungu', 'Said',
  'Hamisi', 'Mussa', 'Peter', 'Samuel', 'Daniel', 'Joseph', 'Dennis', 'Felix',
  'Victor', 'George', 'Benson', 'Charles', 'Stephen', 'Francis', 'Eliud', 'Abdi',
  'Yusuf', 'Ismail', 'Salim', 'Farid', 'Erick', 'Vincent', 'Martin', 'Collins',
];

const FEMALE_FIRST_NAMES = [
  'Wambui', 'Achieng', 'Njeri', 'Chebet', 'Faith', 'Muthoni', 'Halima', 'Salma',
  'Makena', 'Nyambura', 'Zawadi', 'Fatuma', 'Nekesa', 'Cherono', 'Akinyi', 'Mwikali',
  'Rehema', 'Pendo', 'Tatu', 'Adhiambo', 'Mercy', 'Esther', 'Beatrice', 'Lilian',
  'Sarah', 'Joyce', 'Mary', 'Sharon', 'Cynthiah', 'Miriam', 'Aisha', 'Khadija',
  'Mariam', 'Nadia', 'Risper', 'Purity', 'Doris', 'Carol', 'Brenda', 'Tabitha',
];

const SURNAMES = [
  'Kiprotich', 'Ochieng', 'Githinji', 'Waweru', 'Onyango', 'Kimani', 'Gitau', 'Ndegwa',
  'Bett', 'Rono', 'Wekesa', 'Wafula', 'Musyoka', 'Mwendwa', 'Macharia', 'Ngugi',
  'Ali', 'Mohamed', 'Swaleh', 'Juma-Ali', 'Kilonzo', 'Mutinda', 'Okoth', 'Owino',
  'Chege', 'Mugo', 'Muriuki', 'Kinyua', 'Njeru', 'Mbogo', 'Korir', 'Langat',
  'Barasa', 'Masinde', ' Shikuku', 'Mwangangi', 'Kivuva', 'Nyamai', 'Kioko', 'Mathenge',
].map((s) => s.trim());

const SKIN_TONES = [
  '#382013', '#442718', '#4f2f1d', '#5c3723', '#694029', '#754930', '#815237', '#8d5b3e',
];

const TOURIST_SKIN_TONES = [
  '#4f2f1d', '#694029', '#8d5b3e', '#b78663', '#cfa07e', '#dfc0a5', '#6b422a', '#9c6e4e',
];

const OFFICE_TOPS = ['#f1f5f9', '#e2e8f0', '#cbd5e1', '#1e293b', '#0f172a', '#1e3a5f', '#312e81', '#3b1f2b', '#14532d'];
const CASUAL_TOPS = ['#0f766e', '#d97706', '#2563eb', '#dc2626', '#7c3aed', '#0284c7', '#15803d', '#be185d', '#ea580c', '#334155', '#e11d48', '#0d9488'];
const KITENGE_TOPS = ['#b45309', '#0f766e', '#991b1b', '#0369a1', '#6d28d9', '#166534', '#c2410c', '#9d174d', '#a16207'];
const BEACH_TOPS = ['#38bdf8', '#facc15', '#fb7185', '#2dd4bf', '#f97316', '#f8fafc', '#a3e635', '#f472b6', '#e0f2fe'];
const STADIUM_JERSEYS = ['#15803d', '#eab308', '#dc2626', '#1d4ed8', '#f8fafc', '#059669', '#f59e0b'];
const DARK_PANTS = ['#0f172a', '#1e293b', '#1c1917', '#27272a', '#334155', '#1f2937'];
const LIGHT_PANTS = ['#cbb89d', '#a89a84', '#64748b', '#475569', '#d6c7ae', '#3f4a59'];
const HEADWRAP_COLORS = ['#d97706', '#0d9488', '#be123c', '#7c3aed', '#15803d', '#eab308', '#0284c7', '#ea580c'];
const SHOE_COLORS = ['#18181b', '#27272a', '#f4f1ea', '#451a03', '#78350f', '#334155', '#991b1b'];
const BAG_COLORS = ['#b45309', '#0284c7', '#dc2626', '#16a34a', '#e59a24', '#7c3aed', '#f43f5e'];

const OCCUPATION_LABELS: Record<AmbientOccupation, string> = {
  office_worker: 'Office Worker',
  shopper: 'Shopper',
  street_vendor: 'Street Vendor',
  commuter: 'Commuter',
  transport_worker: 'Transport Crew',
  rail_passenger: 'Rail Passenger',
  traveller: 'Air Traveller',
  airport_staff: 'Airport Staff',
  student: 'University Student',
  lecturer: 'Lecturer',
  spectator: 'Match Spectator',
  trader: 'Market Trader',
  beach_visitor: 'Beach Visitor',
  tourist: 'City Tourist',
  waiter: 'Waiter',
  chef_staff: 'Kitchen Staff',
  park_walker: 'Park Walker',
  security: 'Security Officer',
  civil_servant: 'Civil Servant',
  dock_worker: 'Harbor Crew',
  retiree: 'Elder Resident',
  family_parent: 'Parent',
};

interface HubQuota {
  hub: PublicHubCategory;
  districtId: DistrictId;
  count: number;
  occupations: AmbientOccupation[];
}

/**
 * Total = 484 unique ambient NPC profiles distributed naturally across all
 * 12 public space categories and all 10 playable districts of Mji Mkuu.
 */
export const PUBLIC_HUB_QUOTAS: HubQuota[] = [
  {
    hub: 'cbd_streets',
    districtId: 'cbd',
    count: 54,
    occupations: ['office_worker', 'office_worker', 'shopper', 'street_vendor', 'commuter', 'family_parent', 'retiree'],
  },
  {
    hub: 'market',
    districtId: 'cbd',
    count: 42,
    occupations: ['trader', 'trader', 'shopper', 'shopper', 'street_vendor', 'family_parent'],
  },
  {
    hub: 'bus_terminal',
    districtId: 'cbd',
    count: 38,
    occupations: ['commuter', 'commuter', 'commuter', 'transport_worker', 'street_vendor', 'student'],
  },
  {
    hub: 'restaurants',
    districtId: 'cbd',
    count: 28,
    occupations: ['shopper', 'office_worker', 'waiter', 'chef_staff', 'family_parent', 'tourist'],
  },
  {
    hub: 'stadium',
    districtId: 'residential',
    count: 42,
    occupations: ['spectator', 'spectator', 'spectator', 'spectator', 'street_vendor', 'security', 'family_parent'],
  },
  {
    hub: 'shopping_mall',
    districtId: 'commercial',
    count: 38,
    occupations: ['shopper', 'shopper', 'family_parent', 'security', 'office_worker', 'student'],
  },
  {
    hub: 'government_business',
    districtId: 'commercial',
    count: 34,
    occupations: ['office_worker', 'office_worker', 'civil_servant', 'civil_servant', 'security', 'commuter'],
  },
  {
    hub: 'airport',
    districtId: 'commercial',
    count: 28,
    occupations: ['traveller', 'traveller', 'tourist', 'airport_staff', 'security', 'commuter'],
  },
  {
    hub: 'railway_station',
    districtId: 'industrial',
    count: 30,
    occupations: ['rail_passenger', 'rail_passenger', 'commuter', 'transport_worker', 'dock_worker', 'street_vendor'],
  },
  {
    hub: 'university',
    districtId: 'suburban',
    count: 32,
    occupations: ['student', 'student', 'student', 'lecturer', 'commuter', 'security'],
  },
  {
    hub: 'parks',
    districtId: 'suburban',
    count: 24,
    occupations: ['park_walker', 'park_walker', 'family_parent', 'retiree', 'student', 'tourist'],
  },
  {
    hub: 'beach',
    districtId: 'coastal',
    count: 30,
    occupations: ['beach_visitor', 'beach_visitor', 'tourist', 'family_parent', 'street_vendor', 'dock_worker', 'waiter'],
  },
  // Expanded Nairobi Districts (+64 profiles -> 484 total across Mji Mkuu)
  {
    hub: 'government_business',
    districtId: 'westlands',
    count: 16,
    occupations: ['office_worker', 'office_worker', 'shopper', 'street_vendor', 'commuter', 'security'],
  },
  {
    hub: 'parks',
    districtId: 'upper_hill',
    count: 8,
    occupations: ['park_walker', 'family_parent', 'tourist', 'retiree', 'street_vendor'],
  },
  {
    hub: 'government_business',
    districtId: 'upper_hill',
    count: 10,
    occupations: ['office_worker', 'civil_servant', 'security', 'commuter'],
  },
  {
    hub: 'market',
    districtId: 'eastlands',
    count: 8,
    occupations: ['trader', 'shopper', 'street_vendor', 'commuter'],
  },
  {
    hub: 'railway_station',
    districtId: 'eastlands',
    count: 8,
    occupations: ['rail_passenger', 'tourist', 'transport_worker', 'commuter'],
  },
  {
    hub: 'university',
    districtId: 'university_north',
    count: 8,
    occupations: ['student', 'student', 'lecturer', 'tourist', 'security'],
  },
  {
    hub: 'stadium',
    districtId: 'university_north',
    count: 6,
    occupations: ['spectator', 'student', 'street_vendor', 'security'],
  },
];

function buildSchedule(
  hub: PublicHubCategory,
  occ: AmbientOccupation,
  rng: () => number
): Record<TimePeriod, AmbientScheduleSlot> {
  const jitter = () => (rng() - 0.5) * 0.14;
  const clamp = (v: number) => Math.max(0.08, Math.min(1, v));

  if (occ === 'street_vendor' || occ === 'trader') {
    return {
      Morning: { activeWeight: clamp(0.88 + jitter()), primaryActivity: 'vendor' },
      Afternoon: { activeWeight: clamp(0.95 + jitter()), primaryActivity: 'vendor' },
      Evening: { activeWeight: clamp(0.76 + jitter()), primaryActivity: 'vendor' },
      Night: { activeWeight: clamp(0.22 + jitter()), primaryActivity: 'walk' },
    };
  }
  if (occ === 'security') {
    return {
      Morning: { activeWeight: 0.85, primaryActivity: 'venue' },
      Afternoon: { activeWeight: 0.85, primaryActivity: 'venue' },
      Evening: { activeWeight: 0.9, primaryActivity: 'venue' },
      Night: { activeWeight: 0.85, primaryActivity: 'venue' },
    };
  }
  if (occ === 'waiter' || occ === 'chef_staff') {
    return {
      Morning: { activeWeight: clamp(0.55 + jitter()), primaryActivity: 'venue' },
      Afternoon: { activeWeight: clamp(0.88 + jitter()), primaryActivity: 'venue' },
      Evening: { activeWeight: clamp(0.98 + jitter()), primaryActivity: 'venue' },
      Night: { activeWeight: clamp(0.74 + jitter()), primaryActivity: 'venue' },
    };
  }
  if (hub === 'stadium') {
    return {
      Morning: { activeWeight: clamp(0.32 + jitter()), primaryActivity: 'walk' },
      Afternoon: { activeWeight: clamp(0.92 + jitter()), primaryActivity: rng() < 0.55 ? 'cheer' : 'queue' },
      Evening: { activeWeight: clamp(0.96 + jitter()), primaryActivity: rng() < 0.5 ? 'cheer' : 'talk' },
      Night: { activeWeight: clamp(0.36 + jitter()), primaryActivity: 'walk' },
    };
  }
  if (hub === 'university') {
    return {
      Morning: { activeWeight: clamp(0.92 + jitter()), primaryActivity: rng() < 0.45 ? 'walk' : 'talk' },
      Afternoon: { activeWeight: clamp(0.94 + jitter()), primaryActivity: rng() < 0.4 ? 'bench' : 'talk' },
      Evening: { activeWeight: clamp(0.58 + jitter()), primaryActivity: 'walk' },
      Night: { activeWeight: clamp(0.18 + jitter()), primaryActivity: 'walk' },
    };
  }
  if (hub === 'government_business' || occ === 'office_worker' || occ === 'civil_servant') {
    return {
      Morning: { activeWeight: clamp(0.94 + jitter()), primaryActivity: rng() < 0.45 ? 'building' : 'walk' },
      Afternoon: { activeWeight: clamp(0.9 + jitter()), primaryActivity: rng() < 0.35 ? 'queue' : 'talk' },
      Evening: { activeWeight: clamp(0.62 + jitter()), primaryActivity: 'walk' },
      Night: { activeWeight: clamp(0.16 + jitter()), primaryActivity: 'walk' },
    };
  }
  if (hub === 'bus_terminal' || hub === 'railway_station') {
    return {
      Morning: { activeWeight: clamp(0.96 + jitter()), primaryActivity: rng() < 0.55 ? 'queue' : 'walk' },
      Afternoon: { activeWeight: clamp(0.76 + jitter()), primaryActivity: rng() < 0.4 ? 'bench' : 'walk' },
      Evening: { activeWeight: clamp(0.96 + jitter()), primaryActivity: rng() < 0.6 ? 'queue' : 'walk' },
      Night: { activeWeight: clamp(0.35 + jitter()), primaryActivity: 'bench' },
    };
  }
  if (hub === 'airport') {
    return {
      Morning: { activeWeight: clamp(0.86 + jitter()), primaryActivity: rng() < 0.5 ? 'queue' : 'walk' },
      Afternoon: { activeWeight: clamp(0.82 + jitter()), primaryActivity: rng() < 0.35 ? 'bench' : 'building' },
      Evening: { activeWeight: clamp(0.88 + jitter()), primaryActivity: rng() < 0.45 ? 'queue' : 'talk' },
      Night: { activeWeight: clamp(0.54 + jitter()), primaryActivity: 'bench' },
    };
  }
  if (hub === 'beach') {
    return {
      Morning: { activeWeight: clamp(0.72 + jitter()), primaryActivity: 'walk' },
      Afternoon: { activeWeight: clamp(0.94 + jitter()), primaryActivity: rng() < 0.42 ? 'talk' : 'bench' },
      Evening: { activeWeight: clamp(0.88 + jitter()), primaryActivity: rng() < 0.5 ? 'bench' : 'walk' },
      Night: { activeWeight: clamp(0.28 + jitter()), primaryActivity: 'talk' },
    };
  }
  if (hub === 'restaurants') {
    return {
      Morning: { activeWeight: clamp(0.55 + jitter()), primaryActivity: 'venue' },
      Afternoon: { activeWeight: clamp(0.84 + jitter()), primaryActivity: rng() < 0.45 ? 'queue' : 'venue' },
      Evening: { activeWeight: clamp(0.95 + jitter()), primaryActivity: rng() < 0.5 ? 'talk' : 'venue' },
      Night: { activeWeight: clamp(0.68 + jitter()), primaryActivity: 'talk' },
    };
  }
  if (hub === 'parks') {
    return {
      Morning: { activeWeight: clamp(0.86 + jitter()), primaryActivity: 'walk' },
      Afternoon: { activeWeight: clamp(0.82 + jitter()), primaryActivity: rng() < 0.5 ? 'bench' : 'talk' },
      Evening: { activeWeight: clamp(0.72 + jitter()), primaryActivity: 'bench' },
      Night: { activeWeight: clamp(0.14 + jitter()), primaryActivity: 'walk' },
    };
  }
  // Shopping mall / CBD streets / market shoppers
  return {
    Morning: { activeWeight: clamp(0.82 + jitter()), primaryActivity: rng() < 0.3 ? 'queue' : 'walk' },
    Afternoon: { activeWeight: clamp(0.94 + jitter()), primaryActivity: rng() < 0.35 ? 'venue' : rng() < 0.65 ? 'talk' : 'walk' },
    Evening: { activeWeight: clamp(0.84 + jitter()), primaryActivity: rng() < 0.35 ? 'building' : 'walk' },
    Night: { activeWeight: clamp(0.32 + jitter()), primaryActivity: 'walk' },
  };
}

function generateAmbientCatalog(): AmbientNpcProfile[] {
  const rng = createRng(20260508);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const profiles: AmbientNpcProfile[] = [];
  const usedNames = new Set<string>();
  const recentHubSigs = new Map<PublicHubCategory, string[]>();

  let index = 0;

  for (const quota of PUBLIC_HUB_QUOTAS) {
    const recent = recentHubSigs.get(quota.hub) ?? [];
    recentHubSigs.set(quota.hub, recent);

    for (let i = 0; i < quota.count; i++) {
      // Split restaurant workers/diners naturally across CBD, coastal, and commercial venues
      let districtId = quota.districtId;
      if (quota.hub === 'restaurants') {
        districtId = i % 3 === 0 ? 'cbd' : i % 3 === 1 ? 'coastal' : 'commercial';
      } else if (quota.hub === 'government_business' && i % 3 === 0) {
        districtId = 'cbd'; // Harambee House in CBD North
      }

      const occupation = quota.occupations[i % quota.occupations.length];

      // Determine gender with slight realistic variation
      const gender: 'male' | 'female' =
        occupation === 'dock_worker'
          ? rng() < 0.8 ? 'male' : 'female'
          : occupation === 'transport_worker'
          ? rng() < 0.72 ? 'male' : 'female'
          : (index + (rng() < 0.25 ? 1 : 0)) % 2 === 0
          ? 'female'
          : 'male';

      // Unique full name
      let name = '';
      for (let attempt = 0; attempt < 24; attempt++) {
        const first = gender === 'female' ? pick(FEMALE_FIRST_NAMES) : pick(MALE_FIRST_NAMES);
        const last = pick(SURNAMES);
        const candidate = `${first} ${last}`;
        if (!usedNames.has(candidate)) {
          name = candidate;
          usedNames.add(candidate);
          break;
        }
      }
      if (!name) {
        const first = gender === 'female' ? pick(FEMALE_FIRST_NAMES) : pick(MALE_FIRST_NAMES);
        name = `${first} ${pick(SURNAMES)} ${index}`;
      }

      // Age group aligned with occupation
      let ageGroup: AmbientAgeGroup;
      if (occupation === 'student') ageGroup = rng() < 0.82 ? 'youth' : 'adult';
      else if (occupation === 'retiree') ageGroup = 'elder';
      else if (occupation === 'lecturer' || occupation === 'civil_servant') {
        ageGroup = pick(['adult', 'middle', 'middle', 'elder']);
      } else if (occupation === 'family_parent') {
        ageGroup = pick(['adult', 'middle']);
      } else {
        ageGroup = pick(['youth', 'adult', 'adult', 'middle', 'elder']);
      }

      const bodyType: AmbientBodyType = pick(['slim', 'average', 'average', 'athletic', 'broad']);

      // Height & build ratios
      const genderHeight = gender === 'female' ? 0.94 : 1.01;
      const ageHeight = ageGroup === 'youth' ? 0.96 : ageGroup === 'elder' ? 0.94 : 1.0;
      const heightScale = Number((genderHeight * ageHeight * (0.94 + rng() * 0.13)).toFixed(3));
      const widthScale =
        bodyType === 'slim'
          ? 0.87
          : bodyType === 'athletic'
          ? 1.04
          : bodyType === 'broad'
          ? 1.15
          : 0.98;
      const depthScale =
        bodyType === 'slim' ? 0.88 : bodyType === 'broad' ? 1.16 : 1.0;

      // Appearance generation with anti-repetition check within same hub
      let hairStyle: AmbientHairStyle = 'fade';
      let topColor = '#334155';
      let accentColor = '#e59a24';
      let pantsColor = '#1e293b';
      let headwrapColor = '#d97706';
      let hatColor = '#1e293b';
      let sig = '';

      for (let retry = 0; retry < 8; retry++) {
        if (gender === 'female') {
          hairStyle =
            occupation === 'trader' || occupation === 'street_vendor'
              ? pick(['headwrap', 'headwrap', 'bun', 'locs', 'afro'])
              : occupation === 'beach_visitor' || occupation === 'tourist'
              ? pick(['cap', 'afro', 'locs', 'bun', 'headwrap'])
              : pick(['afro', 'locs', 'bun', 'headwrap', 'short_crop']);
        } else {
          hairStyle =
            occupation === 'security' || occupation === 'transport_worker' || occupation === 'airport_staff'
              ? pick(['cap', 'fade', 'short_crop'])
              : occupation === 'beach_visitor' || occupation === 'spectator'
              ? pick(['cap', 'fade', 'locs', 'afro'])
              : pick(['fade', 'short_crop', 'locs', 'afro', 'cap']);
        }

        if (occupation === 'office_worker' || occupation === 'civil_servant' || occupation === 'lecturer') {
          topColor = pick(OFFICE_TOPS);
          accentColor = pick(['#e59a24', '#38bdf8', '#94a3b8', '#cbd5e1', '#b91c1c']);
          pantsColor = pick(DARK_PANTS);
        } else if (occupation === 'security') {
          topColor = '#1e3a5f';
          accentColor = '#facc15';
          pantsColor = '#0f172a';
        } else if (occupation === 'airport_staff') {
          topColor = pick(['#0f172a', '#1d4ed8', '#f8fafc']);
          accentColor = '#f59e0b';
          pantsColor = '#0f172a';
        } else if (occupation === 'waiter') {
          topColor = '#f8fafc';
          accentColor = '#991b1b';
          pantsColor = '#18181b';
        } else if (occupation === 'chef_staff') {
          topColor = '#f8fafc';
          accentColor = '#14532d';
          pantsColor = '#27272a';
        } else if (occupation === 'spectator') {
          topColor = pick(STADIUM_JERSEYS);
          accentColor = pick(['#facc15', '#ffffff', '#15803d', '#dc2626']);
          pantsColor = pick([...DARK_PANTS, ...LIGHT_PANTS]);
        } else if (occupation === 'beach_visitor' || occupation === 'tourist') {
          topColor = pick(BEACH_TOPS);
          accentColor = pick(['#ffffff', '#facc15', '#0284c7', '#fb7185']);
          pantsColor = pick(LIGHT_PANTS);
        } else if (occupation === 'trader' || occupation === 'street_vendor') {
          topColor = pick(KITENGE_TOPS);
          accentColor = pick(['#facc15', '#f97316', '#f4f1ea', '#2dd4bf']);
          pantsColor = pick(DARK_PANTS);
        } else if (occupation === 'transport_worker' || occupation === 'dock_worker') {
          topColor = pick(['#334155', '#475569', '#1e293b', '#0f4c5c']);
          accentColor = '#a3e635';
          pantsColor = '#1c1917';
        } else {
          topColor = pick(rng() < 0.35 ? KITENGE_TOPS : CASUAL_TOPS);
          accentColor = pick(['#facc15', '#f8fafc', '#fb923c', '#38bdf8', '#4ade80']);
          pantsColor = pick(rng() < 0.65 ? DARK_PANTS : LIGHT_PANTS);
        }

        headwrapColor = pick(HEADWRAP_COLORS);
        hatColor =
          occupation === 'security'
            ? '#0f172a'
            : occupation === 'spectator'
            ? topColor
            : pick(['#1e293b', '#991b1b', '#0f766e', '#b45309', '#f4f1ea', '#334155']);

        sig = `${gender}|${hairStyle}|${topColor}|${pantsColor}`;
        if (!recent.includes(sig)) break;
      }

      recent.push(sig);
      if (recent.length > 10) recent.shift();

      const skinColor = occupation === 'tourist' ? pick(TOURIST_SKIN_TONES) : pick(SKIN_TONES);
      const hairColor =
        ageGroup === 'elder'
          ? pick(['#6b7280', '#9ca3af', '#4b5563'])
          : ageGroup === 'middle' && rng() < 0.28
          ? '#2d2a28'
          : pick(['#120f0d', '#191411', '#211914']);

      const hasApron =
        occupation === 'waiter' ||
        occupation === 'chef_staff' ||
        (occupation === 'trader' && rng() < 0.45) ||
        (occupation === 'street_vendor' && rng() < 0.4);
      const apronColor =
        occupation === 'waiter'
          ? '#7f1d1d'
          : occupation === 'chef_staff'
          ? '#14532d'
          : pick(['#b45309', '#0f766e', '#1e40af', '#9a3412']);

      const hasVest =
        occupation === 'transport_worker' ||
        occupation === 'dock_worker' ||
        (occupation === 'airport_staff' && rng() < 0.45);
      const vestColor =
        occupation === 'dock_worker' ? '#f97316' : pick(['#a3e635', '#facc15', '#fb923c']);

      const hasGlasses =
        occupation === 'lecturer'
          ? rng() < 0.55
          : occupation === 'tourist' || occupation === 'beach_visitor'
          ? rng() < 0.45
          : occupation === 'office_worker' || occupation === 'civil_servant'
          ? rng() < 0.28
          : rng() < 0.1;

      const faceHair: AmbientFaceHair =
        gender === 'male' && ageGroup !== 'youth'
          ? rng() < 0.25
            ? 'beard'
            : rng() < 0.18
            ? 'mustache'
            : 'none'
          : 'none';

      // Handheld / carried prop appropriate to role
      let propType: AmbientPropType = 'none';
      if (occupation === 'office_worker' || occupation === 'civil_servant') {
        propType = rng() < 0.48 ? 'briefcase' : 'none';
      } else if (occupation === 'shopper') {
        propType = rng() < 0.58 ? 'shopping_bag' : 'none';
      } else if (occupation === 'student') {
        propType = rng() < 0.72 ? 'backpack' : 'none';
      } else if (occupation === 'traveller' || occupation === 'tourist') {
        propType = rng() < 0.62 ? 'suitcase' : rng() < 0.5 ? 'backpack' : 'none';
      } else if (occupation === 'rail_passenger') {
        propType = rng() < 0.45 ? 'backpack' : rng() < 0.3 ? 'suitcase' : 'none';
      } else if (occupation === 'waiter') {
        propType = 'tray';
      } else if (occupation === 'street_vendor' || occupation === 'trader') {
        propType = rng() < 0.42 ? 'basket' : 'none';
      } else if (occupation === 'commuter') {
        propType = rng() < 0.35 ? 'backpack' : 'none';
      }

      const propColor =
        propType === 'briefcase'
          ? pick(['#1c1917', '#451a03', '#27272a'])
          : propType === 'tray'
          ? '#cbd5e1'
          : propType === 'basket'
          ? '#c29b61'
          : pick(BAG_COLORS);

      const personality: AmbientPersonality =
        occupation === 'commuter' || occupation === 'traveller'
          ? pick(['hurried', 'hurried', 'reserved', 'curious'])
          : occupation === 'trader' || occupation === 'street_vendor' || occupation === 'waiter'
          ? pick(['friendly', 'friendly', 'energetic'])
          : occupation === 'spectator'
          ? pick(['energetic', 'friendly', 'curious'])
          : occupation === 'beach_visitor' || occupation === 'park_walker' || occupation === 'retiree'
          ? pick(['relaxed', 'relaxed', 'friendly'])
          : occupation === 'security'
          ? 'reserved'
          : pick(['friendly', 'hurried', 'relaxed', 'curious', 'reserved', 'energetic']);

      const walkStyle: AmbientWalkStyle =
        ageGroup === 'elder'
          ? 'elderly'
          : personality === 'hurried'
          ? 'brisk'
          : occupation === 'office_worker' || occupation === 'security' || occupation === 'lecturer'
          ? 'confident'
          : personality === 'relaxed' || quota.hub === 'beach' || quota.hub === 'parks'
          ? 'stroll'
          : 'casual';

      const baseSpeed =
        walkStyle === 'elderly'
          ? 1.02 + rng() * 0.18
          : walkStyle === 'stroll'
          ? 1.18 + rng() * 0.24
          : walkStyle === 'brisk'
          ? 1.88 + rng() * 0.34
          : walkStyle === 'confident'
          ? 1.56 + rng() * 0.26
          : 1.38 + rng() * 0.28;

      const idleStyle: AmbientIdleStyle =
        occupation === 'trader' || occupation === 'street_vendor'
          ? 'vendor_call'
          : occupation === 'student' || occupation === 'office_worker' || occupation === 'commuter'
          ? pick(['phone_check', 'look_around', 'breathing', 'talking'])
          : pick(['breathing', 'look_around', 'arms_relaxed', 'talking']);

      profiles.push({
        id: `amb_${String(index).padStart(3, '0')}`,
        index,
        name,
        gender,
        ageGroup,
        bodyType,
        occupation,
        occupationLabel: OCCUPATION_LABELS[occupation],
        homeHub: quota.hub,
        districtId,
        personality,
        walkStyle,
        idleStyle,
        baseSpeed: Number(baseSpeed.toFixed(2)),
        heightScale,
        widthScale,
        depthScale,
        skinColor,
        hairStyle,
        hairColor,
        headwrapColor,
        hatColor,
        topColor,
        accentColor,
        pantsColor,
        shoeColor: pick(SHOE_COLORS),
        hasApron,
        apronColor,
        hasVest,
        vestColor,
        hasGlasses,
        faceHair,
        propType,
        propColor,
        styleSignature: sig,
        schedule: buildSchedule(quota.hub, occupation, rng),
      });

      index++;
    }
  }

  return profiles;
}

/** 484 deterministic unique ambient NPC profiles across Mji Mkuu */
export const AMBIENT_NPC_CATALOG: readonly AmbientNpcProfile[] = generateAmbientCatalog();
