import type {
  CutsceneDef,
  DecisionDef,
  DecisionId,
  EndingDef,
  EndingId,
  NpcId,
  StoryState,
} from '../types';

export const STORY_CHAPTERS: Array<{
  chapter: number;
  title: string;
  subtitle: string;
  logline: string;
}> = [
  {
    chapter: 1,
    title: 'New Arrival',
    subtitle: 'Central District · Mji Mkuu',
    logline:
      'Juma steps off the highland coach with two thousand five hundred shillings, his late uncle’s name, and a city that never stops moving.',
  },
  {
    chapter: 2,
    title: 'Rising Tide',
    subtitle: 'Westgate, Enterprise & Karen-Ridge',
    logline:
      'A missing transit deed pulls Juma between glass-tower ambition, working-class loyalty, and his sister’s risky investigation.',
  },
  {
    chapter: 3,
    title: 'Salt & Secrets',
    subtitle: 'Enterprise Yard & Pwani Coast',
    logline:
      'Every freight manifest points south to the Indian Ocean — where an old dhow pier hides a broker who plays every side.',
  },
  {
    chapter: 4,
    title: 'The Jacaranda Ledger',
    subtitle: 'All Districts · Finale',
    logline:
      'The truth behind the old co-op shatters Juma’s faith in someone close. Before dawn, one signature will decide Mji Mkuu’s future.',
  },
];

export function createDefaultRelationships(): Record<NpcId, number> {
  return {
    david: 30,
    brian: 20,
    amina: 20,
    kevin: 15,
    wanjiku: 15,
    neema: 45,
    hassan: 0,
    zuri: 10,
    baraka: 0,
    grace: 5,
    omar: 25,
    malik: 15,
    nadia: 25,
    victor: -10,
    kito: 35,
    mama_zawadi: 20,
  };
}

export function createDefaultStoryState(): StoryState {
  return {
    currentChapter: 1,
    decisions: {},
    missionOutcomes: {},
    relationships: createDefaultRelationships(),
    visitedDistrictIds: ['cbd'],
    discoveredSecrets: [],
    seenCinematics: [],
    rewardedMissionIds: [],
    completedEndingId: null,
    unlockedEndings: [],
  };
}

export function getRelationshipTier(score: number): {
  label: string;
  color: string;
} {
  if (score >= 60) return { label: 'Devoted Ally', color: '#4ade80' };
  if (score >= 30) return { label: 'Trusted Friend', color: '#34d399' };
  if (score >= 10) return { label: 'Warm', color: '#f3b444' };
  if (score > -15) return { label: 'Neutral', color: '#cbd5e1' };
  if (score > -35) return { label: 'Strained', color: '#fb923c' };
  return { label: 'Rival', color: '#f87171' };
}

