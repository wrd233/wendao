import {
  RTS_AI_ROOTS, RTS_FAITH_CAP, RTS_FORGE, RTS_MARCH, RTS_MORALE, RTS_NODES, RTS_REFORGE_KINDS,
  RTS_RUSH_LENGTH, RTS_SKILLS, RTS_TOWER, rtsMap, RTS_DOCTRINE_AI, RTS_DOCTRINES, RTS_SECT_SEALS, RTS_SUPPLY_EFFECTS,
  RTS_HOLY_BUILDINGS, RTS_HOLY_COST, RTS_HOLY_DURATION, RTS_HOLY_LIMIT, RTS_AI_INTERVALS, RTS_AI_OPENING,
  RTS_DEFENSE, RTS_TRANSIT, rtsDaoPressure,
  type RtsAi, type RtsMapId, type RtsRivalSectId, type RtsDoctrineId, type RtsHolyKind, type RtsSideBuild, type RtsZoneKind,
  type RtsNodeKind, type RtsOwner, type RtsPoint, type RtsRatio, type RtsReforgeKind, type RtsRoot, type RtsSide,
  type RtsSkill, type RtsTrait,
} from '../data/sectRts';
import { RTS_DRILLS, type RtsDrill } from '../data/sectRtsDrills';
import { RIVAL_BY_ID, RIVAL_STAGE_BY_ID, VEIN_RTS_OPPONENTS, type RtsRivalStageId } from '../data/sectRivals';
import { defaultRtsBuild, doctrineStrength, resolveRtsBuild } from './sectRtsBuild';
import type { RtsAlertEvent } from './sectRtsCamera';

export { daoAuthorities, rtsDaoPressure } from '../data/sectRts';

