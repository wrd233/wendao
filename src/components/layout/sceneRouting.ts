import { ODDITY_SLOT_INDEX } from '../../data/bazaar';
import { HERB_MAP } from '../../data/herbs';
import { MAIN_QUEST, type MainQuestId, type StoryGoal } from '../../data/mainQuest';
import { PILL_MAP } from '../../data/pills';
import { SPIRIT_VEINS, VEIN_MAP } from '../../data/sect';
import { SIDE_QUESTS } from '../../data/sideQuests';
import { SINGULARITIES } from '../../data/singularities';
import { STAR_CORE_MAP } from '../../data/starCores';
import { canSuppress } from '../../engine/alchemyEngine';
import type { AttentionItem } from '../../engine/attentionEngine';
import { marketSlot } from '../../engine/bazaarEngine';
import type { DaoObjective } from '../../engine/singularityEngine';
import { daoClueText } from '../../engine/daoLadderEngine';
import { activeLaws, nextWeavableLaw } from '../../engine/lawEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { alchemyExperimentsUnlocked } from '../../engine/progressionUnlocks';
import { cloneRoute, mainQuestStepRoute, type QuestRoute } from '../../engine/questEngine';
import { availableVein } from '../../engine/sectEngine';
import type { DaoClue, GameState, SingularityId, SystemId } from '../../types/game';

export type SceneSheet = `${SystemId | 'shell'}:${string}`;
export type SideMetric = (typeof SIDE_QUESTS)[number]['metric'];

/** The scene owns its detail surfaces. Quest anchors stay stable across layouts. */
export function sheetForGuide({ system, anchor }: QuestRoute): SceneSheet | null {
  switch (system) {
    case 'meridian':
      if (anchor === 'meridian-overclock') return 'meridian:overclock';
      if (anchor === 'meridian-spirit' || anchor === 'meridian-qi' || anchor === 'meridian-sword' ||
        anchor === 'meridian-temper' || anchor === 'meridian-routes') return null;
      return anchor.startsWith('meridian-') ? 'meridian:map' : null;
    case 'cave':
      if (anchor === 'pocket-seal' || anchor === 'pocket-prepare') return 'cave:pocket';
      if (anchor === 'cave-layout') return 'cave:layout';
      if (anchor === 'cave-expansion') return 'cave:expansion';
      if (anchor === 'cave-wonders') return 'cave:wonders';
      if (anchor.startsWith('pocket-place-')) return `cave:pocket-core:${anchor.slice('pocket-place-'.length)}`;
      if (anchor.startsWith('cave-building-')) return `cave:building:${anchor.slice('cave-building-'.length)}`;
      if (anchor.startsWith('cave-seed-')) return `cave:seed:${anchor.slice('cave-seed-'.length)}`;
      return null;
    case 'combat':
      return anchor === 'tower-insight' ? 'combat:prepare' : null;
    case 'gear':
      if (anchor === 'sword-arts' || anchor === 'sword-spirits' || anchor === 'sword-scrolls' || anchor === 'sword-tomb') {
        return `gear:${anchor}`;
      }
      if (anchor.startsWith('loot-relic-')) return `gear:relic:${anchor.slice('loot-relic-'.length)}`;
      return anchor.startsWith('gear-technique-') ? `gear:technique:${anchor.slice('gear-technique-'.length)}` : null;
    case 'alchemy':
      if (anchor === 'furnace-fierce') return 'alchemy:settings';
      if (anchor === 'furnace-ingredients') return 'alchemy:recipes';
      if (anchor === 'alchemy-experiment') return 'alchemy:experiment';
      if (anchor === 'alchemy-clues') return 'alchemy:clues';
      if (anchor === 'alchemy-fires') return 'alchemy:fires';
      if (anchor === 'alchemy-pills') return 'alchemy:pills';
      if (anchor === 'alchemy-battle-0') return 'alchemy:battle:0';
      return null;
    case 'market':
      if (anchor === 'market-oddity') return `market:slot:${ODDITY_SLOT_INDEX}`;
      return anchor === 'market-reserve' ? 'market:reserve' : null;
    case 'codex':
      if (anchor === 'codex-synergies') return 'codex:synergies';
      if (anchor === 'codex-resonances') return 'codex:resonances';
      return anchor === 'codex-milestones' ? 'codex:milestones' : null;
    case 'talents':
      return anchor === 'talents-cores' ? 'talents:cores' : null;
    case 'clones':
      if (anchor === 'clone-notices' || anchor === 'journey-letter' || anchor === 'clone-rescue') return 'clones:letters';
      return anchor.startsWith('clone-job-') ? `clones:job:${anchor.slice('clone-job-'.length)}` : null;
    case 'sect':
      if (anchor === 'sect-defense') return 'sect:defense';
      if (anchor === 'sect-recruit' || anchor === 'sect-disciples') return 'sect:disciples';
      if (anchor === 'sect-first-job') return 'sect:first-disciple';
      if (anchor === 'sect-tournament') return 'sect:tournament';
      if (anchor === 'sect-legacy') return 'sect:legacy';
      if (anchor.startsWith('sect-disciple-')) return `sect:disciple:${anchor.slice('sect-disciple-'.length)}`;
      if (anchor.startsWith('sect-vein-')) return `sect:vein:${anchor.slice('sect-vein-'.length)}`;
      return anchor === 'sect-manifest' ? 'sect:expedition' : null;
    case 'refining':
      return anchor === 'refine-start' ? 'refining:payment' : null;
    case 'laws':
      return anchor === 'law-essence' ? 'laws:income' :
        anchor.startsWith('law-weave-') ? `laws:seal:${anchor.slice('law-weave-'.length)}` : null;
    case 'prestige':
      if (anchor === 'rebirth-preview') return 'prestige:preview';
      if (anchor === 'ascend-ranks') return 'prestige:ascension:ranks';
      return anchor === 'ascend-start' ? 'prestige:ascension:start' : anchor.startsWith('immortal-talent-')
        ? `prestige:ascension:talent:${anchor.slice('immortal-talent-'.length)}` : null;
    default:
      return null;
  }
}