export const DECISIONS: Record<DecisionId, DecisionDef> = {
  dec_loyalty: {
    id: 'dec_loyalty',
    chapter: 2,
    missionId: 'm05_whispers_soko',
    title: 'Decision I · Loyalty',
    prompt:
      'Brian accidentally kept a forged customs receipt left in his storeroom by a Kibo courier. Inspector Grace wants anything tied to the ring-road evictions.',
    stakes: 'Who do you stand behind when the pressure lands on Duka Row?',
    speakerId: 'brian',
    options: [
      {
        id: 'protect_brian',
        label: 'Protect Brian & hide the receipt',
        summary: 'Keep Brian’s name out of the municipal file and promise to trace the courier yourself.',
        consequenceHint: 'Brian & Amina deeply loyal · Inspector Grace grows suspicious',
        accentColor: '#38bdf8',
        xpDelta: 80,
        relationshipDeltas: { brian: 28, amina: 12, grace: -18, kevin: 6 },
        outcomeTag: 'Protected Brian',
        recapText: 'You shielded Brian from the customs inquiry, earning fierce loyalty along Duka Row at the cost of Inspector Grace’s trust.',
        followupLine: {
          speaker: 'Brian',
          speakerId: 'brian',
          text: 'Asante, bro. Truly — I won’t forget this. If Kibo pushes closer to Soko, my eyes and ears are yours.',
        },
      },
      {
        id: 'tell_grace',
        label: 'Hand the receipt to Inspector Grace',
        summary: 'Deliver the paper quietly so investigators can subpoena Kibo’s shell account.',
        consequenceHint: 'Grace & Neema gain legal leverage · Brian feels betrayed',
        accentColor: '#c084fc',
        cashDelta: 600,
        xpDelta: 100,
        relationshipDeltas: { grace: 28, neema: 14, brian: -24, hassan: -10 },
        outcomeTag: 'Informed Inspector Grace',
        recapText: 'You passed the customs stub to Inspector Grace, strengthening the official case while straining your bond with Brian.',
        followupLine: {
          speaker: 'Inspector Grace',
          speakerId: 'grace',
          text: 'You did the hard thing, Juma. I will keep the duka owner out of the headlines — unless Kibo forces a hearing.',
        },
      },
      {
        id: 'refuse',
        label: 'Refuse involvement',
        summary: 'Tell Brian to settle his own storeroom mess and walk away cleanly.',
        consequenceHint: 'Avoids making powerful enemies · Leaves Brian uneasy',
        accentColor: '#94a3b8',
        xpDelta: 60,
        relationshipDeltas: { kevin: 10, hassan: 10, brian: -10, grace: -6 },
        outcomeTag: 'Stayed Neutral',
        recapText: 'You kept your hands off the forged receipt, staying flexible while Brian dealt with the fallout alone.',
        followupLine: {
          speaker: 'Brian',
          speakerId: 'brian',
          text: 'Sawa… I hear you. New city, keep your head down. Just know Kibo won’t stay neutral forever.',
        },
      },
    ],
  },

  dec_business: {
    id: 'dec_business',
    chapter: 2,
    missionId: 'm08_two_tables',
    title: 'Decision II · Business Opportunity',
    prompt:
      'Two rival contracts sit on the table: Hassan Karanja’s lucrative Kibo Westgate fleet deal, or Zuri Odhiambo’s struggling Matatu & Freight Co-op.',
    stakes: 'This alliance reshapes your wallet, your street reputation, and later mission dialogue.',
    speakerId: 'hassan',
    options: [
      {
        id: 'support_hassan',
        label: 'Sign with Kibo Holdings (Hassan)',
        summary: 'Take the Westgate executive contract: instant capital, boardroom doors, and corporate prestige.',
        consequenceHint: '+KSh 4,500 signing bonus · Hassan rises · Zuri & street allies cool off',
        accentColor: '#f59e0b',
        cashDelta: 4500,
        xpDelta: 140,
        relationshipDeltas: { hassan: 30, zuri: -24, wanjiku: -10, amina: -10, neema: -6 },
        outcomeTag: 'Backed Kibo Holdings',
        recapText: 'You signed Kibo Holdings’ flagship contract, funding your rise in Westgate while breaking ranks with the Enterprise co-op.',
        followupLine: {
          speaker: 'Hassan Karanja',
          speakerId: 'hassan',
          text: 'Smart men build with steel, Juma, not nostalgia. Enjoy the skyline view — we are just getting started.',
        },
      },
      {
        id: 'support_zuri',
        label: 'Stand with the Freight Co-op (Zuri)',
        summary: 'Build with local drivers, mechanics, and Soko vendors to keep Mji Mkuu’s routes independent.',
        consequenceHint: '+KSh 2,200 advance · Zuri, Kevin & Amina rally behind you · Hassan turns cold',
        accentColor: '#fb923c',
        cashDelta: 2200,
        xpDelta: 160,
        relationshipDeltas: { zuri: 30, kevin: 20, amina: 15, brian: 14, wanjiku: 12, hassan: -26 },
        outcomeTag: 'Backed the Co-op',
        recapText: 'You declined Hassan’s gold and stood with Zuri’s cooperative, uniting Mji Mkuu’s drivers and shopkeepers around you.',
        followupLine: {
          speaker: 'Zuri Odhiambo',
          speakerId: 'zuri',
          text: 'Our grease isn’t as shiny as Kibo’s marble, Juma, but when trouble hits the highway, this yard shows up.',
        },
      },
    ],
  },

  dec_trust: {
    id: 'dec_trust',
    chapter: 3,
    missionId: 'm11_dhow_pier',
    title: 'Decision III · Trust',
    prompt:
      'On Old Dhow Pier, fixer Baraka offers the back-gate manifest for Warehouse Seven — for KSh 1,200 and a promise not to ask who tipped him off.',
    stakes: 'Is Baraka buying your survival, or setting a trap?',
    speakerId: 'baraka',
    options: [
      {
        id: 'trust_baraka',
        label: 'Trust Baraka & buy the manifest',
        summary: 'Accept his coastal intel and let him unlock the side approach at Warehouse Seven.',
        consequenceHint: 'Extra time & back-gate shortcut in Mission 12 · Baraka becomes an ally',
        accentColor: '#38bdf8',
        cashDelta: -1200,
        xpDelta: 140,
        relationshipDeltas: { baraka: 28, neema: 10, kevin: -5 },
        outcomeTag: 'Trusted Baraka',
        recapText: 'You took a gamble on Baraka’s word at Pwani Pier. His intel held true and opened a clean path inside Warehouse Seven.',
        followupLine: {
          speaker: 'Baraka Mwangi',
          speakerId: 'baraka',
          text: 'Wise ear, friend. Remember: in Mji Mkuu the tide always hides two keys. Use the east rail gate — you’ll save yourself minutes.',
        },
      },
      {
        id: 'distrust_baraka',
        label: 'Reject Baraka & go in alone',
        summary: 'Keep your shillings, trust nobody on the pier, and sweep Enterprise Yard before Kibo clears it.',
        consequenceHint: 'Tighter timed run in Mission 12 · Grace & Zuri respect your discipline',
        accentColor: '#f87171',
        xpDelta: 170,
        relationshipDeltas: { grace: 15, zuri: 14, baraka: -24, kevin: 8 },
        outcomeTag: 'Refused Baraka',
        recapText: 'You turned down Baraka’s harbor deal and uncovered Warehouse Seven’s files on your own under relentless pressure.',
        followupLine: {
          speaker: 'Baraka Mwangi',
          speakerId: 'baraka',
          text: 'Stubborn just like your uncle Samuel! Fine — keep your cash. Just run fast when the crane lights come on.',
        },
      },
    ],
  },

  dec_david: {
    id: 'dec_david',
    chapter: 4,
    missionId: 'm13_witness_page',
    title: 'Decision IV · The Witness Page',
    prompt:
      'The Jacaranda Ledger reveals the shock: David’s own signature witnessed Kibo’s transfer ten years ago — coerced, he says, so Amina and Brian wouldn’t lose their leases.',
    stakes: 'Do you forgive the mentor who welcomed you, or put his name on the front page?',
    speakerId: 'david',
    options: [
      {
        id: 'forgive_david',
        label: 'Forgive David & bring him to testify',
        summary: 'Give your mentor one last chance to stand in daylight and undo a decade of silence.',
        consequenceHint: 'David & Amina moved · David stands beside you in the finale',
        accentColor: '#e59a24',
        xpDelta: 160,
        relationshipDeltas: { david: 32, amina: 14, omar: 10, neema: -6 },
        outcomeTag: 'Forgave David',
        recapText: 'You forgave David for his coerced signature, giving him the courage to confront Hassan beside you at Uhuru Plaza.',
        followupLine: {
          speaker: 'David',
          speakerId: 'david',
          text: 'Ten years I stared at this tower wishing I had your spine, Juma. At dawn, I testify to every single line.',
        },
      },
      {
        id: 'confront_david',
        label: 'Hold David accountable in Neema’s dossier',
        summary: 'No more selective mercy. Every signature on the forged transfer faces the sunlight.',
        consequenceHint: 'Neema & Grace praise total honesty · David breaks ties in sorrow',
        accentColor: '#34d399',
        xpDelta: 160,
        relationshipDeltas: { neema: 22, grace: 18, david: -32, omar: -6 },
        outcomeTag: 'Exposed David',
        recapText: 'You refused to shield David’s past, insisting Neema’s full record carry every witness name without exception.',
        followupLine: {
          speaker: 'David',
          speakerId: 'david',
          text: 'I expected anger, and I earned it. If burning my name is what cleans this city, then strike the match.',
        },
      },
    ],
  },

  dec_final: {
    id: 'dec_final',
    chapter: 4,
    missionId: 'm15_dawn_finale',
    title: 'The Final Decision · Dawn Over Mji Mkuu',
    prompt:
      'Morning gold hits Mji Mkuu Tower. Hassan, Zuri, Grace, Baraka, and Neema all wait on the original Jacaranda Ledger in your hands.',
    stakes: 'Your choice permanently determines the ending of AFRICA CITY and how Mji Mkuu remembers Juma.',
    speakerId: 'neema',
    options: [
      {
        id: 'ending_people',
        label: 'Publish the Ledger & Restore the Co-op',
        summary: 'Hand the original deed to Neema and Inspector Grace. Save Soko Market, Duka Row, and Zuri’s drivers.',
        consequenceHint: 'Ending I: The People’s City · +KSh 8,000 · Co-op Heritage Kitenge',
        accentColor: '#4ade80',
        cashDelta: 8000,
        xpDelta: 500,
        relationshipDeltas: { neema: 30, zuri: 25, amina: 25, brian: 25, wanjiku: 20, grace: 25, omar: 25, hassan: -50 },
        outcomeTag: 'Published the Ledger',
        recapText: 'At sunrise beneath Mji Mkuu Tower, you handed the Jacaranda Ledger to the press and the courts, restoring the city’s heart to its people.',
        unlockOutfitId: 'coop_heritage',
        endingId: 'ending_people',
        followupLine: {
          speaker: 'Neema',
          speakerId: 'neema',
          text: 'Uncle Samuel would be smiling right now, Juma. By noon, every radio from Westgate to Pwani will hear the truth.',
        },
      },
      {
        id: 'ending_empire',
        label: 'Strike the Boardroom Deal with Hassan',
        summary: 'Trade the ledger for Managing Partner status at Kibo Holdings. Remodel Mji Mkuu from the top floor.',
        consequenceHint: 'Ending II: Crown of Glass · +KSh 15,000 · Kibo Partner Suit',
        accentColor: '#f59e0b',
        cashDelta: 15000,
        xpDelta: 500,
        relationshipDeltas: { hassan: 45, baraka: 10, neema: -35, zuri: -35, amina: -25, brian: -25, grace: -30 },
        outcomeTag: 'Merged with Kibo',
        recapText: 'You closed the ledger and took Hassan’s pen, ascending to Kibo’s penthouse as Mji Mkuu’s newest power broker — rich, powerful, and alone.',
        unlockOutfitId: 'kibo_partner',
        endingId: 'ending_empire',
        followupLine: {
          speaker: 'Hassan Karanja',
          speakerId: 'hassan',
          text: 'Welcome to the top floor, Partner. The crowd always shouts at sunrise — by dusk, they admire the skyline.',
        },
      },
      {
        id: 'ending_shadow',
        label: 'Seal the Pwani Compromise with Baraka',
        summary: 'Lock the ledger in Omar’s harbor vault. Force Hassan to freeze all evictions quietly in exchange for his freedom.',
        consequenceHint: 'Ending III: Ghosts of Pwani · +KSh 11,000 · Pwani Fixer Coat',
        accentColor: '#38bdf8',
        cashDelta: 11000,
        xpDelta: 500,
        relationshipDeltas: { baraka: 35, kevin: 18, omar: 12, hassan: 12, grace: -18, neema: -8, amina: 10 },
        outcomeTag: 'Sealed the Compromise',
        recapText: 'You chose the quiet third door: no trials, no bulldozers. The ledger rests beneath Pwani’s tides, keeping both towers and dukas in delicate truce.',
        unlockOutfitId: 'pwani_fixer',
        endingId: 'ending_shadow',
        followupLine: {
          speaker: 'Baraka Mwangi',
          speakerId: 'baraka',
          text: 'Smartest move in ten years. Nobody hangs, nobody gets evicted, and everyone remembers who holds the tide.',
        },
      },
    ],
  },

  dec_saga_s1: {
    id: 'dec_saga_s1',
    chapter: 1,
    missionId: 'saga_s1_04',
    title: 'Season 1 Decision · The Westlands Partnership',
    prompt:
      'Property developer Victor Mbele offers Juma a lucrative equity stake in the Westlands redevelopment tower. Meanwhile, transport entrepreneur Malik and adviser Nadia urge Juma to protect independent transport corridors.',
    stakes: 'Your choice sets the tone for Season 2 and shapes corporate versus community alignment.',
    speakerId: 'victor',
    options: [
      {
        id: 'partner_victor',
        label: 'Partner with Victor Mbele (Westlands Development)',
        summary: 'Accept Victor’s capital injection and corporate partnership in the new Westlands tower.',
        consequenceHint: '+KSh 5,500 advance · Victor Mbele ally · Malik & Nadia grow cautious',
        accentColor: '#f59e0b',
        cashDelta: 5500,
        xpDelta: 180,
        relationshipDeltas: { victor: 30, malik: -20, nadia: -15, amina: -10 },
        outcomeTag: 'Partnered with Victor Mbele',
        recapText: 'You aligned with Victor Mbele, securing elite backing in Westlands while distancing yourself from Malik’s independent transit syndicate.',
        followupLine: {
          speaker: 'Victor Mbele',
          speakerId: 'victor',
          text: 'Sensible choice, Juma. Steel and glass wait for no one in Mji Mkuu. Let’s build the future together.',
        },
      },
      {
        id: 'partner_malik_nadia',
        label: 'Stand with Malik & Nadia (Independent Transport)',
        summary: 'Reject Victor’s corporate buyout and commit to Nadia’s business advisory and Malik’s regional transport network.',
        consequenceHint: '+KSh 3,000 advance · Malik, Nadia & Amina loyal · Victor Mbele turns cold',
        accentColor: '#4ade80',
        cashDelta: 3000,
        xpDelta: 200,
        relationshipDeltas: { malik: 30, nadia: 28, amina: 20, victor: -28 },
        outcomeTag: 'Backed Malik & Nadia',
        recapText: 'You declined Victor’s corporate offer, uniting with Malik and Nadia to keep Mji Mkuu’s transport corridors in local hands.',
        followupLine: {
          speaker: 'Malik',
          speakerId: 'malik',
          text: 'That’s the spirit, bro. Real growth doesn’t pave over the people who ride every morning.',
        },
      },
    ],
  },
};

