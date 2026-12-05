import {
  RTS_FAITH_CAP, RTS_NODES, RTS_SKILLS, RTS_TOWER, rtsMap,
  type RtsAi, type RtsBonus, type RtsMapId, type RtsNodeKind, type RtsOwner, type RtsRatio,
  type RtsRoot, type RtsSide, type RtsSkill,
} from '../data/sectRts';

export const RTS_STEP = 0.05;
export const RTS_DURATION = 180;
const AI_INTERVAL = 1.2;
const SIEGE_WINDOW = 2;
const FIRE_SPEED = 1.16;
const SIDES = ['player', 'enemy'] as const;
const otherSide = (side: RtsSide): RtsSide => side === 'player' ? 'enemy' : 'player';

export interface RtsNode {
  id: string;
  name: string;
  x: number;
  y: number;
  hq: boolean;
  kind: RtsNodeKind;
  owner: RtsOwner;
  level: number;
  troops: number;
  frozenUntil: number;
  disabledUntil: number;
  shieldUntil: number;
  growthUntil: number;
  nextShot: number;
  breaches: { at: number; side: RtsSide; from: string }[];
}

export interface RtsArmy {
  id: number;
  side: RtsSide;
  from: string;
  to: string;
  troops: number;
  progress: number;
  travel: number;
  portal: boolean;
  surgeUntil: number;
  slowUntil: number;
}

type RtsEffect =
  | { type: 'shot'; at: number; from: string; x: number; y: number }
  | { type: 'inscription'; at: number; node: string; text: string; side: RtsOwner };

export interface RtsBattle {
  mapId: RtsMapId;
  ai: RtsAi;
  bonus: RtsBonus;
  time: number;
  result: RtsSide | 'draw' | null;
  nodes: Record<string, RtsNode>;
  armies: RtsArmy[];
  sides: Record<RtsSide, { root: RtsRoot; faith: number; readyAt: Record<RtsSkill, number> }>;
  effects: RtsEffect[];
  losses: { at: number; troops: number }[];
  nextArmy: number;
  nextDecision: number;
}

export function createSectRts(mapId: RtsMapId, root: RtsRoot, ai = rtsMap(mapId).defaultAi, bonus: RtsBonus = 0): RtsBattle {
  const map = rtsMap(mapId);
  const enemyRoot: Record<RtsAi, RtsRoot> = { rusher: 'fire', turtle: 'earth', flanker: 'water' };
  return {
    mapId, ai, bonus, time: 0, result: null,
    nodes: Object.fromEntries(map.nodes.map((node) => [node.id, {
      ...node, hq: node.hq ?? false, owner: node.owner ?? 'neutral', level: 1,
      frozenUntil: 0, disabledUntil: 0, shieldUntil: 0, growthUntil: 0, nextShot: 0, breaches: [],
    }])),
    armies: [], effects: [], losses: [], nextArmy: 1, nextDecision: AI_INTERVAL,
    sides: {
      player: { root, faith: 25, readyAt: { minor: 0, major: 0 } },
      enemy: { root: enemyRoot[ai], faith: 25, readyAt: { minor: 0, major: 0 } },
    },
  };
}

export function nodeCapacity(node: RtsNode): number {
  return RTS_NODES[node.kind].capacity[node.level - 1];
}

export function nodeProduction(battle: RtsBattle, node: RtsNode): number {
  if (node.owner === 'neutral' || node.frozenUntil > battle.time) return 0;
  const wood = node.kind === 'camp' && battle.sides[node.owner].root === 'wood';
  return RTS_NODES[node.kind].production[node.level - 1] * (wood ? 1.14 : 1) * (node.growthUntil > battle.time ? 2 : 1);
}

function defense(battle: RtsBattle, node: RtsNode): number {
  if (node.disabledUntil > battle.time) return 1;
  return node.hq && node.kind === 'camp' ? 1.15 : RTS_NODES[node.kind].defense[node.level - 1];
}

export function upgradeCost(battle: RtsBattle, node: RtsNode): number | undefined {
  const cost = RTS_NODES[node.kind].upgrade[node.level - 1];
  return cost === undefined ? undefined : buildingCost(battle, node, cost);
}

function buildingCost(battle: RtsBattle, node: RtsNode, base: number): number {
  return Math.ceil(base * (node.owner !== 'neutral' && battle.sides[node.owner].root === 'earth' ? 0.78 : 1));
}

export const conversionCost = (battle: RtsBattle, node: RtsNode) => buildingCost(battle, node, RTS_TOWER.conversionCost);
export const dispatchCount = (node: RtsNode, ratio: RtsRatio) => Math.floor(Math.floor(node.troops) * ratio);