export const RTS_STEP = 0.02;
export const RTS_DURATION = 210;
const distance = (a: RtsPoint, b: RtsPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const hostileTo = (owner: RtsOwner, side: RtsSide) => owner !== 'neutral' && owner !== side;

export interface RtsNode extends RtsPoint {
  id: string;
  name: string;
  hq: boolean;
  holy: RtsHolyKind | null;
  holyRite: { kind: RtsHolyKind; end: number } | null;
  blightedUntil: number;
  sealGrowthUntil: number;
  shots: number;
  kind: RtsNodeKind;
  owner: RtsOwner;
  level: number;
  troops: number;
  frozenUntil: number;
  disabledUntil: number;
  shieldUntil: number;
  growthUntil: number;
  nextShot: number;
  previousOwner: RtsOwner;
  previousLevel: number;
  lastCaptureTime: number;
  reforge: { kind: RtsReforgeKind; start: number; end: number } | null;
  hits: { at: number; side: RtsSide; from: string }[];
  lastHitAt: number;
  defenseLoad: number;
  lastDefense: number;
  lastUpgradeAt: number;
  lastLaunchAt: number;
  rallyTo: string | null;
  nextRallyAt: number;
  burnUntil: number;
  burnRate: number;
  burnSide: RtsSide | null;
  minorBlightUntil: number;
  towerMarkedUntil: number;
  slowLaunchUntil: number;
  slowLaunchRate: number;
  wardTroops: number;
  sealShieldRefund: number;
}

interface RouteGraph {
  points: Record<string, RtsPoint>;
  neighbors: Record<string, { to: string; length: number }[]>;
}

interface MarchRoute {
  path: readonly RtsPoint[];
  length: number;
  portal: boolean;
  tideIds?: readonly string[];
  transit?: readonly { id: string; distance: number }[];
}

export interface MarchWave extends MarchRoute {
  id: number;
  side: RtsSide;
  from: string;
  to: string;
  troops: number;
  progress: number;
  travel: number;
  surgeUntil: number;
  slowUntil: number;
  slowedBy?: number;
  rallySpeed?: number;
  fromRally?: boolean;
  puppet?: boolean;
  spectral?: boolean;
  demon?: boolean;
}

interface DispatchOrder {
  from: string;
  to: string;
  side: RtsSide;
  remaining: number;
  next: number;
  rally: boolean;
}

interface Commander extends RtsSideBuild {
  modifiers: ReturnType<typeof resolveRtsBuild>;
  sectQi: number;
  sovereignUsed: boolean;
  sovereignUntil: number;
  firstNeutral: boolean;
  guardPillUsed: boolean;
  warBanner: (RtsPoint & { until: number }) | null;
  lootRush: (RtsPoint & { until: number }) | null;
  skillSpeedUntil: number;
  skillSpeedBonus: number;
  portalBoostUntil: number;
  firstEnemyCapture: boolean;
  moralePeakTier: number;
  nextRelicPulseAt: number;
  cooldownScale: number;
  powerScale: number;
  morale: number;
  lastAction: number;
  faith: number;
  readyAt: Record<RtsSkill, number>;
}

export const RTS_SANDBOX_FEATURES = { allowReforge: true, allowRally: true, allowFfa: true };

export interface RtsBattleRules {
  mode: 'conquest' | 'defense' | 'rival' | 'drill';
  builds: { player: RtsSideBuild; enemy: RtsSideBuild; rival?: RtsSideBuild };
  cooldownScale: number;
  startingFaithBonus: number;
  startingHqBonus: number;
  faithIncomeBonus: number;
  duration?: number;
  features: typeof RTS_SANDBOX_FEATURES;
}

export interface RtsBattleTelemetry {
  clearSec: number;
  daoGap: number;
  flankCount: number;
  recaptureCount: number;
  defenseMoraleCount: number;
  maxForges: number;
  enemyMaxForges: number;
  skillsCast: number;
  sectSealCast: number;
  holyBuiltCount: number;
  lamentFaithGained: number;
  earlyCampUpgradesPunished: number;
  enemyDoctrine: RtsDoctrineId;
  playerDoctrine: RtsDoctrineId;
}
type TacticalCounts = Pick<RtsBattleTelemetry, 'flankCount' | 'recaptureCount' | 'defenseMoraleCount' | 'maxForges' |
  'skillsCast' | 'sectSealCast' | 'holyBuiltCount' | 'lamentFaithGained' | 'earlyCampUpgradesPunished'> &
  { greedCaptures: number; rallyTroops: number; reforges: number; blights: number };
const freshCounts = (): TacticalCounts => ({
  flankCount: 0, recaptureCount: 0, defenseMoraleCount: 0, maxForges: 0, skillsCast: 0, sectSealCast: 0,
  holyBuiltCount: 0, lamentFaithGained: 0, earlyCampUpgradesPunished: 0, greedCaptures: 0, rallyTroops: 0, reforges: 0, blights: 0,
});

export interface SectRtsOutcome {
  telemetry: RtsBattleTelemetry;
  won: boolean;
  clearSec: number;
  flankTriggered: boolean;
  recaptureTriggered: boolean;
}

export interface RtsBattle {
  mapId: RtsMapId;
  ai: RtsAi;
  rivalAi?: RtsAi;
  activeSides: readonly RtsSide[];
  routeGraph: RouteGraph;
  groundRoutes: Record<string, Record<string, number>>;
  bonus: number;
  defenseFront?: string;
  features: typeof RTS_SANDBOX_FEATURES;
  decisionInterval: number;
  daoGap: number;
  rushAt: number;
  drill?: RtsDrill;
  counts: Record<RtsSide, TacticalCounts>;
  activeSurges: Record<string, number>;
  alerts: RtsAlertEvent[];
  rivalDecision: number;
  faithIncomeBonus: number;
  duration: number;
  flankTriggered: boolean;
  recaptureTriggered: boolean;
  time: number;
  rushed: boolean;
  result: RtsSide | 'draw' | null;
  nodes: Record<string, RtsNode>;
  orders: DispatchOrder[];
  armies: MarchWave[];
  sides: Record<RtsSide, Commander>;
  effects: (
    | { type: 'shot'; at: number; from: string; side: RtsSide; x: number; y: number }
    | { type: 'inscription'; at: number; node: string; text: string; side: RtsOwner }
    | { type: 'dispatch' | 'skill'; at: number; side: RtsSide }
    | { type: 'rush'; at: number }
  )[];
  losses: { at: number; troops: number; side: RtsOwner }[];
  nextArmy: number;
  nextDecision: number;
}

function commander(build: RtsSideBuild, cooldownScale = 1, powerScale = 1): Commander {
  const modifiers = resolveRtsBuild(build);
  return { ...build, modifiers, cooldownScale, powerScale, morale: 0, lastAction: 0,
    sectQi: modifiers.startingSectQi,
    sovereignUsed: false, sovereignUntil: 0, firstNeutral: true, firstEnemyCapture: true, guardPillUsed: false,
    warBanner: null, lootRush: null, skillSpeedUntil: 0, skillSpeedBonus: 0, portalBoostUntil: 0,
    moralePeakTier: 0, nextRelicPulseAt: 8,
    faith: 30 + modifiers.traitValue('lucky', 'startingFaith', 0) + modifiers.relicFaith,
    readyAt: { minor: 0, major: 0 } };
}

export interface RtsSandboxOptions { player: number; enemy: number; template?: RtsRivalSectId }
export function createSectRts(
  mapId: RtsMapId, root: RtsRoot, ai = rtsMap(mapId).defaultAi, bonus: number = 0, trait: RtsTrait | null = null,
  rules?: RtsBattleRules, sandbox?: RtsSandboxOptions,
): RtsBattle {
  const map = rtsMap(mapId);
  const drill = RTS_DRILLS.find((entry) => entry.mapId === mapId);
  const routeGraph = buildRouteGraph(mapId);
  const defending = rules?.mode === 'defense';
  const free = !rules && !drill;
  const mapStage = RIVAL_STAGE_BY_ID[mapId as RtsRivalStageId];
  const veinOpponent = VEIN_RTS_OPPONENTS[mapId as keyof typeof VEIN_RTS_OPPONENTS];
  const enemyTier = sandbox?.enemy ?? mapStage?.stage.daoTier ?? veinOpponent?.[1] ?? 1;
  const template = sandbox?.template && RIVAL_BY_ID[sandbox.template];
  const profile = template || mapStage?.profile || (veinOpponent && RIVAL_BY_ID[veinOpponent[0]]);
  if (template) ai = RTS_DOCTRINE_AI[template.doctrine];
  const player = commander(rules?.builds.player ?? defaultRtsBuild(drill?.root ?? root, trait,
    drill?.daoTier ?? sandbox?.player ?? 7, !!drill), rules?.cooldownScale);
  const enemyBuild = rules?.builds.enemy ?? {
    ...defaultRtsBuild(RTS_AI_ROOTS[ai], profile?.trait ?? null, enemyTier, true),
    deputy: enemyTier >= 5 ? { name: '祖庭英灵', root: RTS_AI_ROOTS[ai], trait: null, resonant: true } : null,
    sectId: profile?.id, sectName: profile?.name, commanderName: profile?.commander,
  };
  const usesRival = (rules?.features.allowFfa ?? true) && (map.rivalAi ||
    (defending && map.defenseRival && map.defenseTower !== map.defenseRival));
  const rivalAi = usesRival ? (rules?.builds.rival ? RTS_DOCTRINE_AI[rules.builds.rival.doctrine] : map.rivalAi ?? 'flanker') : undefined;
  const rivalBuild = rules?.builds.rival ?? defaultRtsBuild(RTS_AI_ROOTS[rivalAi ?? 'flanker'], null, enemyTier, true);
  const pressure = rtsDaoPressure(player.daoTier, enemyBuild.daoTier);
  const enemy = commander(enemyBuild, 1, pressure.power);
  const rivalPressure = rtsDaoPressure(player.daoTier, rivalBuild.daoTier);
  const rival = commander(rivalBuild, 1, rivalPressure.power);
  enemy.faith += pressure.faith;
  enemy.morale = drill?.enemyMorale ?? pressure.morale;
  rival.faith += rivalPressure.faith;
  rival.morale = rivalPressure.morale;
  player.faith = drill?.faith ?? player.faith + (rules?.startingFaithBonus ?? 0);
  player.morale = drill?.morale ?? player.modifiers.startingMorale;
  player.moralePeakTier = moraleTier(player.morale);
  const sides = { player, enemy, rival };
  const duration = drill ? map.duration : rules?.duration ?? map.duration;
  const decisionInterval = RTS_AI_INTERVALS[Math.max(0, Math.min(6, enemy.daoTier - 1))];
  const battle: RtsBattle = {
    mapId, ai, rivalAi, bonus: Math.min(.12, Math.max(0, bonus)), defenseFront: defending ? map.defenseTower : undefined,
    decisionInterval, daoGap: pressure.daoGap,
    faithIncomeBonus: rules?.faithIncomeBonus ?? 0, duration, rushAt: drill ? Infinity : duration - RTS_RUSH_LENGTH, drill,
    counts: { player: freshCounts(), enemy: freshCounts(), rival: freshCounts() }, activeSurges: {}, alerts: [],
    features: { allowReforge: player.modifiers.authorities.allowReforge, allowRally: player.modifiers.authorities.allowRally,
      allowFfa: free || !!rivalAi },
    activeSides: rivalAi ? ['player', 'enemy', 'rival'] : ['player', 'enemy'],
    flankTriggered: false, recaptureTriggered: false,
    routeGraph, groundRoutes: Object.fromEntries(map.nodes.map(({ id }) => [id, searchGround(routeGraph, id).lengths])),
    time: 0, rushed: false, result: null,
    nodes: Object.fromEntries(map.nodes.map((node) => {
      const front = defending && node.id === map.defenseTower;
      const reinforcement = defending && rivalAi && !map.rivalAi && node.id === map.defenseRival;
      const owner = front ? 'player' : reinforcement ? 'rival' : defending && node.owner === 'player' && node.id !== 'home'
        ? 'neutral' : node.owner ?? 'neutral';
      const troops = defending && (owner === 'enemy' || owner === 'rival') ? node.troops * 1.15 : node.troops;
      const caster = owner === 'neutral' ? null : sides[owner];
      const hq = !!reinforcement || (!!node.hq && owner !== 'neutral');
      const hqExtra = hq ? caster?.modifiers.startingHqExtra ?? 0 : 0;
      return [node.id, {
        ...node, kind: front ? 'tower' : node.kind, hq, owner, level: node.level ?? 1,
        troops: (front ? Math.max(troops, RTS_DEFENSE.garrison) : troops) +
          (node.id === 'home' ? rules?.startingHqBonus ?? 0 : 0) + hqExtra,
        holy: caster?.modifiers.authorities.allowHolyBuild && !front ? node.holy ?? null : null, holyRite: null,
        frozenUntil: 0, disabledUntil: 0, shieldUntil: hq ? caster?.modifiers.startingShieldSec ?? 0 : 0,
        growthUntil: 0, nextShot: 0, shots: 0, blightedUntil: 0, sealGrowthUntil: 0,
        previousOwner: 'neutral', previousLevel: node.level ?? 1, lastCaptureTime: -Infinity, reforge: null, hits: [], lastHitAt: -Infinity,
        defenseLoad: 0, lastDefense: -Infinity, lastUpgradeAt: drill?.upgrading?.includes(node.id) ? 0 : -Infinity,
        lastLaunchAt: -Infinity, rallyTo: null, nextRallyAt: 0,
        burnUntil: 0, burnRate: 0, burnSide: null, minorBlightUntil: 0, towerMarkedUntil: 0,
        slowLaunchUntil: 0, slowLaunchRate: 1, wardTroops: 0, sealShieldRefund: 0,
      }];
    })),
    armies: [], orders: [], effects: [], losses: [], nextArmy: 1,
    nextDecision: drill ? Infinity : RTS_AI_OPENING.interval, rivalDecision: rivalAi ? RTS_AI_OPENING.interval : Infinity, sides,
  };
  for (const wave of drill?.waves ?? []) {
    const from = battle.nodes[wave.from];
    const to = battle.nodes[wave.to];
    battle.armies.push({ ...wave, id: battle.nextArmy++, path: [from, to], length: distance(from, to),
      portal: false, progress: 0, surgeUntil: 0, slowUntil: 0 });
  }
  updateForgeRecords(battle);
  return battle;
}

export function sectRtsOutcome(battle: RtsBattle): SectRtsOutcome | null {
  if (!battle.result) return null;
  const { flankCount, recaptureCount, defenseMoraleCount, maxForges, skillsCast, sectSealCast, holyBuiltCount,
    lamentFaithGained, earlyCampUpgradesPunished } = battle.counts.player;
  return {
    won: battle.result === 'player', clearSec: battle.time, flankTriggered: battle.flankTriggered,
    recaptureTriggered: battle.recaptureTriggered,
    telemetry: { clearSec: battle.time, daoGap: battle.daoGap, flankCount, recaptureCount, defenseMoraleCount, maxForges,
      enemyMaxForges: Math.max(battle.counts.enemy.maxForges, battle.counts.rival.maxForges), skillsCast, sectSealCast,
      holyBuiltCount, lamentFaithGained, earlyCampUpgradesPunished,
      enemyDoctrine: battle.sides.enemy.doctrine, playerDoctrine: battle.sides.player.doctrine },
  };
}

export const moraleTier = (morale: number) => Math.floor(morale / 100);
const tier = (battle: RtsBattle, side: RtsSide) => moraleTier(battle.sides[side].morale);
const operational = (node: RtsNode, time: number) => node.frozenUntil <= time && !node.reforge && !node.holyRite;

function morale(battle: RtsBattle, side: RtsSide, change: number) {
  const army = battle.sides[side];
  const scaled = change > 0 ? change * army.modifiers.moraleGain : change;
  army.morale = Math.min(500, Math.max(0, army.morale + scaled));
  const currentTier = moraleTier(army.morale);
  if (currentTier > army.moralePeakTier) {
    const gained = currentTier - army.moralePeakTier;
    army.moralePeakTier = currentTier;
    if (army.modifiers.hasSoul('relic_heaven_drum') && army.modifiers.sig > 0) {
      const hq = Object.values(battle.nodes).find((n) => n.owner === side && n.hq);
      if (hq) {
        hq.troops += Math.round(3 * army.modifiers.sig) * gained;
        inscribe(battle, hq, '雷鼓增援', side);
      }
    }
  }
}

function zoneAt(battle: RtsBattle, point: RtsPoint, kind: RtsZoneKind) {
  return rtsMap(battle.mapId).mutators?.zones?.some((zone) => zone.kind === kind &&
    ((point.x - zone.x) / zone.rx) ** 2 + ((point.y - zone.y) / zone.ry) ** 2 <= 1) ?? false;
}
const doctrine = (battle: RtsBattle, side: RtsSide, kind: RtsDoctrineId) => doctrineStrength(battle.sides[side], kind);
const fort = (node: RtsNode) => node.kind === 'tower' || node.kind === 'pass';
const chanting = (node: RtsNode, now: number) => !!node.reforge || !!node.holyRite || now - node.lastUpgradeAt <= 8;

// Reinforcements can exceed this natural production limit.
export function nodeCapacity(battle: RtsBattle, node: RtsNode): number {
  const base = node.holy === 'imperial_camp' ? RTS_HOLY_BUILDINGS.imperial_camp.capacity : RTS_NODES[node.kind].capacity[node.level - 1];
  if (node.owner === 'neutral') return base;
  const { modifiers } = battle.sides[node.owner];
  if (node.kind === 'forge' && modifiers.authorities.allowHolyBuild) return Math.max(base, 42);
  if (node.kind === 'shrine') return base * (modifiers.hasSoul('relic_ink_lantern') ? 1.08 : 1);
  if (node.kind !== 'camp') return base;
  return base * modifiers.traitValue('plant_tender', 'campCapacity', 1) *
    (1 + RTS_DOCTRINES.bloom.capacity * doctrine(battle, node.owner, 'bloom')) *
    (modifiers.hasSoul('relic_ink_lantern') ? 1.08 : 1);
}

function nodeProduction(battle: RtsBattle, node: RtsNode, time: number): number {
  if (node.owner === 'neutral' || !operational(node, time)) return 0;
  const { modifiers } = battle.sides[node.owner];
  const base = node.holy === 'imperial_camp' ? RTS_HOLY_BUILDINGS.imperial_camp.production : RTS_NODES[node.kind].production[node.level - 1];
  const minorBlight = node.minorBlightUntil > time ? 0.75 : 1;
  return base * (node.kind === 'camp' ? modifiers.production * (zoneAt(battle, node, 'fertile_soil') ? 1.12 : 1) : 1) *
    modifiers.traitValue('tireless', 'production', 1) * (Math.max(node.growthUntil, node.sealGrowthUntil) > time ? 2 : 1) *
    (node.blightedUntil > time ? .5 : minorBlight);
}

function activeForges(battle: RtsBattle, side: RtsSide) {
  return Object.values(battle.nodes).filter((node) => node.kind === 'forge' && node.owner === side && operational(node, battle.time));
}
export function forgeCount(battle: RtsBattle, side: RtsSide): number {
  const extraWeight = battle.sides[side].modifiers.hasSoul('relic_star_palace') ? 0.2 : 0;
  return activeForges(battle, side).reduce((count, node) => count + (node.holy === 'void_forge' ? RTS_HOLY_BUILDINGS.void_forge.weight : 1) + extraWeight, 0);
}
function updateForgeRecords(battle: RtsBattle) {
  for (const side of battle.activeSides) {
    battle.counts[side].maxForges = Math.max(battle.counts[side].maxForges, forgeCount(battle, side));
  }
}

function attack(battle: RtsBattle, side: RtsSide): number {
  const forges = activeForges(battle, side);
  const { modifiers, powerScale, sovereignUntil, portalBoostUntil } = battle.sides[side];
  const extraWeight = modifiers.hasSoul('relic_star_palace') ? 0.2 : 0;
  const weight = (node: RtsNode) => (node.holy === 'void_forge' ? RTS_HOLY_BUILDINGS.void_forge.weight : 1) + extraWeight;
  const count = forges.reduce((sum, node) => sum + weight(node), 0);
  const metalWeight = forges.reduce((sum, node) => sum + (zoneAt(battle, node, 'metal_vein') ? weight(node) : 0), 0);
  const capped = Math.min(count, forges.some((node) => node.holy === 'void_forge') ? 3.75 : RTS_FORGE.cap + (extraWeight > 0 ? 0.4 : 0));
  const effectiveForges = capped + .10 * Math.min(capped, metalWeight);
  const fullForges = Math.min(RTS_FORGE.cap, Math.floor(effectiveForges));
  const nextForgeBonus = fullForges < RTS_FORGE.cap
    ? RTS_FORGE.attack[fullForges + 1] - RTS_FORGE.attack[fullForges] : RTS_FORGE.extraAttack;
  const sunBonus = modifiers.hasSoul('relic_sun_furnace') ? 0.02 : 0;
  const forgeBonus = RTS_FORGE.attack[fullForges] + (effectiveForges - fullForges) * nextForgeBonus +
    effectiveForges * (modifiers.traitValue('furnace_fan', 'forgeAttack', 0) + sunBonus);
  return RTS_MORALE.attack[tier(battle, side)] * (1 + Math.min(.60, forgeBonus)) *
    modifiers.traitValue('blade_bone', 'attack', 1) * (side === 'player' ? 1 + battle.bonus : powerScale) *
    (battle.time < modifiers.attackPillSec ? 1 + modifiers.attackPill : 1) *
    (modifiers.hasSoul('legendary:sword_echo') ? 1.03 : 1) *
    (portalBoostUntil > battle.time && modifiers.sig > 0 ? 1 + 0.12 * modifiers.sig : 1) *
    (sovereignUntil > battle.time ? 1.15 : 1);
}

function defense(battle: RtsBattle, node: RtsNode): number {
  const base = (node.holy === 'void_forge' ? RTS_HOLY_BUILDINGS.void_forge.defense : RTS_NODES[node.kind].defense[node.level - 1]) +
    (node.hq && node.kind === 'camp' ? 0.10 : 0);
  const terrain = zoneAt(battle, node, 'fire_vein') ? .90 : 1;
  if (node.owner === 'neutral') return base * terrain;
  const { modifiers, powerScale, sovereignUntil } = battle.sides[node.owner];
  const forgeArmor = node.kind === 'forge' && modifiers.hasSoul('relic_star_palace') ? 0.25 : 0;
  const relicDefense = (node.hq || node.kind === 'pass') ? modifiers.relicDefense : 0;
  const fortDefense = fort(node) ? modifiers.traitValue('stone_whisperer', 'fortDefense', 1) *
    (1 + RTS_DOCTRINES.fortress.fortDefense * doctrine(battle, node.owner, 'fortress')) : 1;
  const eliteArmor = modifiers.hasSoul('relic_taixu_blade') && modifiers.sig > 0 &&
    ((node.kind === 'tower' && node.level >= 2) || !!node.holy) ? 1 + 0.12 * modifiers.sig : 1;
  const building = node.disabledUntil > battle.time ? 1 : (base + forgeArmor) * fortDefense * (1 + relicDefense) * eliteArmor;
  return building * terrain * RTS_MORALE.defense[tier(battle, node.owner)] *
    (1 + Math.min(forgeCount(battle, node.owner), RTS_FORGE.cap) * RTS_FORGE.defense) *
    modifiers.defense * modifiers.traitValue('cursed', 'buildingDefense', 1) * powerScale *
    (sovereignUntil > battle.time ? 1.15 : 1);
}

export function upgradeCost(battle: RtsBattle, node: RtsNode): number | undefined {
  const cost = RTS_NODES[node.kind].upgrade[node.level - 1];
  if (cost === undefined || node.holy) return undefined;
  const mods = node.owner === 'neutral' ? null : battle.sides[node.owner].modifiers;
  return Math.ceil(cost * (mods?.cost ?? 1) - (mods?.traitValue('steady_hand', 'upgradeDiscount', 0) ?? 0));
}

export function conversionCost(battle: RtsBattle, node: RtsNode, kind: RtsReforgeKind = 'forge'): number {
  if (node.owner === 'neutral') return RTS_FORGE.cost;
  const mods = battle.sides[node.owner].modifiers;
  const discount = kind === 'camp' ? 0 : RTS_DOCTRINES.fortress.costDiscount * doctrine(battle, node.owner, 'fortress');
  const sunDiscount = kind === 'forge' && mods.hasSoul('relic_sun_furnace') && mods.sig > 0 ? Math.round(2 * mods.sig) : 0;
  return Math.max(4, Math.ceil(RTS_FORGE.cost * mods.cost * (1 - discount) - mods.traitValue('steady_hand', 'reforgeDiscount', 0) - sunDiscount));
}

export function canBuild(battle: RtsBattle, node: RtsNode, side: RtsSide = 'player') {
  return !battle.result && node.owner === side && operational(node, battle.time);
}

export function dispatchCount(node: RtsNode, ratio: RtsRatio): number {
  return node.troops >= 1 ? Math.max(1, Math.floor(Math.floor(node.troops) * ratio)) : 0;
}

function buildRouteGraph(mapId: RtsMapId): RouteGraph {
  const { nodes, edges, waypoints } = rtsMap(mapId);
  const points = { ...waypoints, ...Object.fromEntries(nodes.map(({ id, x, y }) => [id, { x, y }])) };
  const neighbors: RouteGraph['neighbors'] =
    Object.fromEntries(Object.keys(points).map((id) => [id, []]));
  for (const [a, b] of edges) {
    const length = distance(points[a], points[b]);
    neighbors[a].push({ to: b, length });
    neighbors[b].push({ to: a, length });
  }

  return { points, neighbors };
}

function searchGround(graph: RouteGraph, from: string, canEnter?: (id: string) => boolean, target?: string,
  toll?: (id: string) => number) {
  const open = new Set([from]);
  const lengths: Record<string, number> = { [from]: 0 };
  const previous: Record<string, string> = {};
  while (open.size) {
    const nearest = [...open].reduce((a, b) => lengths[a] <= lengths[b] ? a : b);
    if (nearest === target) break;
    open.delete(nearest);
    for (const { to, length } of graph.neighbors[nearest]) {
      if (canEnter && !canEnter(to)) continue;
      const nextLength = lengths[nearest] + length + (toll?.(to) ?? 0);
      if (nextLength >= (lengths[to] ?? Infinity)) continue;
      lengths[to] = nextLength;
      previous[to] = nearest;
      open.add(to);
    }
  }
  return { lengths, previous };
}

export function tideBridgeState(battle: RtsBattle, waypointId: string, at = battle.time) {
  const bridge = rtsMap(battle.mapId).mutators?.tideBridges?.find((entry) => entry.waypointId === waypointId);
  if (!bridge) return 'open';
  const phase = (at + (bridge.phaseOffset ?? 0)) % (bridge.openSec + bridge.closedSec);
  if (phase >= bridge.openSec) return 'closed';
  return phase >= bridge.openSec - 5 ? 'warning' : 'open';
}

function guardedPass(battle: RtsBattle, node: RtsNode, side: RtsSide) {
  return node.kind === 'pass' && hostileTo(node.owner, side) && node.troops >= RTS_TRANSIT.guardedPass.minimumGarrison &&
    operational(node, battle.time) && node.disabledUntil <= battle.time;
}

function transitRule(battle: RtsBattle, node: RtsNode, side: RtsSide) {
  if (node.owner === side) return null;
  if (node.owner === 'neutral') return RTS_TRANSIT.neutral;
  return guardedPass(battle, node, side) ? RTS_TRANSIT.guardedPass : RTS_TRANSIT.hostile;
}

function groundRoute(battle: RtsBattle, from: string, to: string, side: RtsSide, friendlyOnly: boolean, tide?: 'avoid' | 'open') {
  return searchGround(battle.routeGraph, from, (id) => {
    if (battle.nodes[id]) return !friendlyOnly || battle.nodes[id].owner === side;
    if (!tide) return true;
    const state = tideBridgeState(battle, id);
    return state === 'open' || (tide === 'open' && state === 'warning');
  }, to, friendlyOnly ? undefined : (id) =>
    id !== to && battle.nodes[id] ? transitRule(battle, battle.nodes[id], side)?.cost ?? 0 : 0);
}

function findMarchRoute(battle: RtsBattle, from: string, to: string, side: RtsSide, avoidWarning: boolean, friendlyOnly: boolean): MarchRoute | null {
  const source = battle.nodes[from];
  const target = battle.nodes[to];
  if (from === to || source?.owner !== side || !target || (friendlyOnly && target.owner !== side)) return null;
  const { portals } = rtsMap(battle.mapId);
  if (source.kind === 'portal' && portals?.some(([a, b, twoWay]) =>
    (a === from && b === to) || (twoWay && b === from && a === to))) {
    return { path: [source, target], length: distance(source, target), portal: true };
  }
  const graph = battle.routeGraph;
  const { lengths, previous } = groundRoute(battle, from, to, side, friendlyOnly, avoidWarning ? 'avoid' : 'open');
  if (lengths[to] === undefined) return null;
  const ids = [to];
  for (let id = to; id !== from; ) {
    id = previous[id];
    ids.push(id);
  }
  ids.reverse();
  const path = ids.map((id) => graph.points[id]);
  const tideIds: string[] = [];
  const transit: { id: string; distance: number }[] = [];
  let length = 0;
  for (let i = 1; i < ids.length; i++) {
    const id = ids[i];
    length += distance(path[i - 1], path[i]);
    if (rtsMap(battle.mapId).mutators?.tideBridges?.some((bridge) => bridge.waypointId === id)) tideIds.push(id);
    if (i < ids.length - 1 && battle.nodes[id]) transit.push({ id, distance: length });
  }
  return { path, length, portal: false, tideIds, transit };
}

export function marchRoute(battle: RtsBattle, from: string, to: string, side: RtsSide = 'player', avoidWarning = false) {
  return findMarchRoute(battle, from, to, side, avoidWarning, false);
}

export function rallyRoute(battle: RtsBattle, from: string, to: string, side: RtsSide = 'player') {
  return findMarchRoute(battle, from, to, side, side !== 'player', true);
}

export function dispatchRoute(battle: RtsBattle, from: RtsNode, to: RtsNode, side: RtsSide = 'player') {
  return canBuild(battle, from, side) && from.troops >= 1 && launchReady(battle, from)
    ? marchRoute(battle, from.id, to.id, side) : null;
}

export function canDispatch(battle: RtsBattle, from: RtsNode, to: RtsNode, side: RtsSide = 'player'): boolean {
  return dispatchRoute(battle, from, to, side) !== null;
}

export function troopsPastPasses(battle: RtsBattle, route: MarchRoute, side: RtsSide, troops: number) {
  const losses = (route.transit ?? []).reduce((total, leg) =>
    total + (guardedPass(battle, battle.nodes[leg.id], side) ? RTS_TRANSIT.guardedPass.losses : 0), 0);
  const { size } = RTS_MARCH;
  return Math.floor(troops / size) * Math.max(0, size - losses) + Math.max(0, troops % size - losses);
}

function launchReady(battle: RtsBattle, node: RtsNode) {
  return node.lastLaunchAt + RTS_MARCH.minLaunchGap <= battle.time + 1e-9;
}

function waveInterval(battle: RtsBattle, side: RtsSide) {
  const { modifiers } = battle.sides[side];
  const relicInterval = modifiers.hasSoul('relic_cloud_sword') ? 0.90 : modifiers.hasSoul('legendary:sword_echo') ? 0.92 : 1;
  return RTS_MARCH.interval * modifiers.traitValue('blade_bone', 'waveInterval', 1) * relicInterval;
}

function logisticsSpeed(battle: RtsBattle, side: RtsSide) {
  const { modifiers } = battle.sides[side];
  return (modifiers.supply?.id === 'sect_compass' ? 1 + RTS_SUPPLY_EFFECTS.sect_compass.logisticsSpeed : 1) *
    (modifiers.hasSoul('relic_wandering_seal') ? 1.20 : 1);
}

function travelTime(battle: RtsBattle, route: MarchRoute, side: RtsSide): number {
  const { modifiers } = battle.sides[side];
  if (!route.portal) return route.length / RTS_MARCH.speed;
  if (modifiers.authorities.allowSovereign) return 0;
  return RTS_MARCH.portalTime * modifiers.traitValue('wanderer', 'portalTime', 1) / logisticsSpeed(battle, side);
}

function marchSpeed(battle: RtsBattle, side: RtsSide) {
  const { modifiers, sovereignUntil, skillSpeedUntil, skillSpeedBonus } = battle.sides[side];
  const relicSpeed = battle.time < 45 ? modifiers.relicSpeed : 0;
  const burstSpeed = skillSpeedUntil > battle.time ? skillSpeedBonus : 0;
  return RTS_MORALE.speed[tier(battle, side)] * modifiers.speed * modifiers.traitValue('wanderer', 'speed', 1) *
    (1 + relicSpeed + burstSpeed) * (sovereignUntil > battle.time ? 1.20 : 1);
}

function fieldSpeed(battle: RtsBattle, army: MarchWave, time: number) {
  const point = armyPosition(army);
  const { warBanner, lootRush, modifiers } = battle.sides[army.side];
  const fire = zoneAt(battle, point, 'fire_vein') ? 1.20 : 1;
  const frost = zoneAt(battle, point, 'frost_mist') ? .85 : 1;
  const tide = army.tideIds?.some((id) => distance(point, battle.routeGraph.points[id]) <= 12 &&
    tideBridgeState(battle, id, time) === 'closed') ? .65 : 1;
  const inBanner = !!warBanner && warBanner.until > time && distance(warBanner, point) <= RTS_SECT_SEALS.blitz.radius;
  const banner = inBanner ? 1 + RTS_SECT_SEALS.blitz.speed : 1;
  const lootRadius = modifiers.hasSoul('relic_jiuxiao_spear') && modifiers.sig > 0 ? 28 * (1 + 0.30 * modifiers.sig) : 28;
  const loot = lootRush && lootRush.until > time && distance(lootRush, point) <= lootRadius ? 1.25 : 1;
  let transit = 1;
  for (const { id } of army.transit ?? []) {
    const node = battle.nodes[id];
    const rule = transitRule(battle, node, army.side);
    if (rule && distance(point, node) <= rule.radius) transit = Math.min(transit, rule.speed);
  }
  const relief = army.side === 'player' && army.to === battle.defenseFront &&
    battle.nodes[army.to].owner === 'player' && army.transit?.every(({ id }) => battle.nodes[id].owner === 'player')
    ? RTS_DEFENSE.reliefSpeed : 1;
  const slowImmune = inBanner && modifiers.hasSoul('relic_thunder_box') && modifiers.sig > 0;
  return (slowImmune ? Math.max(1, transit) : transit) * fire * (slowImmune ? 1 : frost) * (slowImmune ? 1 : tide) *
    banner * loot * relief * (army.rallySpeed ?? 1);
}

const SURGE_SPEED = 1.55;
const SLOWED_SPEED = 0.5;

export function marchArrivesWithin(battle: RtsBattle, army: MarchWave, seconds: number) {
  const slow = Math.min(seconds, Math.max(0, army.slowUntil - battle.time));
  const slowFactor = army.slowedBy ?? SLOWED_SPEED;
  const surge = army.portal ? 0 : Math.min(seconds, Math.max(0, army.surgeUntil - battle.time));
  const base = army.portal || army.demon ? 1 : marchSpeed(battle, army.side) * fieldSpeed(battle, army, battle.time);
  // Both effects begin active. Only the interval where they overlap scales the surge by the slow.
  const travel = seconds - slow * (1 - slowFactor) +
    (SURGE_SPEED - 1) * (surge - Math.min(slow, surge) * (1 - slowFactor));
  return (1 - army.progress) * army.travel <= base * travel;
}

const rallyReserve = (battle: RtsBattle, node: RtsNode) => {
  const side = node.owner;
  const mods = side === 'neutral' ? null : battle.sides[side].modifiers;
  const pct = mods?.hasSoul('relic_tianji_sword') && mods.sig > 0 ? 0.62 : 0.70;
  return nodeCapacity(battle, node) * pct;
};
const rallyInterval = (battle: RtsBattle, side: RtsSide) =>
  (3 - (3 - RTS_DOCTRINES.bloom.rallySec) * doctrine(battle, side, 'bloom')) / logisticsSpeed(battle, side);

function launch(battle: RtsBattle, order: DispatchOrder, route: MarchRoute) {
  const from = battle.nodes[order.from];
  const reserve = order.rally ? rallyReserve(battle, from) : 0;
  const troops = Math.min(RTS_MARCH.size, order.remaining, Math.max(0, Math.floor(from.troops - reserve)));
  if (!troops) {
    order.remaining = 0;
    return;
  }
  from.troops -= troops;
  from.lastLaunchAt = battle.time;
  order.remaining -= troops;
  if (order.rally) battle.counts[order.side].rallyTroops += troops;
  const travel = travelTime(battle, route, order.side);
  const slowedLaunch = from.slowLaunchUntil > battle.time;
  const slowUntil = Math.max(from.blightedUntil, slowedLaunch ? from.slowLaunchUntil : 0);
  const slowedBy = slowedLaunch ? from.slowLaunchRate : from.blightedUntil > battle.time ? .8 : undefined;
  const army: MarchWave = {
    id: battle.nextArmy++, side: order.side, from: order.from, to: order.to, troops, progress: 0,
    travel, ...route, surgeUntil: 0, slowUntil, slowedBy,
    fromRally: order.rally,
    rallySpeed: order.rally ? logisticsSpeed(battle, order.side) *
      (from.holy === 'imperial_camp' ? 1 + RTS_HOLY_BUILDINGS.imperial_camp.rallySpeed : 1) : 1,
  };
  if (route.portal) {
    const sideInfo = battle.sides[order.side];
    if (sideInfo.modifiers.hasSoul('relic_wandering_seal') && sideInfo.modifiers.sig > 0) {
      sideInfo.portalBoostUntil = Math.max(sideInfo.portalBoostUntil, battle.time + travel + 3.5);
    }
  }
  if (travel === 0) arrive(battle, army);
  else battle.armies.push(army);
}

function issueOrder(battle: RtsBattle, from: RtsNode, to: string, side: RtsSide, count: number, route: MarchRoute, rally: boolean) {
  const order = {
    from: from.id, to, side, remaining: count, next: battle.time + waveInterval(battle, side),
    rally,
  };
  launch(battle, order, route);
  if (order.remaining && from.owner === side) battle.orders.push(order);
  battle.sides[side].lastAction = battle.time;
  battle.effects.push({ type: 'dispatch', at: battle.time, side });
}

export function dispatchTroops(battle: RtsBattle, from: string, to: string, ratio: RtsRatio, side: RtsSide = 'player'): boolean {
  const source = battle.nodes[from];
  const target = battle.nodes[to];
  const route = source && target && canBuild(battle, source, side) && source.troops >= 1 && launchReady(battle, source) &&
    marchRoute(battle, from, to, side, side !== 'player');
  if (!route) return false;
  issueOrder(battle, source, to, side, dispatchCount(source, ratio), route, false);
  return true;
}

export function setRally(battle: RtsBattle, from: string, to: string | null, side: RtsSide = 'player'): boolean {
  if (!battle.sides[side].modifiers.authorities.allowRally) return false;
  const source = battle.nodes[from];
  if (!source || !canBuild(battle, source, side) || (to !== null && !rallyRoute(battle, from, to, side))) return false;
  for (let next = to; next !== null; next = battle.nodes[next].rallyTo) {
    if (next === from) return false;
  }
  source.rallyTo = to;
  source.nextRallyAt = battle.time + rallyInterval(battle, side);
  battle.orders = battle.orders.filter((order) => !order.rally || order.from !== from);
  return true;
}

function advanceLevel(battle: RtsBattle, node: RtsNode, side: RtsSide) {
  node.level++;
  node.lastUpgradeAt = battle.time;
  morale(battle, side, 30);
  inscribe(battle, node, '升阶');
}

export function upgradeNode(battle: RtsBattle, nodeId: string, side: RtsSide = 'player'): boolean {
  const node = battle.nodes[nodeId];
  if (!node) return false;
  const cost = upgradeCost(battle, node);
  if (!canBuild(battle, node, side) || cost === undefined || node.troops < cost) return false;
  node.troops -= cost;
  advanceLevel(battle, node, side);
  battle.sides[side].lastAction = battle.time;
  return true;
}

export function reforgeNode(battle: RtsBattle, nodeId: string, kind: RtsReforgeKind, side: RtsSide = 'player'): boolean {
  const { modifiers } = battle.sides[side];
  const node = battle.nodes[nodeId];
  if (!node || !modifiers.authorities.allowReforge || !canBuild(battle, node, side) || node.kind === kind || node.holy ||
    !RTS_REFORGE_KINDS.some((entry) => entry === node.kind)) return false;
  const cost = conversionCost(battle, node, kind);
  if (node.troops < cost) return false;
  const sunTime = kind === 'forge' && modifiers.hasSoul('relic_sun_furnace') && modifiers.sig > 0 ? 0.75 : 1;
  const duration = RTS_FORGE.duration * modifiers.traitValue('steady_hand', 'reforgeTime', 1) * sunTime *
    (1 - (kind === 'camp' ? 0 : RTS_DOCTRINES.fortress.timeDiscount * doctrine(battle, side, 'fortress')));
  node.troops -= cost;
  node.reforge = { kind, start: battle.time, end: battle.time + duration };
  node.lastUpgradeAt = battle.time;
  battle.sides[side].lastAction = battle.time;
  return true;
}

export function holyBuildingFor(node: RtsNode): RtsHolyKind | undefined {
  return (Object.keys(RTS_HOLY_BUILDINGS) as RtsHolyKind[]).find((kind) =>
    RTS_HOLY_BUILDINGS[kind].kind === node.kind && RTS_HOLY_BUILDINGS[kind].level === node.level);
}

export function holyCost(battle: RtsBattle, side: RtsSide = 'player') {
  return battle.sides[side].modifiers.hasSoul('relic_zhoutian_ruler') ? Math.ceil(RTS_HOLY_COST * 0.9) : RTS_HOLY_COST;
}

export function canAscendHolyBuilding(battle: RtsBattle, node: RtsNode, side: RtsSide = 'player') {
  return battle.sides[side].modifiers.authorities.allowHolyBuild && canBuild(battle, node, side) && !node.holy &&
    holyBuildingFor(node) !== undefined && node.troops >= holyCost(battle, side) &&
    Object.values(battle.nodes).filter((site) => site.owner === side && (site.holy || site.holyRite)).length < RTS_HOLY_LIMIT;
}

export function ascendHolyBuilding(battle: RtsBattle, nodeId: string, side: RtsSide = 'player'): boolean {
  const node = battle.nodes[nodeId];
  if (!node || !canAscendHolyBuilding(battle, node, side)) return false;
  node.troops -= holyCost(battle, side);
  node.holyRite = { kind: holyBuildingFor(node)!, end: battle.time + RTS_HOLY_DURATION };
  node.lastUpgradeAt = battle.time;
  battle.sides[side].lastAction = battle.time;
  return true;
}

export function useSovereignCommand(battle: RtsBattle, side: RtsSide = 'player'): boolean {
  const caster = battle.sides[side];
  if (battle.result || !caster.modifiers.authorities.allowSovereign || caster.sovereignUsed) return false;
  const owned = Object.values(battle.nodes).filter((node) => node.owner === side);
  if (!owned.length) return false;
  caster.sovereignUsed = true;
  caster.sovereignUntil = battle.time + 8;
  caster.lastAction = battle.time;
  morale(battle, side, 50);
  for (const node of owned) node.troops += 4;
  inscribe(battle, owned.find((node) => node.hq) ?? owned[0], '万宗号令', side);
  return true;
}

type SkillTarget = 'none' | 'march' | 'friendly' | 'enemy' | 'upgrade' | 'production';
const TARGETS: Record<RtsRoot, Record<RtsSkill, SkillTarget>> = {
  fire: { minor: 'march', major: 'enemy' },
  metal: { minor: 'enemy', major: 'none' },
  earth: { minor: 'friendly', major: 'upgrade' },
  water: { minor: 'enemy', major: 'none' },
  wood: { minor: 'production', major: 'friendly' },
};

export const skillTarget = (battle: RtsBattle, slot: RtsSkill, side: RtsSide = 'player') => TARGETS[battle.sides[side].root][slot];

export function skillReady(battle: RtsBattle, slot: RtsSkill, side: RtsSide = 'player'): boolean {
  const caster = battle.sides[side];
  return !battle.result && caster.faith >= RTS_SKILLS[slot].cost && caster.readyAt[slot] <= battle.time;
}

function marchTargets(battle: RtsBattle, target: string | number | undefined, side: RtsSide) {
  const wave = typeof target === 'number' ? battle.armies.find((army) => army.id === target && army.side === side) : undefined;
  return battle.armies.filter((army) => army.side === side && army.troops > 0 &&
    !army.demon && (army.to === target || (wave && army.from === wave.from && army.to === wave.to)));
}

export function validSkillTarget(battle: RtsBattle, slot: RtsSkill, target?: string | number, side: RtsSide = 'player'): boolean {
  const node = typeof target === 'string' ? battle.nodes[target] : undefined;
  switch (skillTarget(battle, slot, side)) {
    case 'none': return target === undefined;
    case 'march': return marchTargets(battle, target, side).length > 0;
    case 'enemy': return node !== undefined && hostileTo(node.owner, side);
    case 'friendly': return node?.owner === side;
    case 'upgrade': return node?.owner === side && canBuild(battle, node, side) && upgradeCost(battle, node) !== undefined;
    case 'production': return node?.owner === side && nodeProduction(battle, node, battle.time) > 0;
  }
}

export const RTS_TARGET_SKILL_SECONDS = { surge: 4.5, disabled: 5, shield: 6, frozen: 6, growth: 6 };
export const RTS_EARTH_UPGRADE_MORALE = 25;

export const burnLoss = (node: RtsNode) => Math.min(node.troops, Math.max(8, Math.ceil(node.troops * 0.28)));

export function troopsAfterRecall(battle: RtsBattle, node: RtsNode) {
  const dead = battle.losses.reduce((total, loss) => total + (loss.side === node.owner && loss.at >= battle.time - 6 ? loss.troops : 0), 0);
  return node.troops + dead * 0.35;
}

export function skillCooldown(battle: RtsBattle, slot: RtsSkill, side: RtsSide = 'player') {
  const { modifiers, cooldownScale } = battle.sides[side];
  return RTS_SKILLS[slot].cooldown * cooldownScale * (battle.rushed ? 0.5 : 1) *
    modifiers.traitValue('thunder_child', 'cooldown', 1) * (1 - modifiers.relicCdReduction);
}

function recordLoss(battle: RtsBattle, troops: number, side: RtsOwner) {
  if (troops > 0) battle.losses.push({ at: battle.time, troops, side });
}

function addFaith(battle: RtsBattle, side: RtsSide, amount: number) {
  const army = battle.sides[side];
  const before = army.faith;
  army.faith = Math.min(RTS_FAITH_CAP, army.faith + amount);
  return army.faith - before;
}

function addSectQi(battle: RtsBattle, side: RtsSide, amount: number) {
  const caster = battle.sides[side];
  if (!caster.modifiers.authorities.allowSectSeal) return;
  const charged = caster.sectQi + amount * caster.modifiers.qiRate;
  caster.sectQi = charged >= 100 - 1e-9 ? 100 : charged;
}

function attackLoss(battle: RtsBattle, side: RtsSide, troops: number, moraleCost: number, lament = true) {
  recordLoss(battle, troops, side);
  if (lament && troops > 0) {
    const moraleLevel = tier(battle, side);
    const { modifiers } = battle.sides[side];
    const soulLament = (modifiers.hasSoul('relic_hidden_jade') ? 1.15 : 1) * (modifiers.hasSoul('legendary:toxin_focus') ? 1.12 : 1);
    const multiplier = modifiers.traitValue('cursed', 'lament', 1) * soulLament *
      (1 + RTS_DOCTRINES.arcane.lament * doctrine(battle, side, 'arcane'));
    const faith = addFaith(battle, side, troops * 0.45 * RTS_MORALE.lament[moraleLevel] * multiplier * (battle.rushed ? 2 : 1));
    if (moraleLevel <= 1) battle.counts[side].lamentFaithGained += faith;
  }
  morale(battle, side, -troops * moraleCost);
}

function inscribe(battle: RtsBattle, node: RtsNode, text: string, side: RtsOwner = node.owner) {
  if (!battle.effects.some((effect) => effect.type === 'inscription' && effect.node === node.id &&
    effect.text === text && battle.time - effect.at < 0.36)) {
    battle.effects.push({ type: 'inscription', at: battle.time, node: node.id, text, side });
  }
}

export function castCommanderSkill(battle: RtsBattle, slot: RtsSkill, targetId?: string | number, side: RtsSide = 'player'): boolean {
  if (!skillReady(battle, slot, side) || !validSkillTarget(battle, slot, targetId, side)) return false;
  const caster = battle.sides[side];
  const skill = RTS_SKILLS[slot];
  // Target rules above guarantee a node for each node-targeted skill.
  const target = battle.nodes[targetId as string];
  const now = battle.time;
  caster.lastAction = now;
  caster.faith -= skill.cost;
  battle.counts[side].skillsCast++;
  const arcane = doctrine(battle, side, 'arcane');
  const { modifiers } = caster;
  const blight = (node: RtsNode) => {
    if (!hostileTo(node.owner, side)) return;
    if (arcane) {
      const extraBlight = modifiers.hasSoul('relic_jiuyou_blade') && modifiers.sig > 0 ? 1.5 * modifiers.sig : 0;
      node.blightedUntil = Math.max(node.blightedUntil, now + RTS_DOCTRINES.arcane.blightSec * arcane + extraBlight);
      battle.counts[side].blights++;
    }
    if (modifiers.hasSoul('relic_danhuo_fan') || modifiers.hasSoul('legendary:ember')) {
      const isFan = modifiers.hasSoul('relic_danhuo_fan');
      node.burnUntil = Math.max(node.burnUntil, now + (isFan ? 4 : 3));
      node.burnRate = isFan ? 1 : 0.8;
      node.burnSide = side;
    }
    if (modifiers.hasSoul('relic_spider_ring') || modifiers.hasSoul('legendary:frost')) {
      const isRing = modifiers.hasSoul('relic_spider_ring');
      node.slowLaunchUntil = Math.max(node.slowLaunchUntil, now + (isRing ? 4 : 3));
      node.slowLaunchRate = isRing ? (modifiers.sig > 0 ? 0.70 : 0.80) : 0.82;
      if (isRing && modifiers.sig > 0 && node.owner !== 'neutral') {
        morale(battle, node.owner, -10 * modifiers.sig);
      }
    }
  };
  if (target) blight(target);
  if (modifiers.hasSoul('relic_thunder_box')) {
    caster.skillSpeedUntil = Math.max(caster.skillSpeedUntil, now + 4);
    caster.skillSpeedBonus = Math.max(caster.skillSpeedBonus, 0.12);
  }
  if (modifiers.hasSoul('relic_primordial_gourd') && modifiers.sig > 0) {
    caster.skillSpeedUntil = Math.max(caster.skillSpeedUntil, now + 3.5);
    caster.skillSpeedBonus = Math.max(caster.skillSpeedBonus, 0.18 * modifiers.sig);
  }
  // Hostile Primordial Gourd siphons faith & sectQi when enemy casts a skill
  for (const other of battle.activeSides) {
    if (other === side) continue;
    if (battle.sides[other].modifiers.hasSoul('relic_primordial_gourd')) {
      addFaith(battle, other, 15);
      addSectQi(battle, other, 8);
    }
  }
  battle.effects.push({ type: 'skill', at: now, side });
  caster.readyAt[slot] = now + skillCooldown(battle, slot, side);
  switch (caster.root) {
    case 'fire':
      if (slot === 'minor') {
        for (const army of marchTargets(battle, targetId, side)) {
          army.surgeUntil = now + RTS_TARGET_SKILL_SECONDS.surge;
          blight(battle.nodes[army.to]);
          inscribe(battle, battle.nodes[army.to], '炎锋', side);
        }
      } else {
        if (target.shieldUntil <= now) {
          const killed = burnLoss(target);
          target.troops -= killed;
          recordLoss(battle, killed, target.owner);
        }
        inscribe(battle, target, target.shieldUntil > now ? '金钟挡下' : '焚城', side);
      }
      break;
    case 'metal':
      if (slot === 'minor') {
        target.disabledUntil = now + RTS_TARGET_SKILL_SECONDS.disabled;
        inscribe(battle, target, '破甲', side);
      } else {
        for (const node of Object.values(battle.nodes)) {
          if (node.owner === side && node.kind === 'camp') {
            node.troops += 8;
            inscribe(battle, node, '援军归营');
          }
        }
      }
      break;
    case 'earth':
      if (slot === 'minor') {
        target.shieldUntil = Math.max(target.shieldUntil, now + RTS_TARGET_SKILL_SECONDS.shield);
        inscribe(battle, target, '金钟');
      } else {
        advanceLevel(battle, target, side);
        morale(battle, side, RTS_EARTH_UPGRADE_MORALE);
      }
      break;
    case 'water':
      if (slot === 'minor') {
        target.frozenUntil = Math.max(target.frozenUntil, now + RTS_TARGET_SKILL_SECONDS.frozen);
        target.reforge = target.holyRite = null;
        inscribe(battle, target, '冰封', side);
      } else {
        for (const army of battle.armies) {
          if (army.side === side) continue;
          const killed = army.troops * 0.35;
          army.troops -= killed;
          army.slowUntil = now + 5;
          army.slowedBy = .5;
          blight(battle.nodes[army.from] ?? battle.nodes[army.to]);
          if (!army.demon && !army.spectral) recordLoss(battle, killed, army.side);
        }
      }
      break;
    case 'wood':
      if (slot === 'minor') {
        target.growthUntil = now + RTS_TARGET_SKILL_SECONDS.growth;
        inscribe(battle, target, '催生');
        if (modifiers.hasSoul('relic_lucent_vessel') && modifiers.sig > 0) {
          const neighbor = Object.values(battle.nodes)
            .filter((n) => n.owner === side && n.id !== target.id && n.kind === 'camp')
            .sort((a, b) => distance(a, target) - distance(b, target))[0];
          if (neighbor) {
            neighbor.growthUntil = Math.max(neighbor.growthUntil, now + RTS_TARGET_SKILL_SECONDS.growth * 0.5 * modifiers.sig);
            inscribe(battle, neighbor, '甘露催生');
          }
        }
      } else {
        target.troops = troopsAfterRecall(battle, target);
        inscribe(battle, target, '枯荣逆转');
      }
      break;
  }
  return true;
}

export function sectSealReady(battle: RtsBattle, side: RtsSide = 'player') {
  const caster = battle.sides[side];
  return !battle.result && caster.modifiers.authorities.allowSectSeal && caster.sectQi >= 100;
}

export function castSectSeal(battle: RtsBattle, targetId?: string, side: RtsSide = 'player'): boolean {
  const caster = battle.sides[side];
  const nodes = Object.values(battle.nodes);
  const owned = nodes.filter((node) => node.owner === side);
  const hq = owned.find((node) => node.hq) ?? owned[0];
  const target = targetId === undefined ? undefined : battle.nodes[targetId];
  const seal = RTS_SECT_SEALS[caster.doctrine];
  if (!sectSealReady(battle, side) || !hq || (seal.target === 'enemy' && (!target || !hostileTo(target.owner, side))) ||
    (seal.target === 'friendly' && target?.owner !== side) || (seal.target === 'none' && targetId !== undefined)) return false;
  const now = battle.time;
  caster.sectQi = 0;
  caster.lastAction = now;
  battle.counts[side].sectSealCast++;
  battle.effects.push({ type: 'skill', at: now, side });
  inscribe(battle, target ?? hq, caster.sectId ? RIVAL_BY_ID[caster.sectId].seal : seal.name, side);
  const { modifiers } = caster;
  switch (caster.doctrine) {
    case 'blitz': {
      const extraDur = modifiers.hasSoul('relic_thunder_box') && modifiers.sig > 0 ? 1.5 * modifiers.sig : 0;
      caster.warBanner = { x: target!.x, y: target!.y, until: now + RTS_SECT_SEALS.blitz.duration + extraDur };
      interruptBannerChants(battle, side, nodes);
      break;
    }
    case 'fortress': {
      const graph = battle.routeGraph.neighbors;
      const links = new Set([targetId!, ...graph[targetId!].flatMap(({ to }) =>
        battle.nodes[to] ? [to] : graph[to].map((edge) => edge.to))]);
      const extraDur = modifiers.hasSoul('relic_star_sail') && modifiers.sig > 0 ? 1.5 * modifiers.sig : 0;
      const shieldRefund = modifiers.hasSoul('relic_star_sail') && modifiers.sig > 0 ? Math.round(2 * modifiers.sig) : 0;
      for (const node of owned.filter((node) => links.has(node.id))) {
        node.shieldUntil = Math.max(node.shieldUntil, now + RTS_SECT_SEALS.fortress.duration + extraDur);
        node.troops += RTS_SECT_SEALS.fortress.troops;
        if (shieldRefund > 0) node.sealShieldRefund = Math.max(node.sealShieldRefund, shieldRefund);
      }
      break;
    }
    case 'flank': {
      const sourceCount = RTS_SECT_SEALS.flank.sources + (modifiers.hasSoul('relic_roaring_sword') && modifiers.sig > 0 ? 1 : 0);
      const sources = owned.sort((a, b) => distance(a, target!) - distance(b, target!)).slice(0, sourceCount);
      const travel = Math.max(...sources.map((node) => distance(node, target!))) / RTS_MARCH.speed;
      for (const from of sources) battle.armies.push({
        id: battle.nextArmy++, side, from: from.id, to: targetId!, troops: RTS_SECT_SEALS.flank.troops, progress: 0,
        path: [from, target!], length: distance(from, target!), travel, portal: false, spectral: true, surgeUntil: 0, slowUntil: 0,
      });
      break;
    }
    case 'arcane': {
      const spec = RTS_SECT_SEALS.arcane;
      const victim = target!.owner as RtsSide;
      const extraFreeze = modifiers.hasSoul('relic_hidden_jade') && modifiers.sig > 0 ? 0.8 * modifiers.sig : 0;
      const extraFaith = modifiers.hasSoul('relic_hidden_jade') && modifiers.sig > 0 ? Math.round(10 * modifiers.sig) : 0;
      for (const node of nodes.filter((node) => hostileTo(node.owner, side) && distance(node, target!) <= spec.radius)) {
        node.frozenUntil = Math.max(node.frozenUntil, now + spec.duration + extraFreeze);
        node.reforge = node.holyRite = null;
      }
      for (const army of battle.armies.filter((army) => army.side !== side && distance(armyPosition(army), target!) <= spec.radius)) {
        army.slowUntil = now + spec.duration + extraFreeze;
        army.slowedBy = 0;
      }
      const stolen = Math.min(spec.faith + extraFaith, battle.sides[victim].faith);
      battle.sides[victim].faith -= stolen;
      addFaith(battle, side, stolen);
      break;
    }
    case 'bloom': {
      const spec = RTS_SECT_SEALS.bloom;
      const extraRecall = modifiers.hasSoul('relic_ink_lantern') && modifiers.sig > 0 ? 0.08 * modifiers.sig : 0;
      for (const node of owned) if (node.kind === 'camp') node.sealGrowthUntil = now + spec.duration;
      hq.troops += (spec.recall + extraRecall) * battle.losses.reduce((sum, loss) =>
        sum + (loss.side === side && loss.at >= now - spec.recallSec ? loss.troops : 0), 0);
      break;
    }
  }
  return true;
}

function interruptBannerChants(battle: RtsBattle, side: RtsSide, nodes: RtsNode[]) {
  const banner = battle.sides[side].warBanner;
  if (!banner || banner.until <= battle.time) return;
  for (const node of nodes) if (hostileTo(node.owner, side) && distance(node, banner) <= RTS_SECT_SEALS.blitz.radius) {
    node.reforge = node.holyRite = null;
  }
}

export function armyPosition(army: MarchWave) {
  const { path } = army;
  let remaining = army.progress * army.length;
  let i = 1;
  let length = distance(path[0], path[1]);
  while (i < path.length - 1 && remaining > length) {
    remaining -= length;
    i++;
    length = distance(path[i - 1], path[i]);
  }
  const from = path[i - 1];
  const to = path[i];
  const t = Math.min(1, remaining / length);
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, from, to };
}