export const ENDINGS: Record<EndingId, EndingDef> = {
  ending_people: {
    id: 'ending_people',
    roman: 'ENDING I',
    title: 'The People’s City',
    tagline: 'Truth broke over the jacarandas before the morning matatus even filled.',
    accentColor: '#4ade80',
    bonusCash: 8000,
    bonusXp: 500,
    unlockOutfitId: 'coop_heritage',
    cityImpact: 'Soko Market & Duka Row protected under a permanent community land trust; Kibo Holdings under audit.',
    epilogueParagraphs: [
      'Neema’s front-page investigation ran before noon, printing every notarized page of the Jacaranda Ledger across Mji Mkuu. By evening, Inspector Grace served freeze orders on Kibo Holdings’ shell accounts in Westgate.',
      'Along Central Avenue, Amina threw open her patio lanterns for a street feast. Zuri’s Enterprise trucks honked down the boulevard in tribute to Uncle Samuel, and Wanjiku unveiled a bright new collection outside Brian’s Duka.',
      'Juma stood beneath Mji Mkuu Tower with mud on his sneakers and the city’s gratitude in his pocket — proof that a newcomer does not need to buy a skyline to save its soul.',
    ],
  },
  ending_empire: {
    id: 'ending_empire',
    roman: 'ENDING II',
    title: 'Crown of Glass',
    tagline: 'From a dusty bus stop to the highest window in Westgate.',
    accentColor: '#f59e0b',
    bonusCash: 15000,
    bonusXp: 500,
    unlockOutfitId: 'kibo_partner',
    cityImpact: 'Kibo Holdings accelerates the Mji Mkuu Ring-Road expansion with Juma as Managing Partner.',
    epilogueParagraphs: [
      'The ink dried before the sun cleared the eastern cranes. Within a month, the Jacaranda Ledger was locked inside a private bank vault, and Juma’s name sat in brushed brass beside Hassan Karanja’s in Westgate.',
      'Money flowed like highland rain. New logistics hubs broke ground beside Enterprise Yard, and Juma secured private buy-out protections for Amina’s patio — though she still refused to meet his eyes over chai.',
      'Neema sent back only a folded newspaper clipping of Uhuru Plaza with one handwritten note: “Don’t forget whose shoulders built that view.” The city belonged to Juma now. The silence did too.',
    ],
  },
  ending_shadow: {
    id: 'ending_shadow',
    roman: 'ENDING III',
    title: 'Ghosts of Pwani',
    tagline: 'No headlines, no bulldozers — only leverage held quietly below the tide.',
    accentColor: '#38bdf8',
    bonusCash: 11000,
    bonusXp: 500,
    unlockOutfitId: 'pwani_fixer',
    cityImpact: 'Evictions quietly suspended indefinitely while both Kibo and the Co-op answer to an unspoken truce.',
    epilogueParagraphs: [
      'Before dawn cleared, Hassan signed a permanent moratorium protecting Soko Market, Duka Row, and Zuri’s rail yard. In return, the original Jacaranda Ledger vanished into a waterproof cedar chest off Pwani’s coral reef.',
      'Inspector Grace never got her courtroom spectacle, and Neema knew her brother was holding back the sharpest chapter — yet every shopkeeper opened their shutters in peace that morning.',
      'From the executive terraces of Westgate to the spice cafés of Old Dhow Pier, people began lowering their voices whenever Juma walked past: the newcomer who bent Mji Mkuu without firing a shot.',
    ],
  },
};

