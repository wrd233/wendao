import { ARENA_MASTERS } from '../data/arena';
import { ODDITY_SLOT_INDEX } from '../data/bazaar';
import { CAVE_BUILDING_MAP, MAX_BUILDING_LEVEL, POCKET_CORE_BUILDING } from '../data/buildings';
import { SYNTHESIS_RECIPES } from '../data/curios';
import { DAO_IDS, DAO_LADDER } from '../data/daoLadder';
import { HEAVEN_EXCHANGE_COST, MAX_ITEM_STARS, TREASURE_POOL } from '../data/gacha';
import { HERBS, HERB_MAP } from '../data/herbs';
import { LAWS } from '../data/laws';
import { claimableIdle } from './idleChestEngine';
import { previewChapterReward } from './chapterRewards';
import { buySinkLevels } from './sinkEngine';
import { sageEchoesView } from './storyJournalEngine';
import { availableAcupoints } from './attentionEngine';
import { PILL_MAP } from '../data/pills';
import { REALMS } from '../data/realms';
import { REFINING_TIERS } from '../data/refining';
import { RELIC_MAP, TECHNIQUES } from '../data/relicsAndTechniques';
import { SCHOOL_LIST } from '../data/schools';
import { SPIRIT_VEINS } from '../data/sect';
import type { GuardianId } from '../data/starGuardians';
import { TALENT_NODES } from '../data/talents';
import type { GameState, SystemId } from '../types/game';
import { alchemyPrivileges, canSuppress, hasIngredients, isKnownRecipe } from './alchemyEngine';
import { arenaMasterUnlocked, battlePower } from './arenaRules';
import { canStartAscension } from './ascensionEngine';
import { buyBazaarSlot } from './bazaarEngine';
import { caveRules, caveUpgradeCost, evaluateCaveGrid } from './caveGrid';
import { canForgeFragmentRelic, cloneCapacity } from './cloneEngine';
import { socketStarCore } from './constellationEngine';
import { alchemyDisclosure, caveDisclosure, marketDisclosure } from './craftDisclosure';
import { meridianDisclosure, starDisclosure, swordDisclosure } from './cultivationDisclosure';
import { codexMilestones } from './curioEngine';
import { daoTierStatus } from './daoLadderEngine';
import { equipmentDisclosure, isResourceSinkUnlocked } from './equipmentDisclosure';
import { agedHerbYield, canPlantHerb, herbSeedPrice } from './farmEngine';
import { exchangeHeavenShards, treasureDrawUnitCost } from './gachaEngine';
import { gatheringView } from './gatheringEngine';
import { equipRelicSlot } from './gearSetEngine';
import { ghostView } from './ghostMarketEngine';
import { canLearnLaw, nextWeavableLaw } from './lawEngine';
import { availableActs, type MeridianPage } from './meridianDao/archive';
import { overclockMeridian } from './meridianEngine';
import { computeDerivedStats } from './modifierEngine';
import { canSetNatalWeapon, deduceTechniqueMastery, namedReforgePricing24, reforgeCost, upgradeNatalWeapon } from './natalCraft/growth/legacyRules';
import { enhanceCapFor, trainingPrice24 } from './natalCraft/growth/training';
import { ambiguous23, body23, readLifetime } from './natalCraft/lifetime/core';
import { daoVisibleInScroll, sideVisibleInScroll } from './nextAction';
import { inspectPocketSeal, preserveFormationCost } from './pocketCosmosEngine';
import { canReincarnate, canReturnToMortalRealm } from './prestigeEngine';
import { canLearnTechnique, temperBody } from './progressionEngine';
import { alchemyExperimentsUnlocked, alchemyFireUnlocked, caveWondersUnlocked, curioSynthesisUnlocked, gearReforgeUnlocked } from './progressionUnlocks';
import { fixedRewardReady, sideQuestView, storyChaptersView } from './questEngine';
import { pathGates } from './questProgressFacts';
import { canBeginRefining, swordThunderExamOffer } from './refiningEngine';
import { schoolAdmission, schoolDuelStatus, schoolTrialProgress } from './schoolEngine';
import { availableVein, canManifestAtVein, foundSect, infuseDisciple, recruitmentCost, totalDiscipleLimit } from './sectEngine';
import { promoteGuardianRank, readStarGuardians, starPoolUnlocked } from './starGuardians/engine';
import { canEnterSwordTomb } from './swordDaoEngine';
import { talentUnlockStatus } from './talentEngine';
import { activePracticeTrial } from './trialEngine';

