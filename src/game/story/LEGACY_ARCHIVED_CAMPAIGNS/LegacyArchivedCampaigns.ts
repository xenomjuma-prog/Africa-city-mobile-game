/**
 * LEGACY_ARCHIVED_CAMPAIGNS — Immutable, verified pre-transition backup.
 *
 * Preserves all three previous AFRICA CITY campaigns prior to replacing the active
 * narrative with ECHOES OF MJI MKUU — THE JUMA CHRONICLES:
 *   1. The Jacaranda Ledger (legacy_jacaranda_ledger)
 *   2. Mji Mkuu Saga (legacy_mji_mkuu_saga)
 *   3. The Mji Mkuu Chronicles: A New Beginning (legacy_mji_mkuu_chronicles_s1)
 *
 * SEPARATION GUARANTEE:
 *   Nothing in this module is registered in New Game flow, active campaign selection,
 *   active mission progression, story dialogue routing, title screens, active cinematics,
 *   or active endings. Lookup maps are exposed strictly for non-destructive legacy save
 *   inspection and memory deserialization.
 */
import type {
  CutsceneDef,
  DecisionDef,
  DecisionId,
  EndingDef,
  EndingId,
  MissionDef,
  NpcId,
} from '../../types';

export interface ArchivedChapterDef {
  chapter: number;
  title: string;
  subtitle: string;
  logline: string;
}

export interface ArchivedCharacterBio {
  id: NpcId;
  name: string;
  role: string;
  bio: string;
  ambition: string;
  strengths: string[];
  weaknesses: string[];
}

export interface ArchivedSeasonDef {
  seasonNumber: number;
  title: string;
  subtitle: string;
  summary: string;
  focusCharacters: NpcId[];
  missionRange: string;
}

export interface ArchivedContinuationDef {
  id: 'campaign_people' | 'campaign_empire' | 'campaign_shadow';
  unlockedAfterEnding: EndingId;
  title: string;
  tagline: string;
  description: string;
  missionCount: string;
  focusThemes: string[];
}

export interface LegacyArchivedCampaignRecord {
  id: 'legacy_jacaranda_ledger' | 'legacy_mji_mkuu_saga' | 'legacy_mji_mkuu_chronicles_s1';
  title: string;
  originalLabel: string;
  archivedAt: string;
  description: string;
  missionCount: number;
  chapters?: ArchivedChapterDef[];
  missions: MissionDef[];
  decisions: Partial<Record<DecisionId, DecisionDef>>;
  endings: Partial<Record<EndingId, EndingDef>>;
  cutscenes: Record<string, CutsceneDef>;
  characterBios?: Record<string, ArchivedCharacterBio>;
  seasons?: ArchivedSeasonDef[];
  continuationCampaigns?: ArchivedContinuationDef[];
  malikCafeSnapshot?: Record<string, unknown>;
  priorStub?: {
    id: string;
    title: string;
    archivedAt: string;
    description: string;
    missionCount: number;
  } | null;
}