export function sheetBelongsToScene(sheet: SceneSheet | null, active: SystemId): boolean {
  return !!sheet && (sheet.startsWith('shell:') || sheet.startsWith(`${active}:`));
}

const guide = (system: SystemId, anchor: string, hint: string, stepHint: string): QuestRoute => ({
  system, anchor, hint, stepHint,
});

export function cluePlainText(state: GameState, clue: DaoClue): string {
  const choosingPalace = clue.dao === 'talent_sovereign' && state.carriedProofId === clue.dao && !clue.starCoreId;
  if (choosingPalace) return '前往「问道星盘」选一专精星宫并点亮星印，择宫后即可循光取核';
  if (clue.recipeId && PILL_MAP[clue.recipeId]) {
    const herbs = Object.keys(PILL_MAP[clue.recipeId].ingredients).map((id) => `「${HERB_MAP[id].name}」`).join('与');
    return `在「控火丹房」点【试药】，在【两味试药】依次投入${herbs}再点【投两味灵草】`;
  }
  if (clue.dao === 'cave_world' && clue.anchor) {
    return `在「五方洞府」将已得图纸的「奇观」落在第 ${clue.anchor.row + 1} 行第 ${clue.anchor.col + 1} 列高亮「交汇位」并成阵`;
  }
  if (clue.dao === 'talent_sovereign' && clue.starCoreId) {
    return `前往「问道星盘」点【星孔】，将「${STAR_CORE_MAP[clue.starCoreId].name}」【镶嵌】入虚空星孔`;
  }
  if (clue.dao === 'market_tycoon' && clue.verified) {
    return '已验真！回「万宝仙坊」点开「蒙尘奇匣」，再点【购入】半价成交';
  }
  return daoClueText(clue)?.[2] ?? '';
}

