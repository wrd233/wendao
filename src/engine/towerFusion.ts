import { DAO_IDS } from '../data/daoLadder'
import { WORLD_BOSS_MAP, type WorldBossId, type WorldBossBattleMode } from '../data/playerLoopContract'
import { artifactCombatModifiers, combatTier, type CombatModifiers } from './towerInk/artifactCombat'
import { mortalBarrier } from './towerInk/mortalBarrier'
import { JSON_stringify, Math_imul, Math_max, Math_min, Math_round, Number_isFinite } from '../data/natalCraft/builtinRules';
import { K_ascensionCount, K_attack, K_battlePillSlots, K_bestTowerWave, K_blockedBossWave, K_bossBreakStacks, K_carryCharge, K_carryMomentum, K_caveLaserDps, K_charCodeAt, K_conquered, K_creatures, K_critChance, K_critMultiplier, K_domainId, K_effectKey, K_effects, K_enemy, K_equippedBySlot, K_equippedTechniques, K_fingerprint, K_floor, K_formTraits, K_immortalRank, K_includes, K_intentStacks, K_length, K_mechanisms, K_momentum, K_phase, K_player, K_poisonDamageMultiplier, K_realmIndex, K_setup, K_shield, K_spirit, K_stance, K_stars, K_start, K_style, K_sword, K_swordAttackSpeed, K_swordCount, K_swordDamage, K_swordTrueFraction, K_thunder, K_thunderDamageMultiplier, K_towerAuto, K_towerInk, K_ultimateDamageMultiplier, K_unlockedSystems, V_poison, V_sword, V_thunder } from '../data/natalCraft/compactKeys';
import { createInitialState } from './saveEngine'
import { readLifetime } from './natalCraft/lifetime/core'
import { MERIDIAN_NODES } from '../data/meridians'
import { freezeDomainBudget, grandEnemy } from './domainBudget';
import { MORTAL_GRAND_CAP, STAGES_PER_DOMAIN, toGrandStageRef } from '../data/grandTowerContract';
import { ABYSS_START, abyssAffixes } from '../data/abyss';
import { TOWER_BOSS_INTERVAL } from '../data/gacha';
import { PILL_MAP } from '../data/pills';
import { getTowerSegment, specialTowerFloor } from '../data/roguelike';
import { towerKingAt } from '../data/towerBestiary';
import type { DaoCombatMoment } from './daoLadderEngine';
import type { GameState } from '../types/game';
import type { DerivedStats } from '../types/modifiers';
import { seededRandom } from '../utils/random';
import { immortalProtection } from './ascensionEngine';
import { battleCritical, prepareBattleMedicine } from './battleMedicine';
import { damageInSegment, towerWorldLimit } from './combat/runRules';
import { calamityModifiers } from './karmaEngine';
import { computeDerivedStats } from './modifierEngine';
import { bossInsightBonuses } from './sinkEngine';
import { runInkDuel } from './towerInk';
import { readLiveRelics, type LiveRelics } from './towerInk/lifetime';
import { buildStarBattleSquad, readStarGuardians } from './starGuardians/engine';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import type { StarBattleSquad } from './starGuardians/types';
import { buildDaoAttachment, type DaoAttachmentSnapshot } from '../data/daoAttachment';
import type { RecordedInput } from './towerInk/types';
import { resolveGearMechanisms, towerTrainingState, type MechanismRanks } from './towerInk/attunement';
import { isFloor, isTowerPlan, type TowerPlan } from './towerInkState';
import { towerWaveVitality, towerBossWeight, towerPressure } from './towerProgress';

export { readTower, type TowerPlan, type TowerInk } from './towerInkState';
export { availableTargets, suppressionYield } from './towerSuppression';

/** Ephemeral, replayable hand-off within one uninterrupted climb. Never stored. */
export interface InkCarry {
  carryMomentum: number;
  carryCharge: number;
}

