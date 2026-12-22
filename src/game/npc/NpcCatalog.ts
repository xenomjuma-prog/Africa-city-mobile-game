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
    personality: 'Calm, welcoming, observant guide who knows every corner of Mji Mkuu.',
    bio: 'Longtime resident of Mji Mkuu who welcomes newcomers around Uhuru Plaza and Central Avenue.',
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
        label: 'How do I get around Mji Mkuu?',
        playerText: 'What is the best way to explore the city districts?',
        reply: 'Walk Central Avenue for shops and cafés, or hop on a matatu, taxi, or Metro-Rail to reach the outer districts quickly.',
        lang: 'en',
      },
      {
        label: 'Rada ni gani leo?',
        playerText: 'Rada ni gani leo mtaa?',
        reply: 'Mtaa iko safi kabisa! All ten districts and highways are open — explore at your own pace.',
        lang: 'sheng',
      },
    ],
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
        reply: 'Poa sana! Natafuta vitenge vya rangi nzuri za collection mpya. Soko Market is always bursting with life and color.',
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
  },

  // =========================================================
  // CITY RESIDENTS & DISTRICT FIGURES
  // =========================================================
  {
    id: 'neema',
    name: 'Neema',
    occupation: 'Investigative Journalist',
    roleTag: 'Press · Karen-Ridge',
    districtId: 'suburban',
    locationLabel: 'Karen-Ridge Press Desk',
    personality: 'Fearless, sharp-eyed, principled reporter covering Mji Mkuu civic life.',
    bio: 'Runs an independent press desk in Karen-Ridge reporting on growth, infrastructure, and neighborhood voices across Mji Mkuu.',
    voiceName: 'Zephyr',
    accentColor: '#34d399',
    greeting:
      'Karibu Karen-Ridge! Quiet hills, crisp air, and plenty happening down in the city below.',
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
      { period: 'Morning', pos: { x: -30, z: -206 }, activity: 'Sorting press notes in Karen-Ridge', faceYaw: 0.35 },
      { period: 'Afternoon', pos: { x: -24, z: -202 }, activity: 'Checking notes beneath the jacarandas', faceYaw: 0.6 },
      { period: 'Evening', pos: { x: -32, z: -208 }, activity: 'Filing stories before dusk deadline', faceYaw: 0.2 },
      { period: 'Night', pos: { x: -30, z: -206 }, activity: 'Verifying sources over highland coffee', faceYaw: 0.4 },
    ],
    quickPrompts: [
      {
        label: 'Habari Neema, how is the beat?',
        playerText: 'What is making headlines across Mji Mkuu?',
        reply: 'Transit upgrades, new skyline towers in Upper Hill, and coastal trade down at Pwani Bay. Every district has its own story.',
        lang: 'en',
      },
      {
        label: 'Unaamini Inspector Grace?',
        playerText: 'Je, unaamini Inspector Grace wa Westgate?',
        reply: 'Ndiyo — Grace ni mkali na anapenda haki. She keeps her desk by the Westgate Civic Annex.',
        lang: 'sw',
      },
      {
        label: 'Stay safe up here',
        playerText: 'Take care of yourself up here in Karen-Ridge.',
        reply: 'Asante! Enjoy the hillside views and stop by anytime.',
        lang: 'en',
      },
    ],
  },
  {
    id: 'hassan',
    name: 'Hassan Karanja',
    occupation: 'Commercial Executive',
    roleTag: 'Westgate Business',
    districtId: 'commercial',
    locationLabel: 'Westgate Tower Plaza',
    personality: 'Charismatic, immaculate, persuasive visionary focused on Westgate’s skyline.',
    bio: 'Senior commercial executive overseeing high-rise towers and retail plazas in Westgate.',
    voiceName: 'Fenrir',
    accentColor: '#f59e0b',
    greeting:
      'Welcome to Westgate. Look up at those towers — ambition built them, not committees.',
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
      { period: 'Afternoon', pos: { x: -200, z: -24 }, activity: 'Briefing directors outside the lobby', faceYaw: Math.PI * 0.45 },
      { period: 'Evening', pos: { x: -202, z: -16 }, activity: 'Watching gold glass reflections at dusk', faceYaw: Math.PI * 0.55 },
      { period: 'Night', pos: { x: -203, z: -22 }, activity: 'Taking late international calls', faceYaw: Math.PI * 0.5 },
    ],
    quickPrompts: [
      {
        label: 'How is Westgate growing?',
        playerText: 'How is commercial development moving in Westgate?',
        reply: 'Cities evolve or they stagnate. Transit stations and glass towers keep Mji Mkuu connected to the whole region.',
        lang: 'en',
      },
      {
        label: 'Biashara iko aje Westgate?',
        playerText: 'Biashara iko aje hapa Westgate?',
        reply: 'Inang’aa kama dhahabu. Westgate stays busy from dawn until midnight.',
        lang: 'sw',
      },
    ],
  },
  {
    id: 'zuri',
    name: 'Zuri Odhiambo',
    occupation: 'Director · Enterprise Freight Co-op',
    roleTag: 'Co-op Leader · Ally',
    districtId: 'industrial',
    locationLabel: 'Enterprise Depot · Industrial',
    personality: 'Direct, fearless, pragmatic engineer who speaks with wrench-in-hand honesty and rallies working drivers.',
    bio: 'Coordinates independent matatu maintenance and freight schedules inside Enterprise Industrial yard.',
    voiceName: 'Kore',
    accentColor: '#fb923c',
    greeting:
      'Karibu Enterprise Yard! Mind the forklift lanes, and stop by the Auto Garage bay whenever you need a quick tune-up.',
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
      { period: 'Night', pos: { x: 195, z: -18 }, activity: 'Checking evening crane shifts', faceYaw: 0.8 },
    ],
    quickPrompts: [
      {
        label: 'How does the Co-op work?',
        playerText: 'Tell me about the Enterprise Matatu and Freight Co-op.',
        reply: 'Drivers pool maintenance, share fair route schedules, and own the yard together. Free tune-ups right down at our green Auto Garage bay.',
        lang: 'en',
      },
      {
        label: 'Kazi iko aje leo?',
        playerText: 'Kazi iko aje hapa industrial area?',
        reply: 'Moto kabisa! Umoja ni nguvu — our rigs keep Mji Mkuu supplied around the clock.',
        lang: 'sw',
      },
    ],
  },
  {
    id: 'baraka',
    name: 'Baraka Mwangi',
    occupation: 'Harbor Broker & Fixer',
    roleTag: 'Wildcard · Pwani Pier',
    districtId: 'coastal',
    locationLabel: 'Old Dhow Pier · Pwani Coast',
    personality: 'Cool, enigmatic coastal negotiator who weighs every secret against the tide and prefers clever truces over brawls.',
    bio: 'Knows every shipping clerk and dock route along Pwani Coast’s Old Dhow Pier.',
    voiceName: 'Charon',
    accentColor: '#38bdf8',
    greeting:
      'Ah, ocean breeze suits a traveler. I’m Baraka. Out here on Old Dhow Pier, the tide sets the pace.',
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
      { period: 'Afternoon', pos: { x: 36, z: 242 }, activity: 'Relaxing by the timber pilings', faceYaw: Math.PI * 0.92 },
      { period: 'Evening', pos: { x: 36, z: 240 }, activity: 'Listening to evening harbor radio', faceYaw: Math.PI },
      { period: 'Night', pos: { x: 36, z: 236 }, activity: 'Watching lanterns across Pwani Bay', faceYaw: Math.PI },
    ],
    quickPrompts: [
      {
        label: 'Rada ya pwani ni gani?',
        playerText: 'Rada ya bahari iko aje leo?',
        reply: 'Bahari imetulia, upepo safi. Enjoy the coastal breeze and fresh seafood down by the promenade.',
        lang: 'sheng',
      },
      {
        label: 'Tell me about these dhows',
        playerText: 'Who builds the wooden sailboats out in Pwani Bay?',
        reply: 'Mzee Omar Bakari up near Pwani Spice Café. He carved boats along this shoreline for thirty years.',
        lang: 'en',
      },
    ],
  },
  {
    id: 'grace',
    name: 'Inspector Grace',
    occupation: 'Municipal Investigator',
    roleTag: 'Law · Civic Annex',
    districtId: 'commercial',
    locationLabel: 'Westgate Civic Annex',
    personality: 'Composed, incorruptible, sharp-eyed prosecutor building a methodical case against illegal zoning takeovers.',
    bio: 'Serves at the Municipal Land & Customs Taskforce office in Westgate Civic Annex.',
    voiceName: 'Kore',
    accentColor: '#c084fc',
    greeting:
      'Good day. I’m Inspector Grace at the Westgate Civic Annex. Stay safe on the roads and enjoy Mji Mkuu.',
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
        label: 'Haki itapatikana?',
        playerText: 'Je, kweli haki itapatikana hapa Mji Mkuu?',
        reply: 'Haki huchelewa lakini haipotei. Good civic work always starts with verified records.',
        lang: 'sw',
      },
      {
        label: 'How is security in Westgate?',
        playerText: 'Any advice for staying out of trouble in Westgate?',
        reply: 'Follow the traffic signals, keep your paperwork organized, and drive responsibly.',
        lang: 'en',
      },
    ],
  },
  {
    id: 'omar',
    name: 'Omar Bakari',
    occupation: 'Master Boatbuilder & Elder',
    roleTag: 'Keeper of Memory · Pwani',
    districtId: 'coastal',
    locationLabel: 'Pwani Spice Café · Coastal Strip',
    personality: 'Serene, poetic, wise Swahili craftsman who remembers Mji Mkuu before the glass towers rose.',
    bio: 'Master Swahili boatbuilder at Pwani Spice Café who remembers Mji Mkuu before the glass towers rose.',
    voiceName: 'Charon',
    accentColor: '#2dd4bf',
    hasShop: 'restaurant',
    greeting:
      'Asalaam alaykum, kijana. Karibu Pwani! Sit a while by the Spice Café and breathe the salt air.',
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
        label: 'Any hidden gems nearby?',
        playerText: 'Are there quiet sights worth exploring along the coast?',
        reply: 'Walk west past the café to the Coral Lantern Shrine at the cove edge. Fishermen light it every evening for the dhows.',
        lang: 'en',
      },
    ],
  },

  // =========================================================
  // ADDITIONAL MJI MKUU CHARACTERS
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
        reply: 'Barabara ni safi! We have 35 stages humming from Kenyatta Ave to Eastlands.',
        lang: 'sheng',
      },
      {
        label: 'Tell me about the transport network',
        playerText: 'What is your vision for Mji Mkuu transit?',
        reply: 'An independent grid owned by the people who drive it — fast express lanes, honest fares, and Nganyas that show the pride of this city.',
        lang: 'en',
      },
    ],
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
        reply: 'Westgate and Upper Hill move fast — read every contract carefully and stay sharp on the avenues.',
        lang: 'en',
      },
    ],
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
        reply: 'Marahaba, kijana! Soko is standing strong. Forty years of community roots keep this market alive.',
        lang: 'sw',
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
  _npc: NpcProfile,
  _story?: StoryState | null
): string | null {
  return null;
}

/**
 * Picks the best predefined local reply when playing offline.
 */
export function matchOfflineReply(
  npc: NpcProfile,
  playerInput: string,
  _story?: StoryState | null
): string {
  const low = playerInput.toLowerCase();

  // Check if input matches a quickPrompt directly
  const exact = npc.quickPrompts.find(
    (q) => q.playerText.toLowerCase() === low.trim() || q.label.toLowerCase() === low.trim()
  );
  if (exact) return exact.reply;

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
    return npc.quickPrompts[0]?.reply || npc.greeting;
  }
  if (low.includes('asante') || low.includes('thanks') || low.includes('thank') || low.includes('bye') || low.includes('kwaheri')) {
    return 'Karibu sana! Safe travels across Mji Mkuu — see you around.';
  }
  const idx = Math.abs(low.length) % npc.quickPrompts.length;
  return npc.quickPrompts[idx].reply;
}
