import type { CharacterAppearance } from '../player/CharacterRig';
import type { DistrictId, NpcId, StoryState, TimePeriod, Vec2 } from '../types';

export interface OfflinePromptOption {
  label: string;
  playerText: string;
  reply: string;
  lang: 'en' | 'sw' | 'sheng';
}

export interface NpcRoutineStop {
  period: TimePeriod;
  pos: Vec2;
  activity: string;
  faceYaw: number;
}

export interface NpcProfile {
  id: NpcId;
  name: string;
  occupation: string;
  roleTag: string;
  districtId: DistrictId;
  locationLabel: string;
  personality: string;
  bio: string;
  voiceName: string;
  accentColor: string;
  hasShop?: 'wardrobe' | 'restaurant' | 'vehicles';
  greeting: string;
  appearance: CharacterAppearance;
  homePos: Vec2;
  routines: NpcRoutineStop[];
  quickPrompts: OfflinePromptOption[];
  /** Reactions keyed by `<decisionId>:<optionId>` or `<endingId>` */
  decisionReactions?: Partial<Record<string, string>>;
}

export const NPC_CATALOG: NpcProfile[] = [
  // =========================================================
  // ORIGINAL 5 NAMED CHARACTERS (PRESERVED + ENRICHED)
  // =========================================================
  {
    id: 'david',
    name: 'David',
    occupation: 'City Mentor & Mission Guide',
    roleTag: 'Mentor · Old Guard',
    districtId: 'cbd',
    locationLabel: 'Uhuru Plaza',
    personality: 'Calm, welcoming, sharp guide who knows everyone in Mji Mkuu — carrying one heavy secret from ten years ago.',
    bio: 'Worked beside Juma’s late uncle Samuel before the old transport co-op dissolved. Guides newcomers around Uhuru Plaza while keeping quiet watch over Duka Row.',
    voiceName: 'Fenrir',
    accentColor: '#e59a24',
    greeting:
      'Karibu Mji Mkuu, Juma! Good to finally meet you at Uhuru Plaza. Start by saying hi to Brian at the duka, Kevin at the taxi rank, and Amina across the avenue.',
    appearance: {
      gender: 'male',
      skinColor: '#4e2e1d',
      hairStyle: 'fade',
      hairColor: '#171412',
      topColor: '#1f2937',
      topPattern: 'blazer',
      accentColor: '#e59a24',
      pantsColor: '#272c35',
      shoeColor: '#3b2416',
      heightScale: 1.05,
      hasGlasses: true,
      hasBeard: true,
      hasBag: true,
    },
    homePos: { x: -16, z: -18 },
    routines: [
      { period: 'Morning', pos: { x: -16, z: -18 }, activity: 'Welcoming visitors at Uhuru Plaza', faceYaw: 0.6 },
      { period: 'Afternoon', pos: { x: -18, z: -15 }, activity: 'Checking city notes by the fountain', faceYaw: 0.9 },
      { period: 'Evening', pos: { x: -15, z: -20 }, activity: 'Watching sunset over Mji Mkuu Tower', faceYaw: 0.3 },
      { period: 'Night', pos: { x: -16, z: -18 }, activity: 'Relaxing under the plaza lights', faceYaw: 0.5 },
    ],
    quickPrompts: [
      {
        label: 'Sasa David, nianze wapi?',
        playerText: 'Sasa David, nianze wapi hapa Mji Mkuu?',
        reply: 'Poa sana! Cross Central Avenue south to Brian’s Duka for fresh gear, talk to Kevin about wheels, then grab pilau at Amina’s Kitchen.',
        lang: 'sw',
      },
      {
        label: 'Tell me about Uncle Samuel',
        playerText: 'What do you remember about my uncle Samuel and the old co-op?',
        reply: 'Samuel built the cleanest driver co-op this city ever saw. When Kibo moved in ten years ago, good people had to make painful choices just to survive.',
        lang: 'en',
      },
      {
        label: 'Rada ni gani leo?',
        playerText: 'Rada ni gani leo mtaa?',
        reply: 'Mtaa iko safi kabisa! All four outer highways are open now — Westgate, Enterprise, Karen-Ridge, and down to Pwani Coast.',
        lang: 'sheng',
      },
    ],
    decisionReactions: {
      'dec_david:forgive_david': 'You showed me mercy I barely deserved, Juma. I stand with you in the open now.',
      'dec_david:confront_david': 'You chose complete truth over an old man’s pride. It hurts, Juma, but I respect it.',
      'dec_final:ending_people': 'The city breathes free again. Samuel’s name finally sits where it belongs.',
      'dec_final:ending_empire': 'Be careful inside that glass tower, kijana. Heights change how people look down.',
    },
  },
  {
    id: 'brian',
    name: 'Brian',
    occupation: 'Friendly Shopkeeper',
    roleTag: 'Duka Owner · Ally',
    districtId: 'cbd',
    locationLabel: "Brian's Duka",
    personality: 'Upbeat, entrepreneurial, loyal friend fluent in English, Kiswahili, and friendly Sheng.',
    bio: 'Inherited Brian’s Duka from his mother. Sells vibrant kitenge shirts designed by Wanjiku and keeps a sharp pulse on Central Avenue rumors.',
    voiceName: 'Puck',
    accentColor: '#38bdf8',
    hasShop: 'wardrobe',
    greeting:
      'Sasa boss! Karibu Brian’s Duka! Looking for fresh kitenge shirts, a sharp Nairobi hoodie, or just checking out the neighborhood?',
    appearance: {
      gender: 'male',
      skinColor: '#694028',
      hairStyle: 'locs',
      hairColor: '#14100d',
      topColor: '#14532d',
      topPattern: 'kitenge',
      accentColor: '#f4d35e',
      pantsColor: '#1f2937',
      shoeColor: '#d97706',
      heightScale: 1.0,
      hasApron: true,
      apronColor: '#e59a24',
      hasMustache: true,
      hasNecklace: true,
    },
    homePos: { x: -16.8, z: 18 },
    routines: [
      { period: 'Morning', pos: { x: -16.8, z: 18 }, activity: 'Opening Brian’s Duka', faceYaw: Math.PI * 0.5 },
      { period: 'Afternoon', pos: { x: -15.5, z: 19.5 }, activity: 'Greeting shoppers outside the awning', faceYaw: Math.PI * 0.5 },
      { period: 'Evening', pos: { x: -16.5, z: 17 }, activity: 'Restocking kitenge shirts', faceYaw: Math.PI * 0.45 },
      { period: 'Night', pos: { x: -17.2, z: 18 }, activity: 'Closing up the front counter', faceYaw: Math.PI * 0.5 },
    ],
    quickPrompts: [
      {
        label: 'Sasa, habari yako?',
        playerText: 'Sasa, habari yako?',
        reply: 'Poa sana! Biashara iko sawa leo. Unatafuta nini — nguo kali ama unazunguka tu mji?',
        lang: 'sw',
      },
      {
        label: 'Natafuta chakula',
        playerText: 'Natafuta sehemu ya kupata chakula.',
        reply: 'Kuna restaurant nzuri mbele kidogo — Amina’s Kitchen right across Central Avenue! Her nyama choma and pilau never miss.',
        lang: 'sw',
      },
      {
        label: 'What outfits do you sell?',
        playerText: 'What kind of clothing do you have in stock?',
        reply: 'I stock Kilimani Kitenge shirts, Safari vests, street hoodies, and clean executive blazers. Open my shop tab or step inside the duka anytime!',
        lang: 'en',
      },
      {
        label: 'Niko fiti, bei ni aje?',
        playerText: 'Niko fiti bro, bei ya nguo ni aje?',
        reply: 'Bei ya rafiki! From KSh 600 unatoka ukiwa msupa kabisa. Finish jobs around Mji Mkuu and utakuwa na dooh za kutosha.',
        lang: 'sheng',
      },
    ],
    decisionReactions: {
      'dec_loyalty:protect_brian': 'You really had my back with that customs slip, bro. Duka Row owes you big.',
      'dec_loyalty:tell_grace': 'Inspectors kept asking questions all week after you passed that slip… I hope it was worth it, man.',
      'dec_loyalty:refuse': 'I sorted the storeroom myself, bro. Just glad Kibo stopped sniffing near my shutters.',
      'dec_final:ending_people': 'We keep our leases forever! Best morning Central Avenue has seen in ten years.',
    },
  },
  {
    id: 'amina',
    name: 'Amina',
    occupation: 'Restaurant Owner',
    roleTag: 'Heart of Central Ave',
    districtId: 'cbd',
    locationLabel: "Amina's Kitchen",
    personality: 'Warm, generous, fiercely protective of her neighborhood, passionate about coastal & highland cuisine.',
    bio: 'Raised between Pwani and Mji Mkuu, Amina turns charcoal smoke and spiced rice into the living room of the Central District.',
    voiceName: 'Kore',
    accentColor: '#fb7185',
    hasShop: 'restaurant',
    greeting:
      'Karibu sana, mwanangu! Welcome to Amina’s Kitchen. The charcoal grill is hot, the spiced pilau just came off the pot, and chai tangawizi is ready.',
    appearance: {
      gender: 'female',
      skinColor: '#6d4129',
      hairStyle: 'headwrap',
      hairColor: '#14100d',
      headwrapColor: '#b91c1c',
      topColor: '#9a3412',
      topPattern: 'kitenge',
      accentColor: '#fbbf24',
      pantsColor: '#292524',
      shoeColor: '#78350f',
      heightScale: 0.96,
      hasApron: true,
      apronColor: '#f5f0e6',
      hasNecklace: true,
    },
    homePos: { x: 14.5, z: 20 },
    routines: [
      { period: 'Morning', pos: { x: 14.5, z: 20 }, activity: 'Serving hot chai & mandazi', faceYaw: -Math.PI * 0.5 },
      { period: 'Afternoon', pos: { x: 15.2, z: 22.5 }, activity: 'Hosting lunch crowd on the patio', faceYaw: -Math.PI * 0.55 },
      { period: 'Evening', pos: { x: 14.2, z: 19 }, activity: 'Lighting patio lanterns for dinner', faceYaw: -Math.PI * 0.5 },
      { period: 'Night', pos: { x: 15.5, z: 20 }, activity: 'Tidying tables after nyama choma rush', faceYaw: -Math.PI * 0.45 },
    ],
    quickPrompts: [
      {
        label: 'Habari Amina! Kuna nini?',
        playerText: 'Habari Amina! Kuna chakula gani leo?',
        reply: 'Nzuri sana! Leo nimepika pilau ya nyama, nyama choma, na Pwani biryani. Kula vizuri upate nguvu ya safari!',
        lang: 'sw',
      },
      {
        label: 'Best dish recommendation?',
        playerText: 'What dish would you recommend for someone exploring all six districts?',
        reply: 'Grab our Pwani Beef Biryani before driving out to Enterprise or Karen-Ridge. Full health, full stamina, zero regrets.',
        lang: 'en',
      },
      {
        label: 'Do you know Omar at Pwani?',
        playerText: 'Have you heard from Omar down at Pwani Coast?',
        reply: 'Uncle Omar! He taught my late father how to roast cardamom properly. Send him warm greetings when you head south.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_business:support_zuri': 'Standing with Zuri’s drivers took real heart, mwanangu. Chai is on the house whenever you need breath.',
      'dec_business:support_hassan': 'Kibo pays big shillings, Juma, just don’t let their glass walls make you forget who fed you first.',
      'dec_final:ending_empire': 'My patio is still standing, yes… though the street feels colder with Kibo flags overhead.',
      'dec_final:ending_people': 'Pilau for the whole avenue! You saved our home, Juma!',
    },
  },
  {
    id: 'kevin',
    name: 'Kevin',
    occupation: 'Taxi Operator',
    roleTag: 'Driver · Street Guide',
    districtId: 'cbd',
    locationLabel: 'Central Taxi Rank',
    personality: 'Street-smart, laid-back, witty, knows every shortcut, highway exit, and fuel pump across all six districts.',
    bio: 'Started driving night cabs right out of college and now coordinates taxis from Central Rank out to Westgate and Pwani Coast.',
    voiceName: 'Charon',
    accentColor: '#facc15',
    hasShop: 'vehicles',
    greeting:
      'Vipi boss! Need a ride or want to take the wheel yourself? All four outer highways are wide open — grab a cab, SUV, boda, or matatu anytime.',
    appearance: {
      gender: 'male',
      skinColor: '#472a1a',
      hairStyle: 'cap',
      hairColor: '#120f0d',
      hatColor: '#ca8a04',
      topColor: '#1e3a5f',
      topPattern: 'stripe',
      accentColor: '#facc15',
      pantsColor: '#1e293b',
      shoeColor: '#111827',
      heightScale: 1.02,
      hasGlasses: true,
      hasMustache: true,
    },
    homePos: { x: -13.5, z: 46 },
    routines: [
      { period: 'Morning', pos: { x: -13.5, z: 46 }, activity: 'Waiting by the yellow taxi at Central Rank', faceYaw: Math.PI * 0.5 },
      { period: 'Afternoon', pos: { x: -15, z: 49 }, activity: 'Checking tires and chatting with commuters', faceYaw: 0.4 },
      { period: 'Evening', pos: { x: -13, z: 44 }, activity: 'Taking Westgate & Pwani bookings', faceYaw: Math.PI * 0.6 },
      { period: 'Night', pos: { x: -14, z: 47 }, activity: 'On night shift near the taxi bay', faceYaw: Math.PI * 0.5 },
    ],
    quickPrompts: [
      {
        label: 'Niaje Kevin, highways ziko aje?',
        playerText: 'Niaje Kevin, how do I reach the outer districts?',
        reply: 'Straight shots boss! West takes you to Westgate towers, East hits Enterprise yard, North climbs to Karen-Ridge, and South drops straight to Pwani beach!',
        lang: 'sheng',
      },
      {
        label: 'Fastest vehicle for timed runs?',
        playerText: 'Which vehicle is best for a tight timed drive?',
        reply: 'The Boda Boda 150 hits 100 km/h and slips past traffic cleanly. For heavy comfort on the highway, grab my yellow taxi.',
        lang: 'en',
      },
      {
        label: 'Any auto garage around?',
        playerText: 'Where can I tune up or patch myself up outside CBD?',
        reply: 'Enterprise Auto Garage on the East Highway does free quick tune-ups and first aid — look for the green bay near Zuri’s yard.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_business:support_zuri': 'The whole taxi rank cheered when you picked Zuri’s co-op, boss!',
      'dec_trust:trust_baraka': 'Baraka talks smooth like oil, Juma — glad his pier intel actually held water.',
      'dec_final:ending_shadow': 'Quiet peace on the avenues and full fares every evening. Classic smooth operator move.',
    },
  },
  {
    id: 'wanjiku',
    name: 'Wanjiku',
    occupation: 'Fashion Designer & Resident',
    roleTag: 'Designer · Cultural Voice',
    districtId: 'cbd',
    locationLabel: 'Soko Market',
    personality: 'Creative, joyful, observant city designer who blends heritage kitenge prints with modern silhouettes.',
    bio: 'Designs bold East African streetwear between Soko Market fabric stalls and Westgate Galleria pop-ups.',
    voiceName: 'Zephyr',
    accentColor: '#a78bfa',
    greeting:
      'Hey there! Welcome to Mji Mkuu! Isn’t the light through those purple jacaranda trees incredible today? I’m picking up fabrics here at Soko Market.',
    appearance: {
      gender: 'female',
      skinColor: '#593522',
      hairStyle: 'braids',
      hairColor: '#14100d',
      topColor: '#5b21b6',
      topPattern: 'stripe',
      accentColor: '#f3b444',
      pantsColor: '#e7dfd1',
      shoeColor: '#9f1239',
      heightScale: 0.98,
      hasNecklace: true,
      hasBag: true,
    },
    homePos: { x: 16, z: -22 },
    routines: [
      { period: 'Morning', pos: { x: 16, z: -22 }, activity: 'Shopping for bright kitenge fabrics at Soko', faceYaw: -Math.PI * 0.4 },
      { period: 'Afternoon', pos: { x: 11, z: -14 }, activity: 'Sketching designs near Kenyatta Bus Stop', faceYaw: -Math.PI * 0.5 },
      { period: 'Evening', pos: { x: 17, z: 14 }, activity: 'Walking toward Amina’s Kitchen for dinner', faceYaw: 0.2 },
      { period: 'Night', pos: { x: 26, z: 80 }, activity: 'Heading home to Kilimani Heights', faceYaw: 0 },
    ],
    quickPrompts: [
      {
        label: 'Mambo Wanjiku!',
        playerText: 'Mambo Wanjiku! Unafanya nini sokoni?',
        reply: 'Poa sana! Natafuta vitenge vya rangi nzuri za collection mpya. If Kibo clears Soko, half of Mji Mkuu’s creativity goes with it.',
        lang: 'sw',
      },
      {
        label: 'Favorite scenic view?',
        playerText: 'Where is the prettiest view in Mji Mkuu now?',
        reply: 'Highland Overlook up in Karen-Ridge for jacarandas — or Old Dhow Pier in Pwani at 18:00 when the sails turn gold.',
        lang: 'en',
      },
      {
        label: 'Tips on style?',
        playerText: 'Any fashion advice for meeting Westgate executives?',
        reply: 'Wear confidence first! Brian’s blazers work in boardrooms, but a bold Kilimani Kitenge reminds everyone where you come from.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_business:support_zuri': 'Keeping independent shops alive keeps real African design alive. Asante, Juma!',
      'dec_final:ending_people': 'I stitched a special Heritage Kitenge in your honor — check your wardrobe!',
    },
  },

  // =========================================================
  // MILESTONE 8: 6 NEW ORIGINAL STORY CHARACTERS
  // =========================================================
  {
    id: 'neema',
    name: 'Neema',
    occupation: 'Investigative Journalist',
    roleTag: 'Juma’s Sister · Press',
    districtId: 'suburban',
    locationLabel: 'Jacaranda Ridge Press · Karen-Ridge',
    personality: 'Fearless, razor-sharp, fiercely principled reporter with deep affection for her brother Juma.',
    bio: 'Juma’s older sister. Runs an independent investigative desk in Karen-Ridge tracking the disappearance of Uncle Samuel’s original transport co-op deed.',
    voiceName: 'Zephyr',
    accentColor: '#34d399',
    greeting:
      'Juma! Finally made it up the hill to Karen-Ridge. Keep your phone charged and your eyes wide — Kibo’s eviction draft hits harder than anyone guessed.',
    appearance: {
      gender: 'female',
      skinColor: '#5a3622',
      hairStyle: 'locs',
      hairColor: '#120f0d',
      topColor: '#047857',
      topPattern: 'blazer',
      accentColor: '#a7f3d0',
      pantsColor: '#1e293b',
      shoeColor: '#1c1917',
      heightScale: 0.99,
      hasGlasses: true,
      hasBag: true,
    },
    homePos: { x: -30, z: -206 },
    routines: [
      { period: 'Morning', pos: { x: -30, z: -206 }, activity: 'Sorting eviction leaks at Jacaranda Press', faceYaw: 0.35 },
      { period: 'Afternoon', pos: { x: -24, z: -202 }, activity: 'Checking notes beneath the jacarandas', faceYaw: 0.6 },
      { period: 'Evening', pos: { x: -32, z: -208 }, activity: 'Filing stories before dusk deadline', faceYaw: 0.2 },
      { period: 'Night', pos: { x: -30, z: -206 }, activity: 'Verifying sources over highland coffee', faceYaw: 0.4 },
    ],
    quickPrompts: [
      {
        label: 'Habari Neema, what did you find?',
        playerText: 'Habari Neema, what’s inside Kibo’s eviction file?',
        reply: 'Shell companies routing through Enterprise Yard straight to a dissolved 2016 deed — Uncle Samuel’s Jacaranda Ledger. If we find the original, Kibo’s claim collapses.',
        lang: 'en',
      },
      {
        label: 'Unaamini Inspector Grace?',
        playerText: 'Je, unaamini Inspector Grace wa Westgate?',
        reply: 'Ndiyo — Grace ni mkali lakini hapendi rushwa. Give her solid paper, not rumors, and she will move mountains.',
        lang: 'sw',
      },
      {
        label: 'Stay safe up here, sis',
        playerText: 'Take care of yourself up here in Karen-Ridge.',
        reply: 'Usijali, bro. Journalists run on stubbornness and Kenyan AA espresso. Just watch yourself around Hassan Karanja.',
        lang: 'sheng',
      },
    ],
    decisionReactions: {
      'dec_loyalty:tell_grace': 'Passing that customs stub to Grace gave my article bulletproof backing. Proud of you.',
      'dec_david:confront_david': 'That was the hardest call imaginable, Juma. Total accountability — no exceptions.',
      'dec_david:forgive_david': 'I’m still angry at David for ten years of silence… but if he testifies honestly, I’ll print his courage too.',
      'dec_final:ending_people': 'Front page across East Africa! Uncle Samuel’s ledger is finally free.',
      'dec_final:ending_empire': 'A corner office at Kibo? Don’t expect me to clap when you write us a check, Juma.',
      'dec_final:ending_shadow': 'You saved the shops, bro… I just wish the public got the full story too.',
    },
  },
  {
    id: 'hassan',
    name: 'Hassan Karanja',
    occupation: 'CEO · Kibo Holdings',
    roleTag: 'Tycoon · Antagonist / Patron',
    districtId: 'commercial',
    locationLabel: 'Kibo Holdings Tower · Westgate',
    personality: 'Charismatic, immaculate, persuasive visionary who believes ruthless progress justifies bending old rules.',
    bio: 'Architect of Westgate’s shimmering glass skyline. Ten years ago he absorbed Samuel’s transport co-op — now he wants Central District’s core for the Ring-Road project.',
    voiceName: 'Fenrir',
    accentColor: '#f59e0b',
    greeting:
      'Welcome to Westgate, Juma. Look up at those towers — ambition built them, not committees. Let’s see whether you think like a passenger or an owner.',
    appearance: {
      gender: 'male',
      skinColor: '#633c24',
      hairStyle: 'fade',
      hairColor: '#27272a',
      topColor: '#111827',
      topPattern: 'blazer',
      accentColor: '#f59e0b',
      pantsColor: '#0f172a',
      shoeColor: '#271a12',
      heightScale: 1.07,
      hasGlasses: true,
      hasBeard: true,
      hasWatch: true,
    },
    homePos: { x: -202, z: -18 },
    routines: [
      { period: 'Morning', pos: { x: -202, z: -18 }, activity: 'Reviewing Westgate skyline plans', faceYaw: Math.PI * 0.5 },
      { period: 'Afternoon', pos: { x: -200, z: -24 }, activity: 'Briefing directors outside Kibo lobby', faceYaw: Math.PI * 0.45 },
      { period: 'Evening', pos: { x: -202, z: -16 }, activity: 'Watching gold glass reflections at dusk', faceYaw: Math.PI * 0.55 },
      { period: 'Night', pos: { x: -203, z: -22 }, activity: 'Taking late international calls', faceYaw: Math.PI * 0.5 },
    ],
    quickPrompts: [
      {
        label: 'Why evict Soko Market?',
        playerText: 'Why does Kibo want to demolish Duka Row and Soko Market?',
        reply: 'Cities evolve or they stagnate, Juma. New transit stations triple commerce — sentimentalists always complain until the glass catches the sun.',
        lang: 'en',
      },
      {
        label: 'What happened to Samuel?',
        playerText: 'Tell me straight — what happened to my uncle ten years ago?',
        reply: 'Samuel had vision without capital. When the creditors knocked, Kibo Holdings kept the freight moving. Even David agreed at the time.',
        lang: 'en',
      },
      {
        label: 'Biashara iko aje Westgate?',
        playerText: 'Biashara iko aje hapa Westgate?',
        reply: 'Inang’aa kama dhahabu. Step inside Kibo’s marble lobby if you want a taste of real scale.',
        lang: 'sw',
      },
    ],
    decisionReactions: {
      'dec_business:support_hassan': 'You picked the winning table, Juma. Expect larger margins ahead.',
      'dec_business:support_zuri': 'Charity makes fine speeches and empty pockets. Don’t come asking for credit when Zuri’s trucks stall.',
      'dec_final:ending_empire': 'Partner! The brass plaque beside my office is already engraved with your name.',
      'dec_final:ending_people': 'Lawyers will tie this audit up for years, Juma… though I admit you played a bolder hand than I expected.',
      'dec_final:ending_shadow': 'A signed moratorium for silence. Brutally practical — almost worthy of Kibo.',
    },
  },
  {
    id: 'zuri',
    name: 'Zuri Odhiambo',
    occupation: 'Director · Enterprise Freight Co-op',
    roleTag: 'Co-op Leader · Ally',
    districtId: 'industrial',
    locationLabel: 'Enterprise Depot · Industrial',
    personality: 'Direct, fearless, pragmatic engineer who speaks with wrench-in-hand honesty and rallies working drivers.',
    bio: 'Rebuilt what remained of Samuel’s driver union inside Enterprise Industrial yard. Fights daily to keep independent matatus and freight trucks rolling.',
    voiceName: 'Kore',
    accentColor: '#fb923c',
    greeting:
      'Karibu Enterprise Yard! Mind the forklift lanes, Juma. If Hassan sent you to offer pennies for our bays, save your breath — otherwise grab a coffee and talk.',
    appearance: {
      gender: 'female',
      skinColor: '#4c2d1b',
      hairStyle: 'afro',
      hairColor: '#14110f',
      topColor: '#c2410c',
      topPattern: 'hoodie',
      accentColor: '#fed7aa',
      pantsColor: '#1f2937',
      shoeColor: '#292524',
      heightScale: 1.01,
      hasApron: true,
      apronColor: '#334155',
    },
    homePos: { x: 194, z: -18 },
    routines: [
      { period: 'Morning', pos: { x: 194, z: -18 }, activity: 'Dispatching early morning cargo rigs', faceYaw: -0.4 },
      { period: 'Afternoon', pos: { x: 198, z: -16 }, activity: 'Checking container manifests', faceYaw: -0.2 },
      { period: 'Evening', pos: { x: 194, z: -20 }, activity: 'Inspecting depot gates before shift change', faceYaw: -0.5 },
      { period: 'Night', pos: { x: 195, z: -18 }, activity: 'Watching the cranes near Warehouse Seven', faceYaw: 0.8 },
    ],
    quickPrompts: [
      {
        label: 'How does the Co-op work?',
        playerText: 'Tell me about the Enterprise Matatu and Freight Co-op.',
        reply: 'Drivers pool maintenance, share fair route schedules, and own the yard together. Free tune-ups right down at our green Auto Garage bay.',
        lang: 'en',
      },
      {
        label: 'What’s inside Warehouse 07?',
        playerText: 'What is Kibo hiding inside Warehouse Seven?',
        reply: 'Locked bonded cargo that only moves after midnight. No driver from our union is allowed inside the fence — suspicious as hell.',
        lang: 'en',
      },
      {
        label: 'Kazi iko aje leo?',
        playerText: 'Kazi iko aje hapa industrial area?',
        reply: 'Moto kabisa! Umoja ni nguvu — as long as our axles spin, Kibo cannot starve this city.',
        lang: 'sw',
      },
    ],
    decisionReactions: {
      'dec_business:support_zuri': 'You chose grease and honor over marble. Every mechanic in Enterprise has your back.',
      'dec_business:support_hassan': 'Save the polite smile, Juma. You took Kibo’s check while my drivers fight for diesel.',
      'dec_trust:distrust_baraka': 'Good instinct ignoring harbor brokers. Clean hands win long fights.',
      'dec_final:ending_people': 'The rail siding stays ours! Every truck horn on the highway today is for you!',
    },
  },
  {
    id: 'baraka',
    name: 'Baraka Mwangi',
    occupation: 'Harbor Broker & Fixer',
    roleTag: 'Wildcard · Pwani Pier',
    districtId: 'coastal',
    locationLabel: 'Old Dhow Pier · Pwani Coast',
    personality: 'Cool, enigmatic coastal negotiator who weighs every secret against the tide and prefers clever truces over brawls.',
    bio: 'Knows every shipping clerk from Enterprise siding to Pwani’s coral reef. Serves neither Hassan nor Inspector Grace — only survival and leverage.',
    voiceName: 'Charon',
    accentColor: '#38bdf8',
    greeting:
      'Ah, ocean breeze suits a highland newcomer. I’m Baraka. Out here on Old Dhow Pier, secrets travel faster than lateen sails.',
    appearance: {
      gender: 'male',
      skinColor: '#6f452a',
      hairStyle: 'cornrows',
      hairColor: '#18181b',
      topColor: '#0369a1',
      topPattern: 'kitenge',
      accentColor: '#e0f2fe',
      pantsColor: '#e7dfd1',
      shoeColor: '#78350f',
      heightScale: 1.03,
      hasGlasses: true,
      hasBeard: true,
      hasNecklace: true,
    },
    homePos: { x: 36, z: 238 },
    routines: [
      { period: 'Morning', pos: { x: 36, z: 238 }, activity: 'Watching dhows launch off Old Pier', faceYaw: Math.PI },
      { period: 'Afternoon', pos: { x: 36, z: 242 }, activity: 'Smoking cardamom cloves by the pilings', faceYaw: Math.PI * 0.92 },
      { period: 'Evening', pos: { x: 36, z: 240 }, activity: 'Listening to evening harbor radio', faceYaw: Math.PI },
      { period: 'Night', pos: { x: 36, z: 236 }, activity: 'Meeting quiet couriers under pier stars', faceYaw: Math.PI },
    ],
    quickPrompts: [
      {
        label: 'Whose side are you on?',
        playerText: 'Are you working for Hassan or for the city?',
        reply: 'I work for the tide, rafiki. Kings shout, investigators file folders, and the ocean swallows both. Smart brokers survive the splash.',
        lang: 'en',
      },
      {
        label: 'Rada ya pwani ni gani?',
        playerText: 'Rada ya bahari iko aje leo?',
        reply: 'Bahari imetulia, upepo safi. Enjoy the view while you can — the storm inside Kibo’s ledger is heading straight back to CBD.',
        lang: 'sheng',
      },
      {
        label: 'Tell me about these dhows',
        playerText: 'Who builds the wooden sailboats out in Pwani Bay?',
        reply: 'Mzee Omar Bakari up near Pwani Spice Café. He carved boats for thirty years — and knew your uncle Samuel better than most.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_trust:trust_baraka': 'See? My word was worth every shilling. East gate opened like butter.',
      'dec_trust:distrust_baraka': 'Still breathing after running Warehouse Seven the hard way? Respect, kid.',
      'dec_final:ending_shadow': 'A masterpiece of quiet leverage. The cedar chest sleeps safely beneath the coral.',
    },
  },
  {
    id: 'grace',
    name: 'Inspector Grace',
    occupation: 'Municipal Investigator',
    roleTag: 'Law · Civic Annex',
    districtId: 'commercial',
    locationLabel: 'Westgate Civic Annex',
    personality: 'Composed, incorruptible, sharp-eyed prosecutor building a methodical case against illegal zoning takeovers.',
    bio: 'Heads the Municipal Land & Customs Taskforce right across the avenue from Kibo Holdings, refusing every quiet buyout offered to her desk.',
    voiceName: 'Kore',
    accentColor: '#c084fc',
    greeting:
      'Good day, Juma. I’m Inspector Grace. Stay on the right side of the traffic lights — and if you come across forged customs stubs, my door is open.',
    appearance: {
      gender: 'female',
      skinColor: '#4e2f1e',
      hairStyle: 'bun',
      hairColor: '#111111',
      topColor: '#3b0764',
      topPattern: 'blazer',
      accentColor: '#d8b4fe',
      pantsColor: '#1e1b4b',
      shoeColor: '#111827',
      heightScale: 1.0,
    },
    homePos: { x: -148, z: -16 },
    routines: [
      { period: 'Morning', pos: { x: -148, z: -16 }, activity: 'Reviewing zoning petitions outside Civic Annex', faceYaw: Math.PI * 0.5 },
      { period: 'Afternoon', pos: { x: -148, z: -22 }, activity: 'Checking municipal permit logs', faceYaw: Math.PI * 0.45 },
      { period: 'Evening', pos: { x: -149, z: -18 }, activity: 'Watching Westgate evening traffic', faceYaw: Math.PI * 0.6 },
      { period: 'Night', pos: { x: -148, z: -16 }, activity: 'Preparing court briefs after hours', faceYaw: Math.PI * 0.5 },
    ],
    quickPrompts: [
      {
        label: 'Why hasn’t Kibo been stopped?',
        playerText: 'If Kibo forged the deed, why haven’t the courts stopped them?',
        reply: 'Because courts rule on notarized originals, not tea-shop rumors. Bring me the real Jacaranda Ledger and I sign the injunction before lunch.',
        lang: 'en',
      },
      {
        label: 'Haki itapatikana?',
        playerText: 'Je, kweli haki itapatikana hapa Mji Mkuu?',
        reply: 'Haki huchelewa lakini haipotei. We need citizens with courage — like your sister Neema.',
        lang: 'sw',
      },
      {
        label: 'How is security in Westgate?',
        playerText: 'Any advice for staying out of trouble in Westgate?',
        reply: 'Keep your receipts clean, watch the private towers, and never sign a contract you didn’t read twice.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_loyalty:tell_grace': 'That customs receipt unlocked two bank subpoenas. Thank you for trusting the law.',
      'dec_loyalty:protect_brian': 'A receipt disappeared from Duka Row. I hope loyalty doesn’t blind you when bigger stakes arrive.',
      'dec_final:ending_people': 'Freeze orders are stamped and served. Mji Mkuu owes you and Neema a debt.',
      'dec_final:ending_shadow': 'The evictions stopped, yes — though I still wonder where that cedar chest vanished.',
    },
  },
  {
    id: 'omar',
    name: 'Omar Bakari',
    occupation: 'Master Boatbuilder & Elder',
    roleTag: 'Keeper of Memory · Pwani',
    districtId: 'coastal',
    locationLabel: 'Pwani Spice Café · Coastal Strip',
    personality: 'Serene, poetic, wise Swahili craftsman who remembers Mji Mkuu before the glass towers rose.',
    bio: 'Lifelong friend of Juma’s late uncle Samuel. Guarded the locked cedar chest containing the Jacaranda Ledger for ten quiet years beside Pwani Bay.',
    voiceName: 'Charon',
    accentColor: '#2dd4bf',
    hasShop: 'restaurant',
    greeting:
      'Asalaam alaykum, kijana. Karibu Pwani! The sea remembers every promise made inland. Sit a while by the Spice Café and breathe the salt air.',
    appearance: {
      gender: 'male',
      skinColor: '#72492d',
      hairStyle: 'cap',
      hairColor: '#d4d4d8',
      hatColor: '#f5f0e6',
      topColor: '#f5f0e6',
      topPattern: 'solid',
      accentColor: '#0d9488',
      pantsColor: '#44403c',
      shoeColor: '#78350f',
      heightScale: 0.98,
      hasBeard: true,
    },
    homePos: { x: -30, z: 202 },
    routines: [
      { period: 'Morning', pos: { x: -30, z: 202 }, activity: 'Sipping cardamom kahawa at Spice Café', faceYaw: Math.PI },
      { period: 'Afternoon', pos: { x: -24, z: 206 }, activity: 'Inspecting teak planks by the promenade', faceYaw: Math.PI * 0.85 },
      { period: 'Evening', pos: { x: -32, z: 202 }, activity: 'Lighting coastal coral lanterns', faceYaw: Math.PI },
      { period: 'Night', pos: { x: -30, z: 202 }, activity: 'Telling sea stories under the palms', faceYaw: Math.PI * 1.1 },
    ],
    quickPrompts: [
      {
        label: 'Shikamoo Mzee Omar',
        playerText: 'Shikamoo Mzee Omar! Habari za pwani?',
        reply: 'Marahaba, mwanangu! Pwani ni shwari kabisa. Step inside the Spice Café for fresh biryani whenever the road tires you.',
        lang: 'sw',
      },
      {
        label: 'Tell me about the cedar chest',
        playerText: 'Why did Uncle Samuel leave his cedar chest with you?',
        reply: 'Because glass shatters and banks forget, kijana — but a boatbuilder keeps wood dry through any monsoon. Only the key from Warehouse Seven opens it.',
        lang: 'en',
      },
      {
        label: 'Any hidden gems nearby?',
        playerText: 'Are there quiet sights worth exploring along the coast?',
        reply: 'Walk west past the café to the Coral Lantern Shrine at the cove edge. Fishermen light it every evening for the dhows.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_david:forgive_david': 'Mercy is heavier than anger, and twice as strong. Samuel would have nodded.',
      'dec_final:ending_people': 'Truth floats at last, bright as morning foam on Pwani reef.',
      'dec_final:ending_shadow': 'My chest stays sealed beneath the tide. Guard the peace you traded for it.',
    },
  },

  // =========================================================
  // THE MJI MKUU CHRONICLES CHARACTERS
  // =========================================================
  {
    id: 'malik',
    name: 'Malik',
    occupation: 'Transport Entrepreneur',
    roleTag: 'Transport · Independent Network',
    districtId: 'cbd',
    locationLabel: 'Central Grand Station',
    personality: 'Energetic, ambitious, fiercely loyal to drivers and street commuters, building an independent transit syndicate.',
    bio: 'Pioneering an expanding regional matatu and logistics fleet. Partners with Juma to connect every corner of Mji Mkuu while standing up against corporate monopolies.',
    voiceName: 'Puck',
    accentColor: '#38bdf8',
    greeting:
      'Karibu Mji Mkuu, Juma! Good to see you back on the avenues. Central Station is packed and our route network is ready to move.',
    appearance: {
      gender: 'male',
      skinColor: '#3c2012',
      hairStyle: 'cap',
      hairColor: '#100c0a',
      hatColor: '#0ea5e9',
      topColor: '#0284c7',
      topPattern: 'blazer',
      accentColor: '#38bdf8',
      pantsColor: '#1e293b',
      shoeColor: '#f8fafc',
      hasWatch: true,
      hasMustache: true,
    },
    homePos: { x: 58, z: 110 },
    routines: [
      { period: 'Morning', pos: { x: 58, z: 110 }, activity: 'Checking departure boards', faceYaw: Math.PI * 0.25 },
      { period: 'Afternoon', pos: { x: 62, z: 114 }, activity: 'Coordinating matatu dispatch', faceYaw: Math.PI * 0.5 },
      { period: 'Evening', pos: { x: 58, z: 110 }, activity: 'Reviewing daily route tallies', faceYaw: Math.PI * 0.25 },
      { period: 'Night', pos: { x: 55, z: 108 }, activity: 'Meeting shift mechanics', faceYaw: 0 },
    ],
    quickPrompts: [
      {
        label: 'Habari ya routes, Malik?',
        playerText: 'How are the matatu routes running this morning?',
        reply: 'Barabara ni safi! We have 35 stages humming from Kenyatta Ave to Eastlands. Corporate tycoons want our licenses, but the commuters stand with us.',
        lang: 'sheng',
      },
      {
        label: 'Tell me about the transport network',
        playerText: 'What is your vision for Mji Mkuu transit?',
        reply: 'An independent grid owned by the people who drive it. Fast express lanes, honest fares, and Nganyas that show the pride of this metropolis.',
        lang: 'en',
      },
      {
        label: 'My father’s business records',
        playerText: 'Did your drivers ever hear about my father’s transport agreement?',
        reply: 'The old highland pact? Yes, brother. Before the towers went up, your father signed with the original drivers’ union. Some people would pay fortunes to keep those papers buried.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_chron_s1:partner_victor': 'You sat with Victor Mbele, Juma? Don’t let corporate chrome blind you to who keeps the city moving.',
      'dec_chron_s1:partner_malik_nadia': 'Umoja ni nguvu! With Nadia’s strategy and our drivers on the road, nobody can squeeze us off the boulevard.',
    },
  },
  {
    id: 'nadia',
    name: 'Nadia',
    occupation: 'Business Strategist',
    roleTag: 'Finance & Commercial Strategy',
    districtId: 'commercial',
    locationLabel: 'Westgate Galleria',
    personality: 'Sharp, analytical, sophisticated financial strategist who sees through corporate smoke and municipal shell games.',
    bio: 'Advises Juma on commercial property acquisitions, logistics contracts, and corporate investments while keeping her own visionary ambitions in play.',
    voiceName: 'Zephyr',
    accentColor: '#34d399',
    greeting:
      'Good to see you, Juma. The commercial markets in Westgate and Upper Hill are volatile. Let’s make sure every contract we sign holds real equity.',
    appearance: {
      gender: 'female',
      skinColor: '#5c3826',
      hairStyle: 'braids',
      hairColor: '#120f0d',
      topColor: '#059669',
      topPattern: 'blazer',
      accentColor: '#34d399',
      pantsColor: '#0f172a',
      shoeColor: '#f1f5f9',
      hasWatch: true,
      hasEarrings: true,
    },
    homePos: { x: -200, z: 24 },
    routines: [
      { period: 'Morning', pos: { x: -200, z: 24 }, activity: 'Reviewing market balance sheets', faceYaw: -Math.PI * 0.5 },
      { period: 'Afternoon', pos: { x: -204, z: 28 }, activity: 'Client negotiations at Galleria café', faceYaw: 0 },
      { period: 'Evening', pos: { x: -200, z: 24 }, activity: 'Auditing zoning filings', faceYaw: -Math.PI * 0.5 },
      { period: 'Night', pos: { x: -196, z: 20 }, activity: 'Overseeing executive portfolios', faceYaw: Math.PI },
    ],
    quickPrompts: [
      {
        label: 'Market update, Nadia?',
        playerText: 'What does the Westgate commercial landscape look like?',
        reply: 'High yields, high risk. Victor Mbele is acquiring development rights along the expressway, but Kibo Holdings still holds prime retail concessions.',
        lang: 'en',
      },
      {
        label: 'Auditing my father’s records',
        playerText: 'Can you analyze the historical documents my father left behind?',
        reply: 'The structure of the agreement is brilliant: a reciprocal equity clause between highland cooperatives and civic authorities. If valid, you hold legal claims worth millions.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_chron_s1:partner_victor': 'Victor’s capital is vast, but read the covenants carefully. He never offers a seat without taking collateral.',
      'dec_chron_s1:partner_malik_nadia': 'A prudent, sustainable move. Maintaining operational independence preserves our strategic leverage for Season 2.',
    },
  },
  {
    id: 'victor',
    name: 'Victor Mbele',
    occupation: 'Property Developer',
    roleTag: 'Tycoon · Mbele Developments',
    districtId: 'upper_hill',
    locationLabel: 'Prism Diagrid Plaza',
    personality: 'Commanding, impatient with sentimentality, architectural visionary who believes steel, glass, and capital define the future.',
    bio: 'Chairman of Mbele Developments. Controls high-rise towers across Westlands and Upper Hill, seeking to modernize Mji Mkuu into a world-class financial hub.',
    voiceName: 'Charon',
    accentColor: '#f59e0b',
    greeting:
      'Juma. Welcome to Upper Hill. Look down from here — this metropolis belongs to those who build with steel, not those who look backward.',
    appearance: {
      gender: 'male',
      skinColor: '#452615',
      hairStyle: 'fade',
      hairColor: '#171412',
      topColor: '#b45309',
      topPattern: 'blazer',
      accentColor: '#f59e0b',
      pantsColor: '#0f172a',
      shoeColor: '#1e293b',
      hasWatch: true,
      hasBeard: true,
    },
    homePos: { x: -340, z: 270 },
    routines: [
      { period: 'Morning', pos: { x: -340, z: 270 }, activity: 'Inspecting diagrid plaza atrium', faceYaw: Math.PI * 0.75 },
      { period: 'Afternoon', pos: { x: -344, z: 274 }, activity: 'Meeting international investors', faceYaw: Math.PI },
      { period: 'Evening', pos: { x: -340, z: 270 }, activity: 'Surveying Upper Hill skyline', faceYaw: Math.PI * 0.75 },
      { period: 'Night', pos: { x: -336, z: 268 }, activity: 'Private boardroom briefings', faceYaw: 0 },
    ],
    quickPrompts: [
      {
        label: 'Why Upper Hill, Mheshimiwa?',
        playerText: 'Why build the city’s highest towers up here in Upper Hill?',
        reply: 'CBD is heritage; Upper Hill is power. Every multinational bank and technology exchange wants floor space in our diagrid monoliths.',
        lang: 'en',
      },
      {
        label: 'The Westlands project',
        playerText: 'What are your plans for the Acacia Roundabout sector?',
        reply: 'A mixed-use commercial crown. Office towers, transit sky-bridges, and luxury retail. Those who partner early share the highest dividend.',
        lang: 'en',
      },
    ],
    decisionReactions: {
      'dec_chron_s1:partner_victor': 'Welcome to the apex, Juma. Together we will redraw Mji Mkuu’s skyline from the penthouse down.',
      'dec_chron_s1:partner_malik_nadia': 'Disappointing sentimentality. Small shops and dusty stages will never build an empire, my friend.',
    },
  },
  {
    id: 'kito',
    name: 'Kito',
    occupation: 'Childhood Friend',
    roleTag: 'Old Friend · Confidant',
    districtId: 'residential',
    locationLabel: 'Kilimani Heights',
    personality: 'Warm, street-smart, slightly restless, loyal to childhood memories but eager to make quick money.',
    bio: 'Grew up with Juma in the highlands before moving to Mji Mkuu. Knows Juma’s roots better than anyone, providing honest feedback and street reality.',
    voiceName: 'Puck',
    accentColor: '#e11d48',
    greeting:
      'Juma! Bro! You’re really back! Man, seeing you standing here makes this city feel like home again. How long has it been?',
    appearance: {
      gender: 'male',
      skinColor: '#532f1b',
      hairStyle: 'locs',
      hairColor: '#14110f',
      topColor: '#e11d48',
      topPattern: 'hoodie',
      accentColor: '#fb7185',
      pantsColor: '#1e293b',
      shoeColor: '#f43f5e',
      hasWatch: true,
    },
    homePos: { x: 30, z: 74 },
    routines: [
      { period: 'Morning', pos: { x: 30, z: 74 }, activity: 'Chai under the Kilimani jacarandas', faceYaw: Math.PI * 0.3 },
      { period: 'Afternoon', pos: { x: 26, z: 78 }, activity: 'Chatting with neighborhood mechanics', faceYaw: 0 },
      { period: 'Evening', pos: { x: 30, z: 74 }, activity: 'Listening to street music', faceYaw: Math.PI * 0.3 },
      { period: 'Night', pos: { x: 34, z: 70 }, activity: 'Catching evening breeze by the apartments', faceYaw: Math.PI },
    ],
    quickPrompts: [
      {
        label: 'Mambo vipi, Kito?',
        playerText: 'How have you been surviving in Kilimani?',
        reply: 'Niko poa sana, bro! Kilimani is quieter than CBD, but the rent never sleeps. I’ve been hustling deliveries and helping local car owners.',
        lang: 'sheng',
      },
      {
        label: 'Do you remember our old village?',
        playerText: 'Does anything here remind you of where we grew up?',
        reply: 'The jacaranda trees when they drop purple blossoms in October. Your dad used to tell us stories under those trees. I’m glad you came back to finish what he started.',
        lang: 'en',
      },
    ],
  },
  {
    id: 'mama_zawadi',
    name: 'Mama Zawadi',
    occupation: 'Community Leader',
    roleTag: 'Community Elder · Soko Voice',
    districtId: 'cbd',
    locationLabel: 'Soko Market Row',
    personality: 'Wise, maternal, fearless in negotiations with municipal authorities, deeply respected by shopkeepers and street vendors.',
    bio: 'Elected chairperson of the Soko and Duka Row Vendors Association. Fought eviction threats for decades and keeps Juma grounded in community welfare.',
    voiceName: 'Kore',
    accentColor: '#84cc16',
    greeting:
      'Karibu nyumbani, mwanangu. I remember when you were small enough to hide behind your father’s spice crates. Don’t let these tall glass towers steal your soul.',
    appearance: {
      gender: 'female',
      skinColor: '#422415',
      hairStyle: 'headwrap',
      hairColor: '#120f0d',
      headwrapColor: '#65a30d',
      topColor: '#84cc16',
      topPattern: 'kitenge',
      accentColor: '#bef264',
      pantsColor: '#1c1917',
      shoeColor: '#78716c',
      hasEarrings: true,
      hasNecklace: true,
    },
    homePos: { x: 20, z: -28 },
    routines: [
      { period: 'Morning', pos: { x: 20, z: -28 }, activity: 'Inspecting fresh produce crates', faceYaw: -Math.PI * 0.25 },
      { period: 'Afternoon', pos: { x: 18, z: -24 }, activity: 'Arbitrating vendor disputes', faceYaw: 0 },
      { period: 'Evening', pos: { x: 20, z: -28 }, activity: 'Evening tea with duka elders', faceYaw: -Math.PI * 0.25 },
      { period: 'Night', pos: { x: 22, z: -32 }, activity: 'Locking market storage lockers', faceYaw: Math.PI },
    ],
    quickPrompts: [
      {
        label: 'Shikamoo, Mama Zawadi',
        playerText: 'Shikamoo, Mama Zawadi. How is Soko Market holding up?',
        reply: 'Marahaba, kijana! Soko is standing strong. The developers send surveyors every month, but we have forty years of community roots in this red soil.',
        lang: 'sw',
      },
      {
        label: 'My father’s legacy',
        playerText: 'What was my father really like when you worked together?',
        reply: 'He believed a city without its ordinary people is just cold concrete. He wrote that into his ledger, and he defended our leases with his own savings.',
        lang: 'en',
      },
    ],
  },
];

export function getNpcById(id: string): NpcProfile | undefined {
  return NPC_CATALOG.find((n) => n.id === id);
}

/**
 * Picks the most relevant decision reaction line for an NPC, if any.
 */
export function getLatestNpcDecisionReaction(
  npc: NpcProfile,
  story?: StoryState | null
): string | null {
  if (!npc.decisionReactions || !story) return null;
  const order: Array<[keyof StoryState['decisions'], string | undefined]> = [
    ['dec_final', story.decisions.dec_final],
    ['dec_david', story.decisions.dec_david],
    ['dec_trust', story.decisions.dec_trust],
    ['dec_business', story.decisions.dec_business],
    ['dec_loyalty', story.decisions.dec_loyalty],
  ];
  for (const [dId, opt] of order) {
    if (!opt) continue;
    const key = `${dId}:${opt}`;
    const line = npc.decisionReactions[key];
    if (line) return line;
  }
  return null;
}

/**
 * Picks the best predefined local reply when playing offline, reacting to story state when relevant.
 */
export function matchOfflineReply(
  npc: NpcProfile,
  playerInput: string,
  story?: StoryState | null
): string {
  const low = playerInput.toLowerCase();

  // Check if input matches a quickPrompt directly
  const exact = npc.quickPrompts.find(
    (q) => q.playerText.toLowerCase() === low.trim() || q.label.toLowerCase() === low.trim()
  );
  if (exact) return exact.reply;

  if (
    low.includes('ledger') ||
    low.includes('samuel') ||
    low.includes('decision') ||
    low.includes('choice') ||
    low.includes('kibo') ||
    low.includes('story')
  ) {
    const reaction = getLatestNpcDecisionReaction(npc, story);
    if (reaction) return reaction;
  }

  if (low.includes('chakula') || low.includes('food') || low.includes('eat') || low.includes('hungry') || low.includes('pilau') || low.includes('biryani')) {
    return npc.id === 'amina' || npc.id === 'omar'
      ? 'Karibu mezani! Tuna nyama choma, pilau ya nazi, na Pwani biryani moto. Open the menu to order anytime!'
      : 'Head to Amina’s Kitchen on Central Avenue or Pwani Spice Café by the ocean for the best food in Mji Mkuu!';
  }
  if (low.includes('gari') || low.includes('car') || low.includes('taxi') || low.includes('drive') || low.includes('boda')) {
    return npc.id === 'kevin'
      ? 'Walk right up to any parked car or my yellow taxi and press Enter Vehicle! Remember to watch the traffic lights.'
      : 'You’ll find parked vehicles across every district, or chat with Kevin at the Central Taxi Rank.';
  }
  if (low.includes('nguo') || low.includes('cloth') || low.includes('shirt') || low.includes('shop') || low.includes('duka')) {
    return npc.id === 'brian'
      ? 'Nina kitenge kali, hoodie, na blazer safi! Tap Open Shop right here or step inside my duka.'
      : 'Check out Brian’s Duka on the west side of Central Avenue — fresh kitenge and street styles.';
  }
  if (low.includes('petrol') || low.includes('fuel') || low.includes('garage') || low.includes('repair')) {
    return 'Safari Petrol sits west on the CBD boulevard, and Enterprise Auto Garage on the East Highway offers free tune-ups and first aid.';
  }
  if (low.includes('pwani') || low.includes('beach') || low.includes('ocean') || low.includes('coast')) {
    return 'Follow Central Avenue straight south past Kilimani to reach Pwani Coastal Strip, the Spice Café, and Old Dhow Pier.';
  }
  if (low.includes('sasa') || low.includes('habari') || low.includes('mambo') || low.includes('niaje') || low.includes('vipi') || low.includes('shikamoo')) {
    const reaction = getLatestNpcDecisionReaction(npc, story);
    if (reaction && Math.random() < 0.45) return reaction;
    return npc.quickPrompts[0]?.reply || npc.greeting;
  }
  if (low.includes('asante') || low.includes('thanks') || low.includes('thank') || low.includes('bye') || low.includes('kwaheri')) {
    return 'Karibu sana! Safe travels across Mji Mkuu — see you around.';
  }
  const idx = Math.abs(low.length) % npc.quickPrompts.length;
  return npc.quickPrompts[idx].reply;
}