export type UxView = SystemId | 'hub' | 'quests' | 'dao';
export interface UxSignal {
  hasRedDot: boolean;
  count: number;
  priority: number;
  reason: string;
  targetView: UxView;
  targetSheet?: string;
  subBadges: Record<string, { dot: boolean; count: number; hint?: string }>;
}
export type UxSignals = Record<UxView, UxSignal>;
export interface UxContext {
  /** Pass the display time for live markets. Replays default to the save timestamp. */
  now?: number;
  /** Independent browser journal. Never consult storage from the engine. */
  meridianBook?: Pick<MeridianPage, 'proofs' | 'choices'>;
}

const views = ['hub','meridian','combat','gear','forge','refining','annals','cave','alchemy','market',
  'codex','talents','laws','school','clones','sect','arena','prestige','quests','dao'] as const;
function empty(targetView: UxView): UxSignal {
  return { targetView, hasRedDot: false, count: 0, priority: 0, reason: '', subBadges: {} };
}

// Read the actual recipe table without running synthesis (it copies inventories
// and reconciles the entire codex). A blueprint's first copy must be kept.
function availableCores(s: GameState) {
  if (!curioSynthesisUnlocked(s)) return 0;
  return SYNTHESIS_RECIPES.filter(({realm,output,materials}) => output[0] === 'core' &&
    realm <= s.realmIndex && !s.ownedStarCores.includes(output[1]) &&
    materials.every(([kind,id,n]) => {
      switch (kind) {
        case 'herb': return (s.herbs[id] ?? 0) >= n;
        case 'blueprint': return (s.bazaar.blueprints[id] ?? 0) > n;
        case 'tokens': return s.immortalSeekTokens >= id;
        case 'stones': return s.spiritStones >= id;
        case 'star-shards': return s.starCoreShards >= id;
        case 'fragments': return s.clones.fragments >= id;
        case 'spirit': return s.spirit >= id;
      }
    })).length;
}

// Cache only derived values. The grid evaluation ignores crop timers, which
// are checked separately on every call. Never cache the returned badge objects.
type Cave = ReturnType<typeof evaluateCaveGrid>;
const caveMemo = new WeakMap<GameState['caveLeylines'], { signature: string; value: Cave }>();
function readCave(s: GameState) {
  const rules = caveRules(s);
  const signature = JSON.stringify([rules, s.caveGrid.map(row => row.map(c =>
    [c.row, c.col, c.buildingId, c.level, c.pocketCoreId]))]);
  const prior = caveMemo.get(s.caveLeylines);
  if (prior?.signature === signature) return prior;
  const result = { signature, value: evaluateCaveGrid(s.caveGrid, rules) };
  caveMemo.set(s.caveLeylines, result);
  return result;
}

const talentMemo = new WeakMap<GameState['talentRanks'], { signature: string; count: number }>();
function availableTalents(s: GameState) {
  if (!s.talentPoints) return 0;
  const signature = JSON.stringify([s.realmIndex, s.talentPoints, s.talentRanks, s.unlockedTalents,
    s.starCoreSockets, s.daoTiers, s.awakenedSingularities]);
  const cached = talentMemo.get(s.talentRanks);
  if (cached?.signature === signature) return cached.count;
  const count = TALENT_NODES.filter(t => talentUnlockStatus(s,t) === 'available').length;
  talentMemo.set(s.talentRanks, { signature, count });
  return count;
}