function route(battle: RtsBattle, from: string, to: string): 'road' | 'portal' | undefined {
  const map = rtsMap(battle.mapId);
  if (map.roads.some(([a, b]) => (a === from && b === to) || (b === from && a === to))) return 'road';
  if (map.portal?.[0] === from && map.portal[1] === to && battle.nodes[from].owner !== 'neutral') return 'portal';
}

export function canDispatch(battle: RtsBattle, from: RtsNode, to: RtsNode, ratio: RtsRatio, side: RtsSide = 'player'): boolean {
  return !battle.result && from.owner === side && from.frozenUntil <= battle.time &&
    dispatchCount(from, ratio) > 0 && route(battle, from.id, to.id) !== undefined;
}

function travelTime(from: RtsNode, to: RtsNode, portal: boolean): number {
  return portal ? 1.75 : 0.65 + Math.hypot(from.x - to.x, (from.y - to.y) * 0.8) / 14;
}

export function dispatchTroops(battle: RtsBattle, fromId: string, toId: string, ratio: RtsRatio, side: RtsSide = 'player'): boolean {
  const from = battle.nodes[fromId];
  const to = battle.nodes[toId];
  if (!canDispatch(battle, from, to, ratio, side)) return false;
  const troops = dispatchCount(from, ratio);
  const portal = route(battle, fromId, toId) === 'portal';
  from.troops -= troops;
  battle.armies.push({
    id: battle.nextArmy++, side, from: fromId, to: toId, troops, progress: 0,
    travel: travelTime(from, to, portal), portal, surgeUntil: 0, slowUntil: 0,
  });
  return true;
}

export function upgradeNode(battle: RtsBattle, nodeId: string, side: RtsSide = 'player'): boolean {
  const node = battle.nodes[nodeId];
  const cost = upgradeCost(battle, node);
  if (battle.result || node.owner !== side || cost === undefined || node.troops < cost) return false;
  node.troops -= cost;
  node.level++;
  return true;
}

export function convertToTower(battle: RtsBattle, nodeId: string, side: RtsSide = 'player'): boolean {
  const node = battle.nodes[nodeId];
  const cost = conversionCost(battle, node);
  if (battle.result || node.owner !== side || node.kind !== 'camp' || node.troops < cost) return false;
  node.kind = 'tower';
  node.level = 1;
  node.troops = Math.min(nodeCapacity(node), node.troops - cost);
  node.nextShot = battle.time + RTS_TOWER.intervals[0];
  return true;
}

type SkillTarget = 'none' | 'army' | 'friendly' | 'enemy' | 'fortification' | 'upgrade' | 'production';
const TARGETS: Record<RtsRoot, Record<RtsSkill, SkillTarget>> = {
  fire: { minor: 'army', major: 'enemy' },
  metal: { minor: 'fortification', major: 'none' },
  earth: { minor: 'friendly', major: 'upgrade' },
  water: { minor: 'enemy', major: 'none' },
  wood: { minor: 'production', major: 'friendly' },
};

export const skillTarget = (battle: RtsBattle, slot: RtsSkill, side: RtsSide = 'player') =>
  TARGETS[battle.sides[side].root][slot];

export function skillReady(battle: RtsBattle, slot: RtsSkill, side: RtsSide = 'player'): boolean {
  const caster = battle.sides[side];
  return !battle.result && caster.faith >= RTS_SKILLS[slot].cost && caster.readyAt[slot] <= battle.time;
}

export function validSkillTarget(battle: RtsBattle, slot: RtsSkill, target?: string | number, side: RtsSide = 'player'): boolean {
  const kind = skillTarget(battle, slot, side);
  const node = typeof target === 'string' ? battle.nodes[target] : undefined;
  switch (kind) {
    case 'none': return target === undefined;
    case 'army': return battle.armies.some((army) => army.id === target && army.side === side && army.troops > 0);
    case 'enemy': return node?.owner === otherSide(side);
    case 'fortification': return node?.owner === otherSide(side) && (node.kind === 'tower' || node.kind === 'pass');
    case 'friendly': return node?.owner === side;
    case 'upgrade': return node?.owner === side && upgradeCost(battle, node) !== undefined;
    case 'production': return node?.owner === side && RTS_NODES[node.kind].production[node.level - 1] > 0;
  }
}

function reinforce(node: RtsNode, troops: number) {
  node.troops = Math.min(nodeCapacity(node), node.troops + troops);
}

function recordLoss(battle: RtsBattle, troops: number) {
  if (troops > 0) battle.losses.push({ at: battle.time, troops });
}