export const CUTSCENES: Record<string, CutsceneDef> = {
  intro_movie: {
    id: 'intro_movie',
    title: 'AFRICA CITY',
    kicker: 'An Original Mji Mkuu Story',
    musicMood: 'warm',
    skippable: true,
    shots: [
      {
        id: 'intro_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'Dawn rises over the highlands. Six districts. Millions of dreams stacked in glass, terracotta, and jacaranda bloom.',
        swahiliTag: 'Karibu Mji Mkuu',
        cameraMode: 'skyline',
        camPos: { x: 42, y: 38, z: 54 },
        camPanTo: { x: -12, y: 30, z: 48 },
        camLook: { x: -32, y: 18, z: -32 },
        fov: 48,
        durationSec: 5.5,
        timeOfDayHint: 7.4,
        titleCard: {
          kicker: 'MJI MKUU PICTURES PRESENTS',
          title: 'AFRICA CITY',
          subtitle: 'The Jacaranda Ledger',
        },
        sting: 'intro',
      },
      {
        id: 'intro_2',
        speaker: 'Juma',
        speakerId: 'juma',
        speakerRole: 'Newcomer',
        accentColor: '#e59a24',
        text: 'Ten years ago my uncle Samuel built a transport co-op along these very avenues. Then he vanished, and the deeds dissolved overnight.',
        cameraMode: 'pan',
        camPos: { x: -4, y: 8.5, z: 36 },
        camPanTo: { x: -12, y: 6.5, z: 6 },
        camLook: { x: -24, y: 3.5, z: 18 },
        fov: 46,
        durationSec: 5.6,
      },
      {
        id: 'intro_3',
        speaker: 'Juma',
        speakerId: 'juma',
        speakerRole: 'Newcomer',
        accentColor: '#e59a24',
        text: 'My sister Neema called last night from Karen-Ridge. She says someone is finally moving on the old leases. Time to meet David and learn this city.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'david',
        fov: 42,
        durationSec: 5.2,
        titleCard: {
          kicker: 'CHAPTER I',
          title: 'New Arrival',
          subtitle: 'Central Business District',
        },
        sting: 'chapter',
      },
    ],
  },

  ch2_open: {
    id: 'ch2_open',
    title: 'Blood & Ink',
    kicker: 'Chapter II · Rising Tide',
    musicMood: 'mystery',
    skippable: true,
    shots: [
      {
        id: 'ch2_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'Beyond the central plaza, four highways stretch toward ambition, steel, quiet hills, and salt water.',
        cameraMode: 'pan',
        camPos: { x: 14, y: 24, z: -135 },
        camPanTo: { x: -18, y: 18, z: -185 },
        camLook: { x: 0, y: 4, z: -210 },
        fov: 48,
        durationSec: 5.0,
        titleCard: {
          kicker: 'CHAPTER II',
          title: 'Rising Tide',
          subtitle: 'Karen-Ridge · Westgate · Enterprise',
        },
        sting: 'chapter',
      },
      {
        id: 'ch2_2',
        speaker: 'Neema',
        speakerId: 'neema',
        speakerRole: 'Investigative Journalist',
        accentColor: '#34d399',
        text: 'Juma! You actually made it up to Karen-Ridge. Look at this eviction draft — Kibo Holdings wants Duka Row and Soko Market cleared before next season.',
        swahiliTag: 'Mambo ni mazito',
        cameraMode: 'closeup_npc',
        focusNpcId: 'neema',
        fov: 40,
        durationSec: 5.5,
      },
      {
        id: 'ch2_3',
        speaker: 'Neema',
        speakerId: 'neema',
        speakerRole: 'Investigative Journalist',
        accentColor: '#34d399',
        text: 'They cite Uncle Samuel’s old dissolution deed. Keep your ears open down on Central Avenue — something smells rotten around Westgate.',
        cameraMode: 'two_shot',
        focusNpcId: 'neema',
        fov: 43,
        durationSec: 5.0,
      },
    ],
  },

  m05_loyalty_scene: {
    id: 'm05_loyalty_scene',
    title: 'Whispers at Soko',
    kicker: 'Key Decision',
    musicMood: 'tension',
    skippable: true,
    decisionId: 'dec_loyalty',
    shots: [
      {
        id: 'm05_1',
        speaker: 'Brian',
        speakerId: 'brian',
        speakerRole: 'Shopkeeper · Brian’s Duka',
        accentColor: '#38bdf8',
        text: 'Bro, lower your voice! A Kibo courier panicked when city inspectors passed and stashed this customs receipt behind my kitenge crates.',
        swahiliTag: 'Nisaidie, boss',
        cameraMode: 'closeup_npc',
        focusNpcId: 'brian',
        fov: 40,
        durationSec: 5.2,
        sting: 'decision',
      },
      {
        id: 'm05_2',
        speaker: 'Inspector Grace',
        speakerId: 'grace',
        speakerRole: 'Municipal Investigator',
        accentColor: '#c084fc',
        text: 'I know someone along Central Avenue saw that manifest. Cover it up, and you’re shielding the very men pushing your friends out.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'grace',
        fov: 40,
        durationSec: 5.2,
      },
    ],
  },

  m06_hassan_intro: {
    id: 'm06_hassan_intro',
    title: 'Westgate Lights',
    kicker: 'Character Introduction',
    musicMood: 'warm',
    skippable: true,
    shots: [
      {
        id: 'm06_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'Westgate Commercial — where glass reflects glass, and fortunes change hands over Kenyan AA espresso.',
        cameraMode: 'pan',
        camPos: { x: -162, y: 26, z: 32 },
        camPanTo: { x: -186, y: 20, z: -8 },
        camLook: { x: -212, y: 16, z: -26 },
        fov: 47,
        durationSec: 4.8,
        titleCard: {
          kicker: 'WESTGATE COMMERCIAL',
          title: 'Hassan Karanja',
          subtitle: 'Chief Executive · Kibo Holdings',
        },
        sting: 'intro',
      },
      {
        id: 'm06_2',
        speaker: 'Hassan Karanja',
        speakerId: 'hassan',
        speakerRole: 'CEO · Kibo Holdings',
        accentColor: '#f59e0b',
        text: 'Samuel’s nephew. Sharp eyes — I respect that. People whisper that Kibo tears neighborhoods down. I prefer the truth: we lift Mji Mkuu onto the world stage.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'hassan',
        fov: 40,
        durationSec: 5.5,
      },
      {
        id: 'm06_3',
        speaker: 'Hassan Karanja',
        speakerId: 'hassan',
        speakerRole: 'CEO · Kibo Holdings',
        accentColor: '#f59e0b',
        text: 'And Inspector Grace already mentioned a little paper stub turning up on Central Avenue. Don’t worry — I prefer hiring bold men over suing them.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'hassan',
        fov: 38,
        durationSec: 5.0,
        requireDecision: { id: 'dec_loyalty', value: 'tell_grace' },
      },
      {
        id: 'm06_4',
        speaker: 'Hassan Karanja',
        speakerId: 'hassan',
        speakerRole: 'CEO · Kibo Holdings',
        accentColor: '#f59e0b',
        text: 'I admire discretion, Juma. When you are ready to leave small change behind, come talk real logistics.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'hassan',
        fov: 39,
        durationSec: 4.6,
        requireDecision: { id: 'dec_loyalty', value: 'protect_brian' },
      },
    ],
  },

  m08_business_scene: {
    id: 'm08_business_scene',
    title: 'Two Tables',
    kicker: 'Key Decision',
    musicMood: 'tension',
    skippable: true,
    decisionId: 'dec_business',
    shots: [
      {
        id: 'm08_1',
        speaker: 'Hassan Karanja',
        speakerId: 'hassan',
        speakerRole: 'CEO · Kibo Holdings',
        accentColor: '#f59e0b',
        text: 'Four thousand five hundred shillings up front, Juma, plus priority access across every Westgate tower. Sign with the future.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'hassan',
        fov: 40,
        durationSec: 5.0,
        sting: 'decision',
      },
      {
        id: 'm08_2',
        speaker: 'Zuri Odhiambo',
        speakerId: 'zuri',
        speakerRole: 'Director · Enterprise Co-op',
        accentColor: '#fb923c',
        text: 'He buys one route, raises the fees, and starves twenty families off the road. Back our co-op, Juma — we can’t pay Kibo’s silver, but you’ll own your name.',
        swahiliTag: 'Umoja ni nguvu',
        cameraMode: 'closeup_npc',
        focusNpcId: 'zuri',
        fov: 40,
        durationSec: 5.4,
      },
    ],
  },

  ch3_open: {
    id: 'ch3_open',
    title: 'The Pwani Run',
    kicker: 'Chapter III · Salt & Secrets',
    musicMood: 'coastal',
    skippable: true,
    shots: [
      {
        id: 'ch3_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'South past Kilimani, highland mist gives way to coral stone, coconut palms, and the warm breath of the Indian Ocean.',
        cameraMode: 'pan',
        camPos: { x: 46, y: 20, z: 185 },
        camPanTo: { x: -24, y: 15, z: 222 },
        camLook: { x: 0, y: 3, z: 252 },
        fov: 50,
        durationSec: 5.2,
        titleCard: {
          kicker: 'CHAPTER III',
          title: 'Salt & Secrets',
          subtitle: 'Pwani Coastal Strip',
        },
        sting: 'chapter',
      },
      {
        id: 'ch3_2',
        speaker: 'Omar Bakari',
        speakerId: 'omar',
        speakerRole: 'Master Boatbuilder · Pwani',
        accentColor: '#2dd4bf',
        text: 'Subhanallah — you walk just like your uncle Samuel. He brought a cedar chest to my cove the week before he vanished. Called it the Jacaranda Ledger.',
        swahiliTag: 'Karibu pwani, kijana',
        cameraMode: 'closeup_npc',
        focusNpcId: 'omar',
        fov: 40,
        durationSec: 5.6,
      },
    ],
  },

  m11_trust_scene: {
    id: 'm11_trust_scene',
    title: 'Tide at Old Dhow Pier',
    kicker: 'Key Decision',
    musicMood: 'mystery',
    skippable: true,
    decisionId: 'dec_trust',
    shots: [
      {
        id: 'm11_1',
        speaker: 'Baraka Mwangi',
        speakerId: 'baraka',
        speakerRole: 'Harbor Broker',
        accentColor: '#38bdf8',
        text: 'Relax, Juma. If I wanted you in the water, I wouldn’t invite you while the ferry horns are still blowing. I have Warehouse Seven’s night shift schedule.',
        swahiliTag: 'Biashara ya bahari',
        cameraMode: 'closeup_npc',
        focusNpcId: 'baraka',
        fov: 40,
        durationSec: 5.4,
        timeOfDayHint: 18.2,
        sting: 'decision',
      },
      {
        id: 'm11_2',
        speaker: 'Baraka Mwangi',
        speakerId: 'baraka',
        speakerRole: 'Harbor Broker',
        accentColor: '#38bdf8',
        text: 'Twelve hundred shillings buys you the east gate code and an extra minute before Kibo’s shredders roll in. Trust me — or swim alone.',
        cameraMode: 'two_shot',
        focusNpcId: 'baraka',
        fov: 42,
        durationSec: 5.0,
      },
    ],
  },

  m13_twist_scene: {
    id: 'm13_twist_scene',
    title: 'The Witness Page',
    kicker: 'Chapter IV · The Twist',
    musicMood: 'tension',
    skippable: true,
    decisionId: 'dec_david',
    shots: [
      {
        id: 'm13_1',
        speaker: 'Omar Bakari',
        speakerId: 'omar',
        speakerRole: 'Master Boatbuilder',
        accentColor: '#2dd4bf',
        text: 'The lock matches the key you pulled from Warehouse Seven. Open it slowly, Juma. Some truths cut deeper than sea coral.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'omar',
        fov: 40,
        durationSec: 4.8,
        titleCard: {
          kicker: 'CHAPTER IV',
          title: 'The Jacaranda Ledger',
          subtitle: 'The Truth Surfaces',
        },
        sting: 'twist',
      },
      {
        id: 'm13_2',
        speaker: 'Juma',
        speakerId: 'juma',
        speakerRole: 'Shocked',
        accentColor: '#e59a24',
        text: 'Wait… Hassan didn’t forge the witness line alone. That handwriting… that’s David’s signature right beside Uncle Samuel’s seal.',
        cameraMode: 'skyline',
        camPos: { x: -4, y: 12, z: -4 },
        camPanTo: { x: -12, y: 8, z: -10 },
        camLook: { x: -34, y: 22, z: -34 },
        fov: 44,
        durationSec: 5.2,
        sting: 'twist',
      },
      {
        id: 'm13_3',
        speaker: 'David',
        speakerId: 'david',
        speakerRole: 'City Mentor',
        accentColor: '#e59a24',
        text: 'I was twenty-eight, Juma. Hassan threatened to foreclose Amina’s kitchen, Brian’s family duka, and six mortgages in one morning. I signed to buy them ten years of breath.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'david',
        fov: 38,
        durationSec: 6.0,
      },
    ],
  },

  m15_finale_scene: {
    id: 'm15_finale_scene',
    title: 'Dawn Over Mji Mkuu',
    kicker: 'Series Finale',
    musicMood: 'triumph',
    skippable: true,
    decisionId: 'dec_final',
    shots: [
      {
        id: 'm15_1',
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: 'First light gilds the revolving crown of Mji Mkuu Tower. Every alliance Juma forged — and every bridge he burned — converges on Uhuru Plaza.',
        cameraMode: 'skyline',
        camPos: { x: 12, y: 26, z: 16 },
        camPanTo: { x: -6, y: 14, z: 2 },
        camLook: { x: -32, y: 16, z: -32 },
        fov: 46,
        durationSec: 5.0,
        timeOfDayHint: 6.4,
        titleCard: {
          kicker: 'THE FINALE',
          title: 'Dawn Over Mji Mkuu',
          subtitle: 'One Ledger. Three Futures.',
        },
        sting: 'chapter',
      },
      {
        id: 'm15_2',
        speaker: 'David',
        speakerId: 'david',
        speakerRole: 'Witness',
        accentColor: '#e59a24',
        text: 'I’m done hiding behind this plaza, Hassan. Tell Juma what you offered me ten years ago — or I’ll read it straight into the microphones.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'david',
        fov: 40,
        durationSec: 4.8,
        requireDecision: { id: 'dec_david', value: 'forgive_david' },
      },
      {
        id: 'm15_3',
        speaker: 'Hassan Karanja',
        speakerId: 'hassan',
        speakerRole: 'CEO · Kibo Holdings',
        accentColor: '#f59e0b',
        text: 'Think carefully, Juma. Expose that book and you get applause for a week. Hand it to me, and we build East Africa’s richest corridor together.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'hassan',
        fov: 39,
        durationSec: 5.2,
      },
      {
        id: 'm15_4',
        speaker: 'Baraka Mwangi',
        speakerId: 'baraka',
        speakerRole: 'Harbor Broker',
        accentColor: '#38bdf8',
        text: 'Or take door number three. Put that leather book in my chest, make Hassan freeze every eviction on paper, and walk away clean.',
        cameraMode: 'closeup_npc',
        focusNpcId: 'baraka',
        fov: 40,
        durationSec: 5.0,
      },
      {
        id: 'm15_5',
        speaker: 'Neema',
        speakerId: 'neema',
        speakerRole: 'Investigative Journalist',
        accentColor: '#34d399',
        text: 'The press is rolling in ten minutes, brother. Show Mji Mkuu who you really are.',
        swahiliTag: 'Uamuzi ni wako',
        cameraMode: 'closeup_npc',
        focusNpcId: 'neema',
        fov: 38,
        durationSec: 4.6,
        sting: 'decision',
      },
    ],
  },
};