export interface InkSetup extends TowerPlan, Partial<InkCarry> {
  artifacts?: CombatModifiers
  barrier?: ReturnType<typeof mortalBarrier>
  budget?: ReturnType<typeof freezeDomainBudget>['budget']
  grandStage?: import('../data/grandTowerContract').GrandStageRef
  oldBossAwe?: boolean
  heartDemonGauge?: number
  eventSeed?: number
  demonIntrusion?: import('./towerInk/demonIntrusion').DemonIntrusionSpec | null
  chainStacks?: number
  /** Absent in classic, offline and existing verified recordings. */
  readonly evolutionTier?: 1 | 2;
  mechanisms?: MechanismRanks;
  living?: LiveRelics;
  floor: number
  /** 攻击为单击，攻速为击/秒，护盾为气血，回复为气血/秒，暴伤为倍率，其余为比例。 */
  player: {
    hp: number
    attack: number
    defense: number
    crit: number
    critDamage: number
    speed: number
    dodge: number
    lifesteal: number
    shield: number
    regen: number
    cdr: number
  }
  enemy: {
    name: string
    hp: number
    attack: number
    defense: number
    boss: boolean
    domain: string
    phase: string
    domainId: number
    creatures?: readonly [string, string, string]
    speed: number
  }
  pills: readonly string[]
  sect: number
  momentum: number
  revive: number
  focus: boolean
  ultimate: number
  warning?: number
  voidSword?: boolean
  toxicity?: number
  natalSpirit?: DerivedStats['natalSpirit']
  swordDao?: DerivedStats['swordDao']
  chief?: DerivedStats['chief']
  steleShield?: number
  gear?: DerivedStats['gear']
  stars?: DerivedStats['stars']
  formTraits?: DerivedStats['combatForm']
  lawRules?: DerivedStats['lawRules']
  tech?: DerivedStats['techCombat']
  wallPierced?: boolean
  openingStrike?: number
  breakBonus?: number
  intentStacks?: number
  wind?: number
  focusReserve?: number
  /** 宽阔大战场（1680×1050 卷轴 + 轻地形 + 元气骑士蓝盾/擦弹手感） */
  wideArena?: boolean
  /** 锁妖塔 2.0 完整 10 大怪物生态、空间外圈传送门与 20~35 秒波次导演 */
  ecologyV2?: boolean
  /** 星道护道小队与诸道映星实战配置 */
  starSquad?: StarBattleSquad
  /** 爬塔前选定的七大道附身快照（1重起生效，与极境主印合一） */
  daoAttach?: DaoAttachmentSnapshot
  /** 金丹起可用的副兵形（C 键无缝切换） */
  altForm?: TowerPlan['form']
  fingerprint: string
}

export interface InkResult extends Partial<InkCarry> {
  intrusionOutcome?: import('./towerInk/demonIntrusion').IntrusionOutcome
  demonBurstTick?: number
  treasureSlain?: boolean
  won: boolean
  ticks: number
  hp: number
  enemyHp: number
  dodges: number
  counters: number
  interrupts: number
  casts: number
  enraged: boolean
  manual: boolean
  reason: 'won' | 'slain' | 'timeout'
  lastMove: string
  lastHit?: string
  breaks?: number
  doubleBreak?: boolean
  lawWitnesses?: string[]
  combatMoments?: DaoCombatMoment[]
  poisonBurst?: boolean
  combo?: boolean
  daoGoldBonus?: number
  tape?: readonly RecordedInput[]
}

// The fourteen terrain clocks from G18 overlay the world's existing resistances,
// milestone sequence and upper-realm gates. They don't rewrite the player's map.
const atlas = [
  [20, '青林', '青岚狼母', '林叶向内合成半圈', ['山狼', '木盾卒', '飞鼠']],
  [35, '火狱', '烬衣侯', '地裂先冒烟', ['焰雀', '炉卫', '吐炭童']],
  [50, '寒潭', '玄冥妖尊', '白棱向心', ['冰獭', '蚌卫', '雪翎']],
  [105, '毒沼', '宿螟', '背点分裂', ['蛭群', '沼甲', '纱蛾']],
  [160, '剑冢', '问碑人', '碑影先抬手', ['断锋', '背匣人', '悬刃']],
  [220, '雷谷', '行雷使', '地眼间起白丝', ['奔电', '引雷柱', '云鸦']],
  [280, '鬼市', '引灯客', '灯下倒光', ['夜游魂', '纸甲', '冥灯']],
  [345, '隙间', '两间君', '两道门影互换', ['隙兽', '界碑', '游针']],
  [430, '沧海', '负海鳌', '泡线先向后退', ['逐浪鲛', '负舟螺', '射潮蚌']],
  [520, '溺城', '溺城主', '舷灯按顺序灭', ['溺影', '锚卒', '投索人']],
  [615, '烈原', '逐日夸父', '旗蔽半轮', ['食日犬', '执旌者', '落羽']],
  [720, '星河', '观台遗影', '星轨离合', ['星驹', '残台', '候箭']],
  [850, '倒年树', '倒年树', '树皮先舒卷', ['春蚕', '秋蜕', '逆种']],
  [1000, '山外峰', '山外人', '山门三笔各有方向', ['追影客', '守门石', '问路人']],
] as const;
export const INK_DOMAINS = atlas.map(([end, name, king, phase, creatures], index) => ({
  id: index + 1, [K_start]: index ? atlas[index - 1][0] + 1 : 1, end, name, king, [K_phase]: phase, [K_creatures]: creatures,
}));