export const LEGACY_ARCHIVED_CAMPAIGNS: readonly LegacyArchivedCampaignRecord[] = [
  {
  "id": "legacy_jacaranda_ledger",
  "title": "The Jacaranda Ledger",
  "originalLabel": "The Jacaranda Ledger (Original Campaign)",
  "archivedAt": "2026-12-22T00:00:00.000Z",
  "description": "Full archived backup of The Jacaranda Ledger (Chapters I–IV): 15 story missions, 5 branching decisions, 3 endings, 9 cutscenes, and chapter definitions. Inactive — excluded from New Game and active story routing.",
  "missionCount": 15,
  "chapters": [
    {
      "chapter": 1,
      "title": "Season 1: A New Beginning",
      "subtitle": "The Mji Mkuu Chronicles · Central Grand Station",
      "logline": "Juma returns to Mji Mkuu to establish an independent transport and commercial enterprise, partnering with Malik and navigating rival interests across 10 districts."
    },
    {
      "chapter": 2,
      "title": "Rising Tide",
      "subtitle": "Westgate, Enterprise & Karen-Ridge",
      "logline": "A missing transit deed pulls Juma between glass-tower ambition, working-class loyalty, and his sister’s risky investigation."
    },
    {
      "chapter": 3,
      "title": "Salt & Secrets",
      "subtitle": "Enterprise Yard & Pwani Coast",
      "logline": "Every freight manifest points south to the Indian Ocean — where an old dhow pier hides a broker who plays every side."
    },
    {
      "chapter": 4,
      "title": "The Jacaranda Ledger",
      "subtitle": "All Districts · Finale",
      "logline": "The truth behind the old co-op shatters Juma’s faith in someone close. Before dawn, one signature will decide Mji Mkuu’s future."
    }
  ],
  "missions": [
    {
      "id": "m01_welcome",
      "code": "Mission 01",
      "chapter": 1,
      "chapterTitle": "New Arrival",
      "category": "story",
      "style": "cinematic",
      "title": "Welcome to Mji Mkuu",
      "giver": "David",
      "districtId": "cbd",
      "summary": "You have just arrived in the Central District. Meet David and get introduced to the key locals around Uhuru Plaza and Central Avenue.",
      "rewardCash": 1500,
      "rewardXp": 250,
      "objectives": [
        {
          "id": "m01_explore",
          "label": "Meet David & explore the plaza",
          "description": "Walk toward Uhuru Plaza and speak with David beside Mji Mkuu Tower.",
          "type": "talk",
          "targetNpcId": "david",
          "targetPos": {
            "x": -16,
            "z": -18
          },
          "radius": 5,
          "completed": false
        },
        {
          "id": "m01_brian",
          "label": "Meet the shopkeeper",
          "description": "Head south along Central Avenue and talk to Brian at Brian's Duka.",
          "type": "talk",
          "targetNpcId": "brian",
          "targetPos": {
            "x": -16.8,
            "z": 18
          },
          "radius": 5,
          "completed": false
        },
        {
          "id": "m01_kevin",
          "label": "Speak with the taxi operator",
          "description": "Visit Kevin at the Central Taxi Rank just south of the dukas.",
          "type": "talk",
          "targetNpcId": "kevin",
          "targetPos": {
            "x": -13.5,
            "z": 46
          },
          "radius": 5,
          "completed": false
        },
        {
          "id": "m01_amina",
          "label": "Visit the restaurant",
          "description": "Cross the avenue east to Amina's Kitchen and greet Amina.",
          "type": "talk",
          "targetNpcId": "amina",
          "targetPos": {
            "x": 14.5,
            "z": 20
          },
          "radius": 5,
          "completed": false
        },
        {
          "id": "m01_meet",
          "label": "Reach the meeting point",
          "description": "Return to the golden beacon at Uhuru Plaza to wrap up your welcome tour.",
          "type": "reach",
          "targetPos": {
            "x": -18,
            "z": -18
          },
          "radius": 4.5,
          "completed": false
        }
      ]
    },
    {
      "id": "m02_cruiser",
      "code": "Mission 02",
      "chapter": 1,
      "chapterTitle": "New Arrival",
      "category": "story",
      "style": "driving",
      "title": "Safari Boulevard Cruise",
      "giver": "Kevin",
      "districtId": "cbd",
      "summary": "Take a vehicle across Mji Mkuu to test the avenues, stop by Safari Petrol Station, and check out Kilimani Heights.",
      "rewardCash": 2200,
      "rewardXp": 350,
      "objectives": [
        {
          "id": "m02_enter",
          "label": "Enter any city vehicle",
          "description": "Approach a parked car, taxi, SUV, boda boda, or matatu and press Drive.",
          "type": "drive",
          "targetPos": {
            "x": -5.2,
            "z": -14
          },
          "radius": 6,
          "completed": false
        },
        {
          "id": "m02_fuel",
          "label": "Drive to Safari Petrol Station",
          "description": "Follow the main boulevard west to the red Safari Petrol canopy.",
          "type": "reach",
          "targetPos": {
            "x": -84,
            "z": -32
          },
          "radius": 9,
          "completed": false
        },
        {
          "id": "m02_kilimani",
          "label": "Tour Kilimani Heights",
          "description": "Cruise down to the jacaranda-lined residential apartments in the south block.",
          "type": "reach",
          "targetPos": {
            "x": 32,
            "z": 76
          },
          "radius": 10,
          "completed": false
        },
        {
          "id": "m02_return",
          "label": "Check back at the Taxi Rank",
          "description": "Return safely to Central Taxi Rank to collect your pay from Kevin.",
          "type": "reach",
          "targetPos": {
            "x": -18,
            "z": 48
          },
          "radius": 8,
          "completed": false
        }
      ]
    },
    {
      "id": "m03_soko",
      "code": "Mission 03",
      "chapter": 1,
      "chapterTitle": "New Arrival",
      "category": "story",
      "style": "exploration",
      "title": "Soko Market Colors",
      "giver": "Wanjiku",
      "districtId": "cbd",
      "summary": "Visit Wanjiku at the vibrant Soko Open-Air Market, check the Kenyatta Ave Matatu Stage, and deliver her note to Brian.",
      "rewardCash": 1800,
      "rewardXp": 300,
      "objectives": [
        {
          "id": "m03_wanjiku",
          "label": "Meet Wanjiku at Soko Market",
          "description": "Walk or drive northeast to the colorful open-air market stalls.",
          "type": "talk",
          "targetNpcId": "wanjiku",
          "targetPos": {
            "x": 16,
            "z": -22
          },
          "radius": 6,
          "completed": false
        },
        {
          "id": "m03_stage",
          "label": "Check Kenyatta Ave Bus Stop",
          "description": "Pass by the main Matatu Stage along Central Avenue.",
          "type": "reach",
          "targetPos": {
            "x": 10,
            "z": -14
          },
          "radius": 5.5,
          "completed": false
        },
        {
          "id": "m03_brian",
          "label": "Deliver Wanjiku's note to Brian",
          "description": "Stop by Brian's Duka and say hello to finish the run.",
          "type": "talk",
          "targetNpcId": "brian",
          "targetPos": {
            "x": -16.8,
            "z": 18
          },
          "radius": 5,
          "completed": false
        }
      ]
    },
    {
      "id": "m04_sister_call",
      "code": "Mission 04",
      "chapter": 2,
      "chapterTitle": "Rising Tide",
      "category": "story",
      "style": "cinematic",
      "title": "Blood & Ink",
      "giver": "Neema",
      "districtId": "suburban",
      "requires": [
        "m01_welcome"
      ],
      "summary": "Drive north past the gantry into Karen-Ridge Suburbs to reunite with your sister Neema and inspect the leaked eviction notice.",
      "rewardCash": 2400,
      "rewardXp": 380,
      "objectives": [
        {
          "id": "m04_highway",
          "label": "Take the North Highway to Karen-Ridge",
          "description": "Follow Central Avenue north past the green gantry sign toward the suburbs.",
          "type": "reach",
          "targetPos": {
            "x": 0,
            "z": -160
          },
          "radius": 14,
          "completed": false
        },
        {
          "id": "m04_neema",
          "label": "Meet Neema at Jacaranda Press",
          "description": "Speak with Neema beside her house on the west side of Karen-Ridge.",
          "type": "talk",
          "targetNpcId": "neema",
          "targetPos": {
            "x": -30,
            "z": -206
          },
          "radius": 6,
          "completed": false,
          "triggerCutsceneId": "ch2_open"
        },
        {
          "id": "m04_overlook",
          "label": "Survey the skyline at Highland Overlook",
          "description": "Visit the northern terrace to see all six districts Neema is fighting to protect.",
          "type": "inspect",
          "targetPos": {
            "x": 0,
            "z": -256
          },
          "radius": 10,
          "completed": false
        }
      ]
    },
    {
      "id": "m05_whispers_soko",
      "code": "Mission 05",
      "chapter": 2,
      "chapterTitle": "Rising Tide",
      "category": "story",
      "style": "decision",
      "title": "Whispers at Soko",
      "giver": "Brian",
      "districtId": "cbd",
      "requires": [
        "m04_sister_call"
      ],
      "decisionId": "dec_loyalty",
      "summary": "A panicked Kibo courier left a forged customs receipt inside Brian’s storeroom. Investigate and decide who you stand behind.",
      "rewardCash": 2600,
      "rewardXp": 420,
      "objectives": [
        {
          "id": "m05_brian",
          "label": "Check on Brian at Duka Row",
          "description": "Return to Central Avenue and hear what spooked Brian.",
          "type": "talk",
          "targetNpcId": "brian",
          "targetPos": {
            "x": -16.8,
            "z": 18
          },
          "radius": 5.5,
          "completed": false
        },
        {
          "id": "m05_alley",
          "label": "Inspect the courier drop behind Soko",
          "description": "Look near the Soko Market north loading edge for tyre marks and crate seals.",
          "type": "inspect",
          "targetPos": {
            "x": 42,
            "z": -38
          },
          "radius": 7.5,
          "completed": false
        },
        {
          "id": "m05_decide",
          "label": "Decide the fate of the customs receipt",
          "description": "Meet Inspector Grace’s inquiry head-on at the plaza edge and make your call.",
          "type": "decision",
          "decisionId": "dec_loyalty",
          "triggerCutsceneId": "m05_loyalty_scene",
          "targetPos": {
            "x": -12,
            "z": 12
          },
          "radius": 7,
          "completed": false
        }
      ]
    },
    {
      "id": "m06_westgate_lights",
      "code": "Mission 06",
      "chapter": 2,
      "chapterTitle": "Rising Tide",
      "category": "story",
      "style": "encounter",
      "title": "Westgate Lights",
      "giver": "Hassan Karanja",
      "districtId": "commercial",
      "requires": [
        "m05_whispers_soko"
      ],
      "summary": "Cross the West Highway into the shimmering towers of Westgate Commercial for your first face-to-face meeting with Kibo Holdings CEO Hassan Karanja.",
      "rewardCash": 3000,
      "rewardXp": 460,
      "objectives": [
        {
          "id": "m06_drive_west",
          "label": "Enter Westgate Commercial District",
          "description": "Drive west down the arterial highway past Safari Petrol.",
          "type": "reach",
          "targetPos": {
            "x": -158,
            "z": 0
          },
          "radius": 14,
          "completed": false
        },
        {
          "id": "m06_hassan",
          "label": "Meet Hassan outside Kibo Holdings Tower",
          "description": "Find Kibo’s golden skyscraper and speak with Hassan Karanja.",
          "type": "talk",
          "targetNpcId": "hassan",
          "targetPos": {
            "x": -202,
            "z": -18
          },
          "radius": 6.5,
          "completed": false,
          "triggerCutsceneId": "m06_hassan_intro"
        },
        {
          "id": "m06_galleria",
          "label": "Scout Westgate Galleria Boulevard",
          "description": "Pass by the neon-lit mall south of the highway to gauge Kibo’s footprint.",
          "type": "reach",
          "targetPos": {
            "x": -204,
            "z": 24
          },
          "radius": 11,
          "completed": false
        }
      ]
    },
    {
      "id": "m07_iron_yard",
      "code": "Mission 07",
      "chapter": 2,
      "chapterTitle": "Rising Tide",
      "category": "story",
      "style": "timed",
      "title": "The Iron Yard",
      "giver": "Zuri Odhiambo",
      "districtId": "industrial",
      "requires": [
        "m06_westgate_lights"
      ],
      "timeLimitSec": 135,
      "summary": "An urgent shipment of brake parts is stuck near Central Avenue. Race east into Enterprise Industrial before Zuri’s morning dispatch window closes.",
      "rewardCash": 3400,
      "rewardXp": 500,
      "objectives": [
        {
          "id": "m07_pickup",
          "label": "Collect the brake crate near Kevin’s rank",
          "description": "Swing by Central Taxi Rank to grab the boxed courier parts.",
          "type": "reach",
          "targetPos": {
            "x": -8,
            "z": 42
          },
          "radius": 10,
          "completed": false
        },
        {
          "id": "m07_hwy",
          "label": "Sprint down the East Industrial Highway",
          "description": "Clear the eastern gantry fast and keep your speed up.",
          "type": "reach",
          "targetPos": {
            "x": 158,
            "z": 0
          },
          "radius": 14,
          "completed": false
        },
        {
          "id": "m07_zuri",
          "label": "Deliver the parts to Zuri Odhiambo",
          "description": "Talk to Zuri outside the Enterprise Freight Co-op depot.",
          "type": "talk",
          "targetNpcId": "zuri",
          "targetPos": {
            "x": 194,
            "z": -18
          },
          "radius": 7,
          "completed": false
        }
      ]
    },
    {
      "id": "m08_two_tables",
      "code": "Mission 08",
      "chapter": 2,
      "chapterTitle": "Rising Tide",
      "category": "story",
      "style": "business",
      "title": "Two Tables",
      "giver": "Hassan & Zuri",
      "districtId": "commercial",
      "requires": [
        "m07_iron_yard"
      ],
      "decisionId": "dec_business",
      "summary": "Both Hassan Karanja and Zuri Odhiambo want Juma on their roster. Review both operations and commit to a permanent business alliance.",
      "rewardCash": 2800,
      "rewardXp": 520,
      "objectives": [
        {
          "id": "m08_garage",
          "label": "Inspect the Co-op Auto Garage bay",
          "description": "Check Zuri’s green repair bay in Enterprise Industrial.",
          "type": "inspect",
          "targetPos": {
            "x": 168,
            "z": 24
          },
          "radius": 9,
          "completed": false
        },
        {
          "id": "m08_decide",
          "label": "Choose your business alliance",
          "description": "Arrive at Westgate Executive Plaza to sign with either Kibo Holdings or the Freight Co-op.",
          "type": "decision",
          "decisionId": "dec_business",
          "triggerCutsceneId": "m08_business_scene",
          "targetPos": {
            "x": -188,
            "z": -18
          },
          "radius": 10,
          "completed": false
        }
      ]
    },
    {
      "id": "m09_coastal_road",
      "code": "Mission 09",
      "chapter": 3,
      "chapterTitle": "Salt & Secrets",
      "category": "story",
      "style": "timed",
      "title": "The Pwani Run",
      "giver": "Amina",
      "districtId": "coastal",
      "requires": [
        "m08_two_tables"
      ],
      "timeLimitSec": 150,
      "summary": "Amina’s spice parcel is headed south to boatbuilder Omar Bakari — who knew your uncle Samuel best. Drive down the South Highway before the afternoon ferry tide.",
      "rewardCash": 3600,
      "rewardXp": 540,
      "objectives": [
        {
          "id": "m09_south_gate",
          "label": "Cross the Pwani Coast Highway",
          "description": "Head straight south past Kilimani Heights into the palm-lined coastal strip.",
          "type": "reach",
          "targetPos": {
            "x": 0,
            "z": 162
          },
          "radius": 14,
          "completed": false
        },
        {
          "id": "m09_promenade",
          "label": "Reach Pwani Oceanfront Promenade",
          "description": "Pull up along the coral stone drive overlooking the Indian Ocean.",
          "type": "reach",
          "targetPos": {
            "x": 0,
            "z": 192
          },
          "radius": 12,
          "completed": false
        },
        {
          "id": "m09_omar",
          "label": "Meet Mzee Omar Bakari at Spice Café",
          "description": "Speak with Omar beside Pwani Spice Café to learn about the cedar chest.",
          "type": "talk",
          "targetNpcId": "omar",
          "targetPos": {
            "x": -30,
            "z": 202
          },
          "radius": 6.5,
          "completed": false,
          "triggerCutsceneId": "ch3_open"
        }
      ]
    },
    {
      "id": "m10_paper_trail",
      "code": "Mission 10",
      "chapter": 3,
      "chapterTitle": "Salt & Secrets",
      "category": "story",
      "style": "investigation",
      "title": "Paper Trail",
      "giver": "Inspector Grace",
      "districtId": "commercial",
      "requires": [
        "m09_coastal_road"
      ],
      "summary": "Cross-reference Omar’s old boat log against municipal records at Westgate Civic Annex and freight markings at Highland Rail Siding.",
      "rewardCash": 3800,
      "rewardXp": 580,
      "objectives": [
        {
          "id": "m10_grace",
          "label": "Speak with Inspector Grace at Civic Annex",
          "description": "Visit the municipal investigator east of Kibo Tower in Westgate.",
          "type": "talk",
          "targetNpcId": "grace",
          "targetPos": {
            "x": -148,
            "z": -16
          },
          "radius": 6.5,
          "completed": false
        },
        {
          "id": "m10_rail",
          "label": "Inspect the freight railcars in Enterprise",
          "description": "Trace the customs seal number along Highland Rail Siding (x ≈ 252).",
          "type": "inspect",
          "targetPos": {
            "x": 252,
            "z": -26
          },
          "radius": 10,
          "completed": false
        },
        {
          "id": "m10_report",
          "label": "Update Neema in Karen-Ridge",
          "description": "Bring your findings back north to Neema’s desk.",
          "type": "talk",
          "targetNpcId": "neema",
          "targetPos": {
            "x": -30,
            "z": -206
          },
          "radius": 6.5,
          "completed": false
        }
      ]
    },
    {
      "id": "m11_dhow_pier",
      "code": "Mission 11",
      "chapter": 3,
      "chapterTitle": "Salt & Secrets",
      "category": "story",
      "style": "decision",
      "title": "Tide at Old Dhow Pier",
      "giver": "Baraka Mwangi",
      "districtId": "coastal",
      "requires": [
        "m10_paper_trail"
      ],
      "decisionId": "dec_trust",
      "summary": "An anonymous radio tip invites you onto Old Dhow Pier at Pwani Bay. Meet harbor fixer Baraka and decide whether to trust his intel.",
      "rewardCash": 3200,
      "rewardXp": 600,
      "objectives": [
        {
          "id": "m11_pier_walk",
          "label": "Walk out onto Old Dhow Pier",
          "description": "Head south to Pwani Coast and step onto the wooden pier over the ocean.",
          "type": "reach",
          "targetPos": {
            "x": 36,
            "z": 228
          },
          "radius": 8,
          "completed": false
        },
        {
          "id": "m11_decide",
          "label": "Negotiate with Baraka Mwangi",
          "description": "Hear Baraka’s offer for the Warehouse Seven manifest and make your call.",
          "type": "decision",
          "decisionId": "dec_trust",
          "triggerCutsceneId": "m11_trust_scene",
          "targetPos": {
            "x": 36,
            "z": 238
          },
          "radius": 7,
          "completed": false
        }
      ]
    },
    {
      "id": "m12_warehouse_seven",
      "code": "Mission 12",
      "chapter": 3,
      "chapterTitle": "Salt & Secrets",
      "category": "story",
      "style": "timed",
      "title": "Warehouse Seven",
      "giver": "Neema",
      "districtId": "industrial",
      "requires": [
        "m11_dhow_pier"
      ],
      "timeLimitSec": 120,
      "summary": "Kibo’s archive truck leaves before shift change. Recover the brass chest key from Warehouse Seven before the manifest is shredded.",
      "rewardCash": 4600,
      "rewardXp": 680,
      "objectives": [
        {
          "id": "m12_gate",
          "label": "Reach the Warehouse Seven approach gate",
          "description": "Approach the bonded depot in northeast Enterprise Industrial.",
          "type": "reach",
          "targetPos": {
            "x": 222,
            "z": -14
          },
          "radius": 11,
          "completed": false,
          "branchLabel": {
            "dec_trust:trust_baraka": "Use Baraka’s unlocked east rail gate (Shortcut)",
            "dec_trust:distrust_baraka": "Sweep the perimeter container stacks alone"
          }
        },
        {
          "id": "m12_key",
          "label": "Recover the brass ledger key at Warehouse 07",
          "description": "Search the loading bay in front of Warehouse Seven’s red stripe.",
          "type": "inspect",
          "targetPos": {
            "x": 244,
            "z": -41
          },
          "radius": 8.5,
          "completed": false
        },
        {
          "id": "m12_escape",
          "label": "Clear the Enterprise Highway exit",
          "description": "Get back across the gantry toward Central District before the patrol locks the yard.",
          "type": "reach",
          "targetPos": {
            "x": 146,
            "z": 0
          },
          "radius": 13,
          "completed": false
        }
      ]
    },
    {
      "id": "m13_witness_page",
      "code": "Mission 13",
      "chapter": 4,
      "chapterTitle": "The Jacaranda Ledger",
      "category": "story",
      "style": "decision",
      "title": "The Witness Page",
      "giver": "Omar Bakari",
      "districtId": "coastal",
      "requires": [
        "m12_warehouse_seven"
      ],
      "decisionId": "dec_david",
      "summary": "Bring the recovered brass key to Mzee Omar in Pwani and unlock Samuel’s cedar chest. One page inside will shatter everything you thought you knew.",
      "rewardCash": 4200,
      "rewardXp": 720,
      "objectives": [
        {
          "id": "m13_omar",
          "label": "Bring the key to Omar at Pwani Café",
          "description": "Drive down to the coast so Omar can open the cedar chest.",
          "type": "talk",
          "targetNpcId": "omar",
          "targetPos": {
            "x": -30,
            "z": 202
          },
          "radius": 7,
          "completed": false
        },
        {
          "id": "m13_confront",
          "label": "Confront David at Uhuru Plaza",
          "description": "Return to Mji Mkuu Tower and face the truth behind the witness line.",
          "type": "decision",
          "decisionId": "dec_david",
          "triggerCutsceneId": "m13_twist_scene",
          "targetPos": {
            "x": -16,
            "z": -18
          },
          "radius": 7.5,
          "completed": false
        }
      ]
    },
    {
      "id": "m14_city_divided",
      "code": "Mission 14",
      "chapter": 4,
      "chapterTitle": "The Jacaranda Ledger",
      "category": "story",
      "style": "encounter",
      "title": "City Divided",
      "giver": "Neema",
      "districtId": "cbd",
      "requires": [
        "m13_witness_page"
      ],
      "summary": "Word has leaked that the original Jacaranda Ledger exists. Rally your chosen ally across Mji Mkuu and prepare for the sunrise showdown.",
      "rewardCash": 4800,
      "rewardXp": 780,
      "objectives": [
        {
          "id": "m14_ally",
          "label": "Meet your business ally for final word",
          "description": "Confirm where your key partner stands before dawn breaks.",
          "type": "talk",
          "targetNpcId": "zuri",
          "targetPos": {
            "x": 194,
            "z": -18
          },
          "radius": 7,
          "completed": false,
          "branchLabel": {
            "dec_business:support_hassan": "Meet Hassan Karanja at Kibo Tower",
            "dec_business:support_zuri": "Rally Zuri Odhiambo at Enterprise Depot"
          }
        },
        {
          "id": "m14_amina",
          "label": "Stop by Amina’s Kitchen before dawn",
          "description": "Speak with Amina and remember the neighborhood riding on your choice.",
          "type": "talk",
          "targetNpcId": "amina",
          "targetPos": {
            "x": 14.5,
            "z": 20
          },
          "radius": 6.5,
          "completed": false
        },
        {
          "id": "m14_neema",
          "label": "Sync with Neema at Karen-Ridge",
          "description": "Check in with your sister before everyone gathers at Uhuru Plaza.",
          "type": "talk",
          "targetNpcId": "neema",
          "targetPos": {
            "x": -30,
            "z": -206
          },
          "radius": 7,
          "completed": false
        }
      ]
    },
    {
      "id": "m15_dawn_finale",
      "code": "Finale",
      "chapter": 4,
      "chapterTitle": "The Jacaranda Ledger",
      "category": "story",
      "style": "cinematic",
      "title": "Dawn Over Mji Mkuu",
      "giver": "Mji Mkuu",
      "districtId": "cbd",
      "requires": [
        "m14_city_divided"
      ],
      "timeLimitSec": 180,
      "decisionId": "dec_final",
      "summary": "Race back to Uhuru Plaza before the morning press deadline. Hassan, Neema, Baraka, Zuri, and Grace await the final signature that determines Mji Mkuu’s future.",
      "rewardCash": 5000,
      "rewardXp": 1000,
      "objectives": [
        {
          "id": "m15_arrive",
          "label": "Reach Uhuru Plaza before sunrise",
          "description": "Get beneath Mji Mkuu Tower before the clock runs out.",
          "type": "reach",
          "targetPos": {
            "x": -16,
            "z": -12
          },
          "radius": 10,
          "completed": false
        },
        {
          "id": "m15_final_choice",
          "label": "Decide the fate of the Jacaranda Ledger",
          "description": "Step into the plaza circle and choose one of three permanent endings.",
          "type": "decision",
          "decisionId": "dec_final",
          "triggerCutsceneId": "m15_finale_scene",
          "targetPos": {
            "x": -16,
            "z": -16
          },
          "radius": 8,
          "completed": false
        }
      ]
    }
  ],
  "decisions": {
    "dec_loyalty": {
      "id": "dec_loyalty",
      "chapter": 2,
      "missionId": "m05_whispers_soko",
      "title": "Decision I · Loyalty",
      "prompt": "Brian accidentally kept a forged customs receipt left in his storeroom by a Kibo courier. Inspector Grace wants anything tied to the ring-road evictions.",
      "stakes": "Who do you stand behind when the pressure lands on Duka Row?",
      "speakerId": "brian",
      "options": [
        {
          "id": "protect_brian",
          "label": "Protect Brian & hide the receipt",
          "summary": "Keep Brian’s name out of the municipal file and promise to trace the courier yourself.",
          "consequenceHint": "Brian & Amina deeply loyal · Inspector Grace grows suspicious",
          "accentColor": "#38bdf8",
          "xpDelta": 80,
          "relationshipDeltas": {
            "brian": 28,
            "amina": 12,
            "grace": -18,
            "kevin": 6
          },
          "outcomeTag": "Protected Brian",
          "recapText": "You shielded Brian from the customs inquiry, earning fierce loyalty along Duka Row at the cost of Inspector Grace’s trust.",
          "followupLine": {
            "speaker": "Brian",
            "speakerId": "brian",
            "text": "Asante, bro. Truly — I won’t forget this. If Kibo pushes closer to Soko, my eyes and ears are yours."
          }
        },
        {
          "id": "tell_grace",
          "label": "Hand the receipt to Inspector Grace",
          "summary": "Deliver the paper quietly so investigators can subpoena Kibo’s shell account.",
          "consequenceHint": "Grace & Neema gain legal leverage · Brian feels betrayed",
          "accentColor": "#c084fc",
          "cashDelta": 600,
          "xpDelta": 100,
          "relationshipDeltas": {
            "grace": 28,
            "neema": 14,
            "brian": -24,
            "hassan": -10
          },
          "outcomeTag": "Informed Inspector Grace",
          "recapText": "You passed the customs stub to Inspector Grace, strengthening the official case while straining your bond with Brian.",
          "followupLine": {
            "speaker": "Inspector Grace",
            "speakerId": "grace",
            "text": "You did the hard thing, Juma. I will keep the duka owner out of the headlines — unless Kibo forces a hearing."
          }
        },
        {
          "id": "refuse",
          "label": "Refuse involvement",
          "summary": "Tell Brian to settle his own storeroom mess and walk away cleanly.",
          "consequenceHint": "Avoids making powerful enemies · Leaves Brian uneasy",
          "accentColor": "#94a3b8",
          "xpDelta": 60,
          "relationshipDeltas": {
            "kevin": 10,
            "hassan": 10,
            "brian": -10,
            "grace": -6
          },
          "outcomeTag": "Stayed Neutral",
          "recapText": "You kept your hands off the forged receipt, staying flexible while Brian dealt with the fallout alone.",
          "followupLine": {
            "speaker": "Brian",
            "speakerId": "brian",
            "text": "Sawa… I hear you. New city, keep your head down. Just know Kibo won’t stay neutral forever."
          }
        }
      ]
    },
    "dec_business": {
      "id": "dec_business",
      "chapter": 2,
      "missionId": "m08_two_tables",
      "title": "Decision II · Business Opportunity",
      "prompt": "Two rival contracts sit on the table: Hassan Karanja’s lucrative Kibo Westgate fleet deal, or Zuri Odhiambo’s struggling Matatu & Freight Co-op.",
      "stakes": "This alliance reshapes your wallet, your street reputation, and later mission dialogue.",
      "speakerId": "hassan",
      "options": [
        {
          "id": "support_hassan",
          "label": "Sign with Kibo Holdings (Hassan)",
          "summary": "Take the Westgate executive contract: instant capital, boardroom doors, and corporate prestige.",
          "consequenceHint": "+KSh 4,500 signing bonus · Hassan rises · Zuri & street allies cool off",
          "accentColor": "#f59e0b",
          "cashDelta": 4500,
          "xpDelta": 140,
          "relationshipDeltas": {
            "hassan": 30,
            "zuri": -24,
            "wanjiku": -10,
            "amina": -10,
            "neema": -6
          },
          "outcomeTag": "Backed Kibo Holdings",
          "recapText": "You signed Kibo Holdings’ flagship contract, funding your rise in Westgate while breaking ranks with the Enterprise co-op.",
          "followupLine": {
            "speaker": "Hassan Karanja",
            "speakerId": "hassan",
            "text": "Smart men build with steel, Juma, not nostalgia. Enjoy the skyline view — we are just getting started."
          }
        },
        {
          "id": "support_zuri",
          "label": "Stand with the Freight Co-op (Zuri)",
          "summary": "Build with local drivers, mechanics, and Soko vendors to keep Mji Mkuu’s routes independent.",
          "consequenceHint": "+KSh 2,200 advance · Zuri, Kevin & Amina rally behind you · Hassan turns cold",
          "accentColor": "#fb923c",
          "cashDelta": 2200,
          "xpDelta": 160,
          "relationshipDeltas": {
            "zuri": 30,
            "kevin": 20,
            "amina": 15,
            "brian": 14,
            "wanjiku": 12,
            "hassan": -26
          },
          "outcomeTag": "Backed the Co-op",
          "recapText": "You declined Hassan’s gold and stood with Zuri’s cooperative, uniting Mji Mkuu’s drivers and shopkeepers around you.",
          "followupLine": {
            "speaker": "Zuri Odhiambo",
            "speakerId": "zuri",
            "text": "Our grease isn’t as shiny as Kibo’s marble, Juma, but when trouble hits the highway, this yard shows up."
          }
        }
      ]
    },
    "dec_trust": {
      "id": "dec_trust",
      "chapter": 3,
      "missionId": "m11_dhow_pier",
      "title": "Decision III · Trust",
      "prompt": "On Old Dhow Pier, fixer Baraka offers the back-gate manifest for Warehouse Seven — for KSh 1,200 and a promise not to ask who tipped him off.",
      "stakes": "Is Baraka buying your survival, or setting a trap?",
      "speakerId": "baraka",
      "options": [
        {
          "id": "trust_baraka",
          "label": "Trust Baraka & buy the manifest",
          "summary": "Accept his coastal intel and let him unlock the side approach at Warehouse Seven.",
          "consequenceHint": "Extra time & back-gate shortcut in Mission 12 · Baraka becomes an ally",
          "accentColor": "#38bdf8",
          "cashDelta": -1200,
          "xpDelta": 140,
          "relationshipDeltas": {
            "baraka": 28,
            "neema": 10,
            "kevin": -5
          },
          "outcomeTag": "Trusted Baraka",
          "recapText": "You took a gamble on Baraka’s word at Pwani Pier. His intel held true and opened a clean path inside Warehouse Seven.",
          "followupLine": {
            "speaker": "Baraka Mwangi",
            "speakerId": "baraka",
            "text": "Wise ear, friend. Remember: in Mji Mkuu the tide always hides two keys. Use the east rail gate — you’ll save yourself minutes."
          }
        },
        {
          "id": "distrust_baraka",
          "label": "Reject Baraka & go in alone",
          "summary": "Keep your shillings, trust nobody on the pier, and sweep Enterprise Yard before Kibo clears it.",
          "consequenceHint": "Tighter timed run in Mission 12 · Grace & Zuri respect your discipline",
          "accentColor": "#f87171",
          "xpDelta": 170,
          "relationshipDeltas": {
            "grace": 15,
            "zuri": 14,
            "baraka": -24,
            "kevin": 8
          },
          "outcomeTag": "Refused Baraka",
          "recapText": "You turned down Baraka’s harbor deal and uncovered Warehouse Seven’s files on your own under relentless pressure.",
          "followupLine": {
            "speaker": "Baraka Mwangi",
            "speakerId": "baraka",
            "text": "Stubborn just like your uncle Samuel! Fine — keep your cash. Just run fast when the crane lights come on."
          }
        }
      ]
    },
    "dec_david": {
      "id": "dec_david",
      "chapter": 4,
      "missionId": "m13_witness_page",
      "title": "Decision IV · The Witness Page",
      "prompt": "The Jacaranda Ledger reveals the shock: David’s own signature witnessed Kibo’s transfer ten years ago — coerced, he says, so Amina and Brian wouldn’t lose their leases.",
      "stakes": "Do you forgive the mentor who welcomed you, or put his name on the front page?",
      "speakerId": "david",
      "options": [
        {
          "id": "forgive_david",
          "label": "Forgive David & bring him to testify",
          "summary": "Give your mentor one last chance to stand in daylight and undo a decade of silence.",
          "consequenceHint": "David & Amina moved · David stands beside you in the finale",
          "accentColor": "#e59a24",
          "xpDelta": 160,
          "relationshipDeltas": {
            "david": 32,
            "amina": 14,
            "omar": 10,
            "neema": -6
          },
          "outcomeTag": "Forgave David",
          "recapText": "You forgave David for his coerced signature, giving him the courage to confront Hassan beside you at Uhuru Plaza.",
          "followupLine": {
            "speaker": "David",
            "speakerId": "david",
            "text": "Ten years I stared at this tower wishing I had your spine, Juma. At dawn, I testify to every single line."
          }
        },
        {
          "id": "confront_david",
          "label": "Hold David accountable in Neema’s dossier",
          "summary": "No more selective mercy. Every signature on the forged transfer faces the sunlight.",
          "consequenceHint": "Neema & Grace praise total honesty · David breaks ties in sorrow",
          "accentColor": "#34d399",
          "xpDelta": 160,
          "relationshipDeltas": {
            "neema": 22,
            "grace": 18,
            "david": -32,
            "omar": -6
          },
          "outcomeTag": "Exposed David",
          "recapText": "You refused to shield David’s past, insisting Neema’s full record carry every witness name without exception.",
          "followupLine": {
            "speaker": "David",
            "speakerId": "david",
            "text": "I expected anger, and I earned it. If burning my name is what cleans this city, then strike the match."
          }
        }
      ]
    },
    "dec_final": {
      "id": "dec_final",
      "chapter": 4,
      "missionId": "m15_dawn_finale",
      "title": "The Final Decision · Dawn Over Mji Mkuu",
      "prompt": "Morning gold hits Mji Mkuu Tower. Hassan, Zuri, Grace, Baraka, and Neema all wait on the original Jacaranda Ledger in your hands.",
      "stakes": "Your choice permanently determines the ending of AFRICA CITY and how Mji Mkuu remembers Juma.",
      "speakerId": "neema",
      "options": [
        {
          "id": "ending_people",
          "label": "Publish the Ledger & Restore the Co-op",
          "summary": "Hand the original deed to Neema and Inspector Grace. Save Soko Market, Duka Row, and Zuri’s drivers.",
          "consequenceHint": "Ending I: The People’s City · +KSh 8,000 · Co-op Heritage Kitenge",
          "accentColor": "#4ade80",
          "cashDelta": 8000,
          "xpDelta": 500,
          "relationshipDeltas": {
            "neema": 30,
            "zuri": 25,
            "amina": 25,
            "brian": 25,
            "wanjiku": 20,
            "grace": 25,
            "omar": 25,
            "hassan": -50
          },
          "outcomeTag": "Published the Ledger",
          "recapText": "At sunrise beneath Mji Mkuu Tower, you handed the Jacaranda Ledger to the press and the courts, restoring the city’s heart to its people.",
          "unlockOutfitId": "coop_heritage",
          "endingId": "ending_people",
          "followupLine": {
            "speaker": "Neema",
            "speakerId": "neema",
            "text": "Uncle Samuel would be smiling right now, Juma. By noon, every radio from Westgate to Pwani will hear the truth."
          }
        },
        {
          "id": "ending_empire",
          "label": "Strike the Boardroom Deal with Hassan",
          "summary": "Trade the ledger for Managing Partner status at Kibo Holdings. Remodel Mji Mkuu from the top floor.",
          "consequenceHint": "Ending II: Crown of Glass · +KSh 15,000 · Kibo Partner Suit",
          "accentColor": "#f59e0b",
          "cashDelta": 15000,
          "xpDelta": 500,
          "relationshipDeltas": {
            "hassan": 45,
            "baraka": 10,
            "neema": -35,
            "zuri": -35,
            "amina": -25,
            "brian": -25,
            "grace": -30
          },
          "outcomeTag": "Merged with Kibo",
          "recapText": "You closed the ledger and took Hassan’s pen, ascending to Kibo’s penthouse as Mji Mkuu’s newest power broker — rich, powerful, and alone.",
          "unlockOutfitId": "kibo_partner",
          "endingId": "ending_empire",
          "followupLine": {
            "speaker": "Hassan Karanja",
            "speakerId": "hassan",
            "text": "Welcome to the top floor, Partner. The crowd always shouts at sunrise — by dusk, they admire the skyline."
          }
        },
        {
          "id": "ending_shadow",
          "label": "Seal the Pwani Compromise with Baraka",
          "summary": "Lock the ledger in Omar’s harbor vault. Force Hassan to freeze all evictions quietly in exchange for his freedom.",
          "consequenceHint": "Ending III: Ghosts of Pwani · +KSh 11,000 · Pwani Fixer Coat",
          "accentColor": "#38bdf8",
          "cashDelta": 11000,
          "xpDelta": 500,
          "relationshipDeltas": {
            "baraka": 35,
            "kevin": 18,
            "omar": 12,
            "hassan": 12,
            "grace": -18,
            "neema": -8,
            "amina": 10
          },
          "outcomeTag": "Sealed the Compromise",
          "recapText": "You chose the quiet third door: no trials, no bulldozers. The ledger rests beneath Pwani’s tides, keeping both towers and dukas in delicate truce.",
          "unlockOutfitId": "pwani_fixer",
          "endingId": "ending_shadow",
          "followupLine": {
            "speaker": "Baraka Mwangi",
            "speakerId": "baraka",
            "text": "Smartest move in ten years. Nobody hangs, nobody gets evicted, and everyone remembers who holds the tide."
          }
        }
      ]
    }
  },
  "endings": {
    "ending_people": {
      "id": "ending_people",
      "roman": "ENDING I",
      "title": "The People’s City",
      "tagline": "Truth broke over the jacarandas before the morning matatus even filled.",
      "accentColor": "#4ade80",
      "bonusCash": 8000,
      "bonusXp": 500,
      "unlockOutfitId": "coop_heritage",
      "cityImpact": "Soko Market & Duka Row protected under a permanent community land trust; Kibo Holdings under audit.",
      "epilogueParagraphs": [
        "Neema’s front-page investigation ran before noon, printing every notarized page of the Jacaranda Ledger across Mji Mkuu. By evening, Inspector Grace served freeze orders on Kibo Holdings’ shell accounts in Westgate.",
        "Along Central Avenue, Amina threw open her patio lanterns for a street feast. Zuri’s Enterprise trucks honked down the boulevard in tribute to Uncle Samuel, and Wanjiku unveiled a bright new collection outside Brian’s Duka.",
        "Juma stood beneath Mji Mkuu Tower with mud on his sneakers and the city’s gratitude in his pocket — proof that a newcomer does not need to buy a skyline to save its soul."
      ]
    },
    "ending_empire": {
      "id": "ending_empire",
      "roman": "ENDING II",
      "title": "Crown of Glass",
      "tagline": "From a dusty bus stop to the highest window in Westgate.",
      "accentColor": "#f59e0b",
      "bonusCash": 15000,
      "bonusXp": 500,
      "unlockOutfitId": "kibo_partner",
      "cityImpact": "Kibo Holdings accelerates the Mji Mkuu Ring-Road expansion with Juma as Managing Partner.",
      "epilogueParagraphs": [
        "The ink dried before the sun cleared the eastern cranes. Within a month, the Jacaranda Ledger was locked inside a private bank vault, and Juma’s name sat in brushed brass beside Hassan Karanja’s in Westgate.",
        "Money flowed like highland rain. New logistics hubs broke ground beside Enterprise Yard, and Juma secured private buy-out protections for Amina’s patio — though she still refused to meet his eyes over chai.",
        "Neema sent back only a folded newspaper clipping of Uhuru Plaza with one handwritten note: “Don’t forget whose shoulders built that view.” The city belonged to Juma now. The silence did too."
      ]
    },
    "ending_shadow": {
      "id": "ending_shadow",
      "roman": "ENDING III",
      "title": "Ghosts of Pwani",
      "tagline": "No headlines, no bulldozers — only leverage held quietly below the tide.",
      "accentColor": "#38bdf8",
      "bonusCash": 11000,
      "bonusXp": 500,
      "unlockOutfitId": "pwani_fixer",
      "cityImpact": "Evictions quietly suspended indefinitely while both Kibo and the Co-op answer to an unspoken truce.",
      "epilogueParagraphs": [
        "Before dawn cleared, Hassan signed a permanent moratorium protecting Soko Market, Duka Row, and Zuri’s rail yard. In return, the original Jacaranda Ledger vanished into a waterproof cedar chest off Pwani’s coral reef.",
        "Inspector Grace never got her courtroom spectacle, and Neema knew her brother was holding back the sharpest chapter — yet every shopkeeper opened their shutters in peace that morning.",
        "From the executive terraces of Westgate to the spice cafés of Old Dhow Pier, people began lowering their voices whenever Juma walked past: the newcomer who bent Mji Mkuu without firing a shot."
      ]
    }
  },
  "cutscenes": {
    "intro_movie": {
      "id": "intro_movie",
      "title": "AFRICA CITY",
      "kicker": "An Original Mji Mkuu Story",
      "musicMood": "warm",
      "skippable": true,
      "shots": [
        {
          "id": "intro_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Dawn rises over the highlands. Six districts. Millions of dreams stacked in glass, terracotta, and jacaranda bloom.",
          "swahiliTag": "Karibu Mji Mkuu",
          "cameraMode": "skyline",
          "camPos": {
            "x": 42,
            "y": 38,
            "z": 54
          },
          "camPanTo": {
            "x": -12,
            "y": 30,
            "z": 48
          },
          "camLook": {
            "x": -32,
            "y": 18,
            "z": -32
          },
          "fov": 48,
          "durationSec": 5.5,
          "timeOfDayHint": 7.4,
          "titleCard": {
            "kicker": "MJI MKUU PICTURES PRESENTS",
            "title": "AFRICA CITY",
            "subtitle": "The Jacaranda Ledger"
          },
          "sting": "intro"
        },
        {
          "id": "intro_2",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Newcomer",
          "accentColor": "#e59a24",
          "text": "Ten years ago my uncle Samuel built a transport co-op along these very avenues. Then he vanished, and the deeds dissolved overnight.",
          "cameraMode": "pan",
          "camPos": {
            "x": -4,
            "y": 8.5,
            "z": 36
          },
          "camPanTo": {
            "x": -12,
            "y": 6.5,
            "z": 6
          },
          "camLook": {
            "x": -24,
            "y": 3.5,
            "z": 18
          },
          "fov": 46,
          "durationSec": 5.6
        },
        {
          "id": "intro_3",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Newcomer",
          "accentColor": "#e59a24",
          "text": "My sister Neema called last night from Karen-Ridge. She says someone is finally moving on the old leases. Time to meet David and learn this city.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "david",
          "fov": 42,
          "durationSec": 5.2,
          "titleCard": {
            "kicker": "CHAPTER I",
            "title": "New Arrival",
            "subtitle": "Central Business District"
          },
          "sting": "chapter"
        }
      ]
    },
    "ch2_open": {
      "id": "ch2_open",
      "title": "Blood & Ink",
      "kicker": "Chapter II · Rising Tide",
      "musicMood": "mystery",
      "skippable": true,
      "shots": [
        {
          "id": "ch2_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Beyond the central plaza, four highways stretch toward ambition, steel, quiet hills, and salt water.",
          "cameraMode": "pan",
          "camPos": {
            "x": 14,
            "y": 24,
            "z": -135
          },
          "camPanTo": {
            "x": -18,
            "y": 18,
            "z": -185
          },
          "camLook": {
            "x": 0,
            "y": 4,
            "z": -210
          },
          "fov": 48,
          "durationSec": 5,
          "titleCard": {
            "kicker": "CHAPTER II",
            "title": "Rising Tide",
            "subtitle": "Karen-Ridge · Westgate · Enterprise"
          },
          "sting": "chapter"
        },
        {
          "id": "ch2_2",
          "speaker": "Neema",
          "speakerId": "neema",
          "speakerRole": "Investigative Journalist",
          "accentColor": "#34d399",
          "text": "Juma! You actually made it up to Karen-Ridge. Look at this eviction draft — Kibo Holdings wants Duka Row and Soko Market cleared before next season.",
          "swahiliTag": "Mambo ni mazito",
          "cameraMode": "closeup_npc",
          "focusNpcId": "neema",
          "fov": 40,
          "durationSec": 5.5
        },
        {
          "id": "ch2_3",
          "speaker": "Neema",
          "speakerId": "neema",
          "speakerRole": "Investigative Journalist",
          "accentColor": "#34d399",
          "text": "They cite Uncle Samuel’s old dissolution deed. Keep your ears open down on Central Avenue — something smells rotten around Westgate.",
          "cameraMode": "two_shot",
          "focusNpcId": "neema",
          "fov": 43,
          "durationSec": 5
        }
      ]
    },
    "m05_loyalty_scene": {
      "id": "m05_loyalty_scene",
      "title": "Whispers at Soko",
      "kicker": "Key Decision",
      "musicMood": "tension",
      "skippable": true,
      "decisionId": "dec_loyalty",
      "shots": [
        {
          "id": "m05_1",
          "speaker": "Brian",
          "speakerId": "brian",
          "speakerRole": "Shopkeeper · Brian’s Duka",
          "accentColor": "#38bdf8",
          "text": "Bro, lower your voice! A Kibo courier panicked when city inspectors passed and stashed this customs receipt behind my kitenge crates.",
          "swahiliTag": "Nisaidie, boss",
          "cameraMode": "closeup_npc",
          "focusNpcId": "brian",
          "fov": 40,
          "durationSec": 5.2,
          "sting": "decision"
        },
        {
          "id": "m05_2",
          "speaker": "Inspector Grace",
          "speakerId": "grace",
          "speakerRole": "Municipal Investigator",
          "accentColor": "#c084fc",
          "text": "I know someone along Central Avenue saw that manifest. Cover it up, and you’re shielding the very men pushing your friends out.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "grace",
          "fov": 40,
          "durationSec": 5.2
        }
      ]
    },
    "m06_hassan_intro": {
      "id": "m06_hassan_intro",
      "title": "Westgate Lights",
      "kicker": "Character Introduction",
      "musicMood": "warm",
      "skippable": true,
      "shots": [
        {
          "id": "m06_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Westgate Commercial — where glass reflects glass, and fortunes change hands over Kenyan AA espresso.",
          "cameraMode": "pan",
          "camPos": {
            "x": -162,
            "y": 26,
            "z": 32
          },
          "camPanTo": {
            "x": -186,
            "y": 20,
            "z": -8
          },
          "camLook": {
            "x": -212,
            "y": 16,
            "z": -26
          },
          "fov": 47,
          "durationSec": 4.8,
          "titleCard": {
            "kicker": "WESTGATE COMMERCIAL",
            "title": "Hassan Karanja",
            "subtitle": "Chief Executive · Kibo Holdings"
          },
          "sting": "intro"
        },
        {
          "id": "m06_2",
          "speaker": "Hassan Karanja",
          "speakerId": "hassan",
          "speakerRole": "CEO · Kibo Holdings",
          "accentColor": "#f59e0b",
          "text": "Samuel’s nephew. Sharp eyes — I respect that. People whisper that Kibo tears neighborhoods down. I prefer the truth: we lift Mji Mkuu onto the world stage.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "hassan",
          "fov": 40,
          "durationSec": 5.5
        },
        {
          "id": "m06_3",
          "speaker": "Hassan Karanja",
          "speakerId": "hassan",
          "speakerRole": "CEO · Kibo Holdings",
          "accentColor": "#f59e0b",
          "text": "And Inspector Grace already mentioned a little paper stub turning up on Central Avenue. Don’t worry — I prefer hiring bold men over suing them.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "hassan",
          "fov": 38,
          "durationSec": 5,
          "requireDecision": {
            "id": "dec_loyalty",
            "value": "tell_grace"
          }
        },
        {
          "id": "m06_4",
          "speaker": "Hassan Karanja",
          "speakerId": "hassan",
          "speakerRole": "CEO · Kibo Holdings",
          "accentColor": "#f59e0b",
          "text": "I admire discretion, Juma. When you are ready to leave small change behind, come talk real logistics.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "hassan",
          "fov": 39,
          "durationSec": 4.6,
          "requireDecision": {
            "id": "dec_loyalty",
            "value": "protect_brian"
          }
        }
      ]
    },
    "m08_business_scene": {
      "id": "m08_business_scene",
      "title": "Two Tables",
      "kicker": "Key Decision",
      "musicMood": "tension",
      "skippable": true,
      "decisionId": "dec_business",
      "shots": [
        {
          "id": "m08_1",
          "speaker": "Hassan Karanja",
          "speakerId": "hassan",
          "speakerRole": "CEO · Kibo Holdings",
          "accentColor": "#f59e0b",
          "text": "Four thousand five hundred shillings up front, Juma, plus priority access across every Westgate tower. Sign with the future.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "hassan",
          "fov": 40,
          "durationSec": 5,
          "sting": "decision"
        },
        {
          "id": "m08_2",
          "speaker": "Zuri Odhiambo",
          "speakerId": "zuri",
          "speakerRole": "Director · Enterprise Co-op",
          "accentColor": "#fb923c",
          "text": "He buys one route, raises the fees, and starves twenty families off the road. Back our co-op, Juma — we can’t pay Kibo’s silver, but you’ll own your name.",
          "swahiliTag": "Umoja ni nguvu",
          "cameraMode": "closeup_npc",
          "focusNpcId": "zuri",
          "fov": 40,
          "durationSec": 5.4
        }
      ]
    },
    "ch3_open": {
      "id": "ch3_open",
      "title": "The Pwani Run",
      "kicker": "Chapter III · Salt & Secrets",
      "musicMood": "coastal",
      "skippable": true,
      "shots": [
        {
          "id": "ch3_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "South past Kilimani, highland mist gives way to coral stone, coconut palms, and the warm breath of the Indian Ocean.",
          "cameraMode": "pan",
          "camPos": {
            "x": 46,
            "y": 20,
            "z": 185
          },
          "camPanTo": {
            "x": -24,
            "y": 15,
            "z": 222
          },
          "camLook": {
            "x": 0,
            "y": 3,
            "z": 252
          },
          "fov": 50,
          "durationSec": 5.2,
          "titleCard": {
            "kicker": "CHAPTER III",
            "title": "Salt & Secrets",
            "subtitle": "Pwani Coastal Strip"
          },
          "sting": "chapter"
        },
        {
          "id": "ch3_2",
          "speaker": "Omar Bakari",
          "speakerId": "omar",
          "speakerRole": "Master Boatbuilder · Pwani",
          "accentColor": "#2dd4bf",
          "text": "Subhanallah — you walk just like your uncle Samuel. He brought a cedar chest to my cove the week before he vanished. Called it the Jacaranda Ledger.",
          "swahiliTag": "Karibu pwani, kijana",
          "cameraMode": "closeup_npc",
          "focusNpcId": "omar",
          "fov": 40,
          "durationSec": 5.6
        }
      ]
    },
    "m11_trust_scene": {
      "id": "m11_trust_scene",
      "title": "Tide at Old Dhow Pier",
      "kicker": "Key Decision",
      "musicMood": "mystery",
      "skippable": true,
      "decisionId": "dec_trust",
      "shots": [
        {
          "id": "m11_1",
          "speaker": "Baraka Mwangi",
          "speakerId": "baraka",
          "speakerRole": "Harbor Broker",
          "accentColor": "#38bdf8",
          "text": "Relax, Juma. If I wanted you in the water, I wouldn’t invite you while the ferry horns are still blowing. I have Warehouse Seven’s night shift schedule.",
          "swahiliTag": "Biashara ya bahari",
          "cameraMode": "closeup_npc",
          "focusNpcId": "baraka",
          "fov": 40,
          "durationSec": 5.4,
          "timeOfDayHint": 18.2,
          "sting": "decision"
        },
        {
          "id": "m11_2",
          "speaker": "Baraka Mwangi",
          "speakerId": "baraka",
          "speakerRole": "Harbor Broker",
          "accentColor": "#38bdf8",
          "text": "Twelve hundred shillings buys you the east gate code and an extra minute before Kibo’s shredders roll in. Trust me — or swim alone.",
          "cameraMode": "two_shot",
          "focusNpcId": "baraka",
          "fov": 42,
          "durationSec": 5
        }
      ]
    },
    "m13_twist_scene": {
      "id": "m13_twist_scene",
      "title": "The Witness Page",
      "kicker": "Chapter IV · The Twist",
      "musicMood": "tension",
      "skippable": true,
      "decisionId": "dec_david",
      "shots": [
        {
          "id": "m13_1",
          "speaker": "Omar Bakari",
          "speakerId": "omar",
          "speakerRole": "Master Boatbuilder",
          "accentColor": "#2dd4bf",
          "text": "The lock matches the key you pulled from Warehouse Seven. Open it slowly, Juma. Some truths cut deeper than sea coral.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "omar",
          "fov": 40,
          "durationSec": 4.8,
          "titleCard": {
            "kicker": "CHAPTER IV",
            "title": "The Jacaranda Ledger",
            "subtitle": "The Truth Surfaces"
          },
          "sting": "twist"
        },
        {
          "id": "m13_2",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Shocked",
          "accentColor": "#e59a24",
          "text": "Wait… Hassan didn’t forge the witness line alone. That handwriting… that’s David’s signature right beside Uncle Samuel’s seal.",
          "cameraMode": "skyline",
          "camPos": {
            "x": -4,
            "y": 12,
            "z": -4
          },
          "camPanTo": {
            "x": -12,
            "y": 8,
            "z": -10
          },
          "camLook": {
            "x": -34,
            "y": 22,
            "z": -34
          },
          "fov": 44,
          "durationSec": 5.2,
          "sting": "twist"
        },
        {
          "id": "m13_3",
          "speaker": "David",
          "speakerId": "david",
          "speakerRole": "City Mentor",
          "accentColor": "#e59a24",
          "text": "I was twenty-eight, Juma. Hassan threatened to foreclose Amina’s kitchen, Brian’s family duka, and six mortgages in one morning. I signed to buy them ten years of breath.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "david",
          "fov": 38,
          "durationSec": 6
        }
      ]
    },
    "m15_finale_scene": {
      "id": "m15_finale_scene",
      "title": "Dawn Over Mji Mkuu",
      "kicker": "Series Finale",
      "musicMood": "triumph",
      "skippable": true,
      "decisionId": "dec_final",
      "shots": [
        {
          "id": "m15_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "First light gilds the revolving crown of Mji Mkuu Tower. Every alliance Juma forged — and every bridge he burned — converges on Uhuru Plaza.",
          "cameraMode": "skyline",
          "camPos": {
            "x": 12,
            "y": 26,
            "z": 16
          },
          "camPanTo": {
            "x": -6,
            "y": 14,
            "z": 2
          },
          "camLook": {
            "x": -32,
            "y": 16,
            "z": -32
          },
          "fov": 46,
          "durationSec": 5,
          "timeOfDayHint": 6.4,
          "titleCard": {
            "kicker": "THE FINALE",
            "title": "Dawn Over Mji Mkuu",
            "subtitle": "One Ledger. Three Futures."
          },
          "sting": "chapter"
        },
        {
          "id": "m15_2",
          "speaker": "David",
          "speakerId": "david",
          "speakerRole": "Witness",
          "accentColor": "#e59a24",
          "text": "I’m done hiding behind this plaza, Hassan. Tell Juma what you offered me ten years ago — or I’ll read it straight into the microphones.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "david",
          "fov": 40,
          "durationSec": 4.8,
          "requireDecision": {
            "id": "dec_david",
            "value": "forgive_david"
          }
        },
        {
          "id": "m15_3",
          "speaker": "Hassan Karanja",
          "speakerId": "hassan",
          "speakerRole": "CEO · Kibo Holdings",
          "accentColor": "#f59e0b",
          "text": "Think carefully, Juma. Expose that book and you get applause for a week. Hand it to me, and we build East Africa’s richest corridor together.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "hassan",
          "fov": 39,
          "durationSec": 5.2
        },
        {
          "id": "m15_4",
          "speaker": "Baraka Mwangi",
          "speakerId": "baraka",
          "speakerRole": "Harbor Broker",
          "accentColor": "#38bdf8",
          "text": "Or take door number three. Put that leather book in my chest, make Hassan freeze every eviction on paper, and walk away clean.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "baraka",
          "fov": 40,
          "durationSec": 5
        },
        {
          "id": "m15_5",
          "speaker": "Neema",
          "speakerId": "neema",
          "speakerRole": "Investigative Journalist",
          "accentColor": "#34d399",
          "text": "The press is rolling in ten minutes, brother. Show Mji Mkuu who you really are.",
          "swahiliTag": "Uamuzi ni wako",
          "cameraMode": "closeup_npc",
          "focusNpcId": "neema",
          "fov": 38,
          "durationSec": 4.6,
          "sting": "decision"
        }
      ]
    }
  },
  "priorStub": {
    "id": "legacy_jacaranda_ledger",
    "title": "The Jacaranda Ledger (Original Campaign)",
    "archivedAt": "Stage 1 Storyline Replacement",
    "description": "Chapters I–IV original campaign following Juma’s arrival and Uncle Samuel’s ledger. Preserved and playable in Legacy archive mode.",
    "missionCount": 15
  }
},
  {
  "id": "legacy_mji_mkuu_saga",
  "title": "Mji Mkuu Saga",
  "originalLabel": "The Mji Mkuu Saga — Season 1 (Archived)",
  "archivedAt": "2026-12-22T00:00:00.000Z",
  "description": "Archived backup of Mji Mkuu Saga narrative assets present at transition time (dec_saga_s1 decision definition and prior archive stub metadata; no saga_s1_* mission objects existed in MissionSystem.ts prior to transition). Inactive — excluded from New Game and active story routing.",
  "missionCount": 0,
  "missions": [],
  "decisions": {
    "dec_saga_s1": {
      "id": "dec_saga_s1",
      "chapter": 1,
      "missionId": "saga_s1_04",
      "title": "Season 1 Decision · The Westlands Partnership",
      "prompt": "Property developer Victor Mbele offers Juma a lucrative equity stake in the Westlands redevelopment tower. Meanwhile, transport entrepreneur Malik and adviser Nadia urge Juma to protect independent transport corridors.",
      "stakes": "Your choice sets the tone for Season 2 and shapes corporate versus community alignment.",
      "speakerId": "victor",
      "options": [
        {
          "id": "partner_victor",
          "label": "Partner with Victor Mbele (Westlands Development)",
          "summary": "Accept Victor’s capital injection and corporate partnership in the new Westlands tower.",
          "consequenceHint": "+KSh 5,500 advance · Victor Mbele ally · Malik & Nadia grow cautious",
          "accentColor": "#f59e0b",
          "cashDelta": 5500,
          "xpDelta": 180,
          "relationshipDeltas": {
            "victor": 30,
            "malik": -20,
            "nadia": -15,
            "amina": -10
          },
          "outcomeTag": "Partnered with Victor Mbele",
          "recapText": "You aligned with Victor Mbele, securing elite backing in Westlands while distancing yourself from Malik’s independent transit syndicate.",
          "followupLine": {
            "speaker": "Victor Mbele",
            "speakerId": "victor",
            "text": "Sensible choice, Juma. Steel and glass wait for no one in Mji Mkuu. Let’s build the future together."
          }
        },
        {
          "id": "partner_malik_nadia",
          "label": "Stand with Malik & Nadia (Independent Transport)",
          "summary": "Reject Victor’s corporate buyout and commit to Nadia’s business advisory and Malik’s regional transport network.",
          "consequenceHint": "+KSh 3,000 advance · Malik, Nadia & Amina loyal · Victor Mbele turns cold",
          "accentColor": "#4ade80",
          "cashDelta": 3000,
          "xpDelta": 200,
          "relationshipDeltas": {
            "malik": 30,
            "nadia": 28,
            "amina": 20,
            "victor": -28
          },
          "outcomeTag": "Backed Malik & Nadia",
          "recapText": "You declined Victor’s corporate offer, uniting with Malik and Nadia to keep Mji Mkuu’s transport corridors in local hands.",
          "followupLine": {
            "speaker": "Malik",
            "speakerId": "malik",
            "text": "That’s the spirit, bro. Real growth doesn’t pave over the people who ride every morning."
          }
        }
      ]
    }
  },
  "endings": {},
  "cutscenes": {},
  "priorStub": {
    "id": "legacy_saga_s1",
    "title": "The Mji Mkuu Saga — Season 1 (Archived)",
    "archivedAt": "Stage 1 Storyline Replacement",
    "description": "Initial Season 1 implementation of the Mji Mkuu Saga. Preserved in archive namespace for backward compatibility.",
    "missionCount": 5
  }
},
  {
  "id": "legacy_mji_mkuu_chronicles_s1",
  "title": "The Mji Mkuu Chronicles: A New Beginning",
  "originalLabel": "The Mji Mkuu Chronicles — Season 1: A New Beginning",
  "archivedAt": "2026-12-22T00:00:00.000Z",
  "description": "Full archived backup of The Mji Mkuu Chronicles: A New Beginning: 5 Season 1 missions, dec_chron_s1 decision, 4 cutscenes, Central Station Café Malik indoor script snapshot, character bios, 8-season roadmap, and continuation campaign definitions. Inactive — excluded from New Game and active story routing.",
  "missionCount": 5,
  "missions": [
    {
      "id": "chron_s1_01",
      "code": "CH-S1-01",
      "chapter": 1,
      "chapterTitle": "Season 1: A New Beginning",
      "category": "story",
      "style": "cinematic",
      "title": "Return to Mji Mkuu",
      "giver": "Malik",
      "districtId": "cbd",
      "introCutsceneId": "chron_s1_open",
      "summary": "Juma returns to Mji Mkuu, secures affordable starter accommodation, and meets transport entrepreneur Malik inside Central Station Café.",
      "rewardCash": 2200,
      "rewardXp": 320,
      "objectives": [
        {
          "id": "chron_01_rent_home",
          "label": "Find & rent affordable accommodation",
          "description": "Review available rooms and choose a starter home within your KSh 2,500 budget.",
          "type": "inspect",
          "targetPos": {
            "x": 52,
            "z": 104
          },
          "radius": 0,
          "completed": false
        },
        {
          "id": "chron_01_visit_home",
          "label": "Step inside your new home",
          "description": "Walk to your rented apartment door in Kilimani and step inside to drop your bags.",
          "type": "reach",
          "targetPos": {
            "x": -32,
            "z": 85.8
          },
          "radius": 0,
          "completed": false
        },
        {
          "id": "chron_01_meet_malik",
          "label": "Meet Malik at Central Grand Station",
          "description": "Walk to Central Grand Station and speak with Malik before heading into the café.",
          "type": "talk",
          "targetNpcId": "malik",
          "targetPos": {
            "x": 58,
            "z": 110
          },
          "radius": 5.5,
          "completed": false
        },
        {
          "id": "chron_01_station_cafe",
          "label": "Enter Central Station Café to meet Malik",
          "description": "Step through the Central Station Café entrance beside the plaza and sit down with Malik inside.",
          "type": "inspect",
          "targetPos": {
            "x": 47.4,
            "z": 112
          },
          "radius": 0,
          "completed": false
        }
      ]
    },
    {
      "id": "chron_s1_02",
      "code": "CH-S1-02",
      "chapter": 1,
      "chapterTitle": "Season 1: A New Beginning",
      "category": "story",
      "style": "business",
      "title": "The Matatu Line",
      "giver": "Nadia",
      "districtId": "commercial",
      "requires": [
        "chron_s1_01"
      ],
      "summary": "Meet business strategist Nadia at Westgate Galleria to review commercial ledger sheets, route permits, and matatu expansion opportunities.",
      "rewardCash": 2600,
      "rewardXp": 380,
      "objectives": [
        {
          "id": "chron_02_meet_nadia",
          "label": "Meet Nadia at Westgate Galleria",
          "description": "Drive west to the Westgate Galleria entrance and speak with Nadia.",
          "type": "talk",
          "targetNpcId": "nadia",
          "targetPos": {
            "x": -200,
            "z": 24
          },
          "radius": 6,
          "completed": false
        },
        {
          "id": "chron_02_review_permits",
          "label": "Inspect Kibo Tower commercial desk",
          "description": "Check the zoning posting board outside Kibo Holdings.",
          "type": "inspect",
          "targetPos": {
            "x": -210,
            "z": -14
          },
          "radius": 8,
          "completed": false
        }
      ]
    },
    {
      "id": "chron_s1_03",
      "code": "CH-S1-03",
      "chapter": 1,
      "chapterTitle": "Season 1: A New Beginning",
      "category": "story",
      "style": "investigation",
      "title": "Westlands Boardroom",
      "giver": "Amina",
      "districtId": "westlands",
      "requires": [
        "chron_s1_02"
      ],
      "summary": "Meet investigative journalist Amina in Westlands to examine a disputed commercial development linked to your father’s archived deeds.",
      "rewardCash": 3200,
      "rewardXp": 440,
      "objectives": [
        {
          "id": "chron_03_meet_amina",
          "label": "Meet Amina in Westlands",
          "description": "Head west into the Westlands commercial district to find Amina.",
          "type": "talk",
          "targetNpcId": "amina",
          "targetPos": {
            "x": -320,
            "z": -10
          },
          "radius": 6.5,
          "completed": false
        },
        {
          "id": "chron_03_inspect_foundation",
          "label": "Inspect the Acacia Roundabout site",
          "description": "Check the heavy equipment parked near the fever tree acacia roundabout.",
          "type": "inspect",
          "targetPos": {
            "x": -358,
            "z": 0
          },
          "radius": 10,
          "completed": false
        }
      ]
    },
    {
      "id": "chron_s1_04",
      "code": "CH-S1-04",
      "chapter": 1,
      "chapterTitle": "Season 1: A New Beginning",
      "category": "story",
      "style": "decision",
      "title": "Shadow over Eastlands",
      "giver": "Victor Mbele",
      "districtId": "upper_hill",
      "requires": [
        "chron_s1_03"
      ],
      "decisionId": "dec_chron_s1",
      "summary": "Attend a high-stakes meeting with property developer Victor Mbele in Upper Hill and choose your strategic alliance.",
      "rewardCash": 3800,
      "rewardXp": 520,
      "objectives": [
        {
          "id": "chron_04_meet_victor",
          "label": "Meet Victor Mbele in Upper Hill",
          "description": "Travel south to Prism Diagrid Plaza to meet Victor Mbele.",
          "type": "talk",
          "targetNpcId": "victor",
          "targetPos": {
            "x": -340,
            "z": 270
          },
          "radius": 7,
          "completed": false
        },
        {
          "id": "chron_04_decision",
          "label": "Make Season 1 Decision: Strategic Alliance",
          "description": "Choose whether to partner with Victor Mbele or stand with Malik and Nadia.",
          "type": "decision",
          "decisionId": "dec_chron_s1",
          "triggerCutsceneId": "chron_s1_04_scene",
          "targetPos": {
            "x": -340,
            "z": 270
          },
          "radius": 7,
          "completed": false
        }
      ]
    },
    {
      "id": "chron_s1_05",
      "code": "CH-S1-05",
      "chapter": 1,
      "chapterTitle": "Season 1: A New Beginning",
      "category": "story",
      "style": "cinematic",
      "title": "The Crossroads",
      "giver": "Malik & Nadia",
      "districtId": "cbd",
      "requires": [
        "chron_s1_04"
      ],
      "outroCutsceneId": "chron_s1_finale_scene",
      "summary": "Celebrate the Season 1 milestone at Uhuru Plaza and set the stage for Season 2: The New Kings.",
      "rewardCash": 4800,
      "rewardXp": 680,
      "objectives": [
        {
          "id": "chron_05_rally_plaza",
          "label": "Rally at Uhuru Plaza before midnight",
          "description": "Meet Malik, Nadia, and Amina beneath Mji Mkuu Tower to close Season 1.",
          "type": "reach",
          "targetPos": {
            "x": -16,
            "z": -18
          },
          "radius": 9,
          "completed": false,
          "branchLabel": {
            "dec_chron_s1:partner_victor": "Rally with Victor Mbele and Nadia at Uhuru Plaza before midnight",
            "dec_chron_s1:partner_malik_nadia": "Rally with Malik, Nadia, and Amina beneath Mji Mkuu Tower before midnight"
          }
        }
      ]
    }
  ],
  "decisions": {
    "dec_chron_s1": {
      "id": "dec_chron_s1",
      "chapter": 1,
      "missionId": "chron_s1_04",
      "title": "Season 1 Decision · Strategic Alliance",
      "prompt": "Property developer Victor Mbele offers Juma a lucrative equity stake in the Westlands redevelopment tower. Meanwhile, transport entrepreneur Malik and adviser Nadia urge Juma to protect independent transport corridors.",
      "stakes": "Your choice sets the tone for Season 2 and shapes corporate versus community alignment.",
      "speakerId": "victor",
      "options": [
        {
          "id": "partner_victor",
          "label": "Partner with Victor Mbele (Westlands Development)",
          "summary": "Accept Victor’s capital injection and corporate partnership in the new Westlands tower.",
          "consequenceHint": "+KSh 5,500 advance · Victor Mbele ally · Malik & Nadia grow cautious",
          "accentColor": "#f59e0b",
          "cashDelta": 5500,
          "xpDelta": 180,
          "relationshipDeltas": {
            "victor": 30,
            "malik": -20,
            "nadia": -15,
            "amina": -10
          },
          "outcomeTag": "Partnered with Victor Mbele",
          "recapText": "You aligned with Victor Mbele, securing elite backing in Westlands while distancing yourself from Malik’s independent transit syndicate.",
          "followupLine": {
            "speaker": "Victor Mbele",
            "speakerId": "victor",
            "text": "Sensible choice, Juma. Steel and glass wait for no one in Mji Mkuu. Let’s build the future together."
          }
        },
        {
          "id": "partner_malik_nadia",
          "label": "Stand with Malik & Nadia (Independent Transport)",
          "summary": "Reject Victor’s corporate buyout and commit to Nadia’s business advisory and Malik’s regional transport network.",
          "consequenceHint": "+KSh 3,000 advance · Malik, Nadia & Amina loyal · Victor Mbele turns cold",
          "accentColor": "#4ade80",
          "cashDelta": 3000,
          "xpDelta": 200,
          "relationshipDeltas": {
            "malik": 30,
            "nadia": 28,
            "amina": 20,
            "victor": -28
          },
          "outcomeTag": "Backed Malik & Nadia",
          "recapText": "You declined Victor’s corporate offer, uniting with Malik and Nadia to keep Mji Mkuu’s transport corridors in local hands.",
          "followupLine": {
            "speaker": "Malik",
            "speakerId": "malik",
            "text": "That’s the spirit, bro. Real growth doesn’t pave over the people who ride every morning."
          }
        }
      ]
    }
  },
  "endings": {},
  "cutscenes": {
    "chronicles_game_intro": {
      "id": "chronicles_game_intro",
      "title": "AFRICA CITY — THE MJI MKUU CHRONICLES",
      "kicker": "SEASON 1: A NEW BEGINNING",
      "musicMood": "warm",
      "skippable": true,
      "shots": [
        {
          "id": "cgi_shot_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Welcome to AFRICA CITY — set in Mji Mkuu, a vibrant modern African metropolis where glass towers, highland avenues, and unstoppable ambition rise beneath the morning sun.",
          "swahiliTag": "Jiji Linaloamka",
          "cameraMode": "skyline",
          "camPos": {
            "x": -82,
            "y": 48,
            "z": 68
          },
          "camPanTo": {
            "x": -42,
            "y": 30,
            "z": 26
          },
          "camLook": {
            "x": -24,
            "y": 16,
            "z": -22
          },
          "fov": 50,
          "durationSec": 7.5,
          "timeOfDayHint": 6.5,
          "titleCard": {
            "kicker": "MJI MKUU CINEMA PRESENTS",
            "title": "AFRICA CITY — THE MJI MKUU CHRONICLES",
            "subtitle": "SEASON 1: A NEW BEGINNING"
          },
          "sting": "intro"
        },
        {
          "id": "cgi_shot_2",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Spanning ten interconnected districts — from Upper Hill’s soaring financial skyline and Westlands’ corporate hubs to leafy Karen-Ridge and bustling Eastlands — every neighborhood lives by its own rhythm.",
          "swahiliTag": "Wilaya Kumi za Mji",
          "cameraMode": "skyline",
          "camPos": {
            "x": -268,
            "y": 42,
            "z": 158
          },
          "camPanTo": {
            "x": -348,
            "y": 34,
            "z": 236
          },
          "camLook": {
            "x": -346,
            "y": 24,
            "z": 242
          },
          "fov": 48,
          "durationSec": 7.5,
          "timeOfDayHint": 8.6
        },
        {
          "id": "cgi_shot_3",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Master the streets behind the wheel of sleek sedans, nimble boda bodas, and iconic customized Nganya matatus glowing with vibrant artwork, music, and street culture.",
          "swahiliTag": "Magari na Nganya",
          "cameraMode": "pan",
          "camPos": {
            "x": 30,
            "y": 8.5,
            "z": -26
          },
          "camPanTo": {
            "x": -8,
            "y": 6.2,
            "z": -8
          },
          "camLook": {
            "x": 8,
            "y": 2.5,
            "z": -14
          },
          "fov": 46,
          "durationSec": 7,
          "timeOfDayHint": 10.4
        },
        {
          "id": "cgi_shot_4",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Ride elevated Metro-Rail trains linking every station across the loop, board regional matatu routes, or take off from Mji Mkuu International Airport in helicopters and twin-engine aircraft.",
          "swahiliTag": "Reli na Anga",
          "cameraMode": "skyline",
          "camPos": {
            "x": -120,
            "y": 28,
            "z": -158
          },
          "camPanTo": {
            "x": -192,
            "y": 20,
            "z": -138
          },
          "camLook": {
            "x": -196,
            "y": 6,
            "z": -138
          },
          "fov": 48,
          "durationSec": 7.5,
          "timeOfDayHint": 12.4
        },
        {
          "id": "cgi_shot_5",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Step inside neighborhood dukas, open-air Soko markets, bustling kitchens, and corporate towers — build businesses, trade goods, customize your style, and shape your own enterprise.",
          "swahiliTag": "Biashara na Soko",
          "cameraMode": "pan",
          "camPos": {
            "x": 46,
            "y": 12,
            "z": -36
          },
          "camPanTo": {
            "x": 14,
            "y": 7,
            "z": 18
          },
          "camLook": {
            "x": 12,
            "y": 4,
            "z": 10
          },
          "fov": 45,
          "durationSec": 7.5,
          "timeOfDayHint": 14.5
        },
        {
          "id": "cgi_shot_6",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Explore celebrated landmarks from Uhuru Park’s lakeside Ferris wheel and the Heritage Railway Museum to Pwani’s palm-lined ocean promenade, hidden city plaques, and dynamic open-world encounters.",
          "swahiliTag": "Pwani hadi Milima",
          "cameraMode": "skyline",
          "camPos": {
            "x": -64,
            "y": 22,
            "z": 194
          },
          "camPanTo": {
            "x": 28,
            "y": 16,
            "z": 224
          },
          "camLook": {
            "x": 12,
            "y": 5,
            "z": 234
          },
          "fov": 48,
          "durationSec": 7.5,
          "timeOfDayHint": 17.6
        },
        {
          "id": "cgi_shot_7",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Behind glass boardrooms in Westgate and crowded streets below, alliances shift overnight. Every conversation, partnership, and choice leaves a lasting mark on the city.",
          "swahiliTag": "Siri za Jiji",
          "cameraMode": "pan",
          "camPos": {
            "x": -184,
            "y": 17,
            "z": 38
          },
          "camPanTo": {
            "x": -214,
            "y": 15,
            "z": -10
          },
          "camLook": {
            "x": -216,
            "y": 11,
            "z": -24
          },
          "fov": 45,
          "durationSec": 7,
          "timeOfDayHint": 19.2
        },
        {
          "id": "cgi_shot_8",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Protagonist",
          "accentColor": "#e59a24",
          "text": "Five years away, and Mji Mkuu barely looks like the town I left behind. New glass towers pierce the morning sky while neon Nganyas thunder past busy dukas and bustling sidewalks.",
          "swahiliTag": "Mji Umebadilika",
          "cameraMode": "pan",
          "camPos": {
            "x": 56.5,
            "y": 2.6,
            "z": 109.5
          },
          "camPanTo": {
            "x": 53.5,
            "y": 2.1,
            "z": 105.5
          },
          "camLook": {
            "x": -16,
            "y": 12,
            "z": -16
          },
          "fov": 44,
          "durationSec": 7.5,
          "timeOfDayHint": 7.2
        },
        {
          "id": "cgi_shot_9",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Protagonist",
          "accentColor": "#e59a24",
          "text": "Among my late father’s papers, I uncovered historical business records — old transport deeds and agreements tied to the very skyline rising above these streets.",
          "swahiliTag": "Nyaraka za Historia",
          "cameraMode": "pan",
          "camPos": {
            "x": 54.6,
            "y": 2.1,
            "z": 106.8
          },
          "camPanTo": {
            "x": 50.8,
            "y": 2.4,
            "z": 102.6
          },
          "camLook": {
            "x": 52,
            "y": 1.45,
            "z": 104
          },
          "fov": 40,
          "durationSec": 7,
          "timeOfDayHint": 7.5
        },
        {
          "id": "cgi_shot_10",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Protagonist",
          "accentColor": "#e59a24",
          "text": "Before I trace those records or sit down with Malik, I need a roof over my head. With two thousand five hundred shillings in my pocket, it is time to find an honest place to stay.",
          "swahiliTag": "Makazi ya Kwanza",
          "cameraMode": "pan",
          "camPos": {
            "x": 48,
            "y": 5.5,
            "z": 100
          },
          "camPanTo": {
            "x": 34,
            "y": 7.5,
            "z": 88
          },
          "camLook": {
            "x": 26,
            "y": 5,
            "z": 94
          },
          "fov": 44,
          "durationSec": 7.5,
          "timeOfDayHint": 7.8
        },
        {
          "id": "cgi_shot_11",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "At sunrise outside Central Grand Station, Juma steps into a new life in Mji Mkuu. First, secure an affordable room — then answer the call waiting across the concourse.",
          "swahiliTag": "Mwanzo Mpya",
          "cameraMode": "pan",
          "camPos": {
            "x": 70,
            "y": 14,
            "z": 122
          },
          "camPanTo": {
            "x": 56,
            "y": 5.4,
            "z": 108
          },
          "camLook": {
            "x": 52,
            "y": 2,
            "z": 104
          },
          "fov": 42,
          "durationSec": 7,
          "timeOfDayHint": 8.1,
          "titleCard": {
            "kicker": "AFRICA CITY — THE MJI MKUU CHRONICLES",
            "title": "SEASON 1: A NEW BEGINNING",
            "subtitle": "Arrival in Mji Mkuu"
          },
          "sting": "chapter"
        }
      ]
    },
    "chron_s1_open": {
      "id": "chron_s1_open",
      "title": "A New Beginning",
      "kicker": "The Mji Mkuu Chronicles · Season 1",
      "musicMood": "warm",
      "skippable": true,
      "shots": [
        {
          "id": "chron_open_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "After five years away, the highland wind carries the sound of cranes and diesel engines. Mji Mkuu has grown taller, faster, and more ruthless.",
          "swahiliTag": "Mji Mkuu Haujalala",
          "cameraMode": "skyline",
          "camPos": {
            "x": 50,
            "y": 36,
            "z": 60
          },
          "camPanTo": {
            "x": -10,
            "y": 28,
            "z": 40
          },
          "camLook": {
            "x": -30,
            "y": 16,
            "z": -25
          },
          "fov": 48,
          "durationSec": 5.5,
          "timeOfDayHint": 7.2,
          "titleCard": {
            "kicker": "THE MJI MKUU CHRONICLES",
            "title": "A New Beginning",
            "subtitle": "Season 1 · Return to Mji Mkuu"
          },
          "sting": "intro"
        },
        {
          "id": "chron_open_2",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Protagonist",
          "accentColor": "#e59a24",
          "text": "My late father’s records point to an agreement that shaped this entire metropolis. It is time to rebuild our family name and learn who really holds the levers.",
          "cameraMode": "pan",
          "camPos": {
            "x": 40,
            "y": 12,
            "z": 90
          },
          "camPanTo": {
            "x": 55,
            "y": 8,
            "z": 105
          },
          "camLook": {
            "x": 58,
            "y": 4,
            "z": 110
          },
          "fov": 46,
          "durationSec": 5.4
        },
        {
          "id": "chron_open_3",
          "speaker": "Malik",
          "speakerId": "malik",
          "speakerRole": "Transport Entrepreneur",
          "accentColor": "#38bdf8",
          "text": "Karibu tena, Juma! The city is changing fast. If we move together, our routes will connect every district before the corporate tycoons even notice.",
          "swahiliTag": "Tuanze safari",
          "cameraMode": "closeup_npc",
          "focusNpcId": "malik",
          "fov": 40,
          "durationSec": 5.2,
          "sting": "chapter"
        }
      ]
    },
    "chron_s1_04_scene": {
      "id": "chron_s1_04_scene",
      "title": "Victor Mbele’s Proposition",
      "kicker": "Strategic Alliance Decision",
      "musicMood": "tension",
      "skippable": true,
      "decisionId": "dec_chron_s1",
      "shots": [
        {
          "id": "chron_04_s1",
          "speaker": "Victor Mbele",
          "speakerId": "victor",
          "speakerRole": "Property Developer",
          "accentColor": "#f59e0b",
          "text": "Mji Mkuu is expanding by twenty percent a year, Juma. You can stay in the street dust with Malik, or step onto the top floor with me.",
          "cameraMode": "closeup_npc",
          "focusNpcId": "victor",
          "fov": 40,
          "durationSec": 5.2,
          "titleCard": {
            "kicker": "DECISION TIME",
            "title": "The Strategic Alliance",
            "subtitle": "Corporate Capital vs Independent Transit"
          },
          "sting": "decision"
        },
        {
          "id": "chron_04_s2",
          "speaker": "Nadia",
          "speakerId": "nadia",
          "speakerRole": "Business Strategist",
          "accentColor": "#34d399",
          "text": "Victor’s capital looks impressive, Juma, but signing with him surrenders our transport leverage. Choose carefully whose table you sit at.",
          "swahiliTag": "Uamuzi ni wako",
          "cameraMode": "closeup_npc",
          "focusNpcId": "nadia",
          "fov": 39,
          "durationSec": 5.4
        }
      ]
    },
    "chron_s1_finale_scene": {
      "id": "chron_s1_finale_scene",
      "title": "First Horizon",
      "kicker": "Season 1 Finale",
      "musicMood": "triumph",
      "skippable": true,
      "shots": [
        {
          "id": "chron_fin_1",
          "speaker": "Narrator",
          "speakerId": "narrator",
          "text": "Midnight lights shimmer across Mji Mkuu Tower. Season 1 closes with Juma established on the city grid, alliances forged, and the father’s mystery deepening.",
          "cameraMode": "skyline",
          "camPos": {
            "x": 10,
            "y": 28,
            "z": 20
          },
          "camPanTo": {
            "x": -16,
            "y": 16,
            "z": -10
          },
          "camLook": {
            "x": -16,
            "y": 18,
            "z": -18
          },
          "fov": 48,
          "durationSec": 5.4,
          "timeOfDayHint": 23.5,
          "titleCard": {
            "kicker": "SEASON 1 FINALE",
            "title": "First Horizon",
            "subtitle": "The Mji Mkuu Chronicles"
          },
          "sting": "chapter"
        },
        {
          "id": "chron_fin_2",
          "speaker": "Juma",
          "speakerId": "juma",
          "speakerRole": "Protagonist",
          "accentColor": "#e59a24",
          "text": "We have our foothold. Tomorrow the boardrooms and depots will know our name. Season 2 begins.",
          "cameraMode": "skyline",
          "camPos": {
            "x": -28,
            "y": 14,
            "z": -6
          },
          "camPanTo": {
            "x": -16,
            "y": 8,
            "z": -18
          },
          "camLook": {
            "x": -16,
            "y": 4,
            "z": -18
          },
          "fov": 44,
          "durationSec": 4.8
        }
      ]
    }
  },
  "characterBios": {
    "juma": {
      "id": "juma",
      "name": "Juma",
      "role": "Protagonist",
      "bio": "Ambitious, intelligent, adaptable and determined young man returning to Mji Mkuu after several years away.",
      "ambition": "Rebuild his life, establish successful businesses, and uncover the truth behind his father’s business records.",
      "strengths": [
        "Strategic thinking",
        "Resilience",
        "Adaptability"
      ],
      "weaknesses": [
        "Guarded trust",
        "Heavy self-reliance"
      ]
    },
    "malik": {
      "id": "malik",
      "name": "Malik",
      "role": "Transport Entrepreneur",
      "bio": "Dynamic transport entrepreneur building an independent transit network across Mji Mkuu.",
      "ambition": "Establish a major independent transport network that resists corporate monopolization.",
      "strengths": [
        "Operational expertise",
        "Loyalty to drivers"
      ],
      "weaknesses": [
        "Impatience with bureaucracy"
      ]
    },
    "nadia": {
      "id": "nadia",
      "name": "Nadia",
      "role": "Business Strategist",
      "bio": "Financially astute business adviser with deep expertise in investments, finance, and commercial contracts.",
      "ambition": "Build a premier financial advisory firm and secure long-term commercial influence.",
      "strengths": [
        "Financial acumen",
        "Sharp negotiation"
      ],
      "weaknesses": [
        "Calculated detachment"
      ]
    },
    "amina": {
      "id": "amina",
      "name": "Amina",
      "role": "Investigative Journalist",
      "bio": "Tenacious journalist digging into the historical business agreement that shaped modern Mji Mkuu.",
      "ambition": "Expose institutional corruption and inform the public without compromise.",
      "strengths": [
        "Unyielding persistence",
        "Investigative rigor"
      ],
      "weaknesses": [
        "Takes high personal risks"
      ]
    },
    "victor": {
      "id": "victor",
      "name": "Victor Mbele",
      "role": "Property Developer",
      "bio": "Influential tycoon controlling major high-rise development projects across Westlands and Upper Hill.",
      "ambition": "Accelerate rapid commercial expansion to put Mji Mkuu on the global financial map.",
      "strengths": [
        "Vast capital",
        "Political leverage"
      ],
      "weaknesses": [
        "Dismissive of community impact"
      ]
    },
    "kito": {
      "id": "kito",
      "name": "Kito",
      "role": "Childhood Friend",
      "bio": "Juma’s oldest friend from his early years in the highlands, now struggling with financial pressures.",
      "ambition": "Secure financial stability and prove himself outside Juma’s shadow.",
      "strengths": [
        "Deep personal history with Juma"
      ],
      "weaknesses": [
        "Impulsive financial risks"
      ]
    },
    "mama_zawadi": {
      "id": "mama_zawadi",
      "name": "Mama Zawadi",
      "role": "Community Leader",
      "bio": "Respected neighborhood elder representing ordinary residents across Soko and Duka Row.",
      "ambition": "Protect community welfare and ensure residents have a voice in urban development.",
      "strengths": [
        "Moral authority",
        "Unshakable community backing"
      ],
      "weaknesses": [
        "Resistant to rapid modernization"
      ]
    }
  },
  "seasons": [
    {
      "seasonNumber": 1,
      "title": "A New Beginning",
      "subtitle": "Return to Mji Mkuu",
      "summary": "Juma returns to Mji Mkuu, reconnects with Kito, and meets Malik, Nadia, and Amina. He becomes involved in a disputed property development project.",
      "focusCharacters": [
        "kito",
        "malik",
        "nadia",
        "amina"
      ],
      "missionRange": "Missions 01–20"
    },
    {
      "seasonNumber": 2,
      "title": "The New Kings",
      "subtitle": "Commercial Ambition & Rivalries",
      "summary": "Juma builds his first major company while Malik expands transport and Victor Mbele introduces a competing high-rise development.",
      "focusCharacters": [
        "malik",
        "nadia",
        "victor",
        "amina"
      ],
      "missionRange": "Missions 21–40"
    },
    {
      "seasonNumber": 3,
      "title": "Broken Alliances",
      "subtitle": "Trust Under Pressure",
      "summary": "Growing influence creates tension. Friendships are tested by money and ambition as Kito enters a separate business arrangement.",
      "focusCharacters": [
        "kito",
        "malik",
        "nadia",
        "amina"
      ],
      "missionRange": "Missions 41–60"
    },
    {
      "seasonNumber": 4,
      "title": "The Hidden Network",
      "subtitle": "Uncovering the Agreement",
      "summary": "Juma and Amina investigate the historical business agreement, connecting property companies, transport contracts, and old records.",
      "focusCharacters": [
        "amina",
        "juma",
        "omar",
        "grace"
      ],
      "missionRange": "Missions 61–80"
    },
    {
      "seasonNumber": 5,
      "title": "The Price of Power",
      "subtitle": "Corporate Management & Consequences",
      "summary": "Juma manages a substantial business organization. A rival group attempts a hostile takeover of key commercial assets.",
      "focusCharacters": [
        "nadia",
        "victor",
        "malik",
        "juma"
      ],
      "missionRange": "Missions 81–100"
    },
    {
      "seasonNumber": 6,
      "title": "The City’s Breaking Point",
      "subtitle": "Economic & Infrastructure Crisis",
      "summary": "A major city crisis disrupts transport and commerce. Juma must cooperate with former rivals to stabilize Mji Mkuu.",
      "focusCharacters": [
        "mama_zawadi",
        "victor",
        "hassan",
        "malik"
      ],
      "missionRange": "Missions 101–120"
    },
    {
      "seasonNumber": 7,
      "title": "The Final Alliance",
      "subtitle": "Settling Unresolved Scores",
      "summary": "Old rivals return with new interests. Juma assembles alliances to uncover the complete history of the agreement.",
      "focusCharacters": [
        "omar",
        "david",
        "grace",
        "baraka"
      ],
      "missionRange": "Missions 121–140"
    },
    {
      "seasonNumber": 8,
      "title": "The Legacy of Mji Mkuu",
      "subtitle": "Series Finale & Three Destinies",
      "summary": "All storylines converge. Juma makes the final decision that determines Mji Mkuu’s future and earns his permanent ending.",
      "focusCharacters": [
        "amina",
        "nadia",
        "victor",
        "malik"
      ],
      "missionRange": "Missions 141–160"
    }
  ],
  "continuationCampaigns": [
    {
      "id": "campaign_people",
      "unlockedAfterEnding": "ending_people",
      "title": "The People’s City",
      "tagline": "Leadership, Community Trust & Shared Prosperity",
      "description": "Unlocked after Ending I. Focuses on community leadership, municipal land trusts, neighbourhood improvement projects, and public partnerships across Soko and Duka Row.",
      "missionCount": "25–35 Exclusive Missions",
      "focusThemes": [
        "Community Leadership",
        "Development Projects",
        "Public Trust",
        "Neighbourhood Improvement"
      ]
    },
    {
      "id": "campaign_empire",
      "unlockedAfterEnding": "ending_empire",
      "title": "The Empire of Mji Mkuu",
      "tagline": "Corporate Power, Boardroom Dominance & Investment",
      "description": "Unlocked after Ending II. Focuses on corporate ownership, high-stakes competition in Westlands and Upper Hill, property development, and corporate partnerships.",
      "missionCount": "25–35 Exclusive Missions",
      "focusThemes": [
        "Business Ownership",
        "Corporate Rivalries",
        "Property Investment",
        "Executive Power"
      ]
    },
    {
      "id": "campaign_shadow",
      "unlockedAfterEnding": "ending_shadow",
      "title": "Shadows Over Mji Mkuu",
      "tagline": "Investigative Mysteries, Harbor Secrets & Silent Truces",
      "description": "Unlocked after Ending III. Focuses on uncovering hidden relationships, investigating maritime secrets, working with fixers like Baraka, and maintaining Pwani’s delicate peace.",
      "missionCount": "25–35 Exclusive Missions",
      "focusThemes": [
        "Investigative Secrets",
        "Harbor Intrigues",
        "Silent Truces",
        "Underground Alliances"
      ]
    }
  ],
  "malikCafeSnapshot": {
    "stageA": [
      {
        "id": "malik_a1",
        "stage": "stage_a",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur · Station Café",
        "accentColor": "#e59a24",
        "expression": "warm",
        "cameraAngle": "two_shot_booth",
        "pauseBeforeSec": 0.9,
        "durationSec": 6.8,
        "swahiliTag": "Karibu nyumbani!",
        "text": "Look at you, Juma — stepped off the coach with dusty shoes and that exact same stubborn grin after five years away."
      },
      {
        "id": "malik_a2",
        "stage": "stage_a",
        "speakerId": "juma",
        "speakerName": "Juma",
        "speakerRole": "Returning Home",
        "accentColor": "#38bdf8",
        "expression": "laugh",
        "cameraAngle": "over_shoulder_juma",
        "pauseBeforeSec": 0.6,
        "durationSec": 6.6,
        "text": "Five years away and Mji Mkuu already acts like I owe it back rent! Tell me how a single bedsitter costs more than a lorry."
      },
      {
        "id": "malik_a3",
        "stage": "stage_a",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "laugh",
        "cameraAngle": "over_shoulder_malik",
        "pauseBeforeSec": 0.7,
        "durationSec": 7.4,
        "text": "Haha! Just wait until rush hour at Kenyatta stage — a Nganya rolled past here with bass so heavy it rattled the sugar bowl off my table!"
      },
      {
        "id": "malik_a4",
        "stage": "stage_a",
        "speakerId": "juma",
        "speakerName": "Juma",
        "speakerRole": "Returning Home",
        "accentColor": "#38bdf8",
        "expression": "happy",
        "cameraAngle": "closeup_juma",
        "pauseBeforeSec": 0.5,
        "durationSec": 6.5,
        "text": "Good to see some spirit never changes. Bigger glass towers, wider expressways, and everybody hustling twice as fast."
      },
      {
        "id": "malik_a5",
        "stage": "stage_a",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "laugh",
        "cameraAngle": "two_shot_booth",
        "pauseBeforeSec": 0.6,
        "durationSec": 7.2,
        "text": "Twice as fast, twice as loud. Honestly though, man — Mji Mkuu missed having a real laugh across this booth."
      },
      {
        "id": "malik_a6",
        "stage": "stage_a",
        "speakerId": "juma",
        "speakerName": "Juma",
        "speakerRole": "Returning Home",
        "accentColor": "#38bdf8",
        "expression": "warm",
        "cameraAngle": "closeup_juma",
        "pauseBeforeSec": 0.5,
        "durationSec": 6.6,
        "swahiliTag": "Chai tamu sana",
        "text": "Same here, Malik. Cardamom tea in this corner still beats anything I found upcountry."
      }
    ],
    "stageB": [
      {
        "id": "malik_b1",
        "stage": "stage_b",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "neutral",
        "cameraAngle": "over_shoulder_malik",
        "pauseBeforeSec": 1.1,
        "durationSec": 6.6,
        "text": "Drink it while it is hot, brother. Because behind all that fresh chrome and glass, Mji Mkuu changed hard while you were gone."
      },
      {
        "id": "malik_b2",
        "stage": "stage_b",
        "speakerId": "juma",
        "speakerName": "Juma",
        "speakerRole": "Returning Home",
        "accentColor": "#38bdf8",
        "expression": "neutral",
        "cameraAngle": "closeup_juma",
        "pauseBeforeSec": 0.7,
        "durationSec": 5.4,
        "text": "Changed how? You only lower your voice like that when the numbers stop adding up."
      },
      {
        "id": "malik_b3",
        "stage": "stage_b",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "serious",
        "cameraAngle": "closeup_malik",
        "pauseBeforeSec": 0.9,
        "durationSec": 7.2,
        "text": "Independent transport owners are getting boxed off the main avenues. Old licenses vanished quietly, and new syndicates bought the debt."
      },
      {
        "id": "malik_b4",
        "stage": "stage_b",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "serious",
        "cameraAngle": "two_shot_booth",
        "pauseBeforeSec": 0.7,
        "durationSec": 7.2,
        "text": "And there is something unresolved from years back, Juma. Whenever those Westgate routes come up, quiet people still whisper your family name."
      }
    ],
    "stageCChoice": {
      "prompt": "Malik sets his steaming chai mug down on the wooden table and waits for your question.",
      "hint": "Ask Malik directly to learn why your family name still carries weight in Mji Mkuu.",
      "options": [
        {
          "id": "ask_father_direct",
          "label": "Ask Malik about my late father",
          "spokenLine": "Hold on, Malik. You just mentioned my family. What do you know about my late father and his old records?",
          "subtext": "Press Malik calmly for the truth about your father’s business papers."
        },
        {
          "id": "ask_father_whispers",
          "label": "Ask why people still fear his records",
          "spokenLine": "Who in Mji Mkuu is still afraid of my father’s name after all these years, and where are those business files?",
          "subtext": "Find out who remembers the old cooperative ledger — and why it matters now."
        }
      ]
    },
    "stageD": [
      {
        "id": "malik_d1",
        "stage": "stage_d",
        "speakerId": "juma",
        "speakerName": "Juma",
        "speakerRole": "Returning Home",
        "accentColor": "#38bdf8",
        "expression": "serious",
        "cameraAngle": "closeup_juma",
        "pauseBeforeSec": 0.6,
        "durationSec": 5.8,
        "text": "If my father’s records survived, I am not leaving them in the dark. Where do I find them?"
      },
      {
        "id": "malik_d2",
        "stage": "stage_d",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "serious",
        "cameraAngle": "over_shoulder_malik",
        "pauseBeforeSec": 0.7,
        "durationSec": 7.4,
        "text": "Not from me directly — I only kept the route receipts safe. To trace the missing commercial filings, you need sharper eyes than mine."
      },
      {
        "id": "malik_d3",
        "stage": "stage_d",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "warm",
        "cameraAngle": "two_shot_booth",
        "pauseBeforeSec": 0.6,
        "durationSec": 7.4,
        "swahiliTag": "Enda Westgate",
        "text": "Head west to Westgate Galleria and speak with business strategist Nadia. Tell her Malik sent you from Central Station."
      },
      {
        "id": "malik_d4",
        "stage": "stage_d",
        "speakerId": "malik",
        "speakerName": "Malik Omondi",
        "speakerRole": "Transport Entrepreneur",
        "accentColor": "#e59a24",
        "expression": "warm",
        "cameraAngle": "cafe_wide",
        "pauseBeforeSec": 0.5,
        "durationSec": 7.2,
        "text": "Nadia tracks every permit and corporate registry nobody else touches. Follow her lead — your real chapter in Mji Mkuu starts today."
      }
    ]
  }
},
] as unknown as readonly LegacyArchivedCampaignRecord[];