function rewardDefense(battle: RtsBattle, node: RtsNode) {
  if (node.owner === 'neutral' || node.defenseLoad === 0 || battle.time - node.lastHitAt < 1.6 - 1e-9 ||
    battle.armies.some((army) => army.to === node.id && (army.demon ? army.side === node.owner : army.side !== node.owner))) return;
  const fortress = doctrine(battle, node.owner, 'fortress');
  if (node.defenseLoad >= 6 - (6 - RTS_DOCTRINES.fortress.guardThreshold) * fortress && battle.time - node.lastDefense >= 4 - 1e-9) {
    node.lastDefense = battle.time;
    morale(battle, node.owner, 40);
    addFaith(battle, node.owner, RTS_DOCTRINES.fortress.guardFaith * fortress);
    const mods = battle.sides[node.owner].modifiers;
    const starCanonBonus = mods.hasSoul('relic_star_cannon') && mods.sig > 0;
    addSectQi(battle, node.owner, 14 + (starCanonBonus ? Math.round(8 * mods.sig) : 0));
    if (starCanonBonus) node.troops += Math.round(2 * mods.sig);
    battle.counts[node.owner].defenseMoraleCount++;
    inscribe(battle, node, '固守蓄意');
  }
  node.defenseLoad = 0;
}

const flankPower = (battle: RtsBattle, side: RtsSide) => battle.sides[side].modifiers.flank;
const flankWindow = (battle: RtsBattle, side: RtsSide) => RTS_MARCH.flankWindow +
  (RTS_DOCTRINES.flank.window - RTS_MARCH.flankWindow) * doctrine(battle, side, 'flank');