export function daoClueRoute(state: GameState, clue: DaoClue): QuestRoute {
  const plain = cluePlainText(state, clue);
  if (clue.dao === 'alchemy_sage') {
    if (clue.source === 'alchemy') return guide('alchemy', 'furnace-start', '开炉触发并镇住异变丹劫', plain);
    return guide('alchemy', alchemyExperimentsUnlocked(state) ? 'alchemy-experiment' : 'alchemy-clues', '查看残卷并在两味试药印证', plain);
  }
  if (clue.dao === 'talent_sovereign') {
    const choosing = state.carriedProofId === clue.dao && !clue.starCoreId;
    return choosing
      ? guide('talents', 'talents-palace', '先择定一专精星宫', plain)
      : guide('talents', 'talents-cores', '在虚空星孔镶嵌星核', plain);
  }
  if (clue.dao === 'market_tycoon') {
    if (clue.verified) return guide('market', 'market-oddity', '回坊半价购入蒙尘奇匣', plain);
    if (clue.source === 'alchemy') return guide('alchemy', 'furnace-start', '手压上品丹验真', plain);
    if (clue.source === 'clones') return guide('clones', 'clone-job-0', '遣分身游历验真', plain);
    return guide('combat', 'tower-enter', '斩锁妖塔第 10 层以上妖王验真', plain);
  }
  if (clue.dao === 'cave_world') {
    const anchor = clue.anchor ? `cave-cell-${clue.anchor.row}-${clue.anchor.col}` : 'cave-wonders';
    return guide('cave', anchor, '将奇观落在寻龙交汇位', plain);
  }
  if (clue.dao === 'meridian_innate') {
    if (clue.source === 'cave') return guide('cave', 'cave-layout', '运转洞府五行大周天观真纹', plain);
    if (clue.source === 'alchemy') return guide('alchemy', 'furnace-start', '手压上品丹观真纹', plain);
    return guide('combat', 'tower-enter', '击破首领定力观真纹', plain);
  }
  if (clue.dao === 'gear_soul') {
    if (clue.source === 'arena') return guide('arena', 'arena-ladder', '登台论道引出异源器魂', plain);
    if (clue.source === 'refining') return guide('refining', 'refine-start', '承雷成铭引出异源器魂', plain);
    return guide('combat', 'tower-enter', '斩妖王引出异源器魂', plain);
  }
  return guide('clones', 'journey-letter', '遣分身回访并裁定信札', plain);
}

function lawGuide(state: GameState): QuestRoute {
  const pending = activeLaws(state).find(({ id }) => !state.daoEvidence.verifiedLaws?.includes(id));
  if (pending) {
    return guide('laws', `law-weave-${pending.id}`, `印证《${pending.name}》真法`, `织入「${pending.name}」后按抽屉内提示完成实战印证升为「真法态」`);
  }
  const next = nextWeavableLaw(state);
  return next
    ? guide('laws', `law-weave-${next.id}`, '领悟并织入天道法则', `点【${state.learnedLaws.includes(next.id) ? '织入星盘' : '领悟并织入'}】装入中央承载槽`)
    : guide('laws', 'law-essence', '查看道韵来处', '先在「锁妖塔」50 层以上、洞天核或宗门香火积攒「道韵」');
}