// Keep just the expensive combat comparison per inventory. Track the fields
// actually read by the combat engine (including conditional set bonuses). Scalar
// counters such as idle seconds need not invalidate it. Compare nested values
// too, since fixture builders may edit a slot or a rank in place.
type Stats = ReturnType<typeof computeDerivedStats>;
interface CombatMemo {
  keys: Set<keyof GameState>;
  signature: string;
  cave: Cave;
  current: Stats;
  upgrades?: string[];
}
const combatMemo = new WeakMap<GameState['ownedRelics'],CombatMemo>();
function combatRead(s: GameState, cave: Cave, compare: boolean) {
  const prior = combatMemo.get(s.ownedRelics);
  const signature = (keys: Set<keyof GameState>) => JSON.stringify(Array.from(keys,k => s[k]));
  if (prior?.cave === cave && (!compare || prior.upgrades) && prior.signature === signature(prior.keys)) return prior;
  const keys = new Set<keyof GameState>(['ownedRelics','equippedRelics','equippedBySlot','relicLifetime']);
  const track = (state: GameState) => new Proxy(state, {
    get(target,k: keyof GameState) { keys.add(k); return target[k]; },
  });
  const source = track(s);
  const current = computeDerivedStats(source,cave);
  const upgrades = compare ? s.ownedRelics.filter(id => {
    if (s.equippedRelics.includes(id) || !RELIC_MAP[id]) return false;
    const patch = equipRelicSlot(source,RELIC_MAP[id].slot,id);
    return patch && battlePower(computeDerivedStats(track({ ...s,...patch }),cave)) > battlePower(current);
  }) : undefined;
  // Placement and rules are fully represented by the cached cave above.
  keys.delete('caveGrid');
  const result = { cave, current, upgrades, keys, signature: signature(keys) };
  combatMemo.set(s.ownedRelics,result);
  return result;
}

// A convenience inside a scene is not automatically an invitation to visit it.
const exterior: Partial<Record<UxView, string[]>> = {
  meridian: ['acupoints'],
  gear: ['equip', 'star', 'technique'],
  cave: ['harvest', 'plant', 'plans', 'leyline', 'seal'],
  market: ['pick', 'exchange', 'oddity'],
  clones: ['letters', 'fragments'],
  sect: ['manifest', 'defense', 'rescue', 'found'],
  alchemy: ['suppress', 'trial', 'clues'],
  talents: ['gift', 'promote'],
  refining: ['roll'],
  school: ['rewards'],
};

export function questBadges(s: GameState, chapters = storyChaptersView(s)) {
  const sage = sageEchoesView(s).filter(e => e.unlocked && !e.completed).length;
  const side = sideQuestView(s).filter(q => q.ready && sideVisibleInScroll(s, q)).length;
  const dao = DAO_IDS.filter(id => daoVisibleInScroll(s,id) && daoTierStatus(s,id).ready).length;
  const choices = chapters.filter(c => c.ready && !c.resolved &&
    (previewChapterReward(s,c.id,'resolve').ok || previewChapterReward(s,c.id,'mercy').ok)).length;
  const main = Number(!!fixedRewardReady(s)) + choices;
  return { main, sage, side, dao, total: main + sage + side + dao };
}

export function caveOpportunities(s: GameState, cave: Cave) {
  const visible = caveDisclosure(s);
  const cells = s.caveGrid.flat();
  const placed = new Set(cells.map(cell => cell.buildingId));
  const plots = cells.filter(cell => cell.buildingId === 'herb_plot');
  const harvest = plots.filter(({farm}) => farm?.herbId && (farm.keptSec !== undefined
    ? !!agedHerbYield(farm) : farm.progressSec >= HERB_MAP[farm.herbId].growthSec));
  const plant = HERBS.some(h => canPlantHerb(h,s) && herbSeedPrice(h,s) <= s.spiritStones)
    ? plots.filter(cell => !cell.farm?.herbId) : [];
  const plans = caveWondersUnlocked(s) ? Object.keys(s.bazaar.blueprints)
    .filter(id => s.bazaar.blueprints[id] > 0 && CAVE_BUILDING_MAP[id]?.blueprint && !placed.has(id)) : [];
  const milestone = buySinkLevels(s,'leyline',true)?.leylineLevel;
  const leyline = !!milestone && milestone % 5 === 0;
  const seal = visible.pocket && !inspectPocketSeal(s,cave).reason &&
    (!plots.some(p => p.farm?.keptSec !== undefined) || preserveFormationCost(s) <= s.spiritStones);
  return { harvest, plant, plans, leyline, seal };
}

/** Counts are actionable opportunities, not a currency balance. Mirrored badges
 * (e.g. coffer and chest) can point at the same action without counting it twice. */