const exploit = (battle: RtsBattle, side: RtsSide, target: RtsNode) => {
  if (!chanting(target, battle.time)) return 0;
  const mods = battle.sides[side].modifiers;
  const fanBonus = mods.hasSoul('relic_danhuo_fan') && mods.sig > 0 ? 0.15 * mods.sig : 0;
  return RTS_DOCTRINES.blitz.greedDamage * doctrine(battle, side, 'blitz') + fanBonus;
};

export function canOverrun(battle: RtsBattle, target: RtsNode, troops: number, sources: readonly string[]) {
  if (target.owner === 'player') return true;
  const flank = sources.length > 1 || target.hits.some((hit) => hit.side === 'player' &&
    battle.time - hit.at <= flankWindow(battle, 'player') && sources.some((id) => id !== hit.from));
  return target.shieldUntil <= battle.time && troops * attack(battle, 'player') * (1 + exploit(battle, 'player', target)) *
    (flank ? flankPower(battle, 'player') : 1) > target.troops * defense(battle, target);
}

function collectSurge(battle: RtsBattle, node: RtsNode) {
  if (node.owner === 'neutral' || (battle.activeSurges[node.id] ?? 0) <= battle.time) return;
  const surge = rtsMap(battle.mapId).mutators?.spiritSurges?.find((entry) => entry.nodeIds.includes(node.id));
  if (!surge) return;
  delete battle.activeSurges[node.id];
  node.troops += surge.troops;
  addFaith(battle, node.owner, surge.faith);
  inscribe(battle, node, '灵泉喷涌');
}