export function daoProofRoute(state: GameState, dao: SingularityId, { action, label, jumpSystem }: DaoObjective): QuestRoute {
  const targetSystem = jumpSystem ?? SINGULARITIES[dao].system;
  const openClue = state.daoClues.find((c) => c.dao === dao && !c.purchased && (!c.verified || dao === 'market_tycoon'));
  if (targetSystem === 'combat') {
    return guide('combat', 'tower-enter', '入锁妖塔实战印证', `在「锁妖塔」点【进入锁妖塔】完成「${label}」`);
  }
  if (targetSystem === 'arena') {
    return guide('arena', 'arena-ladder', '登台论道亲胜宿敌', '在【江湖三榜】选可战高手点【登台论道】亲手取胜');
  }
  if (targetSystem === 'refining') {
    return guide('refining', 'refine-start', '引雷台亲手护持承雷成铭', '选定承雷法宝与强度，点【灵石引雷】或【借业障引雷】亲手护持九雷');
  }
  if (targetSystem === 'laws') return lawGuide(state);

  switch (dao) {
    case 'alchemy_sage': {
      const stats = computeDerivedStats(state);
      if (action === 'recipeClue') return guide('alchemy', 'alchemy-clues', '查看残卷线索并试药', '在「残卷线索」看清所需两味灵草，再回【两味试药】投入成丹');
      if (action === 'experiment') {
        return guide('alchemy', alchemyExperimentsUnlocked(state) ? 'alchemy-experiment' : 'alchemy-clues',
          '两味试药悟出古方', '在【两味试药】依次选两味灵草，再点【投两味灵草】');
      }
      if (action === 'fire' && !state.spiritFire) {
        return guide('alchemy', 'alchemy-fires', '引异火入炉再手压高品丹', '在「异火匣」点已得异火【引火入炉】，再回炉手压高品丹');
      }
      if (canSuppress(state.alchemy.batch, state.spirit, stats.suppressionHeatRelief)) {
        return guide('alchemy', 'furnace-suppress', '趁黄金窗口压炉', '炉温已在「黄金窗口」，立刻点【神识压炉】或【亲手镇焰】');
      }
      return guide('alchemy', 'furnace-start', '开炉并在黄金窗口手压', '点【投药开炉】，等炉温进「黄金窗口」时点【神识压炉】/【亲手镇焰】');
    }
    case 'market_tycoon': {
      if (action === 'synergy') return guide('codex', 'codex-synergies', '查看图鉴羁绊缺项', '在「图鉴羁绊」对照未亮条目，凑齐同卷收录即激活');
      if (action === 'synthesis') return guide('codex', 'codex-synthesis', '前往奇珍合炼亲手炼成', '在【奇珍合炼】选可炼配方，点【开炉合炼】');
      if (action === 'display') return guide('codex', 'codex-curios', '在洞天博古架陈列同组奇珍', '点奇珍【移入博古架】，点右上【古董共鸣】核对同组奇珍');
      if (action === 'collection') return guide('codex', 'codex-collection', '查看万象图鉴未录条目', '点底部【未录】查看未收录条目出处并收集');
      if (action === 'appraisal' && openClue) return daoClueRoute(state, openClue);
      const hasOddity = !!marketSlot(state.bazaar, ODDITY_SLOT_INDEX, Date.now(), true);
      return hasOddity
        ? guide('market', 'market-oddity', '锁定并购入黑市奇货', '先点【锁定留宝】锁定此货，再点【购入】成交')
        : guide('market', 'market-bazaar', '锁定并购入仙坊货品', '点商品右上角锁形键【锁定】，再点开该货【购入】');
    }
    case 'gear_soul': {
      if (action === 'tomb') return guide('gear', 'sword-tomb', '入古剑冢挑战六关', '携已绑剑格的本命真身，在「古剑冢」点【挑战】闯过六关');
      if (action === 'scrolls') return guide('gear', 'sword-scrolls', '查看剑意残卷收藏与装配', '闯「古剑冢」拓印「剑意残卷」，再于此点击残卷装配入席');
      if (action === 'paths') return guide('gear', 'sword-arts', '核对剑道修习与双路实证', '打开「剑道修习」核对剑格、残卷与单兵/套装/绝学进度');
      if (action === 'sets') return guide('gear', 'gear-sets', '筛选套装凑齐四件', '切至【套装】筛选，点顶部套装徽章追踪缺件并穿齐真身四件');
      if (action === 'mastery') {
        const main = state.mainTechniqueId ?? state.equippedTechniques[0] ?? state.unlockedTechniques[0];
        return main
          ? guide('gear', `gear-technique-${main}`, '打开主修功法悟道择秘诀', '点【神识悟道】升重，达 3 重后选定「二选一秘诀」')
          : guide('gear', 'gear-techniques', '切到功法页设为主修', '点【功法】点选功法，点【设为主修绝学】并悟道');
      }
      const relicId = state.natalWeaponId ?? state.equippedBySlot.weapon ?? state.ownedRelics[0];
      return relicId
        ? guide('gear', `loot-relic-${relicId}`, '打开本命道兵祭炼或锁魂洗练', '点【立为本命道兵】/【祭炼】升阶，或点【锁魂】再【洗练】追天品')
        : guide('gear', 'gear-inspect', '检视法宝并祭炼', '点选已穿戴法宝查看「本命祭炼」与「副词条洗练」');
    }
    case 'cave_world': {
      if (action === 'wonder') {
        return openClue
          ? daoClueRoute(state, openClue)
          : guide('cave', 'cave-wonders', '选洞府奇观落位交汇处', '点【奇观】选已得图纸，摆在阵盘高亮「寻龙交汇位」并成阵');
      }
      if (action === 'pocket') {
        return guide('cave', 'pocket-seal', '打开洞天核封装或嵌回新阵', '大周天满 10 格点【封装】，或点【选核落位】再点空地嵌入新阵');
      }
      if (action === 'formation') {
        return guide('cave', 'cave-layout', '打开阵法参谋照阵谱摆阵', '在「阵法参谋」点【预览】看落位，按「木→火→土→金→水」相邻摆阵');
      }
      return guide('cave', 'cave-grid', '点击建筑一键升阶', '点阵盘已建建筑，点【一键升阶】提高总有效阶数');
    }
    case 'meridian_innate': {
      if (action === 'temper') return guide('meridian', 'meridian-temper', '灵气满溢后点淬体', '灵气满溢后点丹田旁【淬体】吸入溢灵涨六维');
      if (action === 'overclock') return guide('meridian', 'meridian-overclock', '为经脉灵纹注能', '在「经脉灵纹」点【注能】耗灵气与神识升阶');
      if (action === 'routes') return guide('meridian', 'meridian-routes', '切换大周天行气路线', '点上方【大周天行气路线】切换路线，再去对应场景生效');
      if (action === 'trace' && openClue) return daoClueRoute(state, openClue);
      if (action === 'regular') return guide('meridian', 'meridian-regular', '切十二正经冲穴', '在「经脉周天图」切【十二正经】，点亮可冲穴位');
      if (action === 'extra') return guide('meridian', 'meridian-extraordinary', '切奇经八脉冲任督大周天', '在「经脉周天图」切【奇经八脉】，冲开「任督·大周天」');
      return guide('meridian', 'meridian-map', '打开经脉周天图冲穴', '在「经脉周天图」依次点亮三脉与「百会·小周天」');
    }
    case 'talent_sovereign': {
      if (action === 'core') return guide('talents', 'talents-cores', '在虚空星孔镶嵌星核', '在「虚空星孔」选已启星孔，再点下方星核【镶嵌】');
      if (action === 'constellation') return guide('talents', 'talents-constellations', '点亮并迎入十二星宿', '在【十二星宿】选亲和达标星宿，点【点亮星宿】并【迎入星位】');
      if (action === 'fusion') return guide('talents', 'talents-hybrid', '点亮跨系融合星印', '在【跨系融合】点亮融合星印，再去「锁妖塔」实战触发');
      return guide('talents', 'talents-palace', '在专精星宫投入星印', '在顶部星域栏选一专精星宫，点星印【参悟点亮】投入重数');
    }
    case 'sect_court': {
      if (targetSystem === 'clones') {
        if (action === 'letter') return cloneRoute(state, true);
        const slot = cloneRoute(state).anchor;
        return guide('clones', slot, '派遣分身扫塔或守炉', '选【常驻锁妖塔】或【坐镇丹房】，等一次回报');
      }
      if (!state.sect.name) return guide('sect', 'sect-found', '开山立宗', '输入山门名号后点【开山立宗】');
      if (action === 'tournament') return guide('sect', 'sect-tournament', '报名九州宗门大比', '备齐首席与 3 名空闲弟子，在「九州宗门大比」点【报名八强】');
      if (action === 'stele') return guide('sect', 'sect-legacy', '查看祖庭英灵谱并留碑', '先在「弟子堂」给满阶且习绝学弟子点【飞升留碑】，再于此观碑');
      if (action === 'defense') {
        return state.sectInvasion
          ? guide('sect', 'sect-defense', '亲临守山击退外宗', '选挂帅弟子后点【亲临守山】退敌')
          : guide('sect', 'sect-map', '占脉迎击外宗或救场', '占领灵脉并待顶部出现【守山迎战】或「求援」时亲手取胜');
      }
      if ((action === 'teach') && state.sect.disciples.length > 0) {
        const pick = state.sect.disciples.find(({ id }) => !state.sectTeaching[id]?.art || !state.sectTeaching[id]?.relicId) ?? state.sect.disciples[0];
        return guide('sect', `sect-disciple-${pick.id}`, '为弟子授业赐宝或任首席', '展开【授业】【赐宝】配齐功法法宝，或点【任命亲传护法】');
      }
      if (action === 'disciple' || action === 'teach') {
        return guide('sect', 'sect-recruit', '在弟子堂招徒分派岗位', '点【收为真传】招人，再点弟子卡片分配四职与【醍醐灌顶】');
      }
      const nextVein = SPIRIT_VEINS.find(({ id }) => availableVein(state, id));
      return nextVein
        ? guide('sect', `sect-node-${nextVein.id}`, `点选${VEIN_MAP[nextVein.id].name}夺脉`, `点击地图「${VEIN_MAP[nextVein.id].name}」，选【亲临夺脉】手打或【遣徒出征】`)
        : guide('sect', 'sect-map', '在九州灵脉版图夺脉', '点击地图上待夺灵脉，点【亲临夺脉】率军出战');
    }
  }
}