export const LEGACY_ARCHIVE_MANIFEST = {
  "archivedAt": "2026-12-22T00:00:00.000Z",
  "replacedBy": "ECHOES OF MJI MKUU — THE JUMA CHRONICLES",
  "totalCampaigns": 3,
  "totalArchivedMissions": 20,
  "totalArchivedDecisions": 7,
  "totalArchivedEndings": 3,
  "totalArchivedCutscenes": 13,
  "checksums": {
    "legacy_jacaranda_ledger": {
      "missions": 15,
      "decisions": 5,
      "endings": 3,
      "cutscenes": 9,
      "sha256": "d786e7ca781facd6bc964abf2dfdb80c4bb925776598c682fcf5eff00ed04031"
    },
    "legacy_mji_mkuu_saga": {
      "missions": 0,
      "decisions": 1,
      "endings": 0,
      "cutscenes": 0,
      "sha256": "bc0951382f882168af1208b6b6d803f2eff599d1fe777d635a90ff624176d3a5"
    },
    "legacy_mji_mkuu_chronicles_s1": {
      "missions": 5,
      "decisions": 1,
      "endings": 0,
      "cutscenes": 4,
      "characterBios": 7,
      "seasons": 8,
      "continuations": 3,
      "sha256": "22b129c244647d54f90b7cd5f6687874d48f1bdaeb2f0f417a5a9bede17bf114"
    }
  }
} as const;