const summitHints: Readonly<Record<number, string>> = {
  875: '慢', 900: '散', 925: '收', 950: '慢散', 975: '散收', 990: '三笔',
};

export function towerRegion(floor: number) {
  const domain = INK_DOMAINS.find(({ end }) => end >= floor) ?? INK_DOMAINS[INK_DOMAINS[K_length] - 1];
  const boss = floor % TOWER_BOSS_INTERVAL === 0;
  const gate = floor === 5 || floor === 10 || floor === domain.end;
  const segment = getTowerSegment(floor);
  const hint = summitHints[floor];
  const enemy = domain.end === floor ? domain.king : hint ? '峰影 · ' + hint :
    boss ? towerKingAt(floor).name : domain.name + '群妖';
  const echo = floor >= 61 && floor < ABYSS_START ? abyssAffixes(ABYSS_START + floor - 61) : undefined;
  const aura = echo ?? segment.abyss;
  const affix = aura ? (echo ? '渊影 · ' : '') + aura.ward.name + ' · ' + aura.threat.name : segment.title;
  return { [K_domainId]: domain.id, domain: domain.name, [K_creatures]: domain[K_creatures], [K_phase]: domain[K_phase], affix, [K_enemy]: enemy, boss, gate };
}

/** Only a preview. A second call on actual entry pays for the identical prepared dose. */
export const inkMedicine = (state: GameState, floor: number) =>
  prepareBattleMedicine(state, seededRandom(Math_imul(state[K_towerInk].bouts + 1, 0x6d2b79f5) ^ floor));

export const openInkFloor = (state: GameState, floor: number) => isFloor(floor) &&
  state[K_unlockedSystems][K_includes]('combat') && floor <= state[K_bestTowerWave] + 1 &&
  floor <= (state.grandTowerScale === 600
    ? !state.ascensionCount ? MORTAL_GRAND_CAP : state.immortalRank >= 5 ? Infinity
      : MORTAL_GRAND_CAP + (state.immortalRank + 1) * STAGES_PER_DOMAIN
    : towerWorldLimit(state[K_ascensionCount] > 0, state[K_immortalRank]));

export const steleProtection = (achieved: number) =>
  Math_min(.15, Math_max(0, towerPressure(achieved)[K_spirit] - 1));

export const inkForms = {
  [K_sword]: 'flying_sword', blade: 'heavy_melee', gu: 'venom_aura', [K_thunder]: 'thunder_cast', star: 'orbit_array',
} as const;

export function fingerprint(value: object) {
  const text = JSON_stringify(value);
  let code = 2166136261;
  for (let i = 0; i < text[K_length]; i++) code = Math_imul(code ^ text[K_charCodeAt](i), 16777619);
  return (code >>> 0).toString(36);
}

/** Original snapshot protocol, including offline journey estimates.
 * Kept byte-stable for legacy recordings and V8-03B's separate offline path. */