function inscribe(battle: RtsBattle, node: RtsNode, text: string, side: RtsOwner = node.owner) {
  battle.effects.push({ type: 'inscription', at: battle.time, node: node.id, text, side });
}

function reduceGarrison(battle: RtsBattle, node: RtsNode, troops: number) {
  const killed = Math.min(Math.floor(node.troops), troops);
  node.troops -= killed;
  recordLoss(battle, killed);
}

export function castCommanderSkill(battle: RtsBattle, slot: RtsSkill, targetNodeId?: string | number, side: RtsSide = 'player'): boolean {
  if (!skillReady(battle, slot, side) || !validSkillTarget(battle, slot, targetNodeId, side)) return false;
  const caster = battle.sides[side];
  const skill = RTS_SKILLS[slot];
  const target = battle.nodes[targetNodeId as string];
  const now = battle.time;
  caster.faith -= skill.cost;
  caster.readyAt[slot] = now + skill.cooldown;
  switch (caster.root) {
    case 'fire':
      if (slot === 'minor') {
        const army = battle.armies.find((item) => item.id === targetNodeId)!;
        army.surgeUntil = now + 4;
        inscribe(battle, battle.nodes[army.to], '炎锋', side);
      } else {
        if (target.shieldUntil <= now) reduceGarrison(battle, target, Math.max(8, Math.ceil(target.troops * 0.28)));
        inscribe(battle, target, '焚城', side);
      }
      break;
    case 'metal':
      if (slot === 'minor') {
        target.disabledUntil = now + 5;
        inscribe(battle, target, '破甲', side);
      } else {
        for (const node of Object.values(battle.nodes)) {
          if (node.owner === side && node.kind === 'camp') {
            reinforce(node, 7);
            inscribe(battle, node, '+7 援军');
          }
        }
      }
      break;
    case 'earth':
      if (slot === 'minor') target.shieldUntil = now + 6;
      else target.level++;
      inscribe(battle, target, slot === 'minor' ? '金钟' : '升阶');
      break;
    case 'water':
      if (slot === 'minor') {
        target.frozenUntil = now + 6;
        inscribe(battle, target, '冰封', side);
      } else {
        for (const army of battle.armies) {
          if (army.side === side) continue;
          const killed = Math.round(army.troops * 0.35);
          army.troops -= killed;
          army.slowUntil = now + 5;
          recordLoss(battle, killed);
        }
      }
      break;
    case 'wood':
      if (slot === 'minor') {
        target.growthUntil = now + 6;
        inscribe(battle, target, '催生');
      } else {
        const dead = battle.losses.reduce((total, loss) => total + loss.troops, 0);
        const before = Math.floor(target.troops);
        reinforce(target, Math.round(dead * 0.35));
        inscribe(battle, target, `+${Math.floor(target.troops) - before} 援军`);
      }
      break;
  }
  return true;
}

export function armyPosition(battle: RtsBattle, army: RtsArmy, progress = army.progress) {
  const from = battle.nodes[army.from];
  const to = battle.nodes[army.to];
  return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
}

function arrive(battle: RtsBattle, army: RtsArmy) {
  const target = battle.nodes[army.to];
  if (target.owner === army.side) {
    reinforce(target, army.troops);
    return;
  }
  if (target.shieldUntil > battle.time) {
    recordLoss(battle, army.troops);
    inscribe(battle, target, '金钟挡下');
    return;
  }
  target.breaches = target.breaches.filter((hit) => hit.at >= battle.time - SIEGE_WINDOW);
  const siege = target.breaches.some((hit) => hit.side === army.side && hit.from !== army.from);
  target.breaches.push({ at: battle.time, side: army.side, from: army.from });
  const commander = battle.sides[army.side].root;
  const power = (siege ? (commander === 'metal' ? 1.45 : 1.28) : 1) *
    (army.surgeUntil > battle.time ? 1.2 : 1) * (army.side === 'player' ? 1 + battle.bonus : 1);
  if (siege) inscribe(battle, target, commander === 'metal' ? '合围 ×1.45' : '合围 ×1.28', army.side);
  const guard = defense(battle, target) *
    (target.owner !== 'neutral' && battle.sides[target.owner].root === 'water' ? 1.12 : 1);
  const defenders = Math.floor(target.troops);
  const attackersNeeded = defenders * guard / power;
  if (army.troops <= attackersNeeded) {
    reduceGarrison(battle, target, Math.floor(army.troops * power / guard));
    recordLoss(battle, army.troops);
    return;
  }
  const surviving = Math.max(1, Math.floor(army.troops - attackersNeeded));
  recordLoss(battle, defenders + army.troops - surviving);
  target.owner = army.side;
  target.troops = Math.min(surviving, nodeCapacity(target));
  target.breaches = [];
  target.frozenUntil = target.disabledUntil = target.shieldUntil = target.growthUntil = 0;
  if (target.kind === 'tower') target.nextShot = battle.time + RTS_TOWER.intervals[target.level - 1];
  inscribe(battle, target, '夺脉', army.side);
}