export function storyGoalRoute(state: GameState, goalId: StoryGoal): QuestRoute {
  if (MAIN_QUEST.some(({ id }) => id === goalId)) {
    const r = mainQuestStepRoute(state, goalId as MainQuestId);
    return r.stepHint ? r : { ...r, stepHint: r.hint };
  }
  switch (goalId as Exclude<StoryGoal, MainQuestId>) {
    case 'chief_appointed': {
      const first = state.sect.disciples[0];
      return first
        ? guide('sect', `sect-disciple-${first.id}`, '任命一位亲传大弟子', '在弟子详情点【任命亲传护法】')
        : guide('sect', 'sect-recruit', '先招弟子再任亲传', '先点【收为真传】，再点开弟子点【任命亲传护法】');
    }
    case 'star_home':
      return guide('talents', 'nascent-first-star', '点亮八枚问道星印', '在「问道星盘」点亮可参悟星印，点【参悟点亮】');
    case 'two_constellations':
    case 'fourth_star':
      return guide('talents', 'talents-constellations', '点亮并激活上古星宿', '在【十二星宿】选亲和达标星宿，点【点亮星宿】并【迎入星位】');
    case 'socket_core':
      return guide('talents', 'talents-cores', '在虚空星孔嵌入一枚星核', '在「虚空星孔」选已启星孔，再点下方星核【镶嵌】');
    case 'meridian_route':
      return state.unlockedMeridians.includes('great_cycle')
        ? guide('meridian', 'meridian-routes', '运转一道大周天行气路线', '点击上方【大周天行气路线】任选一路运转')
        : guide('meridian', 'meridian-extraordinary', '先贯通任督大周天', '在「经脉周天图」切【奇经八脉】冲开「任督·大周天」，再选行气路线');
    case 'two_laws':
    case 'three_laws':
      return lawGuide(state);
    case 'tower_fifty':
      return guide('combat', 'tower-enter', '攻破锁妖塔第 50 层', '在「锁妖塔」点【续战】冲刺第 50 层妖王');
    case 'abyss_rank_one':
    case 'abyss_rank_three':
    case 'abyss_rank_five':
      return guide('prestige', 'ascend-ranks', '查看上界五重仙阶并叩关', '达深渊层数后点【叩仙阶】击败守关仙尊');
    case 'abyss_hundred':
      return guide('combat', 'abyss-enter', '攻破混沌深渊第 100 层', '在「锁妖塔」点【踏入混沌深渊】冲破第 100 层');
    case 'codex_eighty':
      return guide('codex', 'codex-collection', '在万象仙录收录八十条', '点底部【未录】查看未收录条目的出处并收集');
    case 'arena_streak':
      return guide('arena', 'arena-gauntlet', '赢得一轮群英连斩', '切至【论道连斩】后点【启五轮定鼎】连胜五阵');
  }
}

