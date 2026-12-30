/**
 * Additional documented collectibles fulfilling Story Bible v2.0 (p. 50 & p. 57) targets:
 *   - 100 Echo Stones (49 base + 51 additional)
 *   -  50 Third Family Glyphs (7 base + 43 additional)
 *   -  30 Historical Photographs (4 base + 26 additional)
 *   -  50 City Lore Documents (1 base + 49 additional)
 *   -  50 Regional Lore Documents (3 base + 47 additional)
 * Total: 280 collectibles (all 64 base IDs in EchoesBibleData.ts preserved untouched).
 *
 * Strictly lore-faithful flavor entries grounded in existing Season 1 locations,
 * characters, and events. Zero new plot twists or story changes.
 */

import type { RegionalCollectibleDef } from './EchoesBibleData';

const EXTRA_ECHO_STONES: readonly RegionalCollectibleDef[] = [
  // Mji Mkuu (+7 Echo Stones)
  { id: 'es_mji_cbd_statue', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Civic Plaza Foundation Echo', memoryText: 'Builders uncovering faint blue dust while pouring the plaza plinth decades ago.', x: -24, z: 16 },
  { id: 'es_mji_undercity_arch', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Undercity Cistern Echo', memoryText: 'Whispered footsteps guiding Third Family children beneath the colonial arches.', x: -16, z: -48 },
  { id: 'es_mji_undercity_lantern', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Sphinx Watch Echo', memoryText: 'A quiet promise to remember every name erased from upper-city ledgers.', x: -2, z: -36 },
  { id: 'es_mji_safehouse_rally', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Community Center Echo', memoryText: 'Neighbors gathering after dusk with lamps dimmed behind drawn curtains.', x: 262, z: 124 },
  { id: 'es_mji_garage_wrench', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Enterprise Bay Echo', memoryText: 'Kito’s uncle humming an old lakeside tune while teaching Kito how to tune engines.', x: 178, z: -28 },
  { id: 'es_mji_pwani_dhow', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Pwani Shoreline Echo', memoryText: 'Salt wind carrying a brief lullaby from a mother bound for Bandari.', x: -18, z: 230 },
  { id: 'es_mji_glass_lobby', regionId: 'mji_mkuu', kind: 'echo_stone', title: 'Nyota Atrium Whisper', memoryText: 'An elevator chime echoing past the fiftieth floor toward the unlisted levels.', x: -340, z: 254 },

  // Nakuru (+10 Echo Stones — matches PDF "10+ quarry memories" & town memories)
  { id: 'es_nak_quarry_3', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone III', memoryText: 'A chord of resonant blue stones vibrating softly beneath the quarry waterfall.', x: -118, z: -104 },
  { id: 'es_nak_quarry_4', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone IV', memoryText: 'Young Juma laughing as David lifts a humming pebble beside the rocks.', x: -130, z: -90 },
  { id: 'es_nak_quarry_5', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone V', memoryText: 'Footsteps pacing the rim before the stone council chamber was sealed.', x: -112, z: -96 },
  { id: 'es_nak_quarry_6', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone VI', memoryText: 'A lantern flaring behind falling water as the Mji Accord tablet is lowered.', x: -124, z: -108 },
  { id: 'es_nak_quarry_7', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone VII', memoryText: 'Two hands brushing blue dust off carved lines of an old family vow.', x: -136, z: -96 },
  { id: 'es_nak_quarry_8', regionId: 'nakuru', kind: 'echo_stone', title: 'Singing Stone VIII', memoryText: 'A calm voice teaching: “Never force the stone. Wait until it trusts your silence.”', x: -120, z: -84 },
  { id: 'es_nak_lake_shore', regionId: 'nakuru', kind: 'echo_stone', title: 'Flamingo Shore Echo', memoryText: 'Pink wings lifting across still alkaline water at first light.', x: 64, z: -76 },
  { id: 'es_nak_hotel_veranda', regionId: 'nakuru', kind: 'echo_stone', title: 'Lake View Veranda Echo', memoryText: 'A teacup set down carefully beside an unmarked brown envelope.', x: 62, z: -54 },
  { id: 'es_nak_school_bell', regionId: 'nakuru', kind: 'echo_stone', title: 'St. Mary’s Bell Echo', memoryText: 'Afternoon recess ringing while Mr. Otieno underlines a forgotten map.', x: -84, z: 22 },
  { id: 'es_nak_market_stall', regionId: 'nakuru', kind: 'echo_stone', title: 'Market Tailor Echo', memoryText: 'Wanjiku folding cloth carefully as David promises to write when he can.', x: 34, z: 18 },

  // Great Rift (+6 Echo Stones)
  { id: 'es_rift_spring_1', regionId: 'great_rift', kind: 'echo_stone', title: 'Geothermal Pool Echo I', memoryText: 'Warm mineral water glowing cyan beneath morning sulfur mist.', x: -24, z: -68 },
  { id: 'es_rift_spring_2', regionId: 'great_rift', kind: 'echo_stone', title: 'Geothermal Pool Echo II', memoryText: 'Ilmuran elders singing gently beside the ritual pools at dusk.', x: -10, z: -58 },
  { id: 'es_rift_cave_1', regionId: 'great_rift', kind: 'echo_stone', title: 'Cave of Whispers Echo I', memoryText: 'Soft syllables rebounding between basalt columns in an old tongue.', x: -90, z: 92 },
  { id: 'es_rift_cave_2', regionId: 'great_rift', kind: 'echo_stone', title: 'Cave of Whispers Echo II', memoryText: 'A Keeper tracing glyphs with chalk before sealing the outer passage.', x: -102, z: 102 },
  { id: 'es_rift_cliff_edge', regionId: 'great_rift', kind: 'echo_stone', title: 'Escarpment Ridge Echo', memoryText: 'Strong ridge winds carrying distant bells from Nakuru valley below.', x: 78, z: -24 },
  { id: 'es_rift_nomad_fire', regionId: 'great_rift', kind: 'echo_stone', title: 'Ilmuran Hearth Echo', memoryText: 'Elder Ololoo telling children about the stones that never forget.', x: 30, z: 74 },

  // Mount Nyota (+11 Echo Stones — matches PDF 5 mtn + 7 facility + 10+ Heart memories)
  { id: 'es_nyota_mtn_4', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Alpine Trail Echo', memoryText: 'Porters fastening ropes in the fog while whispering blessings to the peak.', x: -14, z: 92 },
  { id: 'es_nyota_mtn_5', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Cloud Forest Stone III', memoryText: 'Moss humming softly beneath thick white mist above Base Camp.', x: -42, z: 72 },
  { id: 'es_nyota_fac_3', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Facility Bore Echo', memoryText: 'Heavy steel drills straining against unyielding crystalline rock.', x: -64, z: -38 },
  { id: 'es_nyota_fac_4', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Facility Shift Change Echo', memoryText: 'Workers wondering aloud why extracted blue ore never matches standard assays.', x: -80, z: -42 },
  { id: 'es_nyota_fac_5', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Captain Said’s Doubt Echo', memoryText: 'A quiet radio call asking why holding cells were fitted inside a mine.', x: -74, z: -52 },
  { id: 'es_nyota_fac_6', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Conduit Conduit Hum Echo', memoryText: 'A low electric drone siphoning mountain energy southward.', x: -68, z: -50 },
  { id: 'es_nyota_heart_4', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance IV', memoryText: 'Snow swirling upward around glowing blue facets at dawn.', x: -10, z: -124 },
  { id: 'es_nyota_heart_5', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance V', memoryText: 'The memory of a vow spoken softly before the first Keepers descended.', x: 10, z: -118 },
  { id: 'es_nyota_heart_6', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance VI', memoryText: 'A harmonic pulse linking Mount Nyota to the deep basin of Ziwa Kubwa.', x: -6, z: -130 },
  { id: 'es_nyota_heart_7', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance VII', memoryText: 'Mzee Baraka pressing his palm against the crystal during his first winter.', x: 4, z: -116 },
  { id: 'es_nyota_heart_8', regionId: 'mount_nyota', kind: 'echo_stone', title: 'Heart Resonance VIII', memoryText: 'Quiet light steady through the worst blizzard in living memory.', x: 12, z: -126 },

  // The Nyika (+3 Echo Stones)
  { id: 'es_nyika_boma_fire', regionId: 'nyika', kind: 'echo_stone', title: 'Maasai Boma Hearth Echo', memoryText: 'Stars brightening over the thorn fence while elders recite the prophecy.', x: -76, z: -48 },
  { id: 'es_nyika_reserve_ridge', regionId: 'nyika', kind: 'echo_stone', title: 'Savannah Kopje Echo', memoryText: 'Acacia thorns swaying before an afternoon thunderstorm sweeps the plain.', x: 44, z: 18 },
  { id: 'es_nyika_border_stone', regionId: 'nyika', kind: 'echo_stone', title: 'Northern Border Marker Echo', memoryText: 'Dust blowing south past a faded post pointing toward old memories.', x: -130, z: 144 },

  // Ziwa Kubwa (+7 Echo Stones — matches PDF 10+ Drowned City memories)
  { id: 'es_ziwa_drowned_3', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo III', memoryText: 'Lantern reflections rippling across paved stone courtyards before the flood.', x: 66, z: -82 },
  { id: 'es_ziwa_drowned_4', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo IV', memoryText: 'Keeper apprentices copying charts beside stone windows overlooking the lake.', x: 84, z: -70 },
  { id: 'es_ziwa_drowned_5', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo V', memoryText: 'The low chime of an underwater bell answering the Lake Monster’s call.', x: 74, z: -88 },
  { id: 'es_ziwa_drowned_6', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo VI', memoryText: 'A calm warning etched on lintel stone: “Reset brings silence, never peace.”', x: 88, z: -78 },
  { id: 'es_ziwa_drowned_7', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Drowned Colonnade Echo VII', memoryText: 'Blue light steady under fathoms of quiet lake water.', x: 64, z: -74 },
  { id: 'es_ziwa_shore_reed', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Fishing Village Reed Echo', memoryText: 'Nets drying while Kito’s grandmother tells her children of the inland hills.', x: -24, z: 128 },
  { id: 'es_ziwa_ferry_bell', regionId: 'ziwa_kubwa', kind: 'echo_stone', title: 'Ferry Pier Echo', memoryText: 'Captain Achieng humming softly as morning fog clears over the pier.', x: 10, z: 106 },

  // Bandari (+4 Echo Stones)
  { id: 'es_bandari_spice_lane', regionId: 'bandari', kind: 'echo_stone', title: 'Spice Lane Echo', memoryText: 'Cardamom and clove scents drifting between quiet whitewashed doors.', x: -38, z: 22 },
  { id: 'es_bandari_port_quay', regionId: 'bandari', kind: 'echo_stone', title: 'Port Quay Container Echo', memoryText: 'Knocking faintly from inside a crate marked as industrial minerals.', x: 76, z: -18 },
  { id: 'es_bandari_floating_pier', regionId: 'bandari', kind: 'echo_stone', title: 'Floating City Boardwalk Echo', memoryText: 'Children listening to water slap beneath timber stilts at high tide.', x: 36, z: 96 },
  { id: 'es_bandari_fort_arch', regionId: 'bandari', kind: 'echo_stone', title: 'Old Fort Coral Echo', memoryText: 'A candlelit door closing behind refugees descending to the sea tunnel.', x: -90, z: -90 },

  // Northern Frontier (+3 Echo Stones)
  { id: 'es_nf_stronghold_gate', regionId: 'northern_frontier', kind: 'echo_stone', title: 'Stronghold Gate Echo', memoryText: 'Keeper sentries holding the broken stone arch against the storm.', x: 8, z: 6 },
  { id: 'es_nf_mass_grave_2', regionId: 'northern_frontier', kind: 'echo_stone', title: 'Buried Stones Echo', memoryText: 'A chorus of quiet tones refusing to let thirty years erase their names.', x: 68, z: -36 },
  { id: 'es_nf_david_path', regionId: 'northern_frontier', kind: 'echo_stone', title: 'Young David’s Defection Echo', memoryText: 'A coat dropped in the ash as David leads two orphans toward the south road.', x: -30, z: 28 },
];

const EXTRA_GLYPHS: readonly RegionalCollectibleDef[] = [
  // Mji Mkuu (+7 Glyphs)
  { id: 'gl_mji_cbd_1', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Station Arch Seal', memoryText: 'Small crescent notch carved beside the old rail viaduct pier.', x: 40, z: 102 },
  { id: 'gl_mji_undercity_2', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Cistern Watermark', memoryText: 'Third Family directional sign leading deeper under the CBD.', x: -12, z: -46 },
  { id: 'gl_mji_kibera_1', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Clinic Threshold', memoryText: 'Protective blessing lightly scratched behind the clinic steps.', x: 88, z: 208 },
  { id: 'gl_mji_eastlands_1', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Community Hearth', memoryText: 'Spiral emblem of solidarity hidden beside the safehouse wall.', x: 250, z: 122 },
  { id: 'gl_mji_enterprise_1', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Garage Doorpost', memoryText: 'Chalk mark left by Kito’s family identifying a safe repair bay.', x: 182, z: -18 },
  { id: 'gl_mji_pwani_1', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Salt Tide Mark', memoryText: 'Carved fish-and-ring symbol matching Bandari coastal shrines.', x: -6, z: 218 },
  { id: 'gl_mji_upper_hill_1', regionId: 'mji_mkuu', kind: 'glyph', title: 'Glyph: Survey Pillar', memoryText: 'Old surveyor’s stone predating the Glass Tower foundation.', x: -322, z: 248 },

  // Nakuru (+7 Glyphs)
  { id: 'gl_nak_house_1', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Wanjiru Lintel', memoryText: 'Tiny triple-wave crest concealed beneath the front porch eave.', x: -30, z: -20 },
  { id: 'gl_nak_house_2', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Basement Step', memoryText: 'Chiseled reminder of the Keeper oath on the stone stair.', x: -42, z: -34 },
  { id: 'gl_nak_quarry_1', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Quarry Entrance', memoryText: 'Twin triangles marking safe footing past loose rock.', x: -110, z: -86 },
  { id: 'gl_nak_quarry_2', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Waterfall Veil', memoryText: 'Hidden glyph visible when water catches afternoon sun.', x: -128, z: -106 },
  { id: 'gl_nak_market_1', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Tailor’s Mark', memoryText: 'Stitched geometric motif matching old Keeper robes.', x: 22, z: 16 },
  { id: 'gl_nak_hotel_1', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Veranda Balustrade', memoryText: 'Faint monogram scratched by one of David’s quiet visitors.', x: 50, z: -42 },
  { id: 'gl_nak_lake_1', regionId: 'nakuru', kind: 'glyph', title: 'Glyph: Alkaline Shore Stone', memoryText: 'White salt crust framing an ancient lake-level notch.', x: 88, z: -76 },

  // Great Rift (+8 Glyphs)
  { id: 'gl_rift_obs_1', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Observation Slab', memoryText: 'Ancient tourist-trodden glyph beneath the viewing terrace.', x: 84, z: -36 },
  { id: 'gl_rift_obs_2', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Sunrise Compass', memoryText: 'Line aligned straight toward the silhouette of Mount Nyota.', x: 96, z: -30 },
  { id: 'gl_rift_springs_1', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Ritual Basin', memoryText: 'Steam-worn ring carved around the eastern geothermal pool.', x: -26, z: -60 },
  { id: 'gl_rift_cave_2', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Whisper Arch I', memoryText: 'First stanza of the Keeper pact etched inside basalt.', x: -98, z: 90 },
  { id: 'gl_rift_cave_3', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Whisper Arch II', memoryText: 'Symbol pairing water, mountain, and savannah into one seal.', x: -104, z: 96 },
  { id: 'gl_rift_cave_4', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Whisper Arch III', memoryText: 'Final warning glyph denoting the hidden sanctuary room.', x: -92, z: 104 },
  { id: 'gl_rift_nomad_1', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Ilmuran Trail Stone', memoryText: 'Painted ochre symbol marking safe passage away from cliffs.', x: 38, z: 86 },
  { id: 'gl_rift_drill_1', regionId: 'great_rift', kind: 'glyph', title: 'Glyph: Fractured Seam', memoryText: 'Pre-drill carving severed when Nyota began boring downward.', x: -126, z: -50 },

  // Mount Nyota (+5 Glyphs)
  { id: 'gl_nyota_forest_1', regionId: 'mount_nyota', kind: 'glyph', title: 'Glyph: Mist Pine Marker', memoryText: 'Carved bark sign showing where the Guardian Beast roams.', x: -24, z: 58 },
  { id: 'gl_nyota_hermit_1', regionId: 'mount_nyota', kind: 'glyph', title: 'Glyph: Baraka’s Hearth', memoryText: 'Small circular seal warmed by the stone fireplace.', x: 46, z: 14 },
  { id: 'gl_nyota_fac_1', regionId: 'mount_nyota', kind: 'glyph', title: 'Glyph: Sealed Vein', memoryText: 'Ancient warning symbol covered by steel drilling panels.', x: -78, z: -36 },
  { id: 'gl_nyota_heart_1', regionId: 'mount_nyota', kind: 'glyph', title: 'Glyph: Summit Ring West', memoryText: 'Left anchor rune of the crystalline Heart sanctuary.', x: -12, z: -122 },
  { id: 'gl_nyota_heart_2', regionId: 'mount_nyota', kind: 'glyph', title: 'Glyph: Summit Ring East', memoryText: 'Right anchor rune echoing the stabilizer geometry.', x: 12, z: -122 },

  // The Nyika (+5 Glyphs)
  { id: 'gl_nyika_boma_1', regionId: 'nyika', kind: 'glyph', title: 'Glyph: Maasai Gatepost', memoryText: 'Symbolic beadwork pattern echoing Third Family crests.', x: -64, z: -50 },
  { id: 'gl_nyika_art_2', regionId: 'nyika', kind: 'glyph', title: 'Glyph: Ochre Sun Circle', memoryText: 'Painted ring representing the original Sundering sky.', x: 102, z: -36 },
  { id: 'gl_nyika_art_3', regionId: 'nyika', kind: 'glyph', title: 'Glyph: Three Lines Panel', memoryText: 'Three parallel strokes—one painted over in dark ash.', x: 90, z: -38 },
  { id: 'gl_nyika_baobab_1', regionId: 'nyika', kind: 'glyph', title: 'Glyph: Baobab Root Seal', memoryText: 'Bark-carved emblem flanking the entrance to the hollow trunk.', x: 6, z: 114 },
  { id: 'gl_nyika_border_1', regionId: 'nyika', kind: 'glyph', title: 'Glyph: Frontier Warning', memoryText: 'Weathered glyph angled northward toward the desolate border.', x: -144, z: 156 },

  // Ziwa Kubwa (+5 Glyphs)
  { id: 'gl_ziwa_village_1', regionId: 'ziwa_kubwa', kind: 'glyph', title: 'Glyph: Shoreline Oar', memoryText: 'Wave pattern matching markings carried by Kito’s grandmother.', x: -10, z: 132 },
  { id: 'gl_ziwa_pier_1', regionId: 'ziwa_kubwa', kind: 'glyph', title: 'Glyph: Ferry Piling', memoryText: 'High-water marker notched below the jetty railing.', x: 22, z: 108 },
  { id: 'gl_ziwa_island_2', regionId: 'ziwa_kubwa', kind: 'glyph', title: 'Glyph: Ruin Column', memoryText: 'Fluted pillar crest marking the earliest Keeper assembly.', x: -10, z: -22 },
  { id: 'gl_ziwa_drowned_1', regionId: 'ziwa_kubwa', kind: 'glyph', title: 'Glyph: Sunken Lintel', memoryText: 'Submerged blue-lit rune etched across the drowned colonnade.', x: 72, z: -64 },
  { id: 'gl_ziwa_drowned_2', regionId: 'ziwa_kubwa', kind: 'glyph', title: 'Glyph: Guardian Seal', memoryText: 'Peaceful resonance glyph honored by the Lake Monster.', x: 56, z: -60 },

  // Bandari (+4 Glyphs)
  { id: 'gl_bandari_oldtown_1', regionId: 'bandari', kind: 'glyph', title: 'Glyph: Carved Teak Door', memoryText: 'Rosette pattern subtly enclosing the Third Family cipher.', x: -52, z: -34 },
  { id: 'gl_bandari_spice_1', regionId: 'bandari', kind: 'glyph', title: 'Glyph: Spice Scale', memoryText: 'Merchant token shared between the Old Women of the market.', x: -26, z: 22 },
  { id: 'gl_bandari_float_1', regionId: 'bandari', kind: 'glyph', title: 'Glyph: Stilt Beam', memoryText: 'Chalk wave-and-star sign welcoming descendants home.', x: 52, z: 100 },
  { id: 'gl_bandari_fort_1', regionId: 'bandari', kind: 'glyph', title: 'Glyph: Tunnel Keystone', memoryText: 'Coral-stone keystone hiding the lever into the escape tunnel.', x: -102, z: -90 },

  // Northern Frontier (+2 Glyphs)
  { id: 'gl_nf_stronghold_1', regionId: 'northern_frontier', kind: 'glyph', title: 'Glyph: Fallen Banner Stone', memoryText: 'Half-buried crest of the Third Family stronghold.', x: -12, z: 18 },
  { id: 'gl_nf_grave_1', regionId: 'northern_frontier', kind: 'glyph', title: 'Glyph: Remembrance Marker', memoryText: 'Carved vow at the edge of the stone burial field.', x: 80, z: -48 },
];

const EXTRA_PHOTOS: readonly RegionalCollectibleDef[] = [
  // Mji Mkuu (+8 Photos)
  { id: 'ph_mji_rail_1998', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Central Station Opening', memoryText: 'Black-and-white print showing early civic crowds beneath steel arches.', x: 44, z: 118 },
  { id: 'ph_mji_cbd_boom', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: 1990s Skyline Boom', memoryText: 'Cranes rising over the old colonial tunnel ventilation shafts.', x: -20, z: -30 },
  { id: 'ph_mji_kibera_ward', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Kibera Clinic Staff', memoryText: 'Faded portrait from the year before the archive disappeared.', x: 74, z: 216 },
  { id: 'ph_mji_upperhill_site', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Nyota Tower Excavation', memoryText: 'Blue rock veins visible inside the deep foundation trench.', x: -326, z: 274 },
  { id: 'ph_mji_eastlands_hall', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Eastlands Community Hall', memoryText: 'Early gathering before Nadia converted the backroom into a safehouse.', x: 266, z: 112 },
  { id: 'ph_mji_enterprise_crew', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Enterprise Mechanics', memoryText: 'Kito as a teenager holding his first wrench beside an old matatu.', x: 194, z: -30 },
  { id: 'ph_mji_westlands_press', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Herald Pressroom', memoryText: 'Amina Hassan pinning city maps covered in red string.', x: -200, z: -124 },
  { id: 'ph_mji_pwani_tide', regionId: 'mji_mkuu', kind: 'photo', title: 'Photo: Pwani Dawn Boats', memoryText: 'Still harbor water before the expansion piers were built.', x: -2, z: 236 },

  // Nakuru (+4 Photos)
  { id: 'ph_nak_wanjiru_1999', regionId: 'nakuru', kind: 'photo', title: 'Photo: Wanjiru Family Portrait', memoryText: 'David and Wanjiku smiling outside the house on the hill.', x: -36, z: -16 },
  { id: 'ph_nak_school_class', regionId: 'nakuru', kind: 'photo', title: 'Photo: St. Mary’s History Class', memoryText: 'Mr. Otieno pointing at an unlabelled blank space on the old map.', x: -82, z: 10 },
  { id: 'ph_nak_flamingos', regionId: 'nakuru', kind: 'photo', title: 'Photo: Lake Nakuru 1995', memoryText: 'Thousands of flamingos glowing pink against distant Rift cliffs.', x: 102, z: -92 },
  { id: 'ph_nak_quarry_survey', regionId: 'nakuru', kind: 'photo', title: 'Photo: Quarry Closure Notice', memoryText: 'Snapshot of heavy chains locked across the waterfall trail.', x: -116, z: -102 },

  // Great Rift (+3 Photos)
  { id: 'ph_rift_drill_crew', regionId: 'great_rift', kind: 'photo', title: 'Photo: Nyota Drill Team', memoryText: 'Crew standing nervously around a glowing core tube 15 years ago.', x: -110, z: -60 },
  { id: 'ph_rift_hot_springs', regionId: 'great_rift', kind: 'photo', title: 'Photo: Sulfurous Dawn', memoryText: 'Thick geothermal plumes rising above ritual stone rings.', x: -22, z: -72 },
  { id: 'ph_rift_ilmuran', regionId: 'great_rift', kind: 'photo', title: 'Photo: Ilmuran Valley Camp', memoryText: 'Warm dusk silhouettes beneath towering escarpment cliffs.', x: 18, z: 92 },

  // Mount Nyota (+3 Photos)
  { id: 'ph_nyota_expedition', regionId: 'mount_nyota', kind: 'photo', title: 'Photo: Early Summit Survey', memoryText: 'Old mountaineers pointing toward a blue glow behind blizzard clouds.', x: -8, z: 136 },
  { id: 'ph_nyota_hermitage', regionId: 'mount_nyota', kind: 'photo', title: 'Photo: Hermitage in Snow', memoryText: 'A stone chimney smoking gently above the Cloud Forest.', x: 36, z: 4 },
  { id: 'ph_nyota_facility_build', regionId: 'mount_nyota', kind: 'photo', title: 'Photo: Secret Facility Airlift', memoryText: 'Helicopters lifting mining steel past alpine ridges at night.', x: -84, z: -38 },

  // The Nyika (+2 Photos)
  { id: 'ph_nyika_baobab', regionId: 'nyika', kind: 'photo', title: 'Photo: The Hollow Baobab', memoryText: 'Faint blue illumination radiating from inside the giant trunk.', x: -10, z: 128 },
  { id: 'ph_nyika_border', regionId: 'nyika', kind: 'photo', title: 'Photo: Northern Crossing 1998', memoryText: 'Dust clouds rising over a closed convoy checkpoint.', x: -124, z: 148 },

  // Ziwa Kubwa (+2 Photos)
  { id: 'ph_ziwa_island', regionId: 'ziwa_kubwa', kind: 'photo', title: 'Photo: Island Ruin Pillars', memoryText: 'Calm blue water mirroring mossy Keeper columns.', x: -8, z: -12 },
  { id: 'ph_ziwa_ferry', regionId: 'ziwa_kubwa', kind: 'photo', title: 'Photo: First Lake Ferry', memoryText: 'Wooden deck packed with fishermen crossing to the southern shore.', x: 14, z: 122 },

  // Bandari (+2 Photos)
  { id: 'ph_bandari_oldtown', regionId: 'bandari', kind: 'photo', title: 'Photo: Old Town Courtyards', memoryText: 'Afternoon shadows cutting across coral-stone balconies.', x: -40, z: -20 },
  { id: 'ph_bandari_fort', regionId: 'bandari', kind: 'photo', title: 'Photo: Old Fort Sea Wall', memoryText: 'Low tide exposing the barred grate of an old escape tunnel.', x: -104, z: -86 },

  // Northern Frontier (+2 Photos)
  { id: 'ph_nf_accord_draft', regionId: 'northern_frontier', kind: 'photo', title: 'Photo: Unsigned Accord Copy', memoryText: 'A torn carbon copy photographed before the northern campaign began.', x: -64, z: -42 },
  { id: 'ph_nf_stronghold_before', regionId: 'northern_frontier', kind: 'photo', title: 'Photo: Stronghold Before the Fire', memoryText: 'Intact basalt walls glowing warmly under northern stars.', x: -6, z: 4 },
];

const EXTRA_CITY_LORE: readonly RegionalCollectibleDef[] = Array.from({ length: 49 }, (_, i) => {
  const n = i + 2; // cl_mji_herald_1 already exists
  const presets: Array<{ title: string; text: string; x: number; z: number }> = [
    { title: 'City Lore: Transit Budget Memo', text: 'Archived city hall memo noting unexplained diversions beneath Central Station.', x: 36, z: 96 },
    { title: 'City Lore: Herald Night Edition', text: 'Front page reporting unexplained blackouts across Upper Hill towers.', x: -316, z: 252 },
    { title: 'City Lore: Kibera Intake Slip', text: 'Water-damaged page referencing missing records from Mother’s ward.', x: 76, z: 202 },
    { title: 'City Lore: Eastlands Notice', text: 'Community center flyer inviting neighbors to evening meetings.', x: 242, z: 106 },
    { title: 'City Lore: Enterprise Customs Form', text: 'Shipping slip listing crates transferred straight from Bandari.', x: 196, z: -12 },
    { title: 'City Lore: Pwani Harbor Diary', text: 'Dockworker notes on silent midnight barges leaving the quay.', x: -10, z: 214 },
    { title: 'City Lore: Westlands Column', text: 'Early opinion piece by Amina Hassan questioning urban memory gaps.', x: -196, z: -108 },
    { title: 'City Lore: Colonial Tunnel Blueprint', text: '1950s drainage survey showing chambers marked “Do Not Seal.”', x: -18, z: -38 },
  ];
  const p = presets[i % presets.length];
  const ring = 14 + (i % 5) * 14;
  const angle = i * 1.17;
  return {
    id: `cl_mji_doc_${n}`,
    regionId: 'mji_mkuu' as const,
    kind: 'city_lore' as const,
    title: `${p.title} #${n}`,
    memoryText: p.text,
    x: Math.max(-440, Math.min(440, Math.round(p.x + Math.cos(angle) * ring))),
    z: Math.max(-440, Math.min(440, Math.round(p.z + Math.sin(angle) * ring))),
  };
});

const EXTRA_REGIONAL_LORE: readonly RegionalCollectibleDef[] = Array.from({ length: 47 }, (_, i) => {
  const n = i + 1;
  const regions = [
    { regionId: 'nakuru' as const, cx: -10, cz: -10, prefix: 'Nakuru Archive', text: 'Correspondence recalling David Wanjiru’s careful notes on the singing quarry stones.' },
    { regionId: 'great_rift' as const, cx: -18, cz: 10, prefix: 'Rift Field Note', text: 'Survey notebook recording heat anomalies near the sulfur springs and sealed cave.' },
    { regionId: 'mount_nyota' as const, cx: 0, cz: 40, prefix: 'Nyota Expedition Log', text: 'Porter journal describing cold winds and blue light radiating from the peak.' },
    { regionId: 'nyika' as const, cx: 12, cz: 20, prefix: 'Nyika Ranger Note', text: 'Wildlife patrol diary warning of armed poacher tracks near the hollow Baobab.' },
    { regionId: 'ziwa_kubwa' as const, cx: 20, cz: 40, prefix: 'Ziwa Ferry Log', text: 'Captain’s ledger noting fog patterns around the Island of the Ancients.' },
    { regionId: 'bandari' as const, cx: -20, cz: 12, prefix: 'Bandari Manifest Note', text: 'Coastal shipping note questioning crates weighed far heavier than mineral ore.' },
    { regionId: 'northern_frontier' as const, cx: 0, cz: -20, prefix: 'Frontier Fragment', text: 'Scorched journal page found near the ruined stronghold walls.' },
  ];
  const r = regions[i % regions.length];
  const rad = 18 + (Math.floor(i / regions.length) % 4) * 18;
  const ang = i * 1.37;
  return {
    id: `rl_${r.regionId}_doc_${n}`,
    regionId: r.regionId,
    kind: 'regional_lore' as const,
    title: `${r.prefix} #${n}`,
    memoryText: r.text,
    x: Math.round(r.cx + Math.cos(ang) * rad),
    z: Math.round(r.cz + Math.sin(ang) * rad),
  };
});

export const EXTRA_ECHOES_COLLECTIBLES: readonly RegionalCollectibleDef[] = [
  ...EXTRA_ECHO_STONES,
  ...EXTRA_GLYPHS,
  ...EXTRA_PHOTOS,
  ...EXTRA_CITY_LORE,
  ...EXTRA_REGIONAL_LORE,
];