function arrive(battle: RtsBattle, army: MarchWave) {
  const target = battle.nodes[army.to];
  const now = battle.time;
  if (army.demon) {
    if (target.owner !== army.side || target.shieldUntil > now) return;
    const killed = Math.min(target.troops, army.troops / defense(battle, target));
    target.troops -= killed;
    recordLoss(battle, killed, target.owner);
    inscribe(battle, target, '妖巢反噬', 'neutral');
    return;
  }
  if (target.owner === army.side) {
    if (!army.spectral) {
      const mods = battle.sides[army.side].modifiers;
      const rallyBonus = army.fromRally && mods.hasSoul('relic_moon_bell') && mods.sig > 0 ? 1 : 0;
      target.troops += army.troops + rallyBonus;
    }
    return;
  }

  target.hits = target.hits.filter((hit) => hit.at >= now - RTS_DOCTRINES.flank.window);
  const attackerSide = battle.sides[army.side];
  const { modifiers, warBanner } = attackerSide;
  const puppetCounts = !!army.puppet && modifiers.hasSoul('relic_shennian_sword') && modifiers.sig > 0;
  const distinctSources = new Set(target.hits.filter((hit) => hit.at >= now - flankWindow(battle, army.side) && hit.side === army.side).map((h) => h.from));
  const hitKey = puppetCounts ? `puppet:${army.id}` : army.from;
  const flank = (puppetCounts && distinctSources.size > 0) ||
    [...distinctSources].some((source) => source !== hitKey);
  const flankRoutes = distinctSources.size + (distinctSources.has(hitKey) ? 0 : 1);
  target.hits.push({ at: now, side: army.side, from: hitKey });
  target.lastHitAt = now;
  if (target.owner !== 'neutral') {
    target.defenseLoad += army.troops;
    const defender = battle.sides[target.owner];
    if (defender.modifiers.guardPill && !defender.guardPillUsed && now < RTS_SUPPLY_EFFECTS.pill.guardWindow) {
      defender.guardPillUsed = true;
      target.shieldUntil = Math.max(target.shieldUntil, now + defender.modifiers.guardPillSec);
    }
    if (defender.modifiers.hasSoul('relic_water_mirror') && (target.hq || target.kind === 'pass')) {
      const reflected = Math.min(army.troops, 1);
      army.troops -= reflected;
      if (!army.spectral && reflected > 0) attackLoss(battle, army.side, reflected, 1.6);
      if (defender.modifiers.sig > 0) addFaith(battle, target.owner, Math.round(4 * defender.modifiers.sig));
    } else if (defender.modifiers.hasSoul('legendary:retaliation')) {
      const reflected = Math.min(army.troops, 1);
      army.troops -= reflected;
      if (!army.spectral && reflected > 0) attackLoss(battle, army.side, reflected, 1.6);
    }
  }

  const banner = warBanner && warBanner.until > now && distance(warBanner, target) <= RTS_SECT_SEALS.blitz.radius;
  const sameFlank = flank && target.hits.slice(0, -1).some((hit) => hit.side === army.side && hit.from === hitKey &&
    hit.at >= now - flankWindow(battle, army.side));
  if (flank && !sameFlank) {
    battle.counts[army.side].flankCount++;
    addSectQi(battle, army.side, 14);
    inscribe(battle, target, '合围破防', army.side);
    if (army.side === 'player') battle.flankTriggered = true;
    const extraSunder = modifiers.hasSoul('relic_taichu_edge') && modifiers.sig > 0 ? 1.5 * modifiers.sig : 0;
    const sunder = RTS_DOCTRINES.flank.sunderSec * doctrine(battle, army.side, 'flank') + extraSunder;
    if (sunder && target.shieldUntil <= now) target.disabledUntil = Math.max(target.disabledUntil, now + sunder);
    if (modifiers.hasSoul('relic_taichu_edge') && target.owner !== 'neutral') {
      morale(battle, target.owner, -12);
    }
    if (modifiers.hasSoul('relic_qingming_case') && modifiers.sig > 0) {
      attackerSide.skillSpeedUntil = Math.max(attackerSide.skillSpeedUntil, now + 5);
      attackerSide.skillSpeedBonus = Math.max(attackerSide.skillSpeedBonus, 0.14 * modifiers.sig);
    }
  }
  const attackerLoss = (troops: number) => { if (!army.spectral) attackLoss(battle, army.side, troops, 1.6); };
  if (army.troops <= 0) return;
  if (target.shieldUntil > now) {
    attackerLoss(army.troops);
    inscribe(battle, target, '金钟挡下');
    return;
  }

  const globe = target.owner === 'neutral' && attackerSide.firstNeutral && modifiers.supply?.id === 'vein_globe';
  const fortPierced = flank && fort(target) && modifiers.hasSoul('relic_roaring_sword') ? 0.80 : 1;
  const towerMarkedMult = target.towerMarkedUntil > now && modifiers.hasSoul('relic_taixu_blade') ? 1.14 : 1;
  const ratio = attack(battle, army.side) * towerMarkedMult * (flank ? flankPower(battle, army.side) : 1) *
    (flank && zoneAt(battle, target, 'metal_vein') ? 1.10 : 1) * (army.surgeUntil > now ? 1.22 : 1) *
    (1 + exploit(battle, army.side, target)) * (banner ? 1 + RTS_SECT_SEALS.blitz.attack : 1) /
    (defense(battle, target) * fortPierced * (globe ? 1 - RTS_SUPPLY_EFFECTS.vein_globe.captureDiscount : 1));
  const cloudExtraPen = flank && modifiers.hasSoul('relic_cloud_sword') && modifiers.sig > 0
    ? (flankRoutes >= 3 ? 2 : 1) : 0;
  const penetration = (flank ? modifiers.relicSwordPen : 0) + cloudExtraPen;
  let damage = army.troops * ratio + penetration;
  if (target.wardTroops > 0) {
    const absorbed = Math.min(target.wardTroops, damage);
    target.wardTroops -= absorbed;
    damage -= absorbed;
  }
  if (modifiers.hasSoul('relic_jiuyou_blade') || modifiers.hasSoul('legendary:toxin')) {
    target.minorBlightUntil = Math.max(target.minorBlightUntil, now + (modifiers.hasSoul('relic_jiuyou_blade') ? 2.5 : 2));
  }
  const execThreshold = modifiers.hasSoul('relic_qingming_case') ? 4 : modifiers.hasSoul('legendary:execution') ? 3 : 0;
  const survivedTroops = target.troops - damage;
  if (survivedTroops > 0 && !(execThreshold > 0 && target.owner !== 'neutral' && survivedTroops <= execThreshold)) {
    target.troops = survivedTroops;
    recordLoss(battle, damage, target.owner);
    if (target.owner !== 'neutral' && target.blightedUntil > now && modifiers.hasSoul('relic_venom_gourd') && modifiers.sig > 0) {
      addFaith(battle, army.side, (damage / 4) * 3 * modifiers.sig);
    }
    attackerLoss(army.troops);
    return;
  }

  const oldOwner = target.owner;
  const spent = Math.max(0, target.troops - penetration) / ratio;
  recordLoss(battle, target.troops, oldOwner);
  attackerLoss(spent);
  if (oldOwner === 'neutral') attackerSide.firstNeutral = false;
  else {
    morale(battle, oldOwner, -80);
    addSectQi(battle, oldOwner, 10);
    const blitz = doctrine(battle, army.side, 'blitz');
    if (blitz) {
      const stolen = Math.min(battle.sides[oldOwner].faith, RTS_DOCTRINES.blitz.lootFaith * blitz);
      battle.sides[oldOwner].faith -= stolen;
      addFaith(battle, army.side, stolen);
      attackerSide.lootRush = { x: target.x, y: target.y, until: now + RTS_DOCTRINES.blitz.rushSec * blitz };
      if (chanting(target, now)) {
        battle.counts[army.side].greedCaptures++;
        if (modifiers.hasSoul('relic_danhuo_fan') && modifiers.sig > 0) addSectQi(battle, army.side, Math.round(12 * modifiers.sig));
      }
    }
    if (attackerSide.firstEnemyCapture) {
      attackerSide.firstEnemyCapture = false;
      if (modifiers.hasSoul('relic_jade_thunder_chime') && modifiers.sig > 0) {
        attackerSide.skillSpeedUntil = Math.max(attackerSide.skillSpeedUntil, now + 3.5);
        attackerSide.skillSpeedBonus = Math.max(attackerSide.skillSpeedBonus, 0.25 * modifiers.sig);
      }
    }
    if (modifiers.hasSoul('relic_venom_gourd')) {
      const nearbyEnemy = Object.values(battle.nodes)
        .filter((n) => hostileTo(n.owner, army.side) && n.id !== target.id && n.kind === 'camp')
        .sort((a, b) => distance(a, target) - distance(b, target))[0];
      if (nearbyEnemy) nearbyEnemy.blightedUntil = Math.max(nearbyEnemy.blightedUntil, now + 4);
    }
    if (now <= 60 && now - target.lastUpgradeAt <= 12 && target.kind === 'camp') battle.counts[oldOwner].earlyCampUpgradesPunished++;
  }
  morale(battle, army.side, oldOwner === 'neutral' ? RTS_MORALE.neutralCapture : RTS_MORALE.hostileCapture);
  if (target.kind === 'forge' || target.kind === 'shrine' || target.kind === 'pass' || target.kind === 'portal') addSectQi(battle, army.side, 12);

  const priorLevel = target.level;
  const recaptureWindow = modifiers.hasSoul('relic_star_sail') ? 1.8 : 1;
  const recapture = now - target.lastCaptureTime <= recaptureWindow + 1e-9 && target.previousOwner === army.side;
  let feedback = '夺脉';
  if (recapture) {
    feedback = '一息护脉';
    target.level = Math.min(RTS_NODES[target.kind].capacity.length, Math.max(target.level, target.previousLevel));
    battle.counts[army.side].recaptureCount++;
    addSectQi(battle, army.side, 18);
    if (army.side === 'player') battle.recaptureTriggered = true;
  } else if (target.level > 1) {
    target.level--;
    feedback = '破阵降阶';
  }
  target.lastCaptureTime = now;
  target.previousOwner = oldOwner;
  target.previousLevel = priorLevel;
  target.owner = army.side;
  target.holy = null;
  const remaining = Math.max(.5, army.troops - spent);
  const mingwangExtra = recapture && modifiers.hasSoul('relic_mingwang_staff') && modifiers.sig > 0 ? 0.10 * modifiers.sig : 0;
  const spearRefund = oldOwner !== 'neutral' && modifiers.hasSoul('relic_jiuxiao_spear') && modifiers.sig > 0 ? Math.round(2 * modifiers.sig) : 0;
  const siphonRefund = oldOwner !== 'neutral' && modifiers.hasSoul('legendary:siphon') ? 1.5 : 0;
  target.troops = remaining + (recapture ? remaining * (RTS_DOCTRINES.bloom.recapture * doctrine(battle, army.side, 'bloom') + mingwangExtra) : 0) +
    spearRefund + siphonRefund;
  if (modifiers.hasSoul('relic_tianji_sword') || modifiers.hasSoul('legendary:stone_rain')) {
    const hq = Object.values(battle.nodes).find((n) => n.owner === army.side && n.hq);
    if (hq) hq.troops += modifiers.hasSoul('relic_tianji_sword') ? 2 : 1.5;
  }
  if (modifiers.hasSoul('legendary:red_dash')) {
    attackerSide.skillSpeedUntil = Math.max(attackerSide.skillSpeedUntil, now + 2.5);
    attackerSide.skillSpeedBonus = Math.max(attackerSide.skillSpeedBonus, 0.10);
  }
  target.hits = [];
  target.lastDefense = -Infinity;
  target.defenseLoad = 0;
  target.lastUpgradeAt = -Infinity;
  target.rallyTo = null;
  target.frozenUntil = target.disabledUntil = target.growthUntil = target.sealGrowthUntil = target.blightedUntil = 0;
  target.burnUntil = target.minorBlightUntil = target.slowLaunchUntil = target.towerMarkedUntil = 0;
  target.wardTroops = target.sealShieldRefund = 0;
  target.shieldUntil = oldOwner !== 'neutral' && modifiers.hasSoul('legendary:kill_shield') ? now + 2 : 0;
  target.reforge = target.holyRite = null;
  target.shots = 0;
  if (target.kind === 'tower') target.nextShot = now + RTS_TOWER.intervals[target.level - 1];
  battle.orders = battle.orders.filter((order) => order.from !== target.id);
  collectSurge(battle, target);
  inscribe(battle, target, feedback, army.side);
}