function useAiSkill(battle: RtsBattle, nodes: RtsNode[], hostile: RtsNode[]) {
  const incoming = battle.armies.find((army) => army.side === 'player' && battle.nodes[army.to].owner === 'enemy' &&
    army.troops > battle.nodes[army.to].troops);
  switch (battle.ai) {
    case 'rusher': {
      const attack = battle.armies.find((army) => army.side === 'enemy' && battle.nodes[army.to].owner === 'player');
      if (hostile.length && castCommanderSkill(battle, 'major', hostile[0].id, 'enemy')) break;
      if (attack) castCommanderSkill(battle, 'minor', attack.id, 'enemy');
      break;
    }
    case 'turtle': {
      if (incoming && castCommanderSkill(battle, 'minor', incoming.to, 'enemy')) break;
      const camp = nodes.find((node) => node.kind === 'camp' && node.level < 3);
      if (camp) castCommanderSkill(battle, 'major', camp.id, 'enemy');
      break;
    }
    case 'flanker': {
      if (incoming && castCommanderSkill(battle, 'major', undefined, 'enemy')) break;
      const camp = hostile.find((node) => node.kind === 'camp' && node.troops >= 12);
      if (camp && battle.sides.enemy.faith < 75) castCommanderSkill(battle, 'minor', camp.id, 'enemy');
      break;
    }
  }
}

function runAi(battle: RtsBattle) {
  const nodes = Object.values(battle.nodes);
  const owned = nodes.filter((node) => node.owner === 'enemy');
  const hostile = nodes.filter((node) => node.owner === 'player');
  useAiSkill(battle, owned, hostile);
  const sources = owned.filter((node) => node.troops >= 8 && node.frozenUntil <= battle.time);
  const plans = nodes.filter((target) => target.owner !== 'enemy' && target.shieldUntil <= battle.time &&
    !battle.armies.some((army) => army.side === 'enemy' && army.to === target.id)).map((target) => {
    const routes = sources.filter((from) => route(battle, from.id, target.id))
      .sort((a, b) => b.troops - a.troops);
    const burden = Math.floor(target.troops) * defense(battle, target) *
      (target.owner === 'player' && battle.sides.player.root === 'water' ? 1.12 : 1);
    const opportunity = Math.max(1, burden) * (target.owner === 'neutral' ? 1.1 : battle.ai === 'rusher' ? 1.25 : 1.2);
    const priority = (target.owner === 'neutral' ? 4 : 0) + (target.kind === 'camp' ? 4 : 0) +
      (target.kind === 'shrine' ? (battle.ai === 'flanker' ? 12 : 8) : 0) +
      (battle.ai === 'flanker' && target.kind === 'portal' ? 18 : 0) - burden * 0.32;
    return { target, routes, opportunity, priority };
  }).filter(({ routes }) => routes.length > 0).sort((a, b) => b.priority - a.priority);

  if (battle.ai === 'turtle' && owned.length >= 2) {
    const camp = sources.find((node) => node.kind === 'camp' && node.troops >= (upgradeCost(battle, node) ?? Infinity) + 8);
    if (camp && upgradeNode(battle, camp.id, 'enemy')) return;
    const contested = sources.find((node) => !node.hq && node.kind === 'camp' && node.troops >= 23 &&
      hostile.some((target) => route(battle, node.id, target.id)));
    if (owned.filter((node) => node.kind === 'camp').length >= 3 && contested && convertToTower(battle, contested.id, 'enemy')) return;
    const fort = sources.find((node) => node.kind !== 'camp' && node.troops >= (upgradeCost(battle, node) ?? Infinity) + 6);
    if (fort && upgradeNode(battle, fort.id, 'enemy')) return;
  }

  for (const { target, routes, opportunity } of plans) {
    const [first, second] = routes;
    if (target.owner === 'player' && battle.ai === 'rusher' && second &&
      dispatchCount(first, 0.5) + dispatchCount(second, 0.5) >= opportunity + 2 &&
      Math.abs(travelTime(first, target, route(battle, first.id, target.id) === 'portal') -
        travelTime(second, target, route(battle, second.id, target.id) === 'portal')) <= SIEGE_WINDOW * FIRE_SPEED) {
      dispatchTroops(battle, first.id, target.id, 0.5, 'enemy');
      dispatchTroops(battle, second.id, target.id, 0.5, 'enemy');
      return;
    }
    if (dispatchCount(first, 0.5) >= opportunity + 1) {
      dispatchTroops(battle, first.id, target.id, 0.5, 'enemy');
      return;
    }
    if (battle.ai !== 'turtle' && first.troops >= opportunity + 7 && (target.owner === 'neutral' || routes.length > 1 ||
      (target.kind === 'shrine' && battle.ai === 'flanker'))) {
      dispatchTroops(battle, first.id, target.id, 1, 'enemy');
      return;
    }
  }

  const threatened = hostile.filter((target) => owned.some((node) => route(battle, node.id, target.id)));
  for (const from of sources) {
    const to = owned.find((node) => node.troops + 8 < from.troops && route(battle, from.id, node.id) &&
      threatened.some((target) => route(battle, node.id, target.id)));
    if (to && from.troops >= 18) {
      dispatchTroops(battle, from.id, to.id, 0.5, 'enemy');
      return;
    }
  }
}