export function buildEndingCutscene(endingId: EndingId): CutsceneDef {
  const def = ENDINGS[endingId];
  return {
    id: `cutscene_${endingId}`,
    title: def.title,
    kicker: def.roman,
    musicMood: endingId === 'ending_people' ? 'triumph' : endingId === 'ending_empire' ? 'warm' : 'coastal',
    endingId,
    skippable: true,
    shots: [
      {
        id: `${endingId}_s1`,
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: def.epilogueParagraphs[0],
        cameraMode: 'skyline',
        camPos:
          endingId === 'ending_empire'
            ? { x: -160, y: 34, z: 42 }
            : endingId === 'ending_shadow'
            ? { x: 35, y: 18, z: 185 }
            : { x: 24, y: 28, z: 24 },
        camPanTo:
          endingId === 'ending_empire'
            ? { x: -195, y: 40, z: -20 }
            : endingId === 'ending_shadow'
            ? { x: -20, y: 16, z: 230 }
            : { x: -12, y: 24, z: -8 },
        camLook:
          endingId === 'ending_empire'
            ? { x: -214, y: 24, z: -26 }
            : endingId === 'ending_shadow'
            ? { x: 0, y: 2, z: 260 }
            : { x: -34, y: 20, z: -34 },
        fov: 48,
        durationSec: 6.2,
        timeOfDayHint: endingId === 'ending_shadow' ? 18.4 : 6.9,
        titleCard: {
          kicker: def.roman,
          title: def.title,
          subtitle: def.tagline,
        },
        sting: 'ending',
      },
      {
        id: `${endingId}_s2`,
        speaker: 'Narrator',
        speakerId: 'narrator',
        text: def.epilogueParagraphs[1],
        cameraMode: 'pan',
        camPos: { x: -2, y: 12, z: 42 },
        camPanTo: { x: 10, y: 10, z: 10 },
        camLook: { x: 0, y: 4, z: 20 },
        fov: 46,
        durationSec: 6.0,
      },
      {
        id: `${endingId}_s3`,
        speaker: 'Juma',
        speakerId: 'juma',
        speakerRole: 'Epilogue',
        accentColor: def.accentColor,
        text: def.epilogueParagraphs[2],
        cameraMode: 'skyline',
        camPos: { x: -55, y: 42, z: 58 },
        camPanTo: { x: 18, y: 48, z: -42 },
        camLook: { x: -32, y: 24, z: -32 },
        fov: 50,
        durationSec: 6.2,
      },
    ],
  };
}