function useAiSkill(battle: RtsBattle, side: RtsSide, ai: RtsAi, owned: RtsNode[], hostile: RtsNode[]) {
  const now = battle.time;
  const outgoing = battle.armies.filter((army) => !army.demon && army.side === side && hostileTo(battle.nodes[army.to].owner, side));
  const incoming = battle.armies.filter((army) => (army.demon ? army.side === side : army.side !== side) && battle.nodes[army.to].owner === side);
  const threat = owned.map((node) => ({
    node, load: incoming.reduce((sum, army) => sum + (army.to === node.id ? army.troops : 0), 0),
  })).sort((a, b) => b.load - a.load)[0];
  const siege = hostile.find((node) => outgoing.some((army) => army.to === node.id) && node.shieldUntil <= now);
  const hostileTower = hostile.find((node) => node.kind === 'tower' && node.frozenUntil <= now &&
    node.disabledUntil <= now && outgoing.some((army) => !army.portal && distance(armyPosition(army), node) <= RTS_TOWER.range + 5));
  if (threat.load >= 12 || (outgoing.length >= 3 && (siege?.hq || now > battle.rushAt))) useSovereignCommand(battle, side);
  if (sectSealReady(battle, side)) {
    const build = battle.sides[side];
    const target = build.doctrine === 'fortress' ? threat.node :
      siege ?? hostile.find((node) => chargingTarget(battle, node) || node.hq) ?? hostile[0];
    if (build.doctrine === 'bloom') castSectSeal(battle, undefined, side);
    else if (target) castSectSeal(battle, target.id, side);
  }
  let minor: string | undefined;
  let major: string | undefined;
  let useGlobal = false;
  let urgent = false;

  switch (ai) {
    case 'rusher':
      minor = outgoing.find((army) => army.surgeUntil <= now)?.to;
      major = (siege ?? hostile.filter((node) => node.shieldUntil <= now).sort((a, b) => b.troops - a.troops)[0])?.id;
      break;
    case 'breaker':
      minor = (siege ?? hostileTower)?.id;
      useGlobal = owned.some((node) => node.kind === 'camp' && nodeCapacity(battle, node) - node.troops >= 5);
      break;
    case 'turtle':
      if (threat.load >= 6 && threat.node.shieldUntil <= now) {
        minor = threat.node.id;
        urgent = true;
      }
      major = owned.find((node) => node.kind === 'camp' && validSkillTarget(battle, 'major', node.id, side))?.id;
      break;
    case 'flanker': {
      const counter = hostileTower ?? hostile.find((node) => node.frozenUntil <= now &&
        incoming.some((army) => army.from === node.id && battle.nodes[army.to].troops < 14));
      minor = (counter ?? hostile.find((node) => node.kind === 'shrine' && node.frozenUntil <= now) ??
        (siege && siege.frozenUntil <= now ? siege : undefined))?.id;
      urgent = counter !== undefined || (minor !== undefined && threat.load >= 6 && threat.node.troops < 14);
      useGlobal = incoming.reduce((sum, army) => sum + army.troops, 0) >= 6;
      break;
    }
    case 'attrition':
      minor = owned.find((node) => node.kind === 'camp' && node.growthUntil <= now &&
        nodeCapacity(battle, node) - node.troops >= 12 && operational(node, now))?.id;
      if (battle.losses.reduce((sum, loss) => sum + loss.troops, 0) >= 16) {
        major = owned.find((node) => nodeCapacity(battle, node) - node.troops >= 6)?.id;
      }
      break;
  }

  if (urgent && castCommanderSkill(battle, 'minor', minor, side)) return;
  const hasMajor = major !== undefined || useGlobal;
  const minorReady = minor !== undefined && skillReady(battle, 'minor', side);
  const majorReady = hasMajor && skillReady(battle, 'major', side);
  const { faith, readyAt } = battle.sides[side];
  if ((battle.rushed || (ai === 'flanker' && tier(battle, side) <= 1)) && minor !== undefined && hasMajor && !urgent && faith >= 110) {
    if (minorReady && majorReady && faith >= RTS_SKILLS.minor.cost + RTS_SKILLS.major.cost) {
      if (ai === 'rusher') {
        castCommanderSkill(battle, 'major', major, side);
        castCommanderSkill(battle, 'minor', minor, side);
      } else {
        castCommanderSkill(battle, 'minor', minor, side);
        castCommanderSkill(battle, 'major', major, side);
      }
      return;
    }
    if ((minorReady && readyAt.major - now <= 2.5) || (majorReady && readyAt.minor - now <= 2.5)) return;
  }
  if (majorReady && castCommanderSkill(battle, 'major', major, side)) return;
  if (minorReady) castCommanderSkill(battle, 'minor', minor, side);
}

function chargingTarget(battle: RtsBattle, node: RtsNode) {
  return battle.time <= 75 && node.owner === 'player' && node.troops < 14 && chanting(node, battle.time);
}

function surgeUrgency(battle: RtsBattle, nodeId: string) {
  return (battle.activeSurges[nodeId] ?? 0) > battle.time ||
    rtsMap(battle.mapId).mutators?.spiritSurges?.some((surge) =>
      surge.nodeIds.includes(nodeId) && surge.intervalSec - battle.time % surge.intervalSec <= surge.warnSec);
}