export const LEGACY_ARCHIVED_DECISIONS: Record<DecisionId, DecisionDef> = {
  ...(LEGACY_ARCHIVED_CAMPAIGNS[0].decisions as Record<DecisionId, DecisionDef>),
  ...(LEGACY_ARCHIVED_CAMPAIGNS[1].decisions as Record<DecisionId, DecisionDef>),
  ...(LEGACY_ARCHIVED_CAMPAIGNS[2].decisions as Record<DecisionId, DecisionDef>),
};

export const LEGACY_ARCHIVED_ENDINGS: Record<EndingId, EndingDef> =
  LEGACY_ARCHIVED_CAMPAIGNS[0].endings as Record<EndingId, EndingDef>;

export const LEGACY_ARCHIVED_CUTSCENES: Record<string, CutsceneDef> = {
  ...LEGACY_ARCHIVED_CAMPAIGNS[0].cutscenes,
  ...LEGACY_ARCHIVED_CAMPAIGNS[2].cutscenes,
};

export const LEGACY_ARCHIVED_MISSIONS: readonly MissionDef[] = [
  ...LEGACY_ARCHIVED_CAMPAIGNS[0].missions,
  ...LEGACY_ARCHIVED_CAMPAIGNS[1].missions,
  ...LEGACY_ARCHIVED_CAMPAIGNS[2].missions,
];

