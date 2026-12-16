import * as THREE from 'three';
import type {
  DecisionId,
  MissionDef,
  MissionObjective,
  StoryState,
  VehicleType,
} from '../types';

/**
 * Creates all 25 missions of AFRICA CITY:
 *   - Chapter I (Original 3 missions preserved verbatim in IDs, objectives & rewards)
 *   - Chapter II: Rising Tide (m04–m08, Decisions I & II)
 *   - Chapter III: Salt & Secrets (m09–m12, Decision III + dynamic branching Warehouse Seven run)
 *   - Chapter IV: The Jacaranda Ledger (m13–m15, Decision IV twist + Finale Decision -> 3 Endings)
 *   - Side Stories: 10 optional open-world adventures (s01–s10, including 4 Nairobi expansion tours)
 */
export function createInitialMissions(): MissionDef[] {
  return [
    // =========================================================
    // SEASON 1 — A NEW BEGINNING (The Mji Mkuu Chronicles)
    // =========================================================
    {
      id: 'chron_s1_01',
      code: 'CH-S1-01',
      chapter: 1,
      chapterTitle: 'Season 1: A New Beginning',
      category: 'story',
      style: 'cinematic',
      title: 'Return to Mji Mkuu',
      giver: 'Malik',
      districtId: 'cbd',
      introCutsceneId: 'chron_s1_open',
      summary:
        'Juma returns to Mji Mkuu, secures affordable starter accommodation, and meets transport entrepreneur Malik inside Central Station Café.',
      rewardCash: 2200,
      rewardXp: 320,
      objectives: [
        {
          id: 'chron_01_rent_home',
          label: 'Find & rent affordable accommodation',
          description: 'Review available rooms and choose a starter home within your KSh 2,500 budget.',
          type: 'inspect',
          targetPos: { x: 52, z: 104 },
          radius: 0,
          completed: false,
        },
        {
          id: 'chron_01_visit_home',
          label: 'Step inside your new home',
          description: 'Walk to your rented apartment door in Kilimani and step inside to drop your bags.',
          type: 'reach',
          targetPos: { x: -32, z: 85.8 },
          radius: 0,
          completed: false,
        },
        {
          id: 'chron_01_meet_malik',
          label: 'Meet Malik at Central Grand Station',
          description: 'Walk to Central Grand Station and speak with Malik before heading into the café.',
          type: 'talk',
          targetNpcId: 'malik',
          targetPos: { x: 58, z: 110 },
          radius: 5.5,
          completed: false,
        },
        {
          id: 'chron_01_station_cafe',
          label: 'Enter Central Station Café to meet Malik',
          description: 'Step through the Central Station Café entrance beside the plaza and sit down with Malik inside.',
          type: 'inspect',
          targetPos: { x: 47.4, z: 112.0 },
          radius: 0,
          completed: false,
        },
      ],
    },
    {
      id: 'chron_s1_02',
      code: 'CH-S1-02',
      chapter: 1,
      chapterTitle: 'Season 1: A New Beginning',
      category: 'story',
      style: 'business',
      title: 'The Matatu Line',
      giver: 'Nadia',
      districtId: 'commercial',
      requires: ['chron_s1_01'],
      summary:
        'Meet business strategist Nadia at Westgate Galleria to review commercial ledger sheets, route permits, and matatu expansion opportunities.',
      rewardCash: 2600,
      rewardXp: 380,
      objectives: [
        {
          id: 'chron_02_meet_nadia',
          label: 'Meet Nadia at Westgate Galleria',
          description: 'Drive west to the Westgate Galleria entrance and speak with Nadia.',
          type: 'talk',
          targetNpcId: 'nadia',
          targetPos: { x: -200, z: 24 },
          radius: 6,
          completed: false,
        },
        {
          id: 'chron_02_review_permits',
          label: 'Inspect Kibo Tower commercial desk',
          description: 'Check the zoning posting board outside Kibo Holdings.',
          type: 'inspect',
          targetPos: { x: -210, z: -14 },
          radius: 8,
          completed: false,
        },
      ],
    },
    {
      id: 'chron_s1_03',
      code: 'CH-S1-03',
      chapter: 1,
      chapterTitle: 'Season 1: A New Beginning',
      category: 'story',
      style: 'investigation',
      title: 'Westlands Boardroom',
      giver: 'Amina',
      districtId: 'westlands',
      requires: ['chron_s1_02'],
      summary:
        'Meet investigative journalist Amina in Westlands to examine a disputed commercial development linked to your father’s archived deeds.',
      rewardCash: 3200,
      rewardXp: 440,
      objectives: [
        {
          id: 'chron_03_meet_amina',
          label: 'Meet Amina in Westlands',
          description: 'Head west into the Westlands commercial district to find Amina.',
          type: 'talk',
          targetNpcId: 'amina',
          targetPos: { x: -320, z: -10 },
          radius: 6.5,
          completed: false,
        },
        {
          id: 'chron_03_inspect_foundation',
          label: 'Inspect the Acacia Roundabout site',
          description: 'Check the heavy equipment parked near the fever tree acacia roundabout.',
          type: 'inspect',
          targetPos: { x: -358, z: 0 },
          radius: 10,
          completed: false,
        },
      ],
    },
    {
      id: 'chron_s1_04',
      code: 'CH-S1-04',
      chapter: 1,
      chapterTitle: 'Season 1: A New Beginning',
      category: 'story',
      style: 'decision',
      title: 'Shadow over Eastlands',
      giver: 'Victor Mbele',
      districtId: 'upper_hill',
      requires: ['chron_s1_03'],
      decisionId: 'dec_chron_s1',
      summary:
        'Attend a high-stakes meeting with property developer Victor Mbele in Upper Hill and choose your strategic alliance.',
      rewardCash: 3800,
      rewardXp: 520,
      objectives: [
        {
          id: 'chron_04_meet_victor',
          label: 'Meet Victor Mbele in Upper Hill',
          description: 'Travel south to Prism Diagrid Plaza to meet Victor Mbele.',
          type: 'talk',
          targetNpcId: 'victor',
          targetPos: { x: -340, z: 270 },
          radius: 7,
          completed: false,
        },
        {
          id: 'chron_04_decision',
          label: 'Make Season 1 Decision: Strategic Alliance',
          description: 'Choose whether to partner with Victor Mbele or stand with Malik and Nadia.',
          type: 'decision',
          decisionId: 'dec_chron_s1',
          triggerCutsceneId: 'chron_s1_04_scene',
          targetPos: { x: -340, z: 270 },
          radius: 7,
          completed: false,
        },
      ],
    },
    {
      id: 'chron_s1_05',
      code: 'CH-S1-05',
      chapter: 1,
      chapterTitle: 'Season 1: A New Beginning',
      category: 'story',
      style: 'cinematic',
      title: 'The Crossroads',
      giver: 'Malik & Nadia',
      districtId: 'cbd',
      requires: ['chron_s1_04'],
      outroCutsceneId: 'chron_s1_finale_scene',
      summary:
        'Celebrate the Season 1 milestone at Uhuru Plaza and set the stage for Season 2: The New Kings.',
      rewardCash: 4800,
      rewardXp: 680,
      objectives: [
        {
          id: 'chron_05_rally_plaza',
          label: 'Rally at Uhuru Plaza before midnight',
          description: 'Meet Malik, Nadia, and Amina beneath Mji Mkuu Tower to close Season 1.',
          type: 'reach',
          targetPos: { x: -16, z: -18 },
          radius: 9,
          completed: false,
          branchLabel: {
            'dec_chron_s1:partner_victor': 'Rally with Victor Mbele and Nadia at Uhuru Plaza before midnight',
            'dec_chron_s1:partner_malik_nadia': 'Rally with Malik, Nadia, and Amina beneath Mji Mkuu Tower before midnight',
          },
        },
      ],
    },

    // =========================================================
    // CHAPTER I — NEW ARRIVAL (Original 3 missions preserved)
    // =========================================================
    {
      id: 'm01_welcome',
      code: 'Mission 01',
      chapter: 1,
      chapterTitle: 'New Arrival',
      category: 'story',
      style: 'cinematic',
      title: 'Welcome to Mji Mkuu',
      giver: 'David',
      districtId: 'cbd',
      summary:
        'You have just arrived in the Central District. Meet David and get introduced to the key locals around Uhuru Plaza and Central Avenue.',
      rewardCash: 1500,
      rewardXp: 250,
      objectives: [
        {
          id: 'm01_explore',
          label: 'Meet David & explore the plaza',
          description: 'Walk toward Uhuru Plaza and speak with David beside Mji Mkuu Tower.',
          type: 'talk',
          targetNpcId: 'david',
          targetPos: { x: -16, z: -18 },
          radius: 5,
          completed: false,
        },
        {
          id: 'm01_brian',
          label: 'Meet the shopkeeper',
          description: "Head south along Central Avenue and talk to Brian at Brian's Duka.",
          type: 'talk',
          targetNpcId: 'brian',
          targetPos: { x: -16.8, z: 18 },
          radius: 5,
          completed: false,
        },
        {
          id: 'm01_kevin',
          label: 'Speak with the taxi operator',
          description: 'Visit Kevin at the Central Taxi Rank just south of the dukas.',
          type: 'talk',
          targetNpcId: 'kevin',
          targetPos: { x: -13.5, z: 46 },
          radius: 5,
          completed: false,
        },
        {
          id: 'm01_amina',
          label: 'Visit the restaurant',
          description: "Cross the avenue east to Amina's Kitchen and greet Amina.",
          type: 'talk',
          targetNpcId: 'amina',
          targetPos: { x: 14.5, z: 20 },
          radius: 5,
          completed: false,
        },
        {
          id: 'm01_meet',
          label: 'Reach the meeting point',
          description: 'Return to the golden beacon at Uhuru Plaza to wrap up your welcome tour.',
          type: 'reach',
          targetPos: { x: -18, z: -18 },
          radius: 4.5,
          completed: false,
        },
      ],
    },
    {
      id: 'm02_cruiser',
      code: 'Mission 02',
      chapter: 1,
      chapterTitle: 'New Arrival',
      category: 'story',
      style: 'driving',
      title: 'Safari Boulevard Cruise',
      giver: 'Kevin',
      districtId: 'cbd',
      summary:
        'Take a vehicle across Mji Mkuu to test the avenues, stop by Safari Petrol Station, and check out Kilimani Heights.',
      rewardCash: 2200,
      rewardXp: 350,
      objectives: [
        {
          id: 'm02_enter',
          label: 'Enter any city vehicle',
          description: 'Approach a parked car, taxi, SUV, boda boda, or matatu and press Drive.',
          type: 'drive',
          targetPos: { x: -5.2, z: -14 },
          radius: 6,
          completed: false,
        },
        {
          id: 'm02_fuel',
          label: 'Drive to Safari Petrol Station',
          description: 'Follow the main boulevard west to the red Safari Petrol canopy.',
          type: 'reach',
          targetPos: { x: -84, z: -32 },
          radius: 9,
          completed: false,
        },
        {
          id: 'm02_kilimani',
          label: 'Tour Kilimani Heights',
          description: 'Cruise down to the jacaranda-lined residential apartments in the south block.',
          type: 'reach',
          targetPos: { x: 32, z: 76 },
          radius: 10,
          completed: false,
        },
        {
          id: 'm02_return',
          label: 'Check back at the Taxi Rank',
          description: 'Return safely to Central Taxi Rank to collect your pay from Kevin.',
          type: 'reach',
          targetPos: { x: -18, z: 48 },
          radius: 8,
          completed: false,
        },
      ],
    },
    {
      id: 'm03_soko',
      code: 'Mission 03',
      chapter: 1,
      chapterTitle: 'New Arrival',
      category: 'story',
      style: 'exploration',
      title: 'Soko Market Colors',
      giver: 'Wanjiku',
      districtId: 'cbd',
      summary:
        'Visit Wanjiku at the vibrant Soko Open-Air Market, check the Kenyatta Ave Matatu Stage, and deliver her note to Brian.',
      rewardCash: 1800,
      rewardXp: 300,
      objectives: [
        {
          id: 'm03_wanjiku',
          label: 'Meet Wanjiku at Soko Market',
          description: 'Walk or drive northeast to the colorful open-air market stalls.',
          type: 'talk',
          targetNpcId: 'wanjiku',
          targetPos: { x: 16, z: -22 },
          radius: 6,
          completed: false,
        },
        {
          id: 'm03_stage',
          label: 'Check Kenyatta Ave Bus Stop',
          description: 'Pass by the main Matatu Stage along Central Avenue.',
          type: 'reach',
          targetPos: { x: 10, z: -14 },
          radius: 5.5,
          completed: false,
        },
        {
          id: 'm03_brian',
          label: "Deliver Wanjiku's note to Brian",
          description: "Stop by Brian's Duka and say hello to finish the run.",
          type: 'talk',
          targetNpcId: 'brian',
          targetPos: { x: -16.8, z: 18 },
          radius: 5,
          completed: false,
        },
      ],
    },

    // =========================================================
    // CHAPTER II — RISING TIDE (m04–m08)
    // =========================================================
    {
      id: 'm04_sister_call',
      code: 'Mission 04',
      chapter: 2,
      chapterTitle: 'Rising Tide',
      category: 'story',
      style: 'cinematic',
      title: 'Blood & Ink',
      giver: 'Neema',
      districtId: 'suburban',
      requires: ['m01_welcome'],
      summary:
        'Drive north past the gantry into Karen-Ridge Suburbs to reunite with your sister Neema and inspect the leaked eviction notice.',
      rewardCash: 2400,
      rewardXp: 380,
      objectives: [
        {
          id: 'm04_highway',
          label: 'Take the North Highway to Karen-Ridge',
          description: 'Follow Central Avenue north past the green gantry sign toward the suburbs.',
          type: 'reach',
          targetPos: { x: 0, z: -160 },
          radius: 14,
          completed: false,
        },
        {
          id: 'm04_neema',
          label: 'Meet Neema at Jacaranda Press',
          description: 'Speak with Neema beside her house on the west side of Karen-Ridge.',
          type: 'talk',
          targetNpcId: 'neema',
          targetPos: { x: -30, z: -206 },
          radius: 6,
          completed: false,
          triggerCutsceneId: 'ch2_open',
        },
        {
          id: 'm04_overlook',
          label: 'Survey the skyline at Highland Overlook',
          description: 'Visit the northern terrace to see all six districts Neema is fighting to protect.',
          type: 'inspect',
          targetPos: { x: 0, z: -256 },
          radius: 10,
          completed: false,
        },
      ],
    },
    {
      id: 'm05_whispers_soko',
      code: 'Mission 05',
      chapter: 2,
      chapterTitle: 'Rising Tide',
      category: 'story',
      style: 'decision',
      title: 'Whispers at Soko',
      giver: 'Brian',
      districtId: 'cbd',
      requires: ['m04_sister_call'],
      decisionId: 'dec_loyalty',
      summary:
        'A panicked Kibo courier left a forged customs receipt inside Brian’s storeroom. Investigate and decide who you stand behind.',
      rewardCash: 2600,
      rewardXp: 420,
      objectives: [
        {
          id: 'm05_brian',
          label: 'Check on Brian at Duka Row',
          description: 'Return to Central Avenue and hear what spooked Brian.',
          type: 'talk',
          targetNpcId: 'brian',
          targetPos: { x: -16.8, z: 18 },
          radius: 5.5,
          completed: false,
        },
        {
          id: 'm05_alley',
          label: 'Inspect the courier drop behind Soko',
          description: 'Look near the Soko Market north loading edge for tyre marks and crate seals.',
          type: 'inspect',
          targetPos: { x: 42, z: -38 },
          radius: 7.5,
          completed: false,
        },
        {
          id: 'm05_decide',
          label: 'Decide the fate of the customs receipt',
          description: 'Meet Inspector Grace’s inquiry head-on at the plaza edge and make your call.',
          type: 'decision',
          decisionId: 'dec_loyalty',
          triggerCutsceneId: 'm05_loyalty_scene',
          targetPos: { x: -12, z: 12 },
          radius: 7,
          completed: false,
        },
      ],
    },
    {
      id: 'm06_westgate_lights',
      code: 'Mission 06',
      chapter: 2,
      chapterTitle: 'Rising Tide',
      category: 'story',
      style: 'encounter',
      title: 'Westgate Lights',
      giver: 'Hassan Karanja',
      districtId: 'commercial',
      requires: ['m05_whispers_soko'],
      summary:
        'Cross the West Highway into the shimmering towers of Westgate Commercial for your first face-to-face meeting with Kibo Holdings CEO Hassan Karanja.',
      rewardCash: 3000,
      rewardXp: 460,
      objectives: [
        {
          id: 'm06_drive_west',
          label: 'Enter Westgate Commercial District',
          description: 'Drive west down the arterial highway past Safari Petrol.',
          type: 'reach',
          targetPos: { x: -158, z: 0 },
          radius: 14,
          completed: false,
        },
        {
          id: 'm06_hassan',
          label: 'Meet Hassan outside Kibo Holdings Tower',
          description: 'Find Kibo’s golden skyscraper and speak with Hassan Karanja.',
          type: 'talk',
          targetNpcId: 'hassan',
          targetPos: { x: -202, z: -18 },
          radius: 6.5,
          completed: false,
          triggerCutsceneId: 'm06_hassan_intro',
        },
        {
          id: 'm06_galleria',
          label: 'Scout Westgate Galleria Boulevard',
          description: 'Pass by the neon-lit mall south of the highway to gauge Kibo’s footprint.',
          type: 'reach',
          targetPos: { x: -204, z: 24 },
          radius: 11,
          completed: false,
        },
      ],
    },
    {
      id: 'm07_iron_yard',
      code: 'Mission 07',
      chapter: 2,
      chapterTitle: 'Rising Tide',
      category: 'story',
      style: 'timed',
      title: 'The Iron Yard',
      giver: 'Zuri Odhiambo',
      districtId: 'industrial',
      requires: ['m06_westgate_lights'],
      timeLimitSec: 135,
      summary:
        'An urgent shipment of brake parts is stuck near Central Avenue. Race east into Enterprise Industrial before Zuri’s morning dispatch window closes.',
      rewardCash: 3400,
      rewardXp: 500,
      objectives: [
        {
          id: 'm07_pickup',
          label: 'Collect the brake crate near Kevin’s rank',
          description: 'Swing by Central Taxi Rank to grab the boxed courier parts.',
          type: 'reach',
          targetPos: { x: -8, z: 42 },
          radius: 10,
          completed: false,
        },
        {
          id: 'm07_hwy',
          label: 'Sprint down the East Industrial Highway',
          description: 'Clear the eastern gantry fast and keep your speed up.',
          type: 'reach',
          targetPos: { x: 158, z: 0 },
          radius: 14,
          completed: false,
        },
        {
          id: 'm07_zuri',
          label: 'Deliver the parts to Zuri Odhiambo',
          description: 'Talk to Zuri outside the Enterprise Freight Co-op depot.',
          type: 'talk',
          targetNpcId: 'zuri',
          targetPos: { x: 194, z: -18 },
          radius: 7,
          completed: false,
        },
      ],
    },
    {
      id: 'm08_two_tables',
      code: 'Mission 08',
      chapter: 2,
      chapterTitle: 'Rising Tide',
      category: 'story',
      style: 'business',
      title: 'Two Tables',
      giver: 'Hassan & Zuri',
      districtId: 'commercial',
      requires: ['m07_iron_yard'],
      decisionId: 'dec_business',
      summary:
        'Both Hassan Karanja and Zuri Odhiambo want Juma on their roster. Review both operations and commit to a permanent business alliance.',
      rewardCash: 2800,
      rewardXp: 520,
      objectives: [
        {
          id: 'm08_garage',
          label: 'Inspect the Co-op Auto Garage bay',
          description: 'Check Zuri’s green repair bay in Enterprise Industrial.',
          type: 'inspect',
          targetPos: { x: 168, z: 24 },
          radius: 9,
          completed: false,
        },
        {
          id: 'm08_decide',
          label: 'Choose your business alliance',
          description: 'Arrive at Westgate Executive Plaza to sign with either Kibo Holdings or the Freight Co-op.',
          type: 'decision',
          decisionId: 'dec_business',
          triggerCutsceneId: 'm08_business_scene',
          targetPos: { x: -188, z: -18 },
          radius: 10,
          completed: false,
        },
      ],
    },

    // =========================================================
    // CHAPTER III — SALT & SECRETS (m09–m12)
    // =========================================================
    {
      id: 'm09_coastal_road',
      code: 'Mission 09',
      chapter: 3,
      chapterTitle: 'Salt & Secrets',
      category: 'story',
      style: 'timed',
      title: 'The Pwani Run',
      giver: 'Amina',
      districtId: 'coastal',
      requires: ['m08_two_tables'],
      timeLimitSec: 150,
      summary:
        'Amina’s spice parcel is headed south to boatbuilder Omar Bakari — who knew your uncle Samuel best. Drive down the South Highway before the afternoon ferry tide.',
      rewardCash: 3600,
      rewardXp: 540,
      objectives: [
        {
          id: 'm09_south_gate',
          label: 'Cross the Pwani Coast Highway',
          description: 'Head straight south past Kilimani Heights into the palm-lined coastal strip.',
          type: 'reach',
          targetPos: { x: 0, z: 162 },
          radius: 14,
          completed: false,
        },
        {
          id: 'm09_promenade',
          label: 'Reach Pwani Oceanfront Promenade',
          description: 'Pull up along the coral stone drive overlooking the Indian Ocean.',
          type: 'reach',
          targetPos: { x: 0, z: 192 },
          radius: 12,
          completed: false,
        },
        {
          id: 'm09_omar',
          label: 'Meet Mzee Omar Bakari at Spice Café',
          description: 'Speak with Omar beside Pwani Spice Café to learn about the cedar chest.',
          type: 'talk',
          targetNpcId: 'omar',
          targetPos: { x: -30, z: 202 },
          radius: 6.5,
          completed: false,
          triggerCutsceneId: 'ch3_open',
        },
      ],
    },
    {
      id: 'm10_paper_trail',
      code: 'Mission 10',
      chapter: 3,
      chapterTitle: 'Salt & Secrets',
      category: 'story',
      style: 'investigation',
      title: 'Paper Trail',
      giver: 'Inspector Grace',
      districtId: 'commercial',
      requires: ['m09_coastal_road'],
      summary:
        'Cross-reference Omar’s old boat log against municipal records at Westgate Civic Annex and freight markings at Highland Rail Siding.',
      rewardCash: 3800,
      rewardXp: 580,
      objectives: [
        {
          id: 'm10_grace',
          label: 'Speak with Inspector Grace at Civic Annex',
          description: 'Visit the municipal investigator east of Kibo Tower in Westgate.',
          type: 'talk',
          targetNpcId: 'grace',
          targetPos: { x: -148, z: -16 },
          radius: 6.5,
          completed: false,
        },
        {
          id: 'm10_rail',
          label: 'Inspect the freight railcars in Enterprise',
          description: 'Trace the customs seal number along Highland Rail Siding (x ≈ 252).',
          type: 'inspect',
          targetPos: { x: 252, z: -26 },
          radius: 10,
          completed: false,
        },
        {
          id: 'm10_report',
          label: 'Update Neema in Karen-Ridge',
          description: 'Bring your findings back north to Neema’s desk.',
          type: 'talk',
          targetNpcId: 'neema',
          targetPos: { x: -30, z: -206 },
          radius: 6.5,
          completed: false,
        },
      ],
    },
    {
      id: 'm11_dhow_pier',
      code: 'Mission 11',
      chapter: 3,
      chapterTitle: 'Salt & Secrets',
      category: 'story',
      style: 'decision',
      title: 'Tide at Old Dhow Pier',
      giver: 'Baraka Mwangi',
      districtId: 'coastal',
      requires: ['m10_paper_trail'],
      decisionId: 'dec_trust',
      summary:
        'An anonymous radio tip invites you onto Old Dhow Pier at Pwani Bay. Meet harbor fixer Baraka and decide whether to trust his intel.',
      rewardCash: 3200,
      rewardXp: 600,
      objectives: [
        {
          id: 'm11_pier_walk',
          label: 'Walk out onto Old Dhow Pier',
          description: 'Head south to Pwani Coast and step onto the wooden pier over the ocean.',
          type: 'reach',
          targetPos: { x: 36, z: 228 },
          radius: 8,
          completed: false,
        },
        {
          id: 'm11_decide',
          label: 'Negotiate with Baraka Mwangi',
          description: 'Hear Baraka’s offer for the Warehouse Seven manifest and make your call.',
          type: 'decision',
          decisionId: 'dec_trust',
          triggerCutsceneId: 'm11_trust_scene',
          targetPos: { x: 36, z: 238 },
          radius: 7,
          completed: false,
        },
      ],
    },
    {
      id: 'm12_warehouse_seven',
      code: 'Mission 12',
      chapter: 3,
      chapterTitle: 'Salt & Secrets',
      category: 'story',
      style: 'timed',
      title: 'Warehouse Seven',
      giver: 'Neema',
      districtId: 'industrial',
      requires: ['m11_dhow_pier'],
      timeLimitSec: 120, // Dynamically adjusted: 145s if trust_baraka, 88s if distrust_baraka
      summary:
        'Kibo’s archive truck leaves before shift change. Recover the brass chest key from Warehouse Seven before the manifest is shredded.',
      rewardCash: 4600,
      rewardXp: 680,
      objectives: [
        {
          id: 'm12_gate',
          label: 'Reach the Warehouse Seven approach gate',
          description: 'Approach the bonded depot in northeast Enterprise Industrial.',
          type: 'reach',
          targetPos: { x: 222, z: -14 },
          radius: 11,
          completed: false,
          branchLabel: {
            'dec_trust:trust_baraka': 'Use Baraka’s unlocked east rail gate (Shortcut)',
            'dec_trust:distrust_baraka': 'Sweep the perimeter container stacks alone',
          },
        },
        {
          id: 'm12_key',
          label: 'Recover the brass ledger key at Warehouse 07',
          description: 'Search the loading bay in front of Warehouse Seven’s red stripe.',
          type: 'inspect',
          targetPos: { x: 244, z: -41 },
          radius: 8.5,
          completed: false,
        },
        {
          id: 'm12_escape',
          label: 'Clear the Enterprise Highway exit',
          description: 'Get back across the gantry toward Central District before the patrol locks the yard.',
          type: 'reach',
          targetPos: { x: 146, z: 0 },
          radius: 13,
          completed: false,
        },
      ],
    },

    // =========================================================
    // CHAPTER IV — THE JACARANDA LEDGER (m13–m15)
    // =========================================================
    {
      id: 'm13_witness_page',
      code: 'Mission 13',
      chapter: 4,
      chapterTitle: 'The Jacaranda Ledger',
      category: 'story',
      style: 'decision',
      title: 'The Witness Page',
      giver: 'Omar Bakari',
      districtId: 'coastal',
      requires: ['m12_warehouse_seven'],
      decisionId: 'dec_david',
      summary:
        'Bring the recovered brass key to Mzee Omar in Pwani and unlock Samuel’s cedar chest. One page inside will shatter everything you thought you knew.',
      rewardCash: 4200,
      rewardXp: 720,
      objectives: [
        {
          id: 'm13_omar',
          label: 'Bring the key to Omar at Pwani Café',
          description: 'Drive down to the coast so Omar can open the cedar chest.',
          type: 'talk',
          targetNpcId: 'omar',
          targetPos: { x: -30, z: 202 },
          radius: 7,
          completed: false,
        },
        {
          id: 'm13_confront',
          label: 'Confront David at Uhuru Plaza',
          description: 'Return to Mji Mkuu Tower and face the truth behind the witness line.',
          type: 'decision',
          decisionId: 'dec_david',
          triggerCutsceneId: 'm13_twist_scene',
          targetPos: { x: -16, z: -18 },
          radius: 7.5,
          completed: false,
        },
      ],
    },
    {
      id: 'm14_city_divided',
      code: 'Mission 14',
      chapter: 4,
      chapterTitle: 'The Jacaranda Ledger',
      category: 'story',
      style: 'encounter',
      title: 'City Divided',
      giver: 'Neema',
      districtId: 'cbd',
      requires: ['m13_witness_page'],
      summary:
        'Word has leaked that the original Jacaranda Ledger exists. Rally your chosen ally across Mji Mkuu and prepare for the sunrise showdown.',
      rewardCash: 4800,
      rewardXp: 780,
      objectives: [
        {
          id: 'm14_ally',
          label: 'Meet your business ally for final word',
          description: 'Confirm where your key partner stands before dawn breaks.',
          type: 'talk',
          targetNpcId: 'zuri', // Dynamically redirected to 'hassan' if dec_business === 'support_hassan'
          targetPos: { x: 194, z: -18 },
          radius: 7,
          completed: false,
          branchLabel: {
            'dec_business:support_hassan': 'Meet Hassan Karanja at Kibo Tower',
            'dec_business:support_zuri': 'Rally Zuri Odhiambo at Enterprise Depot',
          },
        },
        {
          id: 'm14_amina',
          label: 'Stop by Amina’s Kitchen before dawn',
          description: 'Speak with Amina and remember the neighborhood riding on your choice.',
          type: 'talk',
          targetNpcId: 'amina',
          targetPos: { x: 14.5, z: 20 },
          radius: 6.5,
          completed: false,
        },
        {
          id: 'm14_neema',
          label: 'Sync with Neema at Karen-Ridge',
          description: 'Check in with your sister before everyone gathers at Uhuru Plaza.',
          type: 'talk',
          targetNpcId: 'neema',
          targetPos: { x: -30, z: -206 },
          radius: 7,
          completed: false,
        },
      ],
    },
    {
      id: 'm15_dawn_finale',
      code: 'Finale',
      chapter: 4,
      chapterTitle: 'The Jacaranda Ledger',
      category: 'story',
      style: 'cinematic',
      title: 'Dawn Over Mji Mkuu',
      giver: 'Mji Mkuu',
      districtId: 'cbd',
      requires: ['m14_city_divided'],
      timeLimitSec: 180,
      decisionId: 'dec_final',
      summary:
        'Race back to Uhuru Plaza before the morning press deadline. Hassan, Neema, Baraka, Zuri, and Grace await the final signature that determines Mji Mkuu’s future.',
      rewardCash: 5000,
      rewardXp: 1000,
      objectives: [
        {
          id: 'm15_arrive',
          label: 'Reach Uhuru Plaza before sunrise',
          description: 'Get beneath Mji Mkuu Tower before the clock runs out.',
          type: 'reach',
          targetPos: { x: -16, z: -12 },
          radius: 10,
          completed: false,
        },
        {
          id: 'm15_final_choice',
          label: 'Decide the fate of the Jacaranda Ledger',
          description: 'Step into the plaza circle and choose one of three permanent endings.',
          type: 'decision',
          decisionId: 'dec_final',
          triggerCutsceneId: 'm15_finale_scene',
          targetPos: { x: -16, z: -16 },
          radius: 8,
          completed: false,
        },
      ],
    },

    // =========================================================
    // OPTIONAL SIDE STORIES (Open-World Freedom, always unlockable)
    // =========================================================
    {
      id: 's01_matatu_express',
      code: 'Side 01',
      chapter: 1,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'timed',
      title: 'Nganya Express Run',
      giver: 'Kevin',
      districtId: 'cbd',
      timeLimitSec: 145,
      summary:
        'Commuters need an urgent cross-city shuttle from Kenyatta Ave Bus Stop to Westgate Galleria and east to Enterprise Depot. Beat the rush clock!',
      rewardCash: 2800,
      rewardXp: 400,
      objectives: [
        {
          id: 's01_board',
          label: 'Hop into any vehicle',
          description: 'Grab the Nganya Matatu at Kenyatta Bus Stop or your fastest ride.',
          type: 'drive',
          targetPos: { x: 5.2, z: -20 },
          radius: 8,
          completed: false,
        },
        {
          id: 's01_westgate',
          label: 'Drop off commuters at Westgate Galleria',
          description: 'Cruise west along the main highway to the Galleria front bay.',
          type: 'reach',
          targetPos: { x: -204, z: 24 },
          radius: 14,
          completed: false,
        },
        {
          id: 's01_enterprise',
          label: 'Finish the shift at Enterprise Depot',
          description: 'Blast straight across town down the East Highway to Zuri’s yard.',
          type: 'reach',
          targetPos: { x: 188, z: -14 },
          radius: 14,
          completed: false,
        },
      ],
    },
    {
      id: 's02_wanjiku_runway',
      code: 'Side 02',
      chapter: 2,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'Jacaranda Runway Scout',
      giver: 'Wanjiku',
      districtId: 'suburban',
      summary:
        'Help Wanjiku scout three photo-shoot backdrops across Karen-Ridge Botanical Park, Benga Night Terrace, and Pwani Promenade.',
      rewardCash: 2500,
      rewardXp: 360,
      objectives: [
        {
          id: 's02_park',
          label: 'Scout Karen-Ridge Botanical Park',
          description: 'Visit the jacaranda gazebo east of the North Highway.',
          type: 'inspect',
          targetPos: { x: 42, z: -204 },
          radius: 11,
          completed: false,
        },
        {
          id: 's02_benga',
          label: 'Check the neon wall at Benga Terrace',
          description: 'Swing by the vibrant night terrace in southeast Westgate.',
          type: 'inspect',
          targetPos: { x: -178, z: 46 },
          radius: 11,
          completed: false,
        },
        {
          id: 's02_return',
          label: 'Report back to Wanjiku',
          description: 'Share the locations with Wanjiku in the Central District.',
          type: 'talk',
          targetNpcId: 'wanjiku',
          targetPos: { x: 16, z: -22 },
          radius: 6.5,
          completed: false,
        },
      ],
    },
    {
      id: 's03_spice_trail',
      code: 'Side 03',
      chapter: 3,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'business',
      title: 'The Coastal Spice Trail',
      giver: 'Amina',
      districtId: 'coastal',
      summary:
        'Deliver cardamom and cloves between Amina’s Kitchen and Mzee Omar’s Pwani Spice Café while visiting the serene Coral Lantern Cove.',
      rewardCash: 3000,
      rewardXp: 420,
      objectives: [
        {
          id: 's03_amina',
          label: 'Pick up the spice list from Amina',
          description: 'Speak with Amina outside Amina’s Kitchen.',
          type: 'talk',
          targetNpcId: 'amina',
          targetPos: { x: 14.5, z: 20 },
          radius: 6,
          completed: false,
        },
        {
          id: 's03_cove',
          label: 'Check Coral Lantern Cove on the beach',
          description: 'Follow the western palm line along Pwani Beach to the fishermen’s shrine.',
          type: 'inspect',
          targetPos: { x: -76, z: 226 },
          radius: 11,
          completed: false,
        },
        {
          id: 's03_omar',
          label: 'Hand the spice pouch to Omar Bakari',
          description: 'Complete the delivery outside Pwani Spice Café.',
          type: 'talk',
          targetNpcId: 'omar',
          targetPos: { x: -30, z: 202 },
          radius: 7,
          completed: false,
        },
      ],
    },
    // Milestone 10: Optional Transportation Side Missions
    {
      id: 's04_metro_express',
      code: 'Side 04',
      chapter: 1,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'Metro-Rail Express Run',
      giver: 'Mji Mkuu Transit',
      districtId: 'residential',
      summary:
        'Ride the Mji Mkuu elevated Metro-Rail from Central Grand Station (M4) all the way to Mji Mkuu International Airport Station (M1).',
      rewardCash: 2200,
      rewardXp: 340,
      objectives: [
        {
          id: 's04_reach_central',
          label: 'Go to Mji Mkuu Central Station (M4)',
          description: 'Head to the grand elevated railway concourse entrance south of CBD.',
          type: 'reach',
          targetPos: { x: 64, z: 121 },
          radius: 13,
          completed: false,
        },
        {
          id: 's04_board_train',
          label: 'Board a Metro-Rail passenger train',
          description: 'Press F / Board Train at Central Station to step into the passenger carriage.',
          type: 'inspect',
          targetPos: { x: 64, z: 121 },
          radius: 1.5,
          completed: false,
        },
        {
          id: 's04_arrive_airport',
          label: 'Arrive at Int’l Airport Station (M1)',
          description: 'Ride or Express Skip around the Metro-Rail loop to MKIA Terminal Station.',
          type: 'reach',
          targetPos: { x: -196, z: -149 },
          radius: 26,
          completed: false,
        },
      ],
    },
    {
      id: 's05_skyline_chopper',
      code: 'Side 05',
      chapter: 2,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'Skyline Chopper Charter',
      giver: 'Simba Air Charter',
      districtId: 'cbd',
      summary:
        'Take off from the CBD West Sky-Helipad aboard a Simba Air H-145, survey the city skyline, and set down at Pwani Coastal Rescue Helipad.',
      rewardCash: 3400,
      rewardXp: 460,
      objectives: [
        {
          id: 's05_board_heli',
          label: 'Board the Simba Air H-145 at CBD Helipad',
          description: 'Walk up to Helipad H1 west of Uhuru Plaza and enter the helicopter.',
          type: 'reach',
          targetPos: { x: -96, z: 32 },
          radius: 8,
          completed: false,
        },
        {
          id: 's05_overfly_stadium',
          label: 'Fly over Uhuru Community Stadium',
          description: 'Climb with SPACE / UP and sweep south over the stadium dome.',
          type: 'reach',
          targetPos: { x: -32, z: 108 },
          radius: 28,
          completed: false,
        },
        {
          id: 's05_land_pwani',
          label: 'Land at Pwani Coastal Helipad (H3)',
          description: 'Touch down safely on Helipad H3 overlooking Pwani Beach.',
          type: 'reach',
          targetPos: { x: -90, z: 164 },
          radius: 18,
          completed: false,
        },
      ],
    },
    {
      id: 's06_coastal_flight',
      code: 'Side 06',
      chapter: 3,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'SafariWings Coastal Hop',
      giver: 'MKIA Air Traffic Control',
      districtId: 'commercial',
      summary:
        'Board a passenger aeroplane at Mji Mkuu International Airport (MKIA), depart Runway 09, soar over the metropolis, and fly to Pwani Regional Airstrip.',
      rewardCash: 4500,
      rewardXp: 600,
      objectives: [
        {
          id: 's06_reach_mkia',
          label: 'Go to MKIA International Airport Gates',
          description: 'Travel to NW Airport District (Gates A1–A2 north of Terminal 1).',
          type: 'reach',
          targetPos: { x: -206, z: -206 },
          radius: 26,
          completed: false,
        },
        {
          id: 's06_fly_cbd',
          label: 'Depart Runway 09 & fly past CBD skyline',
          description: 'Board a plane, tap RUNWAY to line up, increase throttle, lift off, and cross downtown.',
          type: 'reach',
          targetPos: { x: 0, z: 0 },
          radius: 65,
          completed: false,
        },
        {
          id: 's06_land_pwani_strip',
          label: 'Land at Pwani Regional Airstrip (PWN)',
          description: 'Touch down on Runway 10/28 in the SE coastal quadrant.',
          type: 'reach',
          targetPos: { x: 226, z: 184 },
          radius: 54,
          completed: false,
        },
      ],
    },
    {
      id: 's07_expressway_run',
      code: 'Side 07',
      chapter: 2,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'driving',
      title: 'Westlands & Expressway Run',
      giver: 'Kevin',
      districtId: 'westlands',
      summary:
        'Test Mji Mkuu’s newly opened western commuter corridor: circle Westlands Acacia Roundabout, climb the Westlands Expressway ramp, and cruise the elevated viaduct into Upper Hill.',
      rewardCash: 3600,
      rewardXp: 480,
      objectives: [
        {
          id: 's07_westlands_ring',
          label: 'Visit Westlands Acacia Roundabout',
          description: 'Head far west past Westgate to the Fever Tree Acacia roundabout in Westlands.',
          type: 'reach',
          targetPos: { x: -360, z: 0 },
          radius: 28,
          completed: false,
        },
        {
          id: 's07_expressway_ramp',
          label: 'Ascend the Westlands Expressway On-Ramp',
          description: 'Drive south to z=104 and enter the concrete viaduct ramp at x=-412.',
          type: 'reach',
          targetPos: { x: -406, z: 104 },
          radius: 14,
          completed: false,
        },
        {
          id: 's07_expressway_exit',
          label: 'Cruise the Viaduct to Upper Hill',
          description: 'Follow the elevated Nairobi Expressway east and south above the Upper Hill towers.',
          type: 'reach',
          targetPos: { x: -292, z: 328 },
          radius: 18,
          completed: false,
        },
      ],
    },
    {
      id: 's08_upperhill_skyline',
      code: 'Side 08',
      chapter: 2,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'Upper Hill Skyline & Uhuru Park',
      giver: 'Neema',
      districtId: 'upper_hill',
      summary:
        'Photograph the civic heart and soaring financial skyline: walk past Parliament & Clocktower, stroll beside Uhuru Park’s lake and Ferris wheel, and inspect Prism Diagrid Plaza.',
      rewardCash: 3200,
      rewardXp: 440,
      objectives: [
        {
          id: 's08_parliament',
          label: 'Inspect Parliament Hall & Clocktower',
          description: 'Check out the grand sandstone Parliament complex north of Uhuru Park.',
          type: 'reach',
          targetPos: { x: -158, z: 162 },
          radius: 16,
          completed: false,
        },
        {
          id: 's08_uhuru_park',
          label: 'Stroll beside Uhuru Park Ferris Wheel',
          description: 'Walk along the eastern park walkway by the paddle-boat lake and Ferris Wheel.',
          type: 'reach',
          targetPos: { x: -178, z: 184 },
          radius: 18,
          completed: false,
        },
        {
          id: 's08_prism_plaza',
          label: 'Explore Upper Hill Financial Mile',
          description: 'Continue west toward Times Monolith, Britam Twin-Sail, Prism Diagrid, and Teleposta towers.',
          type: 'reach',
          targetPos: { x: -346, z: 274 },
          radius: 22,
          completed: false,
        },
      ],
    },
    {
      id: 's09_museum_campus',
      code: 'Side 09',
      chapter: 3,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'University & Museum Heritage Tour',
      giver: 'David',
      districtId: 'university_north',
      summary:
        'Journey up the northern corridor past Karen-Ridge to explore the National Museum Pavilion, Mji Mkuu University Quad & Clocktower, and the Campus Sports Complex.',
      rewardCash: 3400,
      rewardXp: 460,
      objectives: [
        {
          id: 's09_museum',
          label: 'Visit the National Museum Pavilion',
          description: 'Head north past Highland Overlook to the Museum courtyard and Rift Sundial.',
          type: 'reach',
          targetPos: { x: -56, z: -322 },
          radius: 18,
          completed: false,
        },
        {
          id: 's09_university_quad',
          label: 'Walk the Mji Mkuu University Quad',
          description: 'Follow University Boulevard east to the lecture halls and green central quad.',
          type: 'reach',
          targetPos: { x: 76, z: -344 },
          radius: 20,
          completed: false,
        },
        {
          id: 's09_campus_stadium',
          label: 'Tour the University Sports Complex',
          description: 'Check out the emerald turf pitch and grandstands east of campus.',
          type: 'reach',
          targetPos: { x: 196, z: -340 },
          radius: 22,
          completed: false,
        },
      ],
    },
    {
      id: 's10_railway_heritage',
      code: 'Side 10',
      chapter: 2,
      chapterTitle: 'Side Stories',
      category: 'side',
      style: 'exploration',
      title: 'Eastlands & Steam Rail Heritage',
      giver: 'Zuri Odhiambo',
      districtId: 'eastlands',
      summary:
        'Cross Enterprise Industrial into bustling Eastlands to inspect the 1901 Steam Locomotive at the Heritage Railway Museum, browse Eastlands Open Market, and visit the Matatu Terminus.',
      rewardCash: 3500,
      rewardXp: 470,
      objectives: [
        {
          id: 's10_rail_museum',
          label: 'Inspect the Heritage Railway Museum',
          description: 'Visit the terracotta-roofed sheds and vintage black-and-brass steam train.',
          type: 'reach',
          targetPos: { x: 337, z: 54 },
          radius: 18,
          completed: false,
        },
        {
          id: 's10_eastlands_market',
          label: 'Browse Eastlands Open-Air Market',
          description: 'Head north across the avenue to the lively covered stalls and balcony flats.',
          type: 'reach',
          targetPos: { x: 344, z: -42 },
          radius: 18,
          completed: false,
        },
        {
          id: 's10_eastlands_stage',
          label: 'Check in at Eastlands Matatu Terminus',
          description: 'Meet commuter crews along Eastlands Spine outside the busy stage.',
          type: 'reach',
          targetPos: { x: 328, z: -20 },
          radius: 16,
          completed: false,
        },
      ],
    },
  ];
}