function rawInkSetup(state: GameState, plan: TowerPlan, floor: number,
  stats: DerivedStats = computeDerivedStats(state)): InkSetup {
  const grandStage = state.grandTowerScale === 600 ? toGrandStageRef(floor) : undefined
  const grand = grandStage && grandEnemy(grandStage)
  const region = grand ? { ...grand, enemy: grand.name } : towerRegion(floor);
  const { [K_effects]: effects, used } = inkMedicine(state, floor);
  const artifacts = artifactCombatModifiers(state, { stage: floor })
  if (used.length && grandStage) {
    effects.fury *= artifacts.dose
    effects.wind = Math.min(.7, effects.wind * artifacts.dose)
    effects.pierce = Math.min(1, effects.pierce * artifacts.dose)
    effects.revive = Math.min(1, effects.revive * artifacts.dose)
    if (effects.focusReserve) effects.focusReserve *= artifacts.dose
  }
  const { form, [K_stance]: stance, auto } = plan;
  const segment = getTowerSegment(grand ? 1 : floor);
  const affixes = segment.abyss?.threat;
  const calamity = calamityModifiers(state.calamityLevel);
  const insight = bossInsightBonuses(state.bossInsightLevels['tower:' + floor] ?? 0,
    state[K_towerAuto][K_blockedBossWave] === floor ? state[K_bossBreakStacks] : 0);
  const trials = grand ? 1 : region.boss ? (floor <= 15 ? 8 : floor <= 50 ? 9.5 : 11) * towerBossWeight(floor) : 2.9;
  // Six enemies share a wave's health. Let the opening warnings breathe without
  // making late-game groups into sponges or capping a powerful returner's damage.
  const opening = region.boss ? (floor === 5 ? 2.15 : floor === 10 ? 1.30 : 1) :
    1 + 3.2 * Math_max(0, Math_min(1, (20 - floor) / 16));
  const enemyHp = grand?.hp ?? Math_round(towerWaveVitality(floor, segment, specialTowerFloor(floor)) *
    opening * trials * calamity.enemyHp * (affixes?.vitality ?? 1));
  const speed = stats[K_swordAttackSpeed];
  const match = stats.combatForm.id === inkForms[form];
  const kind = form === 'gu' ? V_poison : form === V_sword || form === 'blade' ? V_sword : 'true';
  const count = stats[K_swordCount];
  const base = stats[K_swordDamage] * count ** (kind === V_sword ? .87 : form === V_thunder ? .72 : .65);
  const output = form === 'gu' ? base * stats[K_poisonDamageMultiplier] :
    form === V_thunder ? base * stats[K_thunderDamageMultiplier] :
    form === 'star' ? Math_max(base * .86, stats[K_caveLaserDps] * .38) : base;
  const hunter = region.boss ? 1 + (stats[K_style]?.affixHunter ?? 0) + (stats.gear?.spiritHunter ?? 0) : 1;
  const raw = hunter * output * (match ? 1.08 : 1);
  const ward = (1 - (stats[K_style]?.affixPierce ?? 0)) * (1 - effects.pierce) *
    (region.boss ? insight.resistance : 1) *
    (kind === V_sword ? (form === 'blade' && stats[K_style]?.heavySword ? 0 : stats.talentCombat.redCrit ? .7 : 1) : 1);
  const truePart = kind === V_sword ? stats[K_swordTrueFraction] : 0;
  const hit = (breakRate: number) => damageInSegment(segment, raw, enemyHp, kind, 1 - ward * (1 - breakRate));
  const pierced = hit(stats.lawRules?.towerWardBreak ?? 0);
  const attack = truePart * raw + (1 - truePart) * pierced +
    (form === 'star' ? 0 : stats[K_caveLaserDps] * .3 / speed);
  const hp = Math_round((150 + state[K_realmIndex] * 33) * immortalProtection(state) * stats.playerHealthMultiplier);
  // A lit inscription protects its bearer, not just the growth timers. A
  // temporary frontier does not count; use the achieved hereditary milestone.
  const steleShield = Math_round(hp * steleProtection(stats.tower.achieved));
  const rage = (stats[K_style]?.rageRate ?? 1) * (stats.gear?.rageRate ?? 1);
  const critical = battleCritical(stats[K_critChance], stats[K_critMultiplier], effects.fury);
  const setup = {
    ...(state.reincarnationArtifacts || state.worldBoss || state.daoMastery || Object.keys(state.daoTiers).length ? { artifacts } : {}),
    ...(grandStage && { grandStage, wideArena: true, ecologyV2: true, heartDemonGauge: state.heartDemonGauge ?? 0,
      eventSeed: Math_imul(grandStage.stage, 0x6d2b79f5) >>> 0 }),
    form, [K_stance]: stance, auto, [K_floor]: floor,
    [K_player]: {
      hp, [K_attack]: attack, defense: stats.playerDamageReduction, crit: critical.crit,
      critDamage: critical.critDamage, speed, dodge: effects.wind * .4,
      lifesteal: Math_min(.5, (stats.gear?.siphon ?? 0) + (stats[K_stars]?.leech ?? 0) + (stats[K_style]?.leech ? .013 : 0)),
      [K_shield]: steleShield + hp * ((stats.singularities?.toxinShield ?? 0) + .15 * artifacts.meridian), regen: 0, cdr: Math_min(.6, 1 - 1 / rage),
    },
    [K_enemy]: grand ?? {
      name: region[K_enemy], hp: enemyHp, defense: 0, boss: region.boss,
      [K_attack]: (region.boss ? 35 * (floor <= 10 ? 1.28 : 1) : 13) * (1 + Math.log1p(floor - 1) * .26) * calamity.enemyAttack * (affixes?.danger ?? 1),
      speed: affixes?.speed ?? 1, domain: region.domain, [K_domainId]: region[K_domainId], [K_creatures]: region[K_creatures], [K_phase]: region[K_phase],
    },
    pills: used.map((id) => PILL_MAP[id].name),
    sect: Math_min(1, stats.sectFormationDps / attack), [K_momentum]: 0, revive: effects.revive,
    focus: effects.focus, focusReserve: effects.focusReserve ?? 0, ultimate: stats[K_ultimateDamageMultiplier],
    wind: (stats[K_style]?.affixWind ?? 0) + effects.wind * .45, openingStrike: stats[K_style]?.openingStrike ?? 1,
    breakBonus: region.boss ? insight.insightBreakBonus : 0, [K_intentStacks]: region.boss ? insight[K_intentStacks] : 0,
    gear: stats.gear, [K_stars]: stats[K_stars], [K_formTraits]: stats.combatForm, lawRules: stats.lawRules, tech: stats.techCombat,
    steleShield, warning: region.boss ? insight.warning : 0, toxicity: state.pillToxicity,
    voidSword: stats.activeTriggers.some(({ [K_effectKey]: effectKey }) => effectKey === 'crit_void_sword'),
    natalSpirit: stats.natalSpirit, swordDao: stats.swordDao, chief: stats.chief,
    wallPierced: pierced > hit(0),
  };
  return { ...setup, [K_fingerprint]: fingerprint({ [K_setup]: setup, equipment: state[K_equippedBySlot], arts: state[K_equippedTechniques] }) };
}