function runAi(battle: RtsBattle, side: RtsSide, ai: RtsAi) {
  const nodes = Object.values(battle.nodes);
  const owned = nodes.filter((node) => node.owner === side);
  if (!owned.length) return;
  const hostile = nodes.filter((node) => hostileTo(node.owner, side));
  useAiSkill(battle, side, ai, owned, hostile);
  const build = battle.sides[side];
  const { authorities } = build.modifiers;
  const sources = owned.filter((node) => node.troops >= 6 && operational(node, battle.time) && launchReady(battle, node) &&
    !battle.orders.some((order) => order.from === node.id));
  const underAttack = (node: RtsNode) => battle.armies.some((army) => army.to === node.id && (army.demon ? army.side === side : army.side !== side));
  const frontline = (node: RtsNode) => Math.min(...nodes.filter((target) => target.owner !== side).map((target) => battle.groundRoutes[node.id][target.id]));
  const camps = owned.filter((node) => node.kind === 'camp').length;
  const greedy = (ai === 'rusher' || ai === 'breaker') && hostile.some((node) => chargingTarget(battle, node));
  const safeSources = sources.filter((node) => !underAttack(node) || node.troops >= 30);
  const threatened = owned.find((node) => underAttack(node) && node.troops < 12);
  if (threatened) {
    const reserve = safeSources.find((node) => node.troops >= 20 && marchRoute(battle, node.id, threatened.id, side, true));
    if (reserve && dispatchTroops(battle, reserve.id, threatened.id, .25, side)) return;
  }

  if (!greedy && !nodes.some((node) => node.owner !== side && surgeUrgency(battle, node.id))) {
    const safe = sources.filter((node) => !underAttack(node));
    if (authorities.allowHolyBuild) {
      const preferred = { rusher: 'void_forge', breaker: 'void_forge', turtle: 'slayer_tower', flanker: 'slayer_tower', attrition: 'imperial_camp' } as const;
      const eligible = safe.filter((node) => canAscendHolyBuilding(battle, node, side) && node.troops >= RTS_HOLY_COST + 4);
      const holy = eligible.find((node) => holyBuildingFor(node) === preferred[ai]) ?? eligible[0];
      if (holy && ascendHolyBuilding(battle, holy.id, side)) return;
    }
    if (authorities.allowReforge && camps >= 3) {
      const count = (kind: RtsReforgeKind) => owned.filter((node) => node.kind === kind || node.reforge?.kind === kind).length;
      const tower = ai === 'turtle' ? count('tower') < 3 : count('tower') < 1;
      const forge = count('forge') < (ai === 'breaker' || ai === 'rusher' ? 3 : 2);
      const outposts = safe.filter((node) => node.kind === 'camp' && !node.hq && !node.holy);
      const atFront = outposts.filter((node) => frontline(node) <= 56).sort((a, b) => frontline(a) - frontline(b));
      const atRear = outposts.sort((a, b) => frontline(b) - frontline(a));
      const options = ai === 'turtle' || ai === 'flanker' ? ['tower', 'forge'] as const : ['forge', 'tower'] as const;
      for (const kind of options) {
        if (!(kind === 'tower' ? tower : forge)) continue;
        const site = (kind === 'tower' ? atFront : atRear).find((node) => node.troops >= conversionCost(battle, node, kind) + 5);
        if (site && reforgeNode(battle, site.id, kind, side)) return;
      }
    }
    const upgrade = safe.find((node) => (node.kind === 'camp' || (authorities.allowHolyBuild && node.kind === 'tower')) &&
      (owned.length >= 3 || ai === 'attrition') && node.troops >= (upgradeCost(battle, node) ?? Infinity) + (ai === 'attrition' ? 8 : 16));
    if (upgrade && upgradeNode(battle, upgrade.id, side)) return;
    if (authorities.allowRally) {
      for (const from of owned.filter((node) => node.kind === 'camp' && !node.rallyTo)) {
        const to = owned.filter((node) => node.kind === 'camp' && frontline(node) + 8 < frontline(from) &&
          rallyRoute(battle, from.id, node.id, side)).sort((a, b) => battle.groundRoutes[from.id][a.id] - battle.groundRoutes[from.id][b.id])[0];
        if (to) setRally(battle, from.id, to.id, side);
      }
    }
  }

  const power = attack(battle, side);
  const plans = nodes.filter((target) => target.owner !== side && target.shieldUntil <= battle.time).map((target) => {
    const waves = battle.armies.filter((army) => !army.demon && army.side === side && army.to === target.id);
    const inFlight = waves.reduce((sum, army) => sum + army.troops, 0) + battle.orders.reduce((sum, order) =>
      sum + (order.side === side && order.to === target.id ? order.remaining : 0), 0);
    const used = new Set(waves.map((army) => army.from));
    const weak = (ai === 'rusher' || ai === 'breaker') && chargingTarget(battle, target);
    const routes = [];
    for (const from of safeSources) {
      if (used.has(from.id)) continue;
      const route = marchRoute(battle, from.id, target.id, side, true);
      if (!route) continue;
      const transitDelay = (route.transit ?? []).reduce((seconds, { id }) =>
        seconds + (transitRule(battle, battle.nodes[id], side)?.delay ?? 0), 0);
      const eta = travelTime(battle, route, side) / (route.portal ? 1 : marchSpeed(battle, side)) + transitDelay;
      routes.push({ from, eta, route });
    }
    routes.sort((a, b) => (b.from.troops - b.eta * 2) - (a.from.troops - a.eta * 2));
    const guard = defense(battle, target);
    const burden = target.troops * guard / (power * (1 + exploit(battle, side, target)));
    const resource = target.kind === 'forge' || target.kind === 'shrine';
    const priority = (target.owner === 'neutral' ? (ai === 'rusher' ? 11 : 7) : 5) + (resource ? 13 : 0) +
      (target.kind === 'camp' ? 7 : 0) + (ai === 'rusher' && target.kind === 'shrine' ? 6 : 0) +
      (ai === 'flanker' && (target.kind === 'portal' || routes.some(({ route }) => route.portal)) ? 16 : 0) +
      (ai === 'breaker' && routes.length > 1 ? 8 : 0) + (weak ? 22 : 0) +
      (surgeUrgency(battle, target.id) ? 32 : 0) + (ai === 'flanker' && target.kind === 'shrine' ? 11 : 0) +
      (target.hq ? 8 : 0) - burden * 0.38 - (routes[0]?.eta ?? 0) * 2;
    return { target, routes, burden, guard, priority, waves, inFlight, used, weak };
  }).filter(({ routes }) => routes.length > 0).sort((a, b) => b.priority - a.priority);

  for (const { target, routes, burden, guard, waves, inFlight, used, weak } of plans) {
    const first = routes[0];
    const needed = burden + 1 + first.eta * nodeProduction(battle, target, battle.time) * guard / power;
    const arrivals = ({ from, route }: typeof first, ratio: RtsRatio) =>
      troopsPastPasses(battle, route, side, dispatchCount(from, ratio));
    if (inFlight > 0) {
      if (used.size > 1 || inFlight > needed * (guard >= 1.25 ? 1.15 : 1) || target.owner === 'neutral') continue;
      const second = routes.find((source) => {
        const reinforcements = arrivals(source, .75);
        return reinforcements > 0 && (inFlight + reinforcements) * flankPower(battle, side) > needed &&
          waves.some((wave) => Math.abs(wave.travel * (1 - wave.progress) / (wave.portal ? 1 : marchSpeed(battle, side)) - source.eta)
            <= flankWindow(battle, side));
      });
      if (second && dispatchTroops(battle, second.from.id, target.id, 0.75, side)) return;
      continue;
    }
    const firstArrival = arrivals(first, .75);
    if (target.owner !== 'neutral' && firstArrival > 0) {
      const partner = routes.slice(1).find((source) => {
        const reinforcements = arrivals(source, .75);
        return reinforcements > 0 && Math.abs(source.eta - first.eta) <= flankWindow(battle, side) &&
          (firstArrival + reinforcements) * flankPower(battle, side) > needed;
      });
      if (partner && (ai === 'breaker' || weak || firstArrival <= needed)) {
        dispatchTroops(battle, first.from.id, target.id, 0.75, side);
        dispatchTroops(battle, partner.from.id, target.id, 0.75, side);
        return;
      }
    }
    const ratio = ([0.5, 0.75, 1] as const).find((value) => arrivals(first, value) > needed &&
      (value !== 1 || weak || (ai === 'rusher' && target.owner === 'neutral') || (first.from.troops >= 30 && owned.length > 1)));
    if (ratio && dispatchTroops(battle, first.from.id, target.id, ratio, side)) return;
  }

  for (const from of safeSources) {
    if (from.troops < 18) continue;
    const to = owned.find((node) => from.troops > node.troops + 8 && canDispatch(battle, from, node, side) &&
      !battle.armies.some((army) => army.side === side && army.to === node.id) &&
      (underAttack(node) || (node.troops < 14 && frontline(node) + 17 < frontline(from))));
    if (to && dispatchTroops(battle, from.id, to.id, 0.5, side)) return;
  }
}

export function sideTotals(battle: RtsBattle, side: RtsSide) {
  const owned = Object.values(battle.nodes).filter((node) => node.owner === side);
  const troops = owned.reduce((total, node) => total + node.troops, 0) +
    battle.armies.reduce((total, army) => total + (army.side === side && !army.demon && !army.spectral ? army.troops : 0), 0);
  return { nodes: owned.length, troops };
}

function settle(battle: RtsBattle) {
  if (battle.drill) {
    const counts = battle.counts.player;
    const target = battle.nodes[battle.drill.target];
    const holds = target.owner === 'player';
    const passed = (() => {
      switch (battle.drill.objective) {
        case 'flank': return holds && counts.flankCount >= 1;
        case 'forge': return holds && forgeCount(battle, 'player') >= 2;
        case 'recapture': return holds && target.level === 3 && (counts.recaptureCount >= 1 || counts.defenseMoraleCount >= 1);
        case 'lament': return holds && counts.lamentFaithGained > 0 && counts.skillsCast >= 2 &&
          battle.nodes[battle.drill.target].lastCaptureTime <= battle.time && battle.sides.player.readyAt.minor > 0 && battle.sides.player.readyAt.major > 0;
        case 'rush': return holds && counts.greedCaptures >= 1 && counts.skillsCast >= 1;
      }
    })();
    if (passed) battle.result = 'player';
    else if (battle.time >= battle.duration || sideTotals(battle, 'player').nodes === 0) battle.result = 'enemy';
    return;
  }
  const standings = battle.activeSides.map((side) => ({ side, ...sideTotals(battle, side) }));
  const holding = standings.filter(({ nodes }) => nodes > 0);
  if (holding.length <= 1) {
    battle.result = holding[0]?.side ?? 'draw';
  } else if (battle.time >= battle.duration || standings[0].nodes === 0) {
    const nodeTotal = standings.reduce((sum, entry) => sum + entry.nodes, 0);
    const troopTotal = standings.reduce((sum, entry) => sum + entry.troops, 0);
    const ranked = holding.map((entry) => ({ side: entry.side,
      score: 0.7 * entry.nodes / nodeTotal + (troopTotal > 0 ? 0.3 * entry.troops / troopTotal : 0),
    })).sort((a, b) => b.score - a.score);
    battle.result = standings[0].nodes === 0 || ranked[0].score - ranked[1].score > 1e-9 ? ranked[0].side : 'draw';
  }
}

function enterRush(battle: RtsBattle) {
  battle.rushed = true;
  battle.effects.push({ type: 'rush', at: battle.time });
  for (const side of battle.activeSides) {
    const { readyAt } = battle.sides[side];
    for (const slot of ['minor', 'major'] as const) {
      if (readyAt[slot] > battle.rushAt) readyAt[slot] = battle.rushAt + (readyAt[slot] - battle.rushAt) * 0.5;
    }
  }
}

export function activeTowerRange(battle: RtsBattle, node: RtsNode) {
  if (node.kind !== 'tower' || node.owner === 'neutral' || node.disabledUntil > battle.time || !operational(node, battle.time)) return 0;
  const { modifiers } = battle.sides[node.owner];
  return RTS_TOWER.range * modifiers.traitValue('spirit_eye', 'towerRange', 1) *
    (modifiers.hasSoul('relic_star_cannon') ? 1.15 : 1) *
    (node.holy === 'slayer_tower' ? 1 + RTS_HOLY_BUILDINGS.slayer_tower.range : 1);
}

function fireTowers(battle: RtsBattle, nodes: RtsNode[]) {
  for (const tower of nodes) {
    if (tower.owner === 'neutral' || tower.nextShot > battle.time) continue;
    const range = activeTowerRange(battle, tower);
    if (!range) continue;
    const { modifiers } = battle.sides[tower.owner];
    const inRange = battle.armies.filter((army) => (army.demon ? army.side === tower.owner : army.side !== tower.owner) && army.troops > 0 && !army.portal &&
      distance(armyPosition(army), tower) <= range);
    const target = inRange[0];
    if (!target) continue;
    const spec = RTS_HOLY_BUILDINGS.slayer_tower;
    const shotNo = ++tower.shots;
    const pierce = shotNo % spec.every === 0 && tower.holy === 'slayer_tower';
    const hitArmy = (victim: MarchWave, dmg: number) => {
      const killed = Math.min(dmg, victim.troops);
      victim.troops -= killed;
      if (!victim.demon && !victim.spectral) attackLoss(battle, victim.side, killed, 2.5, battle.nodes[victim.to].owner !== victim.side);
      morale(battle, tower.owner as RtsSide, 2.5 * killed);
      if (modifiers.hasSoul('relic_taixu_blade') && battle.nodes[victim.from]?.owner === victim.side) {
        battle.nodes[victim.from].towerMarkedUntil = Math.max(battle.nodes[victim.from].towerMarkedUntil, battle.time + 4);
      }
      const impact = armyPosition(victim);
      battle.effects.push({ type: 'shot', at: battle.time, from: tower.id, side: tower.owner as RtsSide, x: impact.x, y: impact.y });
    };
    if (pierce) {
      target.slowUntil = Math.max(target.slowUntil, battle.time + spec.slowSec);
      target.slowedBy = Math.min(target.slowedBy ?? 1, .5);
    }
    hitArmy(target, pierce ? spec.damage : 1);
    const bounceEvery = modifiers.hasSoul('relic_zhoutian_ruler') && modifiers.sig > 0 ? 4
      : modifiers.hasSoul('legendary:chain') ? 5 : 0;
    if (bounceEvery > 0 && shotNo % bounceEvery === 0 && inRange[1]) {
      hitArmy(inRange[1], 1);
    }
    tower.nextShot = battle.time + RTS_TOWER.intervals[tower.level - 1] / modifiers.traitValue('spirit_eye', 'towerRate', 1);
  }
}

function march(battle: RtsBattle, army: MarchWave, start: number, now: number) {
  const speed = army.portal || army.demon ? 1 :
    marchSpeed(battle, army.side) * fieldSpeed(battle, army, start) * (army.surgeUntil > start ? SURGE_SPEED : 1);
  const slow = army.slowUntil > start ? army.slowedBy ?? SLOWED_SPEED : 1;
  const distanceBefore = army.progress * army.length;
  army.progress = Math.min(1, army.progress + (now - start) * speed * slow / army.travel);
  const distanceAfter = army.progress * army.length;
  for (const leg of army.transit ?? []) {
    if (leg.distance <= distanceBefore || leg.distance > distanceAfter || army.troops <= 0) continue;
    const node = battle.nodes[leg.id];
    if (!guardedPass(battle, node, army.side)) continue;
    const defenderCanon = node.owner !== 'neutral' && battle.sides[node.owner].modifiers.hasSoul('relic_star_cannon') ? 1 : 0;
    const attackerSpear = battle.sides[army.side].modifiers.hasSoul('relic_jiuxiao_spear') ? 0.5 : 1;
    const killed = Math.min(army.troops, (RTS_TRANSIT.guardedPass.losses + defenderCanon) * attackerSpear);
    army.troops -= killed;
    attackLoss(battle, army.side, killed, 1.6);
    inscribe(battle, node, '关隘截击');
  }
}