export interface SagaSeasonDef {
  seasonNumber: number;
  title: string;
  subtitle: string;
  summary: string;
  focusCharacters: NpcId[];
  missionRange: string;
}

export const MJI_MKUU_SAGA_SEASONS: SagaSeasonDef[] = [
  {
    seasonNumber: 1,
    title: 'The City Never Sleeps',
    subtitle: 'Mji Mkuu Reborn',
    summary: 'Juma returns to the changing metropolis. Introduce new characters, business opportunities, personal relationships, and the central mystery of the Westlands redevelopment.',
    focusCharacters: ['amina', 'malik', 'nadia', 'neema'],
    missionRange: 'Missions 01–15',
  },
  {
    seasonNumber: 2,
    title: 'The New Kings',
    subtitle: 'Commercial Ambition & Boardrooms',
    summary: 'Property development, transport expansion, and corporate competition. Juma navigates relationships with powerful business figures like Victor Mbele and Hassan Karanja.',
    focusCharacters: ['victor', 'hassan', 'nadia', 'zuri'],
    missionRange: 'Missions 16–32',
  },
  {
    seasonNumber: 3,
    title: 'Broken Alliances',
    subtitle: 'Trust & Betrayal',
    summary: 'Friendships and partnerships are tested under financial pressure. Previous decisions create new complications as characters take opposing sides.',
    focusCharacters: ['kito', 'amina', 'brian', 'malik'],
    missionRange: 'Missions 33–50',
  },
  {
    seasonNumber: 4,
    title: 'The Underground Network',
    subtitle: 'Hidden Conspiracies',
    summary: 'Juma uncovers hidden connections between the city’s major development projects, municipal shell accounts, and unresolved events from his past.',
    focusCharacters: ['baraka', 'grace', 'omar', 'neema'],
    missionRange: 'Missions 51–68',
  },
  {
    seasonNumber: 5,
    title: 'The Price of Success',
    subtitle: 'Personal Responsibility',
    summary: 'Juma faces the heavy consequences of his ambitions. Business opportunities become complex, and personal responsibilities demand immediate attention.',
    focusCharacters: ['nadia', 'david', 'amina', 'kito'],
    missionRange: 'Missions 69–85',
  },
  {
    seasonNumber: 6,
    title: 'The Fall of Mji Mkuu',
    subtitle: 'City Crisis',
    summary: 'A major municipal crisis threatens businesses, communities, and key relationships. The player’s earlier decisions directly influence how the crisis unfolds.',
    focusCharacters: ['mama_zawadi', 'hassan', 'victor', 'zuri'],
    missionRange: 'Missions 86–100',
  },
  {
    seasonNumber: 7,
    title: 'The Final Alliance',
    subtitle: 'Convergence',
    summary: 'Old characters return and previous storylines connect. Juma must decide which people and interests he can truly trust before dawn breaks.',
    focusCharacters: ['omar', 'david', 'grace', 'baraka'],
    missionRange: 'Missions 101–112',
  },
  {
    seasonNumber: 8,
    title: 'The Last Crown',
    subtitle: 'Series Finale',
    summary: 'The main story reaches its epic conclusion. Major mysteries are resolved, and earlier choices determine the final ending the player earns.',
    focusCharacters: ['hassan', 'neema', 'amina', 'zuri'],
    missionRange: 'Missions 113–120',
  },
];