export function getEffectiveTimeLimit(
  mission: MissionDef,
  decisions?: StoryState['decisions']
): number | null {
  if (!mission.timeLimitSec) return null;
  if (mission.id === 'm12_warehouse_seven' && decisions?.dec_trust) {
    return decisions.dec_trust === 'trust_baraka' ? 145 : 88;
  }
  return mission.timeLimitSec;
}

export function getObjectiveDisplayLabel(
  obj: MissionObjective,
  decisions?: StoryState['decisions']
): string {
  if (!obj.branchLabel || !decisions) return obj.label;
  for (const [key, override] of Object.entries(obj.branchLabel)) {
    if (!override) continue;
    const [dId, opt] = key.split(':') as [DecisionId, string];
    if (decisions[dId] === opt) return override;
  }
  return obj.label;
}

export class MissionSystem {
  public missions: MissionDef[] = createInitialMissions();
  public activeMissionId = 'chron_s1_01';
  public completedMissionIds: string[] = [];
  public missionTimerSec: number | null = null;

  // 3D golden beacon waypoint floating at active objective
  public readonly beaconGroup = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly pillarMesh: THREE.Mesh;
  private readonly diamondMesh: THREE.Mesh;
  private pulseTime = 0;

  constructor() {
    const goldMat = new THREE.MeshBasicMaterial({
      color: 0xf3b444,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringGeo = new THREE.RingGeometry(1.1, 1.55, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMesh = new THREE.Mesh(ringGeo, goldMat);
    this.ringMesh.position.y = 0.22;

    const pillarGeo = new THREE.CylinderGeometry(0.95, 1.15, 11.5, 20, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xf3b444,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
    this.pillarMesh.position.y = 5.9;

    const diaGeo = new THREE.OctahedronGeometry(0.52, 0);
    const diaMat = new THREE.MeshStandardMaterial({
      color: 0xf7c85c,
      emissive: new THREE.Color(0xe59a24),
      emissiveIntensity: 1.25,
      roughness: 0.25,
      metalness: 0.6,
    });
    this.diamondMesh = new THREE.Mesh(diaGeo, diaMat);
    this.diamondMesh.position.y = 3.2;

    this.beaconGroup.add(this.ringMesh, this.pillarMesh, this.diamondMesh);
  }

  /**
   * Applies dynamic branching overrides (e.g. m14 ally target or m12 shortcut coordinates)
   * based on the player's permanent story choices.
   */
  applyStoryBranches(decisions: StoryState['decisions']): void {
    const m12 = this.missions.find((m) => m.id === 'm12_warehouse_seven');
    if (m12) {
      const gate = m12.objectives.find((o) => o.id === 'm12_gate');
      if (gate) {
        if (decisions.dec_trust === 'trust_baraka') {
          gate.targetPos = { x: 248, z: -22 };
          gate.description = 'Baraka unlocked the east rail gate — slip straight up toward Warehouse Seven!';
        } else {
          gate.targetPos = { x: 214, z: 22 };
          gate.description = 'Without Baraka’s code, sweep through the container stacks before dashing to Warehouse Seven.';
        }
      }
    }

    const m14 = this.missions.find((m) => m.id === 'm14_city_divided');
    if (m14) {
      const ally = m14.objectives.find((o) => o.id === 'm14_ally');
      if (ally) {
        if (decisions.dec_business === 'support_hassan') {
          ally.targetNpcId = 'hassan';
          ally.targetPos = { x: -202, z: -18 };
          ally.description = 'Meet your Kibo partner Hassan Karanja outside his Westgate tower before dawn.';
        } else {
          ally.targetNpcId = 'zuri';
          ally.targetPos = { x: 194, z: -18 };
          ally.description = 'Rally Zuri Odhiambo and the co-op drivers at Enterprise Depot.';
        }
      }
    }

    const s1_05 = this.missions.find((m) => m.id === 'chron_s1_05');
    if (s1_05) {
      const rally = s1_05.objectives.find((o) => o.id === 'chron_05_rally_plaza');
      if (rally) {
        if (decisions.dec_chron_s1 === 'partner_victor' || decisions.dec_saga_s1 === 'partner_victor') {
          rally.label = 'Rally with Victor Mbele and Nadia at Uhuru Plaza before midnight';
          rally.description = 'Meet Victor Mbele and Nadia beneath Mji Mkuu Tower to finalize the Westlands development plan.';
        } else if (decisions.dec_chron_s1 === 'partner_malik_nadia' || decisions.dec_saga_s1 === 'partner_malik_nadia') {
          rally.label = 'Rally with Malik, Nadia, and Amina beneath Mji Mkuu Tower before midnight';
          rally.description = 'Meet Malik, Nadia, and Amina beneath Mji Mkuu Tower to celebrate protecting independent transit corridors.';
        }
      }
    }
  }

  isMissionUnlocked(mission: MissionDef): boolean {
    if (!mission.requires || mission.requires.length === 0) return true;
    return mission.requires.every((req) => this.completedMissionIds.includes(req));
  }

  loadState(
    activeId: string,
    completedIds: string[],
    progress: Record<string, string[]>,
    decisions?: StoryState['decisions'],
    migration?: {
      malikCafeSceneCompleted?: boolean;
      rentedHomeId?: string | null;
      visitedHomeIds?: string[];
    }
  ): void {
    this.missions = createInitialMissions();
    if (decisions) this.applyStoryBranches(decisions);

    const validMissionIds = new Set(this.missions.map((m) => m.id));
    this.completedMissionIds = [...new Set(completedIds.filter((id) => validMissionIds.has(id)))];

    for (const m of this.missions) {
      const doneSet = new Set(progress[m.id] || []);
      const wholeDone = this.completedMissionIds.includes(m.id);
      for (const obj of m.objectives) {
        obj.completed = wholeDone || doneSet.has(obj.id);
      }
      if (!wholeDone && m.objectives.every((o) => o.completed)) {
        this.completedMissionIds.push(m.id);
      }
    }

    // Safe backward-compatible migration for Season 1 Mission 01:
    // Ensure players cannot skip the Central Station Café indoor scene due to an older pre-café save or checkpoint.
    const s1 = this.missions.find((m) => m.id === 'chron_s1_01');
    if (s1 && migration) {
      const rentObj = s1.objectives.find((o) => o.id === 'chron_01_rent_home');
      const visitObj = s1.objectives.find((o) => o.id === 'chron_01_visit_home');
      const cafeObj = s1.objectives.find((o) => o.id === 'chron_01_station_cafe');
      if (rentObj && migration.rentedHomeId && !rentObj.completed) {
        rentObj.completed = true;
      }
      if (visitObj && (migration.visitedHomeIds?.length ?? 0) > 0 && !visitObj.completed) {
        visitObj.completed = true;
      }
      const hasAdvancedBeyondS1_02 =
        this.completedMissionIds.includes('chron_s1_02') ||
        this.completedMissionIds.includes('chron_s1_03') ||
        this.completedMissionIds.includes('chron_s1_04') ||
        this.completedMissionIds.includes('chron_s1_05');
      const isChroniclesContext =
        activeId.startsWith('chron_') || this.completedMissionIds.includes('chron_s1_01');
      if (
        cafeObj &&
        isChroniclesContext &&
        !migration.malikCafeSceneCompleted &&
        !hasAdvancedBeyondS1_02
      ) {
        cafeObj.completed = false;
        this.completedMissionIds = this.completedMissionIds.filter((id) => id !== 'chron_s1_01');
      }
    }

    const candidate = this.missions.find((m) => m.id === activeId);
    const firstUncompletedStory = this.missions.find(
      (m) => m.category === 'story' && !this.completedMissionIds.includes(m.id) && this.isMissionUnlocked(m)
    );
    const firstUncompletedAny = this.missions.find(
      (m) => !this.completedMissionIds.includes(m.id) && this.isMissionUnlocked(m)
    );

    if (!candidate) {
      this.activeMissionId = firstUncompletedStory?.id ?? firstUncompletedAny?.id ?? this.missions[0].id;
    } else if (this.completedMissionIds.includes(candidate.id) && (firstUncompletedStory || firstUncompletedAny)) {
      this.activeMissionId = (firstUncompletedStory || firstUncompletedAny)!.id;
    } else if (
      s1 &&
      !this.completedMissionIds.includes('chron_s1_01') &&
      activeId === 'chron_s1_02' &&
      !migration?.malikCafeSceneCompleted
    ) {
      this.activeMissionId = 'chron_s1_01';
    } else {
      this.activeMissionId = candidate.id;
    }

    this.resetTimerForActiveMission(decisions);
  }

  resetTimerForActiveMission(decisions?: StoryState['decisions']): void {
    const active = this.getActiveMission();
    if (!active || this.completedMissionIds.includes(active.id)) {
      this.missionTimerSec = null;
      return;
    }
    this.missionTimerSec = getEffectiveTimeLimit(active, decisions);
  }

  exportProgress(): {
    activeMissionId: string;
    completedMissionIds: string[];
    missionProgress: Record<string, string[]>;
  } {
    const missionProgress: Record<string, string[]> = {};
    for (const m of this.missions) {
      missionProgress[m.id] = m.objectives.filter((o) => o.completed).map((o) => o.id);
    }
    return {
      activeMissionId: this.activeMissionId,
      completedMissionIds: [...this.completedMissionIds],
      missionProgress,
    };
  }

  selectMission(missionId: string, decisions?: StoryState['decisions']): MissionDef | null {
    const m = this.missions.find((x) => x.id === missionId);
    if (!m) return null;
    if (this.completedMissionIds.includes(missionId)) {
      // Allow replaying a completed mission cleanly (NOTE: GameEngine guards duplicate payout via rewardedMissionIds)
      m.objectives.forEach((o) => (o.completed = false));
      this.completedMissionIds = this.completedMissionIds.filter((id) => id !== missionId);
    }
    this.activeMissionId = missionId;
    if (decisions) this.applyStoryBranches(decisions);
    this.resetTimerForActiveMission(decisions);
    return m;
  }

  restartActiveMission(decisions?: StoryState['decisions']): void {
    const m = this.getActiveMission();
    if (!m) return;
    m.objectives.forEach((o) => (o.completed = false));
    this.resetTimerForActiveMission(decisions);
  }

  getActiveMission(): MissionDef | null {
    return this.missions.find((m) => m.id === this.activeMissionId) || null;
  }

  getActiveObjective(): MissionObjective | null {
    const m = this.getActiveMission();
    if (!m) return null;
    return m.objectives.find((o) => !o.completed) || null;
  }

  private completeObjective(
    obj: MissionObjective,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    if (obj.completed) return;
    obj.completed = true;
    const m = this.getActiveMission();
    if (!m) return;
    const next = m.objectives.find((o) => !o.completed);
    if (!next) {
      if (!this.completedMissionIds.includes(m.id)) {
        this.completedMissionIds.push(m.id);
      }
      // Prefer next unlocked story mission; fall back to any unlocked side mission
      const upcoming =
        this.missions.find(
          (x) => x.category === 'story' && !this.completedMissionIds.includes(x.id) && this.isMissionUnlocked(x)
        ) ||
        this.missions.find(
          (x) => !this.completedMissionIds.includes(x.id) && this.isMissionUnlocked(x)
        );
      if (upcoming) {
        this.activeMissionId = upcoming.id;
      }
      this.resetTimerForActiveMission(decisions);
      onMissionDone(m);
    } else {
      onObjectiveDone(obj);
    }
  }

  notifyTalkedToNpc(
    npcId: string,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    const obj = this.getActiveObjective();
    if (!obj) return;
    if (obj.type === 'talk' && obj.targetNpcId === npcId) {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, decisions);
    }
  }

  notifyEnteredVehicle(
    _vehicleType: VehicleType,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    const obj = this.getActiveObjective();
    if (!obj) return;
    if (obj.type === 'drive') {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, decisions);
    }
  }

  notifyDecisionCompleted(
    decisionId: DecisionId,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    if (decisions) this.applyStoryBranches(decisions);
    const obj = this.getActiveObjective();
    if (!obj) return;
    if (obj.type === 'decision' && obj.decisionId === decisionId) {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, decisions);
    }
  }

  /**
   * Advances Milestone 10 transport-specific side-mission objectives when boarding trains/aircraft
   * or arriving/landing at stations & airports.
   */
  notifyTransportAction(
    event: 'board_train' | 'enter_heli' | 'enter_plane' | 'arrive_station' | 'land_airport',
    targetId: string | undefined,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    const obj = this.getActiveObjective();
    if (!obj) return;
    const match =
      (event === 'board_train' && obj.id === 's04_board_train') ||
      (event === 'arrive_station' && obj.id === 's04_arrive_airport' && targetId === 'stn_airport') ||
      (event === 'enter_heli' && obj.id === 's05_board_heli') ||
      (event === 'enter_plane' && obj.id === 's06_reach_mkia') ||
      (event === 'land_airport' && obj.id === 's06_land_pwani_strip' && targetId === 'pwani_strip');
    if (match) {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, decisions);
    }
  }