function elapsedInterval(start: number, now: number, interval: number) {
  return Math.floor((now + 1e-9) / interval) > Math.floor((start + 1e-9) / interval);
}

function updateMapEvents(battle: RtsBattle, nodes: RtsNode[], start: number) {
  const { mutators } = rtsMap(battle.mapId);
  const now = battle.time;
  const alerts: RtsAlertEvent[] = [];
  const alert = (id: string, kind: RtsAlertEvent['kind'], { x, y }: RtsPoint) => alerts.push({ id, kind, worldX: x, worldY: y });
  for (const bridge of mutators?.tideBridges ?? []) {
    const id = bridge.waypointId;
    const cycle = bridge.openSec + bridge.closedSec;
    const phase = (now + (bridge.phaseOffset ?? 0)) % cycle;
    if (tideBridgeState(battle, id) === 'warning' || phase >= cycle - 5) alert(id, 'tide', battle.routeGraph.points[id]);
  }
  for (const surge of mutators?.spiritSurges ?? []) {
    for (const id of surge.nodeIds) {
      if (elapsedInterval(start, now, surge.intervalSec)) {
        battle.activeSurges[id] = now + 8;
        collectSurge(battle, battle.nodes[id]);
      }
      if (battle.activeSurges[id] > 0 && battle.activeSurges[id] <= now) delete battle.activeSurges[id];
      if (surgeUrgency(battle, id)) alert(id, 'surge', battle.nodes[id]);
    }
  }
  for (const nest of mutators?.demonNests ?? []) {
    if (!elapsedInterval(start, now, nest.intervalSec)) continue;
    const leading = battle.activeSides.map((side) => ({ side, ...sideTotals(battle, side) }))
      .sort((a, b) => b.troops - a.troops)[0]?.side;
    const eligible = nodes.filter((node) => node.owner === leading && node.kind === 'camp' &&
      (!nest.targetNodeIds || nest.targetNodeIds.includes(node.id)));
    const frontier = eligible.filter((node) => battle.routeGraph.neighbors[node.id].some(({ to }) =>
      battle.nodes[to]?.owner !== leading));
    const targets = (frontier.length ? frontier : eligible).sort((a, b) => a.troops - b.troops).slice(0, eligible.length >= 4 ? 2 : 1);
    for (const target of targets) {
      const length = distance(nest, target);
      battle.armies.push({ id: battle.nextArmy++, side: leading, from: nest.id, to: target.id, troops: nest.troops,
        path: [nest, target], length, travel: Math.max(1.5, length / 16), portal: false, progress: 0, surgeUntil: 0, slowUntil: 0, demon: true });
    }
  }
  for (const zone of mutators?.zones ?? []) {
    if (zone.kind !== 'thunder_ridge') continue;
    const target = nodes.filter((node) => ((node.x - zone.x) / zone.rx) ** 2 + ((node.y - zone.y) / zone.ry) ** 2 <= 1)
      .sort((a, b) => b.troops - a.troops)[0];
    if (!target) continue;
    if (elapsedInterval(start, now, 28)) {
      const killed = target.troops * .18;
      target.troops -= killed;
      recordLoss(battle, killed, target.owner);
      inscribe(battle, target, '劫雷劈落', 'neutral');
    } else if (now % 28 > 23) alert(zone.id, 'surge', target);
  }
  const dangers = new Set<string>();
  for (const army of battle.armies) {
    if ((army.demon ? army.side !== 'player' : army.side === 'player') || battle.nodes[army.to].owner !== 'player' || dangers.has(army.to)) continue;
    dangers.add(army.to);
    alert(army.to, army.portal ? 'portal' : 'danger', battle.nodes[army.to]);
  }
  battle.alerts = alerts;
}

export function stepSectRts(battle: RtsBattle, dt: number) {
  if (battle.result) return;
  const start = battle.time;
  const now = Math.min(battle.duration, Math.round((start + dt) * 10000) / 10000);
  battle.time = now;
  battle.effects = battle.effects.filter((effect) => effect.at > now - 1.1);
  battle.losses = battle.losses.filter((loss) => loss.at >= now - 8);
  const nodes = Object.values(battle.nodes);
  updateMapEvents(battle, nodes, start);
  const incomeTime = (from: number) => Math.max(0, now - from) + Math.max(0, now - Math.max(from, battle.rushAt));
  for (const side of battle.activeSides) {
    const sideInfo = battle.sides[side];
    const { modifiers, lastAction } = sideInfo;
    const idle = Math.max(0, now - Math.max(start, lastAction + modifiers.traitValue('river_heart', 'idleDelay', 6)));
    const jadeDecay = modifiers.hasSoul('relic_hidden_jade') ? 0.60 : 1;
    morale(battle, side, -idle * 7 * modifiers.traitValue('river_heart', 'moraleDecay', 1) * jadeDecay);
    addSectQi(battle, side, now - start);
    interruptBannerChants(battle, side, nodes);

    let income = 2.5 * incomeTime(start);
    if (side === 'player') income += battle.faithIncomeBonus * Math.max(0, Math.min(now, 20) - start);
    if (modifiers.hasSoul('relic_sun_furnace')) income += forgeCount(battle, side) * 0.2 * (now - start);
    for (const node of nodes) {
      if (node.owner === side && (node.kind === 'shrine' || zoneAt(battle, node, 'frost_mist'))) {
        const active = incomeTime(Math.max(start, node.frozenUntil));
        const cold = zoneAt(battle, node, 'frost_mist');
        if (node.kind === 'shrine') income += (3 + RTS_DOCTRINES.arcane.shrineFaith * doctrine(battle, side, 'arcane')) * active * (cold ? 1.25 : 1);
        else if (cold) income += .25 * active / Math.max(1, nodes.filter((site) => site.owner === side).length);
      }
    }
    addFaith(battle, side, income);

    // Periodic relic souls
    if (now + 1e-9 >= sideInfo.nextRelicPulseAt) {
      const owned = nodes.filter((n) => n.owner === side);
      const hostile = nodes.filter((n) => hostileTo(n.owner, side));
      if (modifiers.hasSoul('relic_shennian_sword') || modifiers.hasSoul('legendary:puppet')) {
        const isSig = modifiers.hasSoul('relic_shennian_sword');
        sideInfo.nextRelicPulseAt = now + (isSig ? 8 : 10);
        const fullCamp = owned.find((n) => n.kind === 'camp' && n.troops >= nodeCapacity(battle, n) - 0.5 && operational(n, now));
        const target = fullCamp && hostile.sort((a, b) => distance(fullCamp, a) - distance(fullCamp, b))[0];
        if (fullCamp && target) {
          const len = distance(fullCamp, target);
          battle.armies.push({
            id: battle.nextArmy++, side, from: fullCamp.id, to: target.id, troops: isSig ? 2 : 1.5, progress: 0,
            path: [fullCamp, target], length: len, travel: Math.max(0.8, len / RTS_MARCH.speed), portal: false,
            spectral: true, puppet: true, surgeUntil: 0, slowUntil: 0,
          });
        }
      } else if (modifiers.hasSoul('relic_moon_bell') || modifiers.hasSoul('legendary:pulse')) {
        const isBell = modifiers.hasSoul('relic_moon_bell');
        sideInfo.nextRelicPulseAt = now + (isBell ? 12 : 16);
        const weakCamp = owned.filter((n) => n.kind === 'camp').sort((a, b) => a.troops - b.troops)[0];
        if (weakCamp) weakCamp.troops += isBell ? 2 : 1.5;
      } else if (modifiers.hasSoul('relic_mingwang_staff')) {
        sideInfo.nextRelicPulseAt = now + 18;
        for (const n of owned) {
          if (n.kind === 'camp' && n.troops >= nodeCapacity(battle, n) - 0.5) n.wardTroops = Math.max(n.wardTroops, 3);
        }
      } else if (modifiers.hasSoul('relic_dusk_brocade')) {
        sideInfo.nextRelicPulseAt = now + 10;
        const hq = owned.find((n) => n.hq) ?? owned[0];
        const recentLoss = battle.losses.reduce((s, l) => s + (l.side === side && l.at >= now - 8 ? l.troops : 0), 0);
        if (hq && recentLoss > 0) {
          const pct = modifiers.sig > 0 ? 0.14 : 0.08;
          hq.troops += recentLoss * pct;
          if (modifiers.sig > 0) morale(battle, side, 10);
        }
      } else if (modifiers.hasSoul('legendary:thunder_echo')) {
        sideInfo.nextRelicPulseAt = now + 18;
        const hq = owned.find((n) => n.hq) ?? owned[0];
        const target = hq && hostile.filter((n) => n.shieldUntil <= now).sort((a, b) => distance(hq, a) - distance(hq, b))[0];
        if (target && target.troops > 1) {
          const dmg = Math.min(target.troops - 0.5, 2);
          target.troops -= dmg;
          recordLoss(battle, dmg, target.owner);
          inscribe(battle, target, '雷鸣落劫', side);
        }
      } else {
        sideInfo.nextRelicPulseAt = Infinity;
      }
    }
  }
  if (!battle.rushed && now >= battle.rushAt) enterRush(battle);
  for (const node of nodes) {
    if (node.burnUntil > start && node.burnRate > 0 && node.owner !== 'neutral' && node.owner !== node.burnSide) {
      const burnDt = Math.max(0, Math.min(now, node.burnUntil) - start);
      const burned = Math.min(Math.max(0, node.troops - 0.5), node.burnRate * burnDt);
      if (burned > 0) {
        node.troops -= burned;
        recordLoss(battle, burned, node.owner);
      }
    }
    if (node.sealShieldRefund > 0 && node.shieldUntil <= now) {
      node.troops += node.sealShieldRefund;
      node.sealShieldRefund = 0;
    }
    const activeSince = Math.max(start, node.frozenUntil);
    const capacity = nodeCapacity(battle, node);
    if (activeSince < now && node.troops < capacity) {
      const produced = nodeProduction(battle, node, activeSince) * (now - activeSince);
      node.troops = Math.min(capacity, node.troops + produced);
    }
  }
  for (const order of battle.orders) {
    const origin = battle.nodes[order.from];
    const blockedUntil = Math.max(origin.frozenUntil, origin.reforge?.end ?? 0, origin.holyRite?.end ?? 0);
    order.next += Math.max(0, Math.min(blockedUntil, now) - start);
  }
  for (const node of nodes) {
    if (node.reforge && node.reforge.end <= now + 1e-9) {
      node.kind = node.reforge.kind;
      node.level = 1;
      node.reforge = null;
      if (node.owner !== 'neutral') battle.counts[node.owner].reforges++;
      node.nextShot = now + RTS_TOWER.intervals[0];
      morale(battle, node.owner as RtsSide, 30);
      inscribe(battle, node, '重铸完成');
    }
    if (node.holyRite && node.holyRite.end <= now + 1e-9 && node.owner !== 'neutral') {
      node.holy = node.holyRite.kind;
      node.holyRite = null;
      battle.counts[node.owner].holyBuiltCount++;
      inscribe(battle, node, RTS_HOLY_BUILDINGS[node.holy].name);
    }
  }
  for (const army of battle.armies) march(battle, army, start, now);
  fireTowers(battle, nodes);
  for (const army of battle.armies) {
    if (army.troops > 0 && army.progress >= 1) arrive(battle, army);
  }
  battle.armies = battle.armies.filter((army) => army.troops > 0 && army.progress < 1);
  const supplyRoutes = new Map<string, { to: string; side: RtsSide; route: MarchRoute }>();
  for (const node of nodes) {
    if (node.rallyTo === null || node.owner === 'neutral') continue;
    const route = rallyRoute(battle, node.id, node.rallyTo, node.owner);
    if (route) supplyRoutes.set(node.id, { to: node.rallyTo, side: node.owner, route });
    else if (battle.nodes[node.rallyTo].owner !== node.owner ||
      groundRoute(battle, node.id, node.rallyTo, node.owner, true).lengths[node.rallyTo] === undefined) node.rallyTo = null;
  }
  for (const order of battle.orders) {
    const origin = battle.nodes[order.from];
    if (order.rally && origin.rallyTo !== order.to) {
      order.remaining = 0;
      continue;
    }
    if (order.next > now + 1e-9 || !operational(origin, now) || !launchReady(battle, origin)) continue;
    const route = order.rally ? supplyRoutes.get(origin.id)?.route : marchRoute(battle, origin.id, order.to, order.side, order.side !== 'player');
    if (!route) {
      if (!order.rally && groundRoute(battle, origin.id, order.to, order.side, false).lengths[order.to] === undefined) order.remaining = 0;
      continue;
    }
    launch(battle, order, route);
    order.next += waveInterval(battle, order.side);
  }
  battle.orders = battle.orders.filter((order) => order.remaining > 0);
  for (const node of nodes) rewardDefense(battle, node);
  updateForgeRecords(battle);
  settle(battle);
  if (battle.result) return;
  for (const [from, { to, side, route }] of supplyRoutes) {
    const node = battle.nodes[from];
    if (node.nextRallyAt > now || !operational(node, now) || !launchReady(battle, node)) continue;
    if (battle.orders.some((order) => order.from === from)) continue;
    node.nextRallyAt = now + rallyInterval(battle, side);
    const overflow = Math.floor(node.troops - rallyReserve(battle, node));
    if (overflow > 0) issueOrder(battle, node, to, side, overflow, route, true);
  }
  if (now + 1e-9 >= battle.nextDecision) {
    runAi(battle, 'enemy', battle.ai);
    battle.nextDecision += now < RTS_AI_OPENING.seconds ? RTS_AI_OPENING.interval : battle.decisionInterval;
  }
  if (battle.rivalAi && now + 1e-9 >= battle.rivalDecision) {
    runAi(battle, 'rival', battle.rivalAi);
    battle.rivalDecision += now < RTS_AI_OPENING.seconds ? RTS_AI_OPENING.interval :
      RTS_AI_INTERVALS[Math.max(0, Math.min(6, battle.sides.rival.daoTier - 1))];
  }
}
