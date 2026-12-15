import { getHousingById } from '../../game/economy/HousingCatalog';
import { getMissionHintForContext } from '../knowledge/MissionKnowledge';
import { getDirectionHint } from '../knowledge/WorldKnowledge';
import { checkNpcTopicAccess } from '../npc/NPCKnowledge';
import { assessNPCRelationship } from '../npc/NPCRelationship';
import type {
  AFIConfig,
  AFIEmotion,
  AFILanguage,
  AFINarrativeEvent,
  AFIProviderRequest,
  AFIProviderResult,
} from '../types/AFITypes';

const localCache = new Map<string, { text: string; emotion: AFIEmotion; event?: AFINarrativeEvent }>();

export function clearLocalResponseCache(): void {
  localCache.clear();
}

function pickByLanguage(
  lang: AFILanguage,
  lines: { en: string; sw?: string; sheng?: string }
): string {
  if (lang === 'sw' && lines.sw) return lines.sw;
  if (lang === 'sheng' && lines.sheng) return lines.sheng;
  return lines.en;
}

function buildTopicResponse(req: AFIProviderRequest): string | null {
  const { profile, topic, language, context } = req;
  const rented = getHousingById(context.rentedHomeId);

  if (topic === 'housing') {
    if (rented) {
      return pickByLanguage(language, {
        en: `Settling into ${rented.name} in ${rented.neighborhood} is a strong first step, Juma. Having your own key changes how you plan every move in Mji Mkuu.`,
        sw: `Kupata ${rented.name} pale ${rented.neighborhood} ni hatua kubwa, Juma. Kuwa na kwako kunakupa utulivu wa kujenga maisha.`,
        sheng: `Kushika ${rented.name} hapo ${rented.neighborhood} ni move safi sana, Juma. Sasa uko settled!`,
      });
    }
    return pickByLanguage(language, {
      en: 'Check the Housing Board before crossing town — Kariokor Bedsitter (KSh 1,200) and Kilimani Studio (KSh 2,100) fit your arrival budget without overextending.',
      sw: 'Angalia Bodi ya Nyumba kwanza — chumba cha Kariokor (KSh 1,200) na Studio ya Kilimani (KSh 2,100) vinalingana na bajeti yako ya mwanzo.',
      sheng: 'Checki Housing Board kwanza — Bedsitter ya KSh 1,200 na Studio ya KSh 2,100 ziko ndani ya budget yako ya KSh 2,500.',
    });
  }

  if (topic === 'father_records') {
    if (profile.npcId === 'malik') {
      return pickByLanguage(language, {
        en: 'Your late father never walked out on the drivers’ co-op the way the rumors said. Those old highland route receipts still carry weight — talk to Nadia in Westgate next.',
        sw: 'Marehemu baba yako hakuwahi kuwasaliti madereva kama uvumi ulivyosema. Risiti za zamani bado zina uzito — ongea na Nadia kule Westgate.',
        sheng: 'Mzae wako hakuachilia co-op vile watu walisema. Hizo receipts za zamani ziko na uzito — enda Westgate uongee na Nadia.',
      });
    }
    if (profile.npcId === 'nadia') {
      return pickByLanguage(language, {
        en: 'Your father wrote a reciprocal equity clause tying highland transport cooperatives to municipal leases. Once verified cleanly, corporate towers cannot sweep it aside.',
        sw: 'Baba yako aliweka kifungu imara cha usawa kati ya vyama vya usafiri na ardhi ya jiji. Tukithibitisha nakala zake, hakuna mwekezaji atakayeipuuza.',
        sheng: 'Agreement ya baba yako iko na clause kali sana kuhusu rights za co-op — ikithibitishwa kisheria, mambo inabadilika.',
      });
    }
    if (profile.npcId === 'mama_zawadi') {
      return pickByLanguage(language, {
        en: 'I stood beside your father when he defended our market leases years ago, mwanangu. He kept every ledger neatly because he refused to let ordinary families be erased.',
        sw: 'Nilisimama na baba yako alipokuwa akitetea vibali vya soko letu, mwanangu. Aliandika kila kumbukumbu kwa umakini kwa ajili ya watu wa kawaida.',
        sheng: 'Nilikuwa na baba yako Soko Market akitetea mabanda yetu — hakuwa mtu wa kuuza watu wake.',
      });
    }
    if (profile.npcId === 'kito') {
      return pickByLanguage(language, {
        en: 'I still remember your dad talking under the jacarandas about building something honest back in the city. Glad you came back to pick up that thread, bro.',
        sw: 'Bado nakumbuka baba yako akizungumza chini ya miti ya jakaranda kuhusu kujenga biashara ya heshima mjini.',
        sheng: 'Nakumbuka mzae wako akitupigia stori chini ya majacaranda. Poa sana umerudi kumalizia kazi yake, bro.',
      });
    }
  }

  if (topic === 'food_dining') {
    return profile.npcId === 'amina'
      ? pickByLanguage(language, {
          en: 'Karibu sana! Fresh spiced pilau, Pwani beef biryani, and sizzling nyama choma are right off the charcoal grill.',
          sw: 'Karibu mezani, mwanangu! Pilau ya nyama, biryani ya Pwani, na nyama choma moto zipo tayari.',
          sheng: 'Karibu sana! Pilau moto, biryani, na nyama choma ziko ready saa hii.',
        })
      : pickByLanguage(language, {
          en: 'Amina’s Kitchen on Central Avenue has the hottest grill in town, and Central Station Café keeps fresh chai tangawizi ready.',
          sw: 'Mgahawa wa Amina kwenye Central Avenue una chakula kitamu zaidi, na Station Café ina chai nzuri ya tangawizi.',
          sheng: 'Enda kwa Amina hapo Central Ave upate pilau na nyama choma, ama Station Café kwa chai moto.',
        });
  }

  if (topic === 'clothing_shop') {
    return profile.npcId === 'brian'
      ? pickByLanguage(language, {
          en: 'I’ve got tailored Kilimani kitenge shirts, fresh hoodies, and sharp boardroom blazers ready — open my shop tab anytime!',
          sw: 'Nina mashati mazuri ya kitenge, hoodies, na makoti safi dukani — fungua duka langu wakati wowote!',
          sheng: 'Niko na ma-kitenge kali, hoodies, na ma-blazer fiti hapa dukani — fungua shop uchecki!',
        })
      : pickByLanguage(language, {
          en: 'Stop by Brian’s Duka on the west side of Central Avenue if you want sharp local outfits.',
          sw: 'Pitia Duka la Brian upande wa magharibi wa Central Avenue kwa mavazi mazuri.',
          sheng: 'Ingia kwa Brian hapo Central Ave ukinunua drip mpya.',
        });
  }

  if (topic === 'matatu_transit') {
    if (profile.npcId === 'malik') {
      return pickByLanguage(language, {
        en: 'Our drivers run routes across all ten districts out of Central Grand Station. Big developers want those corridors, which is why sticking together matters.',
        sw: 'Madereva wetu wanaunganisha wilaya zote kumi kutokea Central Grand Station. Umoja wetu ndio nguvu yetu.',
        sheng: 'Ma-route zetu zinashika districts zote kumi kutoka Central Station — umoja wa madereva ndio nguvu.',
      });
    }
    return pickByLanguage(language, {
      en: 'Central Grand Station links both Metro-Rail trains and Matatu/Nganya stages — ideal for crossing Mji Mkuu without walking ten blocks.',
      sw: 'Central Grand Station inaunganisha treni za jiji na vituo vya Matatu kwenda kila wilaya.',
      sheng: 'Central Grand Station iko na train na ma-Nganya za kwenda kila kona ya mji.',
    });
  }

  if (topic === 'weather_time') {
    if (context.weather === 'rain') {
      return pickByLanguage(language, {
        en: `This ${context.timePeriod.toLowerCase()} highland rain cools the avenues down fast — step under a café awning or catch a Matatu.`,
        sw: 'Mvua hii inapooza jiji haraka — pumzika kwenye mkahawa au panda Matatu.',
        sheng: 'Hii mvua inashuka fiti sana — ingia café ama ushike Nganya usinyeshewe.',
      });
    }
    return pickByLanguage(language, {
      en: `Clear ${context.timePeriod.toLowerCase()} skies over ${context.districtName} right now (${context.timeFormatted}). Good visibility across the avenues.`,
      sw: `Hali ya hewa ni safi hapa ${context.districtName} saa ${context.timeFormatted}.`,
      sheng: `Mtaa iko clear kabisa hapa ${context.districtName} saa ${context.timeFormatted} — poa sana kwa kutembea.`,
    });
  }

  if (topic === 'westlands_deal') {
    if (profile.npcId === 'victor') {
      return pickByLanguage(language, {
        en: 'Westlands is transitioning from fragmented plots into a modern financial corridor. Capital rewards partners who move decisively.',
        sw: 'Westlands inabadilika kuwa kitovu cha kisasa cha kifedha. Wenye maono huchukua hatua mapema.',
        sheng: 'Westlands inageuka kuwa corridor ya towers kubwa — wale wanamove haraka ndio wanapata share.',
      });
    }
    if (profile.npcId === 'nadia') {
      return pickByLanguage(language, {
        en: 'Watch the covenants carefully around Westgate and Westlands — glossy towers often hide forced buyout clauses underneath.',
        sw: 'Kagua mikataba kwa makini karibu na Westgate na Westlands — mara nyingi majengo mapya huficha masharti magumu.',
        sheng: 'Kuwa makini na hizo deals za Westlands — soma fine print kabla usign kitu yoyote.',
      });
    }
  }

  return null;
}