  notifyHousingAction(
    event: 'rented' | 'entered_home',
    rentedDoorPos: { x: number; z: number } | undefined,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    const s1 = this.missions.find((m) => m.id === 'chron_s1_01');
    if (s1 && rentedDoorPos) {
      const visitObj = s1.objectives.find((o) => o.id === 'chron_01_visit_home');
      if (visitObj) {
        visitObj.targetPos = { x: rentedDoorPos.x, z: rentedDoorPos.z };
      }
    }
    const obj = this.getActiveObjective();
    if (!obj) return;
    if (event === 'rented' && obj.id === 'chron_01_rent_home') {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, decisions);
    } else if (event === 'entered_home' && obj.id === 'chron_01_visit_home') {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, decisions);
    }
  }

  notifyEnteredStationCafe(): void {
    const obj = this.getActiveObjective();
    if (obj && obj.id === 'chron_01_meet_malik') {
      obj.completed = true;
    }
  }

  notifyMalikCafeCompleted(
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): void {
    const m1 = this.missions.find((m) => m.id === 'chron_s1_01');
    if (!m1) return;
    const meetObj = m1.objectives.find((o) => o.id === 'chron_01_meet_malik');
    if (meetObj) meetObj.completed = true;
    const cafeObj = m1.objectives.find((o) => o.id === 'chron_01_station_cafe');
    if (cafeObj && !cafeObj.completed) {
      this.activeMissionId = 'chron_s1_01';
      this.completeObjective(cafeObj, onObjectiveDone, onMissionDone, decisions);
    }
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    npcPosLookup: (npcId: string) => THREE.Vector3 | null,
    onObjectiveDone: (obj: MissionObjective) => void,
    onMissionDone: (mission: MissionDef) => void,
    inVehicle = false,
    options?: {
      decisions?: StoryState['decisions'];
      onDecisionTrigger?: (obj: MissionObjective) => void;
      onTimerExpired?: (mission: MissionDef) => void;
      pauseTimer?: boolean;
      hideBeacon?: boolean;
    }
  ): number | null {
    const m = this.getActiveMission();
    const obj = this.getActiveObjective();
    if (!m || !obj) {
      this.beaconGroup.visible = false;
      this.missionTimerSec = null;
      return null;
    }

    // Countdown timer for timed story/side episodes
    if (this.missionTimerSec !== null && !options?.pauseTimer) {
      this.missionTimerSec -= dt;
      if (this.missionTimerSec <= 0) {
        this.missionTimerSec = 0;
        const expiredMission = m;
        this.restartActiveMission(options?.decisions);
        options?.onTimerExpired?.(expiredMission);
        return null;
      }
    }

    // Auto-complete drive objective if already seated inside a vehicle
    if (obj.type === 'drive' && inVehicle) {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, options?.decisions);
      const next = this.getActiveObjective();
      if (!next) {
        this.beaconGroup.visible = false;
        return null;
      }
      return Math.hypot(playerPos.x - next.targetPos.x, playerPos.z - next.targetPos.z);
    }

    // Track moving NPC target dynamically if it's a talk objective
    let tx = obj.targetPos.x;
    let tz = obj.targetPos.z;
    if (obj.type === 'talk' && obj.targetNpcId) {
      const np = npcPosLookup(obj.targetNpcId);
      if (np) {
        tx = np.x;
        tz = np.z;
        obj.targetPos.x = tx;
        obj.targetPos.z = tz;
      }
    }

    this.pulseTime += dt;
    this.beaconGroup.visible = !options?.hideBeacon;
    this.beaconGroup.position.set(tx, 0, tz);
    this.diamondMesh.rotation.y = this.pulseTime * 2.1;
    this.diamondMesh.position.y = (obj.type === 'talk' ? 3.2 : 2.3) + Math.sin(this.pulseTime * 3.0) * 0.25;
    const s = 1 + Math.sin(this.pulseTime * 2.8) * 0.1;
    this.ringMesh.scale.set(s, 1, s);
    this.pillarMesh.visible =
      obj.type === 'reach' || obj.type === 'inspect' || obj.type === 'decision';

    // Color-code beacon gently: purple-gold for decisions, teal for inspect, warm gold default
    const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
    const pillarMat = this.pillarMesh.material as THREE.MeshBasicMaterial;
    const hex =
      obj.type === 'decision' ? 0xf59e0b : obj.type === 'inspect' ? 0x2dd4bf : 0xf3b444;
    ringMat.color.setHex(hex);
    pillarMat.color.setHex(hex);

    const dist = Math.hypot(playerPos.x - tx, playerPos.z - tz);
    if (
      obj.radius > 0 &&
      (obj.type === 'reach' || obj.type === 'explore' || obj.type === 'inspect') &&
      dist <= obj.radius
    ) {
      this.completeObjective(obj, onObjectiveDone, onMissionDone, options?.decisions);
    } else if (obj.radius > 0 && obj.type === 'decision' && dist <= obj.radius) {
      options?.onDecisionTrigger?.(obj);
    }
    return dist;
  }

  dispose(): void {
    [this.ringMesh, this.pillarMesh, this.diamondMesh].forEach((m) => {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
  }
}