export interface ContinuationCampaignDef {
  id: 'campaign_people' | 'campaign_empire' | 'campaign_shadow';
  unlockedAfterEnding: EndingId;
  title: string;
  tagline: string;
  description: string;
  missionCount: string;
  focusThemes: string[];
}

export const CONTINUATION_CAMPAIGNS: ContinuationCampaignDef[] = [
  {
    id: 'campaign_people',
    unlockedAfterEnding: 'ending_people',
    title: 'The People’s City',
    tagline: 'Leadership, Community Trust & Shared Prosperity',
    description: 'Unlocked after Ending I. Focuses on community leadership, municipal land trusts, neighbourhood improvement projects, and public partnerships across Soko and Duka Row.',
    missionCount: '25–35 Exclusive Missions',
    focusThemes: ['Community Leadership', 'Development Projects', 'Public Trust', 'Neighbourhood Improvement'],
  },
  {
    id: 'campaign_empire',
    unlockedAfterEnding: 'ending_empire',
    title: 'The Empire of Mji Mkuu',
    tagline: 'Corporate Power, Boardroom Dominance & Investment',
    description: 'Unlocked after Ending II. Focuses on corporate ownership, high-stakes competition in Westlands and Upper Hill, property development, and corporate partnerships.',
    missionCount: '25–35 Exclusive Missions',
    focusThemes: ['Business Ownership', 'Corporate Rivalries', 'Property Investment', 'Executive Power'],
  },
  {
    id: 'campaign_shadow',
    unlockedAfterEnding: 'ending_shadow',
    title: 'Shadows Over Mji Mkuu',
    tagline: 'Investigative Mysteries, Harbor Secrets & Silent Truces',
    description: 'Unlocked after Ending III. Focuses on uncovering hidden relationships, investigating maritime secrets, working with fixers like Baraka, and maintaining Pwani’s delicate peace.',
    missionCount: '25–35 Exclusive Missions',
    focusThemes: ['Investigative Secrets', 'Harbor Intrigues', 'Silent Truces', 'Underground Alliances'],
  },
];
