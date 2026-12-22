/**
 * LEGACY_NPC_DIALOGUE_ARCHIVE — Immutable pre-cleanup snapshot of NPC bios,
 * greetings, quick prompts, and decision reactions from previous campaigns:
 *   - The Jacaranda Ledger
 *   - Mji Mkuu Saga
 *   - The Mji Mkuu Chronicles: A New Beginning
 *   - The People's City / The Empire of Mji Mkuu / Shadows Over Mji Mkuu
 *
 * SEPARATION GUARANTEE:
 *   Not imported or read anywhere in active gameplay, dialogue routing, or UI.
 */
export interface ArchivedNpcDialogueRecord {
  id: string;
  name: string;
  roleTag: string;
  bio: string;
  greeting: string;
  quickPrompts: Array<{ label: string; playerText: string; reply: string; lang: string }>;
  decisionReactions: Record<string, string>;
}

export const LEGACY_NPC_DIALOGUE_ARCHIVE: readonly ArchivedNpcDialogueRecord[] = [
  {
    "id": "david",
    "name": "David",
    "roleTag": "Mentor · Old Guard",
    "bio": "Worked beside Juma’s late uncle Samuel before the old transport co-op dissolved. Guides newcomers around Uhuru Plaza while keeping quiet watch over Duka Row.",
    "greeting": "Karibu Mji Mkuu, Juma! Good to finally meet you at Uhuru Plaza. Start by saying hi to Brian at the duka, Kevin at the taxi rank, and Amina across the avenue.",
    "quickPrompts": [
      {
        "label": "Sasa David, nianze wapi?",
        "playerText": "Sasa David, nianze wapi hapa Mji Mkuu?",
        "reply": "Poa sana! Cross Central Avenue south to Brian’s Duka for fresh gear, talk to Kevin about wheels, then grab pilau at Amina’s Kitchen.",
        "lang": "sw"
      },
      {
        "label": "Tell me about Uncle Samuel",
        "playerText": "What do you remember about my uncle Samuel and the old co-op?",
        "reply": "Samuel built the cleanest driver co-op this city ever saw. When Kibo moved in ten years ago, good people had to make painful choices just to survive.",
        "lang": "en"
      },
      {
        "label": "Rada ni gani leo?",
        "playerText": "Rada ni gani leo mtaa?",
        "reply": "Mtaa iko safi kabisa! All four outer highways are open now — Westgate, Enterprise, Karen-Ridge, and down to Pwani Coast.",
        "lang": "sheng"
      }
    ],
    "decisionReactions": {
      "dec_david:forgive_david": "You showed me mercy I barely deserved, Juma. I stand with you in the open now.",
      "dec_david:confront_david": "You chose complete truth over an old man’s pride. It hurts, Juma, but I respect it.",
      "dec_final:ending_people": "The city breathes free again. Samuel’s name finally sits where it belongs.",
      "dec_final:ending_empire": "Be careful inside that glass tower, kijana. Heights change how people look down."
    }
  },
  {
    "id": "brian",
    "name": "Brian",
    "roleTag": "Duka Owner · Ally",
    "bio": "Inherited Brian’s Duka from his mother. Sells vibrant kitenge shirts designed by Wanjiku and keeps a sharp pulse on Central Avenue rumors.",
    "greeting": "Sasa boss! Karibu Brian’s Duka! Looking for fresh kitenge shirts, a sharp Nairobi hoodie, or just checking out the neighborhood?",
    "quickPrompts": [
      {
        "label": "Sasa, habari yako?",
        "playerText": "Sasa, habari yako?",
        "reply": "Poa sana! Biashara iko sawa leo. Unatafuta nini — nguo kali ama unazunguka tu mji?",
        "lang": "sw"
      },
      {
        "label": "Natafuta chakula",
        "playerText": "Natafuta sehemu ya kupata chakula.",
        "reply": "Kuna restaurant nzuri mbele kidogo — Amina’s Kitchen right across Central Avenue! Her nyama choma and pilau never miss.",
        "lang": "sw"
      },
      {
        "label": "What outfits do you sell?",
        "playerText": "What kind of clothing do you have in stock?",
        "reply": "I stock Kilimani Kitenge shirts, Safari vests, street hoodies, and clean executive blazers. Open my shop tab or step inside the duka anytime!",
        "lang": "en"
      },
      {
        "label": "Niko fiti, bei ni aje?",
        "playerText": "Niko fiti bro, bei ya nguo ni aje?",
        "reply": "Bei ya rafiki! From KSh 600 unatoka ukiwa msupa kabisa. Finish jobs around Mji Mkuu and utakuwa na dooh za kutosha.",
        "lang": "sheng"
      }
    ],
    "decisionReactions": {
      "dec_loyalty:protect_brian": "You really had my back with that customs slip, bro. Duka Row owes you big.",
      "dec_loyalty:tell_grace": "Inspectors kept asking questions all week after you passed that slip… I hope it was worth it, man.",
      "dec_loyalty:refuse": "I sorted the storeroom myself, bro. Just glad Kibo stopped sniffing near my shutters.",
      "dec_final:ending_people": "We keep our leases forever! Best morning Central Avenue has seen in ten years."
    }
  },
  {
    "id": "amina",
    "name": "Amina",
    "roleTag": "Heart of Central Ave",
    "bio": "Raised between Pwani and Mji Mkuu, Amina turns charcoal smoke and spiced rice into the living room of the Central District.",
    "greeting": "Karibu sana, mwanangu! Welcome to Amina’s Kitchen. The charcoal grill is hot, the spiced pilau just came off the pot, and chai tangawizi is ready.",
    "quickPrompts": [
      {
        "label": "Habari Amina! Kuna nini?",
        "playerText": "Habari Amina! Kuna chakula gani leo?",
        "reply": "Nzuri sana! Leo nimepika pilau ya nyama, nyama choma, na Pwani biryani. Kula vizuri upate nguvu ya safari!",
        "lang": "sw"
      },
      {
        "label": "Best dish recommendation?",
        "playerText": "What dish would you recommend for someone exploring all six districts?",
        "reply": "Grab our Pwani Beef Biryani before driving out to Enterprise or Karen-Ridge. Full health, full stamina, zero regrets.",
        "lang": "en"
      },
      {
        "label": "Do you know Omar at Pwani?",
        "playerText": "Have you heard from Omar down at Pwani Coast?",
        "reply": "Uncle Omar! He taught my late father how to roast cardamom properly. Send him warm greetings when you head south.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_business:support_zuri": "Standing with Zuri’s drivers took real heart, mwanangu. Chai is on the house whenever you need breath.",
      "dec_business:support_hassan": "Kibo pays big shillings, Juma, just don’t let their glass walls make you forget who fed you first.",
      "dec_final:ending_empire": "My patio is still standing, yes… though the street feels colder with Kibo flags overhead.",
      "dec_final:ending_people": "Pilau for the whole avenue! You saved our home, Juma!"
    }
  },
  {
    "id": "kevin",
    "name": "Kevin",
    "roleTag": "Driver · Street Guide",
    "bio": "Started driving night cabs right out of college and now coordinates taxis from Central Rank out to Westgate and Pwani Coast.",
    "greeting": "Vipi boss! Need a ride or want to take the wheel yourself? All four outer highways are wide open — grab a cab, SUV, boda, or matatu anytime.",
    "quickPrompts": [
      {
        "label": "Niaje Kevin, highways ziko aje?",
        "playerText": "Niaje Kevin, how do I reach the outer districts?",
        "reply": "Straight shots boss! West takes you to Westgate towers, East hits Enterprise yard, North climbs to Karen-Ridge, and South drops straight to Pwani beach!",
        "lang": "sheng"
      },
      {
        "label": "Fastest vehicle for timed runs?",
        "playerText": "Which vehicle is best for a tight timed drive?",
        "reply": "The Boda Boda 150 hits 100 km/h and slips past traffic cleanly. For heavy comfort on the highway, grab my yellow taxi.",
        "lang": "en"
      },
      {
        "label": "Any auto garage around?",
        "playerText": "Where can I tune up or patch myself up outside CBD?",
        "reply": "Enterprise Auto Garage on the East Highway does free quick tune-ups and first aid — look for the green bay near Zuri’s yard.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_business:support_zuri": "The whole taxi rank cheered when you picked Zuri’s co-op, boss!",
      "dec_trust:trust_baraka": "Baraka talks smooth like oil, Juma — glad his pier intel actually held water.",
      "dec_final:ending_shadow": "Quiet peace on the avenues and full fares every evening. Classic smooth operator move."
    }
  },
  {
    "id": "wanjiku",
    "name": "Wanjiku",
    "roleTag": "Designer · Cultural Voice",
    "bio": "Designs bold East African streetwear between Soko Market fabric stalls and Westgate Galleria pop-ups.",
    "greeting": "Hey there! Welcome to Mji Mkuu! Isn’t the light through those purple jacaranda trees incredible today? I’m picking up fabrics here at Soko Market.",
    "quickPrompts": [
      {
        "label": "Mambo Wanjiku!",
        "playerText": "Mambo Wanjiku! Unafanya nini sokoni?",
        "reply": "Poa sana! Natafuta vitenge vya rangi nzuri za collection mpya. If Kibo clears Soko, half of Mji Mkuu’s creativity goes with it.",
        "lang": "sw"
      },
      {
        "label": "Favorite scenic view?",
        "playerText": "Where is the prettiest view in Mji Mkuu now?",
        "reply": "Highland Overlook up in Karen-Ridge for jacarandas — or Old Dhow Pier in Pwani at 18:00 when the sails turn gold.",
        "lang": "en"
      },
      {
        "label": "Tips on style?",
        "playerText": "Any fashion advice for meeting Westgate executives?",
        "reply": "Wear confidence first! Brian’s blazers work in boardrooms, but a bold Kilimani Kitenge reminds everyone where you come from.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_business:support_zuri": "Keeping independent shops alive keeps real African design alive. Asante, Juma!",
      "dec_final:ending_people": "I stitched a special Heritage Kitenge in your honor — check your wardrobe!"
    }
  },
  {
    "id": "neema",
    "name": "Neema",
    "roleTag": "Juma’s Sister · Press",
    "bio": "Juma’s older sister. Runs an independent investigative desk in Karen-Ridge tracking the disappearance of Uncle Samuel’s original transport co-op deed.",
    "greeting": "Juma! Finally made it up the hill to Karen-Ridge. Keep your phone charged and your eyes wide — Kibo’s eviction draft hits harder than anyone guessed.",
    "quickPrompts": [
      {
        "label": "Habari Neema, what did you find?",
        "playerText": "Habari Neema, what’s inside Kibo’s eviction file?",
        "reply": "Shell companies routing through Enterprise Yard straight to a dissolved 2016 deed — Uncle Samuel’s Jacaranda Ledger. If we find the original, Kibo’s claim collapses.",
        "lang": "en"
      },
      {
        "label": "Unaamini Inspector Grace?",
        "playerText": "Je, unaamini Inspector Grace wa Westgate?",
        "reply": "Ndiyo — Grace ni mkali lakini hapendi rushwa. Give her solid paper, not rumors, and she will move mountains.",
        "lang": "sw"
      },
      {
        "label": "Stay safe up here, sis",
        "playerText": "Take care of yourself up here in Karen-Ridge.",
        "reply": "Usijali, bro. Journalists run on stubbornness and Kenyan AA espresso. Just watch yourself around Hassan Karanja.",
        "lang": "sheng"
      }
    ],
    "decisionReactions": {
      "dec_loyalty:tell_grace": "Passing that customs stub to Grace gave my article bulletproof backing. Proud of you.",
      "dec_david:confront_david": "That was the hardest call imaginable, Juma. Total accountability — no exceptions.",
      "dec_david:forgive_david": "I’m still angry at David for ten years of silence… but if he testifies honestly, I’ll print his courage too.",
      "dec_final:ending_people": "Front page across East Africa! Uncle Samuel’s ledger is finally free.",
      "dec_final:ending_empire": "A corner office at Kibo? Don’t expect me to clap when you write us a check, Juma.",
      "dec_final:ending_shadow": "You saved the shops, bro… I just wish the public got the full story too."
    }
  },
  {
    "id": "hassan",
    "name": "Hassan Karanja",
    "roleTag": "Tycoon · Antagonist / Patron",
    "bio": "Architect of Westgate’s shimmering glass skyline. Ten years ago he absorbed Samuel’s transport co-op — now he wants Central District’s core for the Ring-Road project.",
    "greeting": "Welcome to Westgate, Juma. Look up at those towers — ambition built them, not committees. Let’s see whether you think like a passenger or an owner.",
    "quickPrompts": [
      {
        "label": "Why evict Soko Market?",
        "playerText": "Why does Kibo want to demolish Duka Row and Soko Market?",
        "reply": "Cities evolve or they stagnate, Juma. New transit stations triple commerce — sentimentalists always complain until the glass catches the sun.",
        "lang": "en"
      },
      {
        "label": "What happened to Samuel?",
        "playerText": "Tell me straight — what happened to my uncle ten years ago?",
        "reply": "Samuel had vision without capital. When the creditors knocked, Kibo Holdings kept the freight moving. Even David agreed at the time.",
        "lang": "en"
      },
      {
        "label": "Biashara iko aje Westgate?",
        "playerText": "Biashara iko aje hapa Westgate?",
        "reply": "Inang’aa kama dhahabu. Step inside Kibo’s marble lobby if you want a taste of real scale.",
        "lang": "sw"
      }
    ],
    "decisionReactions": {
      "dec_business:support_hassan": "You picked the winning table, Juma. Expect larger margins ahead.",
      "dec_business:support_zuri": "Charity makes fine speeches and empty pockets. Don’t come asking for credit when Zuri’s trucks stall.",
      "dec_final:ending_empire": "Partner! The brass plaque beside my office is already engraved with your name.",
      "dec_final:ending_people": "Lawyers will tie this audit up for years, Juma… though I admit you played a bolder hand than I expected.",
      "dec_final:ending_shadow": "A signed moratorium for silence. Brutally practical — almost worthy of Kibo."
    }
  },
  {
    "id": "zuri",
    "name": "Zuri Odhiambo",
    "roleTag": "Co-op Leader · Ally",
    "bio": "Rebuilt what remained of Samuel’s driver union inside Enterprise Industrial yard. Fights daily to keep independent matatus and freight trucks rolling.",
    "greeting": "Karibu Enterprise Yard! Mind the forklift lanes, Juma. If Hassan sent you to offer pennies for our bays, save your breath — otherwise grab a coffee and talk.",
    "quickPrompts": [
      {
        "label": "How does the Co-op work?",
        "playerText": "Tell me about the Enterprise Matatu and Freight Co-op.",
        "reply": "Drivers pool maintenance, share fair route schedules, and own the yard together. Free tune-ups right down at our green Auto Garage bay.",
        "lang": "en"
      },
      {
        "label": "What’s inside Warehouse 07?",
        "playerText": "What is Kibo hiding inside Warehouse Seven?",
        "reply": "Locked bonded cargo that only moves after midnight. No driver from our union is allowed inside the fence — suspicious as hell.",
        "lang": "en"
      },
      {
        "label": "Kazi iko aje leo?",
        "playerText": "Kazi iko aje hapa industrial area?",
        "reply": "Moto kabisa! Umoja ni nguvu — as long as our axles spin, Kibo cannot starve this city.",
        "lang": "sw"
      }
    ],
    "decisionReactions": {
      "dec_business:support_zuri": "You chose grease and honor over marble. Every mechanic in Enterprise has your back.",
      "dec_business:support_hassan": "Save the polite smile, Juma. You took Kibo’s check while my drivers fight for diesel.",
      "dec_trust:distrust_baraka": "Good instinct ignoring harbor brokers. Clean hands win long fights.",
      "dec_final:ending_people": "The rail siding stays ours! Every truck horn on the highway today is for you!"
    }
  },
  {
    "id": "baraka",
    "name": "Baraka Mwangi",
    "roleTag": "Wildcard · Pwani Pier",
    "bio": "Knows every shipping clerk from Enterprise siding to Pwani’s coral reef. Serves neither Hassan nor Inspector Grace — only survival and leverage.",
    "greeting": "Ah, ocean breeze suits a highland newcomer. I’m Baraka. Out here on Old Dhow Pier, secrets travel faster than lateen sails.",
    "quickPrompts": [
      {
        "label": "Whose side are you on?",
        "playerText": "Are you working for Hassan or for the city?",
        "reply": "I work for the tide, rafiki. Kings shout, investigators file folders, and the ocean swallows both. Smart brokers survive the splash.",
        "lang": "en"
      },
      {
        "label": "Rada ya pwani ni gani?",
        "playerText": "Rada ya bahari iko aje leo?",
        "reply": "Bahari imetulia, upepo safi. Enjoy the view while you can — the storm inside Kibo’s ledger is heading straight back to CBD.",
        "lang": "sheng"
      },
      {
        "label": "Tell me about these dhows",
        "playerText": "Who builds the wooden sailboats out in Pwani Bay?",
        "reply": "Mzee Omar Bakari up near Pwani Spice Café. He carved boats for thirty years — and knew your uncle Samuel better than most.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_trust:trust_baraka": "See? My word was worth every shilling. East gate opened like butter.",
      "dec_trust:distrust_baraka": "Still breathing after running Warehouse Seven the hard way? Respect, kid.",
      "dec_final:ending_shadow": "A masterpiece of quiet leverage. The cedar chest sleeps safely beneath the coral."
    }
  },
  {
    "id": "grace",
    "name": "Inspector Grace",
    "roleTag": "Law · Civic Annex",
    "bio": "Heads the Municipal Land & Customs Taskforce right across the avenue from Kibo Holdings, refusing every quiet buyout offered to her desk.",
    "greeting": "Good day, Juma. I’m Inspector Grace. Stay on the right side of the traffic lights — and if you come across forged customs stubs, my door is open.",
    "quickPrompts": [
      {
        "label": "Why hasn’t Kibo been stopped?",
        "playerText": "If Kibo forged the deed, why haven’t the courts stopped them?",
        "reply": "Because courts rule on notarized originals, not tea-shop rumors. Bring me the real Jacaranda Ledger and I sign the injunction before lunch.",
        "lang": "en"
      },
      {
        "label": "Haki itapatikana?",
        "playerText": "Je, kweli haki itapatikana hapa Mji Mkuu?",
        "reply": "Haki huchelewa lakini haipotei. We need citizens with courage — like your sister Neema.",
        "lang": "sw"
      },
      {
        "label": "How is security in Westgate?",
        "playerText": "Any advice for staying out of trouble in Westgate?",
        "reply": "Keep your receipts clean, watch the private towers, and never sign a contract you didn’t read twice.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_loyalty:tell_grace": "That customs receipt unlocked two bank subpoenas. Thank you for trusting the law.",
      "dec_loyalty:protect_brian": "A receipt disappeared from Duka Row. I hope loyalty doesn’t blind you when bigger stakes arrive.",
      "dec_final:ending_people": "Freeze orders are stamped and served. Mji Mkuu owes you and Neema a debt.",
      "dec_final:ending_shadow": "The evictions stopped, yes — though I still wonder where that cedar chest vanished."
    }
  },
  {
    "id": "omar",
    "name": "Omar Bakari",
    "roleTag": "Keeper of Memory · Pwani",
    "bio": "Lifelong friend of Juma’s late uncle Samuel. Guarded the locked cedar chest containing the Jacaranda Ledger for ten quiet years beside Pwani Bay.",
    "greeting": "Asalaam alaykum, kijana. Karibu Pwani! The sea remembers every promise made inland. Sit a while by the Spice Café and breathe the salt air.",
    "quickPrompts": [
      {
        "label": "Shikamoo Mzee Omar",
        "playerText": "Shikamoo Mzee Omar! Habari za pwani?",
        "reply": "Marahaba, mwanangu! Pwani ni shwari kabisa. Step inside the Spice Café for fresh biryani whenever the road tires you.",
        "lang": "sw"
      },
      {
        "label": "Tell me about the cedar chest",
        "playerText": "Why did Uncle Samuel leave his cedar chest with you?",
        "reply": "Because glass shatters and banks forget, kijana — but a boatbuilder keeps wood dry through any monsoon. Only the key from Warehouse Seven opens it.",
        "lang": "en"
      },
      {
        "label": "Any hidden gems nearby?",
        "playerText": "Are there quiet sights worth exploring along the coast?",
        "reply": "Walk west past the café to the Coral Lantern Shrine at the cove edge. Fishermen light it every evening for the dhows.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_david:forgive_david": "Mercy is heavier than anger, and twice as strong. Samuel would have nodded.",
      "dec_final:ending_people": "Truth floats at last, bright as morning foam on Pwani reef.",
      "dec_final:ending_shadow": "My chest stays sealed beneath the tide. Guard the peace you traded for it."
    }
  },
  {
    "id": "malik",
    "name": "Malik",
    "roleTag": "Transport · Independent Network",
    "bio": "Pioneering an expanding regional matatu and logistics fleet. Partners with Juma to connect every corner of Mji Mkuu while standing up against corporate monopolies.",
    "greeting": "Karibu Mji Mkuu, Juma! Good to see you back on the avenues. Central Station is packed and our route network is ready to move.",
    "quickPrompts": [
      {
        "label": "Habari ya routes, Malik?",
        "playerText": "How are the matatu routes running this morning?",
        "reply": "Barabara ni safi! We have 35 stages humming from Kenyatta Ave to Eastlands. Corporate tycoons want our licenses, but the commuters stand with us.",
        "lang": "sheng"
      },
      {
        "label": "Tell me about the transport network",
        "playerText": "What is your vision for Mji Mkuu transit?",
        "reply": "An independent grid owned by the people who drive it. Fast express lanes, honest fares, and Nganyas that show the pride of this metropolis.",
        "lang": "en"
      },
      {
        "label": "My father’s business records",
        "playerText": "Did your drivers ever hear about my father’s transport agreement?",
        "reply": "The old highland pact? Yes, brother. Before the towers went up, your father signed with the original drivers’ union. Some people would pay fortunes to keep those papers buried.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_chron_s1:partner_victor": "You sat with Victor Mbele, Juma? Don’t let corporate chrome blind you to who keeps the city moving.",
      "dec_chron_s1:partner_malik_nadia": "Umoja ni nguvu! With Nadia’s strategy and our drivers on the road, nobody can squeeze us off the boulevard."
    }
  },
  {
    "id": "nadia",
    "name": "Nadia",
    "roleTag": "Finance & Commercial Strategy",
    "bio": "Advises Juma on commercial property acquisitions, logistics contracts, and corporate investments while keeping her own visionary ambitions in play.",
    "greeting": "Good to see you, Juma. The commercial markets in Westgate and Upper Hill are volatile. Let’s make sure every contract we sign holds real equity.",
    "quickPrompts": [
      {
        "label": "Market update, Nadia?",
        "playerText": "What does the Westgate commercial landscape look like?",
        "reply": "High yields, high risk. Victor Mbele is acquiring development rights along the expressway, but Kibo Holdings still holds prime retail concessions.",
        "lang": "en"
      },
      {
        "label": "Auditing my father’s records",
        "playerText": "Can you analyze the historical documents my father left behind?",
        "reply": "The structure of the agreement is brilliant: a reciprocal equity clause between highland cooperatives and civic authorities. If valid, you hold legal claims worth millions.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_chron_s1:partner_victor": "Victor’s capital is vast, but read the covenants carefully. He never offers a seat without taking collateral.",
      "dec_chron_s1:partner_malik_nadia": "A prudent, sustainable move. Maintaining operational independence preserves our strategic leverage for Season 2."
    }
  },
  {
    "id": "victor",
    "name": "Victor Mbele",
    "roleTag": "Tycoon · Mbele Developments",
    "bio": "Chairman of Mbele Developments. Controls high-rise towers across Westlands and Upper Hill, seeking to modernize Mji Mkuu into a world-class financial hub.",
    "greeting": "Juma. Welcome to Upper Hill. Look down from here — this metropolis belongs to those who build with steel, not those who look backward.",
    "quickPrompts": [
      {
        "label": "Why Upper Hill, Mheshimiwa?",
        "playerText": "Why build the city’s highest towers up here in Upper Hill?",
        "reply": "CBD is heritage; Upper Hill is power. Every multinational bank and technology exchange wants floor space in our diagrid monoliths.",
        "lang": "en"
      },
      {
        "label": "The Westlands project",
        "playerText": "What are your plans for the Acacia Roundabout sector?",
        "reply": "A mixed-use commercial crown. Office towers, transit sky-bridges, and luxury retail. Those who partner early share the highest dividend.",
        "lang": "en"
      }
    ],
    "decisionReactions": {
      "dec_chron_s1:partner_victor": "Welcome to the apex, Juma. Together we will redraw Mji Mkuu’s skyline from the penthouse down.",
      "dec_chron_s1:partner_malik_nadia": "Disappointing sentimentality. Small shops and dusty stages will never build an empire, my friend."
    }
  },
  {
    "id": "kito",
    "name": "Kito",
    "roleTag": "Old Friend · Confidant",
    "bio": "Grew up with Juma in the highlands before moving to Mji Mkuu. Knows Juma’s roots better than anyone, providing honest feedback and street reality.",
    "greeting": "Juma! Bro! You’re really back! Man, seeing you standing here makes this city feel like home again. How long has it been?",
    "quickPrompts": [
      {
        "label": "Mambo vipi, Kito?",
        "playerText": "How have you been surviving in Kilimani?",
        "reply": "Niko poa sana, bro! Kilimani is quieter than CBD, but the rent never sleeps. I’ve been hustling deliveries and helping local car owners.",
        "lang": "sheng"
      },
      {
        "label": "Do you remember our old village?",
        "playerText": "Does anything here remind you of where we grew up?",
        "reply": "The jacaranda trees when they drop purple blossoms in October. Your dad used to tell us stories under those trees. I’m glad you came back to finish what he started.",
        "lang": "en"
      }
    ],
    "decisionReactions": {}
  },
  {
    "id": "mama_zawadi",
    "name": "Mama Zawadi",
    "roleTag": "Community Elder · Soko Voice",
    "bio": "Elected chairperson of the Soko and Duka Row Vendors Association. Fought eviction threats for decades and keeps Juma grounded in community welfare.",
    "greeting": "Karibu nyumbani, mwanangu. I remember when you were small enough to hide behind your father’s spice crates. Don’t let these tall glass towers steal your soul.",
    "quickPrompts": [
      {
        "label": "Shikamoo, Mama Zawadi",
        "playerText": "Shikamoo, Mama Zawadi. How is Soko Market holding up?",
        "reply": "Marahaba, kijana! Soko is standing strong. The developers send surveyors every month, but we have forty years of community roots in this red soil.",
        "lang": "sw"
      },
      {
        "label": "My father’s legacy",
        "playerText": "What was my father really like when you worked together?",
        "reply": "He believed a city without its ordinary people is just cold concrete. He wrote that into his ledger, and he defended our leases with his own savings.",
        "lang": "en"
      }
    ],
    "decisionReactions": {}
  }
];
