import { RTS_HOLY_BUILDINGS, RTS_NODE_LABELS, RTS_REFORGE_KINDS, type RtsRatio } from '../../data/sectRts';
import {
  ascendHolyBuilding, canAscendHolyBuilding, canBuild, conversionCost, dispatchTroops,
  holyBuildingFor, holyCost, reforgeNode, setRally, upgradeCost, upgradeNode, type RtsBattle, type RtsNode,
} from '../../engine/sectRtsEngine';
import { boardPoint, nodeVisualScale, sweptNode, type BoardSize, type Point } from './sectRtsDiorama';

export interface LotusPetal {
  id: string;
  label: string;
  description: string;
  cost?: number;
  disabled?: boolean;
}

const names = { camp: '兵营', tower: '剑塔', forge: '剑炉' };

// This is an offer, not a reservation. The command must be checked again at release:
// the player may have lost the hill (or spent its garrison) in the meantime.
export function lotusPetals(battle: RtsBattle, node: RtsNode, converting = false): LotusPetal[] {
  if (node.owner !== 'player' || battle.result) return [];
  const ready = canBuild(battle, node);
  const permits = battle.sides.player.modifiers.authorities;
  const canConvert = permits.allowReforge && !node.holy && RTS_REFORGE_KINDS.some(kind => kind === node.kind);
  const petals: LotusPetal[] = [];
  if (converting && canConvert) {
    for (const kind of RTS_REFORGE_KINDS) {
      if (kind === node.kind) continue;
      const cost = conversionCost(battle, node, kind);
      petals.push({ id: kind, label: names[kind], description: '改建为' + RTS_NODE_LABELS[kind],
        cost, disabled: !ready || node.troops < cost });
    }
    petals.push({ id: 'back', label: '返回', description: '返回军令' });
    return petals;
  }

  const cost = upgradeCost(battle, node);
  if (cost !== undefined) {
    petals.push({ id: 'upgrade', label: '升阶', description: '升阶', cost, disabled: !ready || node.troops < cost });
  }
  const holy = holyBuildingFor(node);
  if (holy && !node.holy && permits.allowHolyBuild) {
    petals.push({ id: 'holy', label: '升圣', description: '升为' + RTS_HOLY_BUILDINGS[holy].name,
      cost: holyCost(battle), disabled: !canAscendHolyBuilding(battle, node) });
  }
  if (canConvert) {
    petals.push({ id: 'reforge', label: '改建', description: '选择改建的楼阁', disabled: !ready });
  }
  if (permits.allowRally) {
    const alone = !Object.values(battle.nodes).some(other => other.owner === 'player' && other !== node);
    petals.push({ id: 'rally', label: node.rallyTo ? '停援' : '集结',
      description: node.rallyTo ? '停援，收回集结令' : alone ? '再占一峰方可集结' : '集结，沿途向我方前线增援',
      disabled: !ready || (!node.rallyTo && alone) });
  }
  return petals;
}

export type LotusStep = 'forge' | 'main' | 'target' | 'issued' | 'refused';

export function choosePetal(battle: RtsBattle, node: RtsNode, id: string, converting = false): LotusStep {
  const offer = lotusPetals(battle, node, converting).find(petal => petal.id === id);
  if (!offer || offer.disabled) return 'refused';
  if (id === 'reforge') return 'forge';
  if (id === 'back') return 'main';
  if (id === 'rally' && !node.rallyTo) return 'target';
  const kind = RTS_REFORGE_KINDS.find(item => item === id);
  const success = kind ? reforgeNode(battle, node.id, kind)
    : id === 'upgrade' ? upgradeNode(battle, node.id)
    : id === 'holy' ? ascendHolyBuilding(battle, node.id)
    : id === 'rally' && setRally(battle, node.id, null);
  return success ? 'issued' : 'refused';
}

// A fast finger may cross two peaks between pointer events. Order contacts along
// the segment, not by map declaration order. The departing peak is never counted twice.
export function sweepSources(board: BoardSize, nodes: RtsNode[], previous: Point, point: Point, sources: Set<string>) {
  const dx = point.x - previous.x;
  const dy = point.y - previous.y;
  return nodes.flatMap(node => {
    if (node.owner !== 'player' || sources.has(node.id) || !sweptNode(board, node, previous, point)) return [];
    const { x, y } = boardPoint(board, node);
    return [{ id: node.id, rank: (x - previous.x) * dx + (y - previous.y) * dy }];
  }).sort((a, b) => a.rank - b.rank).map(item => item.id);
}

export function releaseSweep(battle: RtsBattle, sources: Set<string>, target: string, ratio: RtsRatio) {
  const sent: string[] = [];
  for (const id of sources) {
    if (id !== target && dispatchTroops(battle, id, target, ratio)) sent.push(id);
  }
  return sent;
}

// A lotus can face any direction. Keep a generous circle for the building;
// near the corners, lengthen its stems rather than clamping overlapping petals.
export function lotusPositions(
  board: BoardSize, center: Point, otherPoints: Point[], count: number, lesson = false,
): Point[] {
  if (count <= 0) return [];
  const { width, height } = board;
  const compact = width <= 520;
  const reach = compact ? 73 : 91;
  const t = lesson ? 0 : compact ? 86 : 64;
  const b = lesson ? 0 : compact ? 110 : 96;
  // Very distant peaks cannot intersect the longest stem.
  const nearby = otherPoints.filter(p => Math.abs(p.x - center.x) < reach + 130 && Math.abs(p.y - center.y) < reach + 130);
  let best: Point[] = [];
  let bestScore = -Infinity;
  for (const radius of [reach, reach + 18, reach + 36, reach + 56]) {
    const gap = 2 * Math.asin((compact ? 29 : 34) / radius);
    for (let i = 0; i < 48; i++) {
      const start = Math.PI * (i / 24 - .5) - (count - 1) * gap / 2;
      const positions: Point[] = [];
      let score = -(radius - reach) * .65;
      for (let j = 0; j < count; j++) {
        const angle = start + gap * j;
        const x = center.x + radius * Math.cos(angle);
        const y = center.y + radius * Math.sin(angle);
        positions.push({ x, y });
        const rail = !lesson && !board.mapId && Math.abs(y - height / 2) < 140;
        const edge = Math.min(x - (rail ? 62 : 3), width - x - 3, y - t, height - y - b) - 25;
        if (edge < 0) score -= 10000 - edge * 30;
        score += Math.min(edge, 12);
        for (const other of nearby) {
          const dx = other.x - x;
          const dy = (other.y - y - 3) * .88;
          const d2 = dx * dx + dy * dy;
          if (d2 < 52 * 52) score -= (52 - Math.sqrt(d2)) * 3;
        }
        // Prefer the sky above the selected roof to its inscription below.
        score -= Math.sin(angle) * 6;
      }
      if (score > bestScore) {
        best = positions;
        bestScore = score;
      }
    }
  }
  return best;
}

export function radialPositions(board: BoardSize, node: RtsNode, nodes: RtsNode[], count: number) {
  const scale = nodeVisualScale(board);
  // Preserve the *inscription* too. A halo clearing the roof alone still
  // covered the enemy's name on the eastern outpost in the first phone pass.
  const avoid = nodes.flatMap(n => {
    const p = boardPoint(board, n);
    if (!n.hq && !n.holy && n !== node) return [p];
    return [p, ...[-15, 15].map(dx => ({ x: p.x + dx * scale, y: p.y + 34 * scale }))];
  });
  return lotusPositions(board, boardPoint(board, node), avoid, count);
}