export function computeUxSignals(s: GameState, { now = s.lastSavedAt, meridianBook }: UxContext = {}): UxSignals {
  const result = {} as UxSignals;
  for (const key of views) result[key] = empty(key);
  const has = (key: SystemId) => s.unlockedSystems.includes(key) && REALMS[s.realmIndex].unlocksSystems.includes(key);
  function add(view: UxView, key: string, value: number | boolean, hint: string, priority = 30,
    sheet?: string, target: UxView = view, mirror = false) {
    const n = Number(value);
    const row = result[view];
    row.subBadges[key] = n > 0 ? { dot: true, count: n, hint } : { dot: false, count: 0 };
    if (!(n > 0) || exterior[view] && !exterior[view].includes(key)) return;
    row.hasRedDot = true;
    if (!mirror) row.count += n;
    if (row.priority >= priority) return;
    row.priority = priority;
    row.reason = hint;
    row.targetView = target;
    if (sheet) row.targetSheet = sheet;
    else delete row.targetSheet;
  }

  const cave = readCave(s).value;
  let combat: CombatMemo | undefined;
  const stats = () => (combat ??= combatRead(s,cave,false)).current;
  const pass = pathGates(s, canStartAscension, cave.totalQiPerSec, cave);
  const { main, side, sage, dao, total } = questBadges(s, storyChaptersView(s, cave));
  add('quests','main',main,'主线可领赏',95);
  add('quests','side',side,'支线可领赏',65);
  add('quests','sage',sage,'先贤星影可拆阅',65);
  add('quests','dao',dao,'大道可升阶',75);
  add('hub','quests',total,result.quests.reason,result.quests.priority,undefined,'quests');
  if (has('meridian') && !pass.requiresAscension) add('hub','breakthrough',pass.ready,'破境条件已齐',90);
  const chests = Object.values(s.longevityChests).reduce<number>((n,v) => n + (v ?? 0),0);
  add('hub','longevity',chests,'长生宝匣待开',70);
  const picks = Number(!!s.pendingCuratedPick);
  add('hub','pick',picks,'天机择宝待选',80);
  const idle = claimableIdle(s);
  add('hub','idle',idle,'聚宝匣可收取',70);
  add('hub','coffer',chests + picks + idle,'挂机宝箱可收取',60,undefined,'hub',true);
  const busy = !!(s.tribulation || s.tribulationResult || s.refiningTrial || s.refiningResult || s.ascensionTrial || s.ascensionResult);
  if (has('meridian')) {
    const visible = meridianDisclosure(s);
    const nodes = availableAcupoints(s);
    add('meridian','acupoints',nodes.length,'灵气够冲穴',55,'meridian:map');
    if (visible.temper) add('meridian','temper',!!temperBody(s,1),'可用溢出灵气淬体');
    if (visible.extraordinary) add('meridian','overclock',!!overclockMeridian(s),'可强化经脉',40,'meridian:overclock');
    add('meridian','trials',(meridianBook?.proofs.length ?? 0) < 6,'绝境六试可挑战',10);
    // Six Trials award proofs immediately. A newly opened journal choice is the unclaimed follow-up.
    if (meridianBook) add('meridian','journal',availableActs(meridianBook).filter(i => !meridianBook.choices[i]).length,'手记新卷待选',65);
  }
  for (const id of DAO_IDS) {
    if (!daoVisibleInScroll(s,id)) continue;
    const tier = daoTierStatus(s,id);
    if (!has(tier.system) || !tier.next) continue;
    const label = DAO_LADDER[id].name + '可升阶';
    add('dao',id,tier.ready,label,75);
    if (tier.ready) add(tier.system,'dao',true,label,75,undefined,'dao');
    if (tier.canExam) add('dao',id + ':exam',true,DAO_LADDER[id].name + '可考核',50);
  }
  if (has('combat')) add('combat','imprint',s.bestTowerWave > s.imprintedSweepWave,'新纪录可拓印',55,'combat:prepare');
  if (has('gear')) {
    const halls = equipmentDisclosure(s);
    const book = s.relicLifetime ?? readLifetime(s);
    let enhance = 0, star = 0, wash = 0, lightning = 0;
    for (const o of book.items) {
      if (!body23(o) || o.form !== o.species || busy || s.pendingDestinyChoices.length || s.pendingRelicRoll?.relicId === o.species) continue;
      const level = o.enhance ?? 0, cap = enhanceCapFor(o,s);
      if (level < cap && trainingPrice24('enhance', level + 1).stones <= s.spiritStones) {
        enhance++;
        if (book.contract === o.id) add('gear','natal',true,'本命兵可强化',55,'gear:relic:' + o.species,'gear',true);
      }
      if (level >= cap && o.stars < MAX_ITEM_STARS && halls.showStarBreakthrough) {
        const cost = trainingPrice24('star',o.stars + 1);
        if (s.spiritStones >= cost.stones && s.relicEssence >= cost.essence) star++;
      }
      if (!halls.showInscribeHall) continue;
      if (!s.pendingRelicRoll && gearReforgeUnlocked(s,o.species)) {
        const cost = reforgeCost(o.species,ambiguous23(s,o.species) ? namedReforgePricing24(s,o,book.contract) : s);
        if (s.spirit >= cost.spirit && s.spiritStones >= cost.stones) wash++;
      }
      if (has('refining') && REFINING_TIERS.some(t => canBeginRefining(s,o.species,t,'stones',o.id) ||
        canBeginRefining(s,o.species,t,'karma',o.id))) lightning++;
    }
    add('gear','enhance',enhance,'兵器可强化',35);
    if (halls.showStarBreakthrough && isResourceSinkUnlocked(s,'relicEssence')) {
      add('gear','star',star,'强化已满，可升星',60);
      add('forge','star',star,'器魄够升星',60,undefined,'gear');
    }
    if (halls.showAnnalsHall) {
      add('annals','contract',s.equippedRelics.some(id => canSetNatalWeapon(s,id)),'兵器可立本命契');
      if (s.natalWeaponId) add('annals','forge',!!upgradeNatalWeapon(s,s.natalWeaponId),'本命兵可祭炼',45);
    }
    if (halls.showInscribeHall) {
      add('refining','roll',!!s.pendingRelicRoll,'洗练结果待取舍',85);
      add('refining','wash',wash,'可洗练副词条',40,'refining:affixes');
      if (has('refining')) add('refining','lightning',lightning,'可引雷刻铭文',55,'refining:payment');
      else if (!busy && swordDisclosure(s).inscriptions) {
        const offer = swordThunderExamOffer(s);
        add('refining','exam',!!offer && s.spirit >= offer.minSpirit && s.spiritStones >= offer.stones,'剑道可提前承雷',60,undefined,'dao');
      }
    }
    if (halls.showTechniques) {
      add('gear','technique',TECHNIQUES.filter(t => canLearnTechnique(s,t)).length,'功法可参悟');
      add('gear','deduce',s.unlockedTechniques.filter(id => deduceTechniqueMastery(s,id,'spirit') ||
        deduceTechniqueMastery(s,id,'deduction')).length,'功法可推演');
    }
    if (swordDisclosure(s).scrolls) add('gear','tomb',canEnterSwordTomb(s),'剑冢可挑战',50,'gear:sword-tomb');
    const better = s.ownedRelics.some(id => !s.equippedRelics.includes(id))
      ? (combat = combatRead(s,cave,true)).upgrades! : [];
    add('gear','equip',better.length,'有更强的装备',60,'gear:relic:' + better[0]);
  }
  if (has('cave')) {
    const visible = caveDisclosure(s,{ generating: cave.relations.some(r => r.kind === 'generate') });
    const { plant, harvest, plans, leyline, seal } = caveOpportunities(s,cave);
    add('cave','harvest',harvest.length,'灵草已成熟',70);
    add('cave','plant',plant.length,'空田可播种',50);
    add('cave','plans',plans.length,'有未建造的图纸',40,'cave:wonders');
    add('cave','leyline',leyline,'地脉可温养至节点',55,'cave:leyline');
    const upgrades = s.caveGrid.flat().filter(({buildingId:id,level = 1}) => {
      if (!id || id === POCKET_CORE_BUILDING || level >= MAX_BUILDING_LEVEL) return false;
      const cost = caveUpgradeCost(s,id,level);
      return s.qi >= cost.qi && s.spiritStones >= cost.stones;
    });
    add('cave','upgrade',upgrades.length,'建筑可升级');
    if (visible.defense) add('cave','defense',true,'护山大阵可挑战',10,'cave:defense');
    if (visible.pocket) add('cave','seal',seal,
      '洞天可封装',60,'cave:pocket');
  }
  if (has('alchemy')) {
    const { batch, selectedRecipeId } = s.alchemy, recipe = PILL_MAP[selectedRecipeId];
    const visible = alchemyDisclosure(s), perks = alchemyPrivileges(s);
    add('alchemy','brew',!batch && isKnownRecipe(recipe,s.learnedRecipes) && hasIngredients(recipe,s.herbs,perks.saveHerb,
      alchemyFireUnlocked(s) ? s.spiritFire ?? undefined : undefined,perks.deepMaterials),'选中丹方可开炉',45);
    if (visible.experiments && alchemyExperimentsUnlocked(s)) add('alchemy','clues',s.daoClues.filter(c => c.dao === 'alchemy_sage' &&
      c.source !== 'alchemy' && !c.verified && (!c.recipeId || !s.learnedRecipes.includes(c.recipeId))).length,'有新古方线索',55,'alchemy:clues');
    if (visible.advanced && alchemyFireUnlocked(s) && !activePracticeTrial(s)?.rules.forbidPills) {
      const stock = Object.entries(s.pills).reduce((sum,[id,n]) => sum + (PILL_MAP[id]?.battleOnly ? n : 0),0);
      const emptySlots = s.battlePillSlots.filter(v => !v).length;
      add('alchemy','battle',Math.min(emptySlots,stock),'战备丹可装入空槽',45,'alchemy:battle:' + s.battlePillSlots.indexOf(null));
    }
    if (batch) add('alchemy',batch.mutationTrial ? 'trial' : 'suppress',canSuppress(batch,s.spirit,stats().suppressionHeatRelief),
      batch.mutationTrial ? '丹劫已到，可压炉' : '金窗已开，可压炉',100);
  }
  if (has('market')) {
    const visible = marketDisclosure(s);
    if (visible.seeking && isResourceSinkUnlocked(s,'immortalSeekTokens')) {
      add('market','draw',s.immortalSeekTokens >= treasureDrawUnitCost(s,'token') || s.spiritStones >= treasureDrawUnitCost(s,'stones'),
        '万宝阁可寻宝',35,'market:seeking');
      add('market','exchange',s.gacha.heavenShards >= HEAVEN_EXCHANGE_COST && TREASURE_POOL.some(item =>
        item.rarity === 'mythic' && exchangeHeavenShards(s,item.kind,item.itemId)),'天机碎片可兑换',50,'market:exchange');
    }
    add('market','refresh',s.bazaar.freeRerolls,'可免费刷新货摊');
    add('market','pick',picks,'天机择宝待选',80,undefined,'hub');
    if (s.bazaar.oddity) {
      const oddity = s.bazaar.oddity;
      const buy = !!buyBazaarSlot(s,ODDITY_SLOT_INDEX,now,() => 0.5);
      const sheet = 'market:slot:' + ODDITY_SLOT_INDEX;
      add('market','oddity',buy,'黑市奇货可买',65,sheet);
      if (!oddity.slot.locked && oddity.expiresAt < Number.MAX_SAFE_INTEGER)
        add('hub','timed',buy && oddity.expiresAt > now,'限时奇货可买',68,sheet,'market');
    }
    if (visible.appraisal) add('market','appraisal',true,'可参加掌眼鉴宝',10,'market:appraisal');
    if (visible.night) {
      const lots = ghostView(s,now).lots.filter(l => !l.closed);
      add('market','inspect',lots.filter(l => !l.inspected).length,'夜市有货可免费查验',25,'market:night');
      add('market','buy',lots.filter(l => l.inspected && !l.auction && l.price <= s.spiritStones).length,'夜市可成交',50,'market:night');
    }
    if (visible.gathering) add('market','gathering',gatheringView(s,now).merchants
      .filter(m => m.offers.some(o => !o.disabled)).length,'雅集可换物',45,'market:gathering');
  }
  if (has('codex')) add('codex','milestones',codexMilestones(s).filter(m => m.reached && !m.claimed).length,'图鉴里程碑可领赏',65,'codex:milestones');
  if (has('talents')) {
    add('talents','points',availableTalents(s),'星印可点亮',50);
    if (starDisclosure(s).extensions) {
      add('talents','cores',s.ownedStarCores.filter(id => !s.starCoreSockets.includes(id) &&
        s.starCoreSockets.some((v,i) => !v && socketStarCore(s,i,id))).length,'星核可嵌入',50,'talents:cores');
      if (has('codex')) add('talents','synthesis',availableCores(s),'星核可合成',45,undefined,'codex');
    }
    if (starPoolUnlocked(s,'standard')) {
      const sg = readStarGuardians(s);
      add('talents','gift',!sg.starterGiftClaimed,'星灵初礼可领',65);
      add('talents','summon',s.immortalSeekTokens > 0,'星灵可召唤');
      add('talents','promote',Object.keys(sg.owned).filter(id => promoteGuardianRank(s,id as GuardianId)).length,'星灵可升阶',60);
    }
  }
  if (has('laws') && isResourceSinkUnlocked(s,'daoEssence')) {
    add('laws','learn',LAWS.filter(l => canLearnLaw(s,l)).length,'道韵足够领悟法则',50);
    const law = nextWeavableLaw(s);
    add('laws','equip',!!law && s.learnedLaws.includes(law.id),'法则可织入',55,'laws:seal:' + law?.id);
  }
  if (has('clones')) {
    const letters = s.clones.notices.length + Number(!!s.clones.urgentNotice);
    add('clones','idle',s.clones.slots.slice(0,cloneCapacity(s)).filter(c => c.job === 'idle').length,'分身可派遣',45);
    add('clones','letters',letters,'游历来信待处理',75,'clones:letters');
    add('clones','fragments',canForgeFragmentRelic(s),'碎片可合成古宝');
    add('hub','letters',letters,'分身来信待处理',75,'clones:letters','clones');
    if (s.clones.urgentNotice || s.rescueEvent?.source === 'clones') add('hub','encounter',true,'分身急信待处理',100,'clones:letters','clones',!!letters);
  }
  if (has('school')) {
    if (s.activeSchoolId) {
      add('school','rewards',schoolTrialProgress(s,cave).filter(t => t.claimable).length,'师门秘试可领赏',70);
      add('school','duel',schoolDuelStatus(s).unlocked,'师门可考校',50);
    } else add('school','join',SCHOOL_LIST.filter(([id]) => schoolAdmission(s,id,cave,stats().attributes).eligible).length,'可拜师入门',40);
  }
  if (has('sect')) {
    if (!s.sect.name) add('sect','found',!!foundSect(s,'山门'),'可开宗立派',60);
    else {
      add('sect','recruit',s.sect.disciples.length < totalDiscipleLimit(s) && s.spiritStones >= recruitmentCost(s),'可招弟子',35,'sect:disciples');
      add('sect','infuse',s.sect.disciples.filter(d => infuseDisciple(s,d.id)).length,'弟子可灌顶',45,'sect:disciples');
      add('sect','veins',!s.sect.expedition && s.sect.disciples.some(d => d.job === 'guard') ?
        SPIRIT_VEINS.filter(v => availableVein(s,v.id)).length : 0,'灵脉可出征',50);
      if (s.sect.expedition) add('sect','manifest',canManifestAtVein(s,stats()),'可法相降临',90,'sect:expedition');
      add('sect','defense',!!s.sectInvasion,'宗门遇袭',95,'sect:defense');
      if (s.rescueEvent?.source === 'sect') {
        add('sect','rescue',true,'弟子求援',100,'sect:expedition');
        add('hub','rescue',true,'弟子求援',100,'sect:expedition','sect');
      }
    }
  }
  if (has('arena')) add('arena','challenge',ARENA_MASTERS.filter(m => arenaMasterUnlocked(s,m.id) &&
    !s.lifeDefeatedMasters.includes(m.id)).length,'本世还有对手可挑战',25);
  if (has('prestige')) {
    add('prestige','rebirth',canReincarnate(s),'可选择兵解试炼',35,'prestige:preview');
    add('prestige','return',canReturnToMortalRealm(s),'可重入凡尘',35);
    if (pass.requiresAscension) {
      add('prestige','ascend',pass.ready,'可发起九霄仙劫',90,'prestige:ascension:start');
      add('hub','ascend',pass.ready,'飞升条件已齐',90,'prestige:ascension:start','prestige');
    }
  }
  return result;
}