// saveEngine itself reaches towerFusion via towerPassage. Defer until the import
// cycle has closed. Only use this private template for read-only derived values.
let referenceState: GameState | undefined
export function prepareCombatReference(): void {
  referenceState ??= { ...createInitialState(1), logs: [] }
}

// Price optional investment against a fresh, compulsory-only loadout at the
// same realm, minor stage and main edge. Never look up a player's save.
function coreLoadout(state: GameState, setup: InkSetup, level: number, stars: number) {
  prepareCombatReference()
  const weapon = 'relic_wooden_sword'
  const s: GameState = {
    ...referenceState!, grandTowerScale: 600, realmIndex: state.realmIndex,
    realmSubStage: state.realmSubStage, domainSegment: state.domainSegment,
    minorSubStage: state.minorSubStage, bestTowerWave: state.bestTowerWave,
    towerPeakWave: state.towerPeakWave, immortalRank: state.immortalRank,
    unlockedMeridians: MERIDIAN_NODES.filter(n => state.unlockedMeridians.includes(n.id)).map(n => n.id),
    meridianFlowFocus: 'sword', goldenCoreGrade: state.realmIndex >= 4 ? 8 : 0,
    ownedRelics: [weapon], equippedRelics: [weapon], starterReplicaIds: [],
    equippedBySlot: { weapon, artifact: null, armor: null, ornament: null, natal: null },
    relicStars: { [weapon]: stars }, relicLifetime: undefined,
    equippedTechniques: ['tech_qingyun_sword'], unlockedTechniques: ['tech_qingyun_sword'],
  }
  const bag = s.relicLifetime = readLifetime(s)
  bag.items.find(o => o.id === bag.slots.weapon)!.enhance = level
  const stats = computeDerivedStats(s)
  const plan = { form: setup.form, stance: setup.stance, auto: true }
  const base = { ...rawInkSetup(s, plan, setup.floor, stats), evolutionTier: setup.evolutionTier }
  if (setup.mechanisms) {
    base.mechanisms = resolveGearMechanisms(s)
    base.living = readLiveRelics(s)
  }
  return { s, setup: base, stats }
}

