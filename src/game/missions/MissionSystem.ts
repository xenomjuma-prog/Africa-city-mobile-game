import * as THREE from 'three';
import type {
  DecisionId,
  MissionDef,
  MissionObjective,
  StoryState,
  VehicleType,
} from '../types';
import {
  ACTIVE_ENTRY_MISSION_ID,
  createEchoesInitialMissions,
  getEpisodeById,
} from '../story/EchoesCampaign';
import { isLegacyStoryMissionId } from '../story/LEGACY_ARCHIVED_CAMPAIGNS';

/**
 * Creates the active mission roster for AFRICA CITY:
 *   - Sole active main campaign: ECHOES OF MJI MKUU — THE JUMA CHRONICLES (echoes_01_foundation)
 *   - Optional open-world & transport side missions (s01–s10)
 *
 * All previous campaign story missions are preserved strictly inside
 * src/game/story/LEGACY_ARCHIVED_CAMPAIGNS/ and excluded from active mission progression.
 */
export function createInitialMissions(): MissionDef[] {
  return [
    ...createEchoesInitialMissions(),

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
  _decisions?: StoryState['decisions']
): number | null {
  if (!mission.timeLimitSec) return null;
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
  public activeMissionId: string = ACTIVE_ENTRY_MISSION_ID;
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
   * Branching hook reserved for ECHOES OF MJI MKUU canonical decisions once supplied.
   */
  applyStoryBranches(_decisions: StoryState['decisions']): void {
    // Intentionally no legacy campaign branches active.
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
    _migration?: {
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

    // Legacy campaign missions and early placeholder route safely to ep01_arrival
    const safeActiveId =
      isLegacyStoryMissionId(activeId) || activeId === 'echoes_01_foundation'
        ? ACTIVE_ENTRY_MISSION_ID
        : activeId;
    const candidate = this.missions.find((m) => m.id === safeActiveId);
    const firstUncompletedStory = this.missions.find(
      (m) => m.category === 'story' && !this.completedMissionIds.includes(m.id) && this.isMissionUnlocked(m)
    );
    const firstUncompletedAny = this.missions.find(
      (m) => !this.completedMissionIds.includes(m.id) && this.isMissionUnlocked(m)
    );

    if (!candidate) {
      this.activeMissionId =
        firstUncompletedStory?.id ?? firstUncompletedAny?.id ?? ACTIVE_ENTRY_MISSION_ID;
    } else if (
      this.completedMissionIds.includes(candidate.id) &&
      (firstUncompletedStory || firstUncompletedAny)
    ) {
      this.activeMissionId = (firstUncompletedStory || firstUncompletedAny)!.id;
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

  getActiveEpisode() {
    return getEpisodeById(this.activeMissionId) ?? null;
  }

  completeEpisode(
    episodeId: string,
    onMissionDone: (mission: MissionDef) => void,
    decisions?: StoryState['decisions']
  ): boolean {
    const m = this.missions.find((x) => x.id === episodeId);
    if (!m || this.completedMissionIds.includes(m.id)) return false;
    for (const obj of m.objectives) {
      obj.completed = true;
    }
    this.completedMissionIds.push(m.id);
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
    return true;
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
    _event: 'rented' | 'entered_home',
    _rentedDoorPos: { x: number; z: number } | undefined,
    _onObjectiveDone: (obj: MissionObjective) => void,
    _onMissionDone: (mission: MissionDef) => void,
    _decisions?: StoryState['decisions']
  ): void {
    // Legacy campaign housing mission hooks removed; open-world housing remains fully functional.
  }

  notifyEnteredStationCafe(): void {
    // Legacy campaign café mission hook removed; café interior remains fully accessible.
  }

  notifyMalikCafeCompleted(
    _onObjectiveDone: (obj: MissionObjective) => void,
    _onMissionDone: (mission: MissionDef) => void,
    _decisions?: StoryState['decisions']
  ): void {
    // Legacy campaign café mission hook removed; indoor café scene infrastructure preserved.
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