export function generateLocalDialogueResponse(
  request: AFIProviderRequest,
  config: AFIConfig
): AFIProviderResult {
  const { profile, context, memory, message, intent, topic, language } = request;

  // 1. Check character-specific knowledge gates & anti-spoiler boundaries first
  const access = checkNpcTopicAccess(profile, topic, message, context);
  if (!access.allowed && access.deflectionLine) {
    return {
      responseText: pickByLanguage(language, access.deflectionLine),
      language,
      emotion: 'guarded',
      providerUsed: 'afi-local',
      fromCache: false,
    };
  }

  const rel = assessNPCRelationship(profile, context);

  // 2. Direct quick-prompt exact match on the character profile
  const cleanMsg = message.trim().toLowerCase();
  const matchedPrompt = profile.quickPrompts.find(
    (q) =>
      q.playerText.toLowerCase() === cleanMsg ||
      q.label.toLowerCase() === cleanMsg
  );
  if (matchedPrompt) {
    return {
      responseText: matchedPrompt.reply,
      language: matchedPrompt.lang,
      emotion: rel.effectiveTone,
      providerUsed: 'afi-local',
      fromCache: false,
    };
  }

  // 3. Check bounded LRU cache for repeated pure queries without memory mutations
  const cacheKey = `${profile.npcId}|${intent}|${topic}|${language}|${context.missionId || 'free'}|${context.objectiveId || 'none'}|${context.rentedHomeId || 'nohome'}|${rel.tierLabel}|${memory?.interactionCount || 0}|${cleanMsg}`;
  if (config.responseCacheSize > 0) {
    const hit = localCache.get(cacheKey);
    if (hit) {
      return {
        responseText: hit.text,
        language,
        emotion: hit.emotion,
        providerUsed: 'afi-local',
        nextDialogueEvent: hit.event,
        fromCache: true,
      };
    }
  }

  let responseText = '';
  let emotion: AFIEmotion = rel.effectiveTone;
  let nextDialogueEvent: AFINarrativeEvent | undefined;

  if (intent === 'farewell') {
    responseText = pickByLanguage(language, {
      en: `Safe travels through ${context.districtName}, Juma. We’ll pick this up next time we cross paths.`,
      sw: `Safari njema hapa ${context.districtName}, Juma. Tutaonana tena baadaye.`,
      sheng: `Safe moves hapa ${context.districtName}, Juma — tutacheki baadaye.`,
    });
    nextDialogueEvent = { type: 'end_conversation', detail: 'Conversation concluded politely.' };
  } else if (intent === 'past_events') {
    if (memory && memory.interactionCount > 0) {
      const lastSummary =
        memory.conversationSummaries[memory.conversationSummaries.length - 1]?.summary;
      const lastQuestion =
        memory.importantQuestions[memory.importantQuestions.length - 1]?.question;
      const discovery =
        memory.missionDiscoveries[memory.missionDiscoveries.length - 1]?.fact;
      const recallBit = lastSummary || discovery || lastQuestion;
      responseText = recallBit
        ? pickByLanguage(language, {
            en: `Yes, I remember clearly — we’ve spoken ${memory.interactionCount} times already, including about "${recallBit}".`,
            sw: `Ndiyo, nakumbuka kabisa — tumeongea mara ${memory.interactionCount}, ikiwemo kuhusu "${recallBit}".`,
            sheng: `Yeah nakumbuka fiti — tushapiga stori mara ${memory.interactionCount}, hadi kuhusu "${recallBit}".`,
          })
        : pickByLanguage(language, {
            en: `Of course I remember you, Juma — we’ve already crossed paths ${memory.interactionCount} times around Mji Mkuu.`,
            sw: `Bila shaka nakukumbuka, Juma — tumekutana mara ${memory.interactionCount} hapa Mji Mkuu.`,
            sheng: `Eh nakukumbuka, Juma — tushapatana mara ${memory.interactionCount} hapa mtaa.`,
          });
      emotion = 'warm';
    } else {
      responseText = pickByLanguage(language, {
        en: `This is actually our first proper conversation here in ${profile.locationLabel}, Juma — let’s make it count.`,
        sw: `Hii ndiyo mara yetu ya kwanza kuzungumza hapa ${profile.locationLabel}, Juma — karibu sana.`,
        sheng: `Hii ndio stori yetu ya kwanza hapa ${profile.locationLabel}, Juma — karibu mtaa.`,
      });
    }
  } else if (intent === 'directions') {
    responseText = getDirectionHint(message, context, language);
    nextDialogueEvent = { type: 'objective_nudge', detail: responseText };
  } else if (intent === 'mission') {
    responseText = getMissionHintForContext(context, language);
    nextDialogueEvent = { type: 'objective_nudge', detail: responseText };
  } else if (intent === 'relationship') {
    if (rel.decisionReaction) {
      responseText = rel.decisionReaction;
    } else if (profile.isAmbient) {
      responseText = pickByLanguage(language, {
        en: `We don’t know each other deeply yet, Juma, though folks around ${profile.locationLabel} respect anyone who works honestly.`,
        sw: `Bado hatujafahamiana sana, Juma, lakini wenyeji wa ${profile.locationLabel} wanaheshimu wanaofanya bidii.`,
        sheng: `Bado hatujajuana sana, Juma, lakini watu wa ${profile.locationLabel} wanapenda mtu mwenye heshima.`,
      });
    } else {
      responseText = pickByLanguage(language, {
        en: `Between us, things stand at ${rel.tierLabel} (${rel.score >= 0 ? '+' : ''}${rel.score}). ${profile.relationships[0]?.stance || 'Mji Mkuu tests every bond cleanly.'}`,
        sw: `Uhusiano wetu sasa uko katika kiwango cha ${rel.tierLabel} (${rel.score >= 0 ? '+' : ''}${rel.score}).`,
        sheng: `Vibe yetu saa hii iko ${rel.tierLabel} (${rel.score >= 0 ? '+' : ''}${rel.score}) — tunaendelea poa.`,
      });
    }
  } else if (intent === 'greeting') {
    if (rel.decisionReaction && (memory?.interactionCount ?? 0) > 0) {
      responseText = `${profile.greeting} ${rel.decisionReaction}`;
    } else if (memory && memory.interactionCount > 0) {
      responseText = pickByLanguage(language, {
        en: `Good seeing you back in ${profile.locationLabel}, Juma (${context.timePeriod.toLowerCase()} shift). How is the city treating you since we last spoke?`,
        sw: `Karibu tena hapa ${profile.locationLabel}, Juma! Mji Mkuu unaendeleaje tangu tulipozungumza mara ya mwisho?`,
        sheng: `Rada Juma! Poa kukuona tena hapa ${profile.locationLabel} — mambo yanaendaje?`,
      });
    } else {
      responseText = profile.greeting;
    }
  } else {
    // Topic-driven or role-driven reply
    const topicReply = buildTopicResponse(request);
    if (topicReply) {
      responseText = topicReply;
    } else if (rel.decisionReaction && (cleanMsg.includes('decision') || cleanMsg.includes('choice'))) {
      responseText = rel.decisionReaction;
    } else {
      const sameLang = profile.quickPrompts.find((q) => q.lang === language);
      responseText =
        sameLang?.reply ||
        profile.quickPrompts[Math.abs(cleanMsg.length) % Math.max(1, profile.quickPrompts.length)]?.reply ||
        profile.greeting;
    }
  }

  if (profile.hasShop && (topic === 'clothing_shop' || topic === 'food_dining')) {
    nextDialogueEvent = {
      type: 'open_shop',
      targetId: profile.hasShop,
      detail: `${profile.name} offers ${profile.hasShop} services.`,
    };
  }

  if (config.responseCacheSize > 0) {
    if (localCache.size >= config.responseCacheSize) {
      const oldest = localCache.keys().next().value;
      if (oldest) localCache.delete(oldest);
    }
    localCache.set(cacheKey, { text: responseText, emotion, event: nextDialogueEvent });
  }

  return {
    responseText,
    language,
    emotion,
    providerUsed: 'afi-local',
    nextDialogueEvent,
    fromCache: false,
  };
}