export const LEGACY_ARCHIVED_STORY_MISSION_IDS: ReadonlySet<string> = new Set(
  LEGACY_ARCHIVED_MISSIONS.map((m) => m.id)
);

export const LEGACY_ARCHIVED_CHARACTER_BIOS: Record<string, ArchivedCharacterBio> =
  LEGACY_ARCHIVED_CAMPAIGNS[2].characterBios ?? {};

export const LEGACY_ARCHIVED_SEASONS: readonly ArchivedSeasonDef[] =
  LEGACY_ARCHIVED_CAMPAIGNS[2].seasons ?? [];

export const LEGACY_ARCHIVED_CONTINUATIONS: readonly ArchivedContinuationDef[] =
  LEGACY_ARCHIVED_CAMPAIGNS[2].continuationCampaigns ?? [];

export function isLegacyStoryMissionId(missionId: string | null | undefined): boolean {
  if (!missionId) return false;
  return (
    LEGACY_ARCHIVED_STORY_MISSION_IDS.has(missionId) ||
    missionId.startsWith('m0') ||
    missionId.startsWith('m1') ||
    missionId.startsWith('chron_') ||
    missionId.startsWith('saga_')
  );
}

export function detectLegacyCampaignId(params: {
  activeMissionId?: string | null;
  completedMissionIds?: string[];
  decisions?: Partial<Record<DecisionId, string>>;
}): LegacyArchivedCampaignRecord['id'] | null {
  const completed = params.completedMissionIds ?? [];
  const active = params.activeMissionId ?? '';
  const decisions = params.decisions ?? {};
  if (
    active.startsWith('chron_') ||
    completed.some((id) => id.startsWith('chron_')) ||
    Boolean(decisions.dec_chron_s1)
  ) {
    return 'legacy_mji_mkuu_chronicles_s1';
  }
  if (
    active.startsWith('saga_') ||
    completed.some((id) => id.startsWith('saga_')) ||
    Boolean(decisions.dec_saga_s1)
  ) {
    return 'legacy_mji_mkuu_saga';
  }
  if (
    active.startsWith('m0') ||
    active.startsWith('m1') ||
    completed.some((id) => id.startsWith('m0') || id.startsWith('m1')) ||
    Boolean(decisions.dec_loyalty) ||
    Boolean(decisions.dec_business) ||
    Boolean(decisions.dec_trust) ||
    Boolean(decisions.dec_david) ||
    Boolean(decisions.dec_final)
  ) {
    return 'legacy_jacaranda_ledger';
  }
  return null;
}