export function sideQuestRoute(state: GameState, metric: SideMetric): QuestRoute {
  switch (metric) {
    case 'fires':
      return guide('alchemy', 'alchemy-fires', '查看异火匣并收服异火', '在「异火匣」看五色异火出处，收服后点【引火入炉】');
    case 'qingming':
      return guide('gear', 'gear-sets', '筛选套装追踪青冥剑君四件', '在【套装】筛选查看「青冥」四件出处并穿齐');
    case 'constellations':
      return guide('talents', 'talents-constellations', '点亮上古十二星宿', '在【十二星宿】选亲和达标星宿，点【点亮星宿】');
    case 'jiuyou':
      return guide('gear', 'gear-sets', '筛选套装追踪九幽万蛊四件', '在【套装】筛选查看「万蛊」四件出处并穿齐');
    case 'curios':
      return guide('codex', 'codex-curios', '在洞天博古架收集与陈列奇珍', '在「洞天博古架」点未藏奇珍查出处，已得奇珍点【移入博古架】');
    case 'disciples':
      return guide('sect', 'sect-recruit', '在弟子堂招纳宗门弟子', '在「宗门弟子」点【收为真传】扩充门人');
    case 'meridians':
      return guide('meridian', 'meridian-map', '在经脉周天图贯通穴位', '在「经脉周天图」点亮可冲穴位，筑基/金丹切【十二正经】【奇经八脉】');
    case 'veins':
      return guide('sect', 'sect-map', '在九州灵脉版图占领灵脉', '点击地图上待夺灵脉，点【亲临夺脉】手打或【遣徒出征】');
    case 'journeys':
      return guide('clones', 'clone-job-0', '派遣分身游历并收信', '点分身派去【游历】，归来后点底部【信札】裁定');
    case 'masters':
      return guide('arena', 'arena-ladder', '在江湖三榜击败天骄高手', '选榜上可战天骄，点【登台论道】取胜留名');
    case 'depth':
      return guide('combat', 'abyss-enter', '踏入混沌深渊冲刺更深层', '点【踏入混沌深渊】挑战第 101 层及以上');
    case 'recipes':
      return guide('alchemy', alchemyExperimentsUnlocked(state) ? 'alchemy-experiment' : 'alchemy-clues',
        '两味试药悟出隐藏古丹方', '在【两味试药】依次选两味灵草，再点【投两味灵草】悟古方');
  }
}

export function attentionShortcutRoute(item: AttentionItem): QuestRoute {
  if (item.system === 'prestige' && item.action === 'ascend') {
    return guide('prestige', 'ascend-start', '选纪元传承，叩仙门', '点【选择纪元传承】选定传承后，点【引九霄仙劫】飞升');
  }
  if (item.system === 'prestige' && item.action === 'destiny') {
    return guide('prestige', 'destiny-choice', '先选本世先天命格', '在「轮回台」三选一挑定【先天命格】与【本世道途】');
  }
  if (item.system === 'sect' && item.action === 'manifest') {
    return guide('sect', 'sect-manifest', '唤法相降临破强敌', '在「出征战况」点【法相降临】一举夺脉');
  }
  if (item.system === 'alchemy' && item.action === 'suppress') {
    return guide('alchemy', 'furnace-suppress', '趁黄金窗口神识压炉', '立刻点【神识压炉】镇焰成上品丹');
  }
  if (item.action === 'letters') {
    return guide('clones', 'journey-letter', '处理待办游历与拍卖信札', '在「游历信札」点开未读信札完成裁定');
  }
  return { system: item.system, anchor: '', hint: item.label, stepHint: item.label };
}