function finishSetup(state: GameState, stats: DerivedStats, setup: InkSetup, worldBoss=false): InkSetup {
  if (!setup.grandStage) {
    const mult = setup.artifacts?.oldDamage ?? 1
    if (mult === 1) return setup
    const player = { ...setup.player, attack: setup.player.attack * mult }
    const starSquad = setup.starSquad && { ...setup.starSquad,
      members: setup.starSquad.members.map(g => ({ ...g, attack: g.attack * mult })) }
    const boosted = { ...setup, player, starSquad }
    return { ...boosted, fingerprint: fingerprint(boosted) }
  }
  const frozen = freezeDomainBudget(state, stats, setup, coreLoadout, worldBoss)
  const barrier = mortalBarrier(state, setup.floor)
  return { ...frozen, barrier, fingerprint: fingerprint({ frozen, barrier }) }
}

export function makeInkSetup(state: GameState, plan: TowerPlan, floor: number,
  stats: DerivedStats = computeDerivedStats(state)): InkSetup {
  return finishSetup(state, stats, rawInkSetup(state, plan, floor, stats))
}

/** The live climb uses the same equipment snapshot as the tower preparation paper.
 * Slot attunement only feeds derived stats: it cannot alter a piece or its inscription. */
export function makeHordeSetup(state: GameState, plan: TowerPlan, floor: number,
  stats?: DerivedStats, carry?: InkCarry, worldBoss = false, eventSeed?: number): InkSetup {
  const trained = towerTrainingState(state);
  const resolvedStats = trained === state && stats ? stats : computeDerivedStats(trained);
  const { [K_fingerprint]: legacy, ...snapshot } = rawInkSetup(trained, plan, floor, resolvedStats);
  if (eventSeed !== undefined) snapshot.eventSeed = eventSeed
  if (worldBoss) snapshot.artifacts = artifactCombatModifiers(state, { worldBoss: true })
  const attuned = state.daoMastery ? { ...state, daoTiers: Object.fromEntries(
    DAO_IDS.map(id => [id, combatTier(state, id)])) } : state
  const daoAttach = buildDaoAttachment(attuned, resolvedStats, plan.attachedDao);
  const opening = (floor - 1) % TOWER_BOSS_INTERVAL === 0;
  const living=readLiveRelics(state);
  const sg = readStarGuardians(state);
  const hasStarFeatures = sg.activeSquad.length > 0 || !!sg.merchantGuestId || sg.activeReflections.length > 0;
  const starSquad = hasStarFeatures
    ? buildStarBattleSquad(state, { hp: snapshot.player.hp, attack: snapshot.player.attack }, stats)
    : undefined;
  // buildStarBattleSquad 已乘入 star_myriad_seal 的全属性加成；此处剥离已计倍率，仅补乘星道破限承载系数防双乘。
  const sealScale = 1 + readArtifactAggregateBonuses(state).guardianStatBonus;
  const guardian = (snapshot.artifacts?.guardian ?? 1) / sealScale;
  if (starSquad && guardian > 1) for (const member of starSquad.members) {
    member.attack *= guardian
    member.maxHp *= guardian
    member.maxShield *= guardian
  }
  const lone = starSquad?.loneStar;
  const aura = starSquad?.aura;
  const boostedPlayer = (lone && lone.emptySlots > 0) || (aura && (aura.hpBonus > 0 || aura.damageBonus > 0 || aura.critDamageBonus > 0))
    ? {
      ...snapshot.player,
      hp: Math_round(snapshot.player.hp * (1 + (aura?.hpBonus ?? 0))),
      attack: snapshot.player.attack * (1 + (aura?.damageBonus ?? 0)) * (lone?.damageMult ?? 1),
      speed: snapshot.player.speed * (lone?.speedMult ?? 1),
      critDamage: battleCritical(snapshot.player.crit, snapshot.player.critDamage, 0, aura?.critDamageBonus).critDamage,
    }
    : snapshot.player;
  const altForm: TowerPlan['form'] | undefined = state.realmIndex >= 4
    ? (plan.form === 'blade' ? 'sword' : 'blade')
    : undefined;
  const ecologyV2 = Boolean(plan.ecology || starSquad);
  const tunedEnemy = !snapshot.grandStage && ecologyV2 && !snapshot.enemy.boss
    ? { ...snapshot.enemy, hp: Math_round(snapshot.enemy.hp * 1.25) }
    : snapshot.enemy;
  const setup = {
    ...snapshot,
    ...(plan.ecology ? { ecology: true } : {}),
    enemy: tunedEnemy,
    player: boostedPlayer,
    wideArena: true,
    ...(ecologyV2 ? { ecologyV2: true } : {}),
    ...(starSquad ? { starSquad } : {}),
    ...(daoAttach ? { daoAttach } : {}),
    ...(altForm ? { altForm } : {}),
    evolutionTier: state.realmIndex >= 2 ? 2 as const : 1 as const,
    [K_mechanisms]: resolveGearMechanisms(state),
    ...(living && {living}),
    ...(!opening && carry && Number_isFinite(carry[K_carryMomentum]) && Number_isFinite(carry[K_carryCharge]) ? {
      [K_carryMomentum]: Math_min(100, Math_max(0, carry[K_carryMomentum])),
      [K_carryCharge]: Math_min(100, Math_max(0, carry[K_carryCharge])),
    } : {}),
  };
  return finishSetup(trained, resolvedStats, { ...setup, [K_fingerprint]: fingerprint({ version: 3, legacy, [K_setup]: setup }) }, worldBoss);
}