export function verifyLegacyArchiveIntegrity(): {
  ok: boolean;
  counts: Record<string, { missions: number; decisions: number; endings: number; cutscenes: number }>;
  errors: string[];
} {
  const errors: string[] = [];
  const counts: Record<
    string,
    { missions: number; decisions: number; endings: number; cutscenes: number }
  > = {};

  const expectedIds = [
    'legacy_jacaranda_ledger',
    'legacy_mji_mkuu_saga',
    'legacy_mji_mkuu_chronicles_s1',
  ];

  for (const id of expectedIds) {
    const rec = LEGACY_ARCHIVED_CAMPAIGNS.find((c) => c.id === id);
    if (!rec) {
      errors.push(`Missing archived campaign: ${id}`);
      continue;
    }
    const missionCount = rec.missions.length;
    const decisionCount = Object.keys(rec.decisions).length;
    const endingCount = Object.keys(rec.endings).length;
    const cutsceneCount = Object.keys(rec.cutscenes).length;
    counts[id] = {
      missions: missionCount,
      decisions: decisionCount,
      endings: endingCount,
      cutscenes: cutsceneCount,
    };
    const expected = LEGACY_ARCHIVE_MANIFEST.checksums[id as keyof typeof LEGACY_ARCHIVE_MANIFEST.checksums];
    if (missionCount !== expected.missions) {
      errors.push(`${id}: mission count mismatch (${missionCount} vs ${expected.missions})`);
    }
    if (decisionCount !== expected.decisions) {
      errors.push(`${id}: decision count mismatch (${decisionCount} vs ${expected.decisions})`);
    }
    if (endingCount !== expected.endings) {
      errors.push(`${id}: ending count mismatch (${endingCount} vs ${expected.endings})`);
    }
    if (cutsceneCount !== expected.cutscenes) {
      errors.push(`${id}: cutscene count mismatch (${cutsceneCount} vs ${expected.cutscenes})`);
    }
  }

  return { ok: errors.length === 0, counts, errors };
}