export function sideTotals(battle: RtsBattle, side: RtsSide) {
  const owned = Object.values(battle.nodes).filter((node) => node.owner === side);
  const troops = owned.reduce((total, node) => total + Math.floor(node.troops), 0) +
    battle.armies.reduce((total, army) => total + (army.side === side ? army.troops : 0), 0);
  return { nodes: owned.length, troops };
}

function settle(battle: RtsBattle) {
  const player = sideTotals(battle, 'player');
  const enemy = sideTotals(battle, 'enemy');
  if (!player.nodes || !enemy.nodes) {
    battle.result = player.nodes === enemy.nodes ? 'draw' : player.nodes ? 'player' : 'enemy';
  } else if (battle.time >= RTS_DURATION) {
    const control = player.nodes / (player.nodes + enemy.nodes);
    const army = (player.troops + enemy.troops) ? player.troops / (player.troops + enemy.troops) : 0.5;
    const score = control * 0.7 + army * 0.3;
    battle.result = Math.abs(score - 0.5) < 1e-9 ? 'draw' : score > 0.5 ? 'player' : 'enemy';
  }
}

export function stepSectRts(battle: RtsBattle, dt: number) {
  if (battle.result) return;
  battle.time = Math.min(RTS_DURATION, Math.round((battle.time + dt) * 10000) / 10000);
  battle.effects = battle.effects.filter((effect) => effect.at > battle.time - 1.1);
  battle.losses = battle.losses.filter((loss) => loss.at >= battle.time - 6);
  const nodes = Object.values(battle.nodes);
  for (const side of SIDES) {
    const shrines = nodes.filter((node) => node.owner === side && node.kind === 'shrine').length;
    battle.sides[side].faith = Math.min(RTS_FAITH_CAP, battle.sides[side].faith + dt * (2.5 + shrines * 4.5));
  }
  for (const node of nodes) reinforce(node, nodeProduction(battle, node) * dt);

  for (const army of battle.armies) {
    const speed = (battle.sides[army.side].root === 'fire' ? FIRE_SPEED : 1) *
      (army.surgeUntil > battle.time ? 1.65 : 1) * (army.slowUntil > battle.time ? 0.5 : 1);
    army.progress = Math.min(1, army.progress + dt * speed / army.travel);
  }

  for (const tower of nodes) {
    if (tower.kind !== 'tower' || tower.owner === 'neutral' || tower.nextShot > battle.time ||
      tower.disabledUntil > battle.time) continue;
    const target = battle.armies.find((army) => {
      if (army.side === tower.owner || army.troops === 0 || army.portal) return false;
      const { x, y } = armyPosition(battle, army);
      return Math.hypot(x - tower.x, (y - tower.y) * 0.8) <= RTS_TOWER.range;
    });
    if (!target) continue;
    target.troops--;
    recordLoss(battle, 1);
    tower.nextShot = battle.time + RTS_TOWER.intervals[tower.level - 1];
    battle.effects.push({ type: 'shot', at: battle.time, from: tower.id, ...armyPosition(battle, target) });
  }

  for (const army of battle.armies) {
    if (army.troops > 0 && army.progress >= 1) arrive(battle, army);
  }
  battle.armies = battle.armies.filter((army) => army.troops > 0 && army.progress < 1);
  settle(battle);
  if (!battle.result && battle.time >= battle.nextDecision) {
    runAi(battle);
    battle.nextDecision = Math.round((battle.nextDecision + AI_INTERVAL) * 10) / 10;
  }
}