export function autoHordeSetup(state: GameState, plan: TowerPlan, floor: number, stats?: DerivedStats) {
  return makeHordeSetup({ ...state, [K_battlePillSlots]: [null, null], [K_bossBreakStacks]: 0 }, { ...plan, auto: true }, floor, stats);
}

export function autoSetup(state: GameState, plan: TowerPlan, floor: number, stats?: DerivedStats) {
  // An entrusted shaped duel must use the exact live geometry + roster, never an old classic proof.
  if (readLiveRelics(state)) return autoHordeSetup(state,plan,floor,stats);
  return makeInkSetup({ ...state, [K_battlePillSlots]: [null, null], [K_bossBreakStacks]: 0 }, { ...plan, auto: true }, floor, stats);
}

export function canSprint(state: GameState, plan: TowerPlan, floor: number): boolean {
  if (!isTowerPlan(plan) || !openInkFloor(state, floor) || !state[K_towerInk][K_conquered][K_includes](floor)) return false;
  const current = autoHordeSetup(state, plan, floor);
  // Stored records are not authority: even an unchanged loadout must defeat the current enemy again.
  return runInkDuel(current).won;
}

export interface WorldBossSetup extends InkSetup {
  bossId: WorldBossId
  mode: WorldBossBattleMode
  barBaseHp: number
  trueKillHp: number
}

export function makeWorldBossSetup(state: GameState, bossId: WorldBossId, mode: WorldBossBattleMode): WorldBossSetup {
  const spec = WORLD_BOSS_MAP[bossId]
  const stage = mode === 'daily_raid' ? spec.raidUnlockStage : spec.killUnlockStage
  const setup = makeHordeSetup({ ...state, grandTowerScale: 600, heartDemonGauge: 0 },
    state.towerInk, stage, undefined, undefined, true)
  const king = grandEnemy(toGrandStageRef(spec.killUnlockStage))
  const raid = grandEnemy(toGrandStageRef(spec.raidUnlockStage))
  const snapshot = {
    ...setup, bossId, mode, oldBossAwe: false, barrier: undefined,
    enemy: { ...setup.enemy, boss: true, name: spec.name, phase: spec.mechanicName },
    barBaseHp: raid.hp * spec.barHpBaseScale,
    trueKillHp: king.hp * spec.trueKillHpScale,
  }
  return { ...snapshot, fingerprint: fingerprint(snapshot) }
}
