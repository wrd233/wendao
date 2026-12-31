import { getEffectiveCapsWithDao } from './realmCapEngine';
import { backgroundDaoPatch, DAO_PRACTICE_XP_EVENTS, grantDaoPracticeExpPatch } from './daoMasteryEngine';
import { readArtifactAggregateBonuses } from './reincarnationArtifactEngine';
import { leylineBonuses } from './sinkEngine';
import { caveClueAnchor } from './daoInheritanceEngine';
import { caveExpansionUnlocked } from './progressionUnlocks';
import { recordDaoActivity, verifyDaoClue } from './daoLadderEngine';
import { doctrineCost, singularityActive } from '../data/singularities';
import { caveOccupants, cavePositionKey, footprintAt } from './caveFootprint';
import { schoolRankScale } from '../data/schools';
import { RELIC_POOL_EXP_PER_SEC } from '../data/balance';
import {
  buildingUpgradeCost, buildingBlueprintMultiplier, buildingLevelMultiplier, CAVE_BUILDING_MAP, ELEMENT_META,
  POCKET_CORE_BUILDING,
} from '../data/buildings';
import { getActiveSynergies } from '../data/codex';
import { hasDestinyFlag } from '../data/destinies';
import { hasKarmaClear } from '../data/karmaRealms';
import {
  CAVE_FORMATIONS, CAVE_LEYLINES, CAVE_LEYLINE_COUNT, CAVE_LEYLINE_KINDS, LEYLINE_OUTPUT_MULTIPLIER, type CaveFormationId,
} from '../data/formations';
import type { AttributeId } from '../types/attributes';
import type { CaveCellState, CaveLeyline, ElementType, GameState, PocketCore } from '../types/game';
import { hasTalent } from './talentEngine';
import { lawRules } from './lawEngine';
import { activePracticeTrial, cycleBonus } from './trialEngine';
import { legacyUnsealScale } from './phantomEngine';

export interface GridPosition {
  row: number;
  col: number;
}

export interface CellRelation {
  from: GridPosition;
  to: GridPosition;
  kind: 'generate' | 'counter' | 'resonate';
  delta: number;
}

export interface CellEvalResult extends GridPosition {
  generatesBonusCount: number;
  counteredCount: number;
  efficiencyMult: number;
  effectiveLevel: number;
  attributeMultiplier: number;
  attributes: Partial<Record<AttributeId, number>>;
  qiPerSec: number;
  spiritPerSec: number;
  stonesPerSec: number;
}

export interface ActiveCaveFormation {
  id: CaveFormationId;
  patterns: GridPosition[][];
}

export interface CaveEvalSummary {
  cells: CellEvalResult[][];
  formations: ActiveCaveFormation[];
  hasFiveElementCycle: boolean;
  cycle: GridPosition[];
  cycleMultiplier: number;
  relations: CellRelation[];
  totalQiPerSec: number;
  totalSpiritPerSec: number;
  totalStonesPerSec: number;
  furnaceQualityBonus: number;
  doublePillChance: number;
  extraWastePills: number;
  /** 相克丹台和逆行聚煞阵带来的废丹增益 */
  wastePillToxicityBonus: number;
  thunderDamageBonus: number;
  swordPoolCount: number;
  relicExpPerSec: number;
}

const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

export const CAVE_GRID_SIZE = 5;
export const CYCLE_MULTIPLIER = CAVE_FORMATIONS.five_element_cycle.outputMultiplier;
const CYCLE_ORDER: readonly ElementType[] = ['water', 'wood', 'fire', 'earth', 'metal'];
const REVERSED_CYCLE: readonly ElementType[] = ['water', 'fire', 'metal', 'wood', 'earth'];

export interface CaveRules {
  boosted: boolean | number;
  reversed: boolean;
  cycleBonus: number;
  pocketCores?: readonly PocketCore[];
  caveLeylines?: readonly CaveLeyline[];
  blueprints?: Record<string, number>;
  counterResonance?: number;
  reverseBane?: boolean;
  cycleThrough?: GridPosition;
  leylineAmplification?: number;
  formationResonance?: number;
  compoundedGeneration?: boolean;
  doublePillBonus?: number;
  warmthBonus?: number;
  leylineQi?: number;
  leylineAdjacency?: number;
  wonderOutwardBonus?: number;
}

export function generationOrder(reversed = false) {
  return reversed ? REVERSED_CYCLE : CYCLE_ORDER;
}

export function caveRules(state: GameState): CaveRules {
  const leyline = leylineBonuses(state.leylineLevel);
  return {
    leylineQi: leyline.qi, leylineAdjacency: leyline.adjacency,
    reverseBane: caveExpansionUnlocked(state),
    compoundedGeneration: singularityActive(state, 'cave_world'),
    boosted: elementBoostScale(state), reversed: !!activePracticeTrial(state)?.rules.reverseElements,
    cycleBonus: cycleBonus(state), pocketCores: state.pocketCores, caveLeylines: state.caveLeylines,
    blueprints: state.bazaar.blueprints, counterResonance: lawRules(state).counterResonance,
    leylineAmplification: hasTalent(state, 'cave_eye') ? 1.75 : 1,
    formationResonance: .12 * Number(hasTalent(state, 'cave_resonance')) + (.15 * Number(state.activeSchoolId === 'xuantian') + .26 * Number(state.activeSchoolId === 'xingqiong')) * schoolRankScale(state.schoolRank),
    doublePillBonus: hasTalent(state, 'alchemy_fire') ? .30 : 0,
    warmthBonus: hasTalent(state, 'sword_warmth') ? 1.80 : 1,
    wonderOutwardBonus: hasKarmaClear(state, 'five_ruins') ? .25 : 0,
  };
}

export function caveBuildCost(state: Pick<GameState, 'activeSchoolId' | 'schoolRank'>, buildingId: string) {
  return Math.ceil(CAVE_BUILDING_MAP[buildingId].costStones * (state.activeSchoolId === 'xuantian' ? 1 - .20 * schoolRankScale(state.schoolRank) : 1));
}

export function caveBuildPayment(state: GameState, id: string, free = false) {
  const price = free ? 0 : caveBuildCost(state, id);
  const bound = CAVE_BUILDING_MAP[id].category === 'base' ? Math.min(price, state.sectLegacySupplies.stones) : 0;
  return { stones: price - bound, bound };
}

export function caveDemolitionRefund(cell: CaveCellState) {
  const id = cell.buildingId;
  if (!id || id === POCKET_CORE_BUILDING) return 0;
  let spent = cell.carriedWonder ? 0 : cell.boundBuildCashPaid ?? CAVE_BUILDING_MAP[id].costStones;
  for (let level = 1; level < (cell.level ?? 1); level++) spent += buildingUpgradeCost(id, level).stones;
  return Math.floor(spent * .6);
}

export function caveUpgradeCost(state: Pick<GameState, 'activeSchoolId' | 'schoolRank' | 'unlockedTalents' | 'lifeDoctrine' | 'realmIndex' | 'daoTiers' | 'awakenedSingularities'>, buildingId: string, level: number) {
  const base = buildingUpgradeCost(buildingId, level);
  const discount = (hasTalent(state, 'cave_mason') ? .75 : 1) * (level >= 3 ? doctrineCost(state, 'cave_world') * (1 + .18 * (level - 2)) : 1);
  return { qi: Math.ceil(base.qi * discount),
    stones: Math.ceil(base.stones * discount * (state.activeSchoolId === 'xuantian' ? 1 - .20 * schoolRankScale(state.schoolRank) : 1)) };
}

export function evaluateGameCave(state: GameState): CaveEvalSummary {
  const summary = evaluateCaveGrid(state.caveGrid, caveRules(state));
  if (state.grandTowerScale !== 600) return summary;
  const mult = evaluatePracticeArrayBonus(state, summary);
  if (mult === 1) return summary;
  return { ...summary, totalQiPerSec: summary.totalQiPerSec * mult, totalStonesPerSec: summary.totalStonesPerSec * mult,
    cells: summary.cells.map(row => row.map(cell => ({ ...cell, qiPerSec: cell.qiPerSec * mult, stonesPerSec: cell.stonesPerSec * mult }))) };
}

export function evaluatePracticeArrayBonus(state: GameState, summary: CaveEvalSummary): number {
  if (state.realmIndex < 2) return 1;
  const links = summary.relations.filter(edge => edge.kind === 'generate').length;
  if (!links) return 1;
  const power = links * .16 + Number(summary.hasFiveElementCycle) * 1.2 + summary.formations.length * .3;
  return Math.min(getEffectiveCapsWithDao(state).formationPracticeCap,
    1 + power * readArtifactAggregateBonuses(state).arrayAndHerbMult);
}

export function practiceArrayExpPatch(state: GameState, effectiveSeconds: number): Partial<GameState> {
  if (evaluatePracticeArrayBonus(state, evaluateGameCave(state)) <= 1 || !(effectiveSeconds > 0)) return {};
  return backgroundDaoPatch(state, effectiveSeconds);
}

export function elementGenerationBonus(boosted: boolean | number = false): number {
  return .6 + .25 * Number(boosted);
}

function elementBoostScale(state: GameState): number {
  if (hasDestinyFlag(state, 'caveElementBoost')) return 1;
  return getActiveSynergies(state.discoveredCodex, state.realmIndex).some((synergy) => synergy.elementBoost)
    ? legacyUnsealScale(state.realmIndex) : 0;
}

export function createEmptyCaveGrid(size = CAVE_GRID_SIZE): CaveCellState[][] {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => ({ row, col, buildingId: null })),
  );
}

export function createStarterCaveGrid(size: number, now: number) {
  const grid = createEmptyCaveGrid(size);
  const center = Math.floor(size / 2);
  grid[center][center + 1].buildingId = 'spirit_spring';
  grid[center][center] = { row: center, col: center, buildingId: 'herb_plot',
    farm: { herbId: 'green_spirit_grass', plantedAt: now, progressSec: 240 } };
  return grid;
}

const positionKey = ({ row, col }: GridPosition) => `${row}:${col}`;
const positionOf = ({ row, col }: GridPosition) => ({ row, col });

export function generateCaveLeylines(random = Math.random, existing: CaveLeyline[] = [], extra = 0): CaveLeyline[] {
  const occupied = new Set(existing.map(positionKey));
  const available = createEmptyCaveGrid().flat().map(positionOf).filter((cell) => !occupied.has(positionKey(cell)));
  const leylines = [...existing];
  while (leylines.length < CAVE_LEYLINE_COUNT + extra) {
    const [position] = available.splice(Math.floor(random() * available.length), 1);
    leylines.push({
      ...position,
      kind: CAVE_LEYLINE_KINDS[Math.floor(random() * CAVE_LEYLINE_KINDS.length)],
    });
  }
  return leylines;
}

export function permanentCaveLeylines(
  state: Pick<GameState, 'earnedSchoolSeals' | 'clearedKarmaRealms'>, leylines: CaveLeyline[], random = Math.random,
) {
  const extra = Number(state.earnedSchoolSeals.includes('xuantian')) + Number(hasKarmaClear(state, 'five_ruins'));
  return generateCaveLeylines(random, leylines, extra);
}

function caveLayout(grid: CaveCellState[][], pocketCores: readonly PocketCore[] = []) {
  const occupants = caveOccupants(grid);
  return grid.map((row, r) => row.map((_, c) => {
    const cell = occupants.get(cavePositionKey({ row: r, col: c }));
    if (!cell) return null;
    const building = cell.buildingId ? CAVE_BUILDING_MAP[cell.buildingId] : undefined;
    if (!building) return null;
    const core = building.id === POCKET_CORE_BUILDING ? pocketCores.find(({ id }) => id === cell.pocketCoreId) : undefined;
    if (building.id === POCKET_CORE_BUILDING && !core) return null;
    const elements = core ? [] : building.allElements ? [...CYCLE_ORDER] : building.secondaryElement ? [building.element, building.secondaryElement] : [building.element];
    return { row: r, col: c, anchor: cell, building, core, elements, level: cell.level ?? 1 };
  }));
}

type CaveLayout = ReturnType<typeof caveLayout>;
type PlacedBuilding = NonNullable<CaveLayout[number][number]>;

function neighborsOf(layout: CaveLayout, { row, col }: GridPosition) {
  return DIRS.flatMap(([dr, dc]) => {
    const neighbor = layout[row + dr]?.[col + dc];
    return neighbor ? [neighbor] : [];
  });
}

function findCycle(layout: CaveLayout, order: readonly ElementType[], through?: GridPosition): GridPosition[] {
  // 五行顺序最短要走两轮，才能在正交棋盘上首尾相接。
  const maxLength = Math.floor(layout.flat().filter(Boolean).length / 10) * 10;
  if (!maxLength) return [];
  const path: GridPosition[] = [];
  const used = new Set<PlacedBuilding>();
  const matches = (cell: PlacedBuilding, element: ElementType) => !!cell.core || cell.elements.includes(element);
  const visit = (cell: PlacedBuilding): boolean => {
    path.push(positionOf(cell));
    used.add(cell);
    const start = path[0];
    if (path.length >= 10 && path.length % 10 === 0 &&
      Math.abs(cell.row - start.row) + Math.abs(cell.col - start.col) === 1) return true;
    const next = order[path.length % order.length];
    if (path.length < maxLength) {
      for (const neighbor of neighborsOf(layout, cell)) {
        if (neighbor.anchor !== cell.anchor && !used.has(neighbor) && matches(neighbor, next) && visit(neighbor)) return true;
      }
    }
    used.delete(cell);
    path.pop();
    return false;
  };

  if (through) {
    const start = layout[through.row][through.col];
    return start && matches(start, order[0]) && visit(start) ? path : [];
  }
  for (const row of layout) {
    for (const cell of row) if (cell && matches(cell, order[0]) && visit(cell)) return path;
  }
  return [];
}

export function evaluateCaveGrid(grid: CaveCellState[][], options: CaveRules | boolean = false): CaveEvalSummary {
  const rules: CaveRules = typeof options === 'boolean' ? { boosted: options, reversed: false, cycleBonus: 0 } : options;
  const layout = caveLayout(grid, rules.pocketCores);
  const cycle = findCycle(layout, generationOrder(rules.reversed), rules.cycleThrough);
  const hasFiveElementCycle = cycle.length > 0;
  const cycleMultiplier = CYCLE_MULTIPLIER + rules.cycleBonus;
  const cycleMult = hasFiveElementCycle ? cycleMultiplier : 1;
  const genStep = elementGenerationBonus(rules.boosted) + (rules.leylineAdjacency ?? 0);
  const counterStep = rules.counterResonance ?? -.35;
  const relations: CellRelation[] = [];
  const formations = new Map<CaveFormationId, GridPosition[][]>();
  const addFormation = (id: CaveFormationId, cells: GridPosition[]) => {
    const pattern = cells.map(positionOf);
    const existing = formations.get(id);
    if (existing) existing.push(pattern);
    else formations.set(id, [pattern]);
  };

  const corners = [layout[0]?.[0], layout[0]?.at(-1), layout.at(-1)?.[0], layout.at(-1)?.at(-1)];
  if (layout.length >= 2 && layout[0].length >= 2 && corners.every((cell) => cell != null) &&
    (new Set(corners.flatMap((cell) => cell.elements)).size >= 3 || corners.every((cell) => cell.level >= 7))) {
    addFormation('four_symbols', corners);
  }
  if (hasFiveElementCycle) addFormation('five_element_cycle', cycle);

  const palaceCells = new Set<PlacedBuilding>();
  for (const center of layout.flat()) {
    if (!center || !(center.building.aura || center.building.secondaryElement || center.core)) continue;
    const { row, col } = center;
    if (row < 1 || col < 1) continue;
    const square = layout.slice(row - 1, row + 2).flatMap((line) => line.slice(col - 1, col + 2));
    if (square.length !== 9 || !square.every((cell) => cell !== null)) continue;
    addFormation('celestial_palace', square);
    for (const cell of square) palaceCells.add(cell);
  }

  let totalQiPerSec = 0;
  let totalSpiritPerSec = 0;
  let totalStonesPerSec = 0;
  let furnaceQualityBonus = 0;
  let wastePillToxicityBonus = 0;
  let thunderDamageBonus = 0;
  let swordPoolCount = 0;
  let relicExpPerSec = 0;
  let warmthMultiplier = 1;
  const leylines = new Map(rules.caveLeylines?.map((line) => [positionKey(line), line.kind]));

  const leylineAmplification = rules.leylineAmplification ?? 1;
  const cells: CellEvalResult[][] = layout.map((row, r) => row.map((cell, c) => {
    const to = { row: r, col: c };
    const attributes: CellEvalResult['attributes'] = {};
    if (!cell || cell.anchor.row !== r || cell.anchor.col !== c) return {
      ...to, attributes, generatesBonusCount: 0, counteredCount: 0, efficiencyMult: 1,
      effectiveLevel: 0, attributeMultiplier: 1, qiPerSec: 0, spiritPerSec: 0, stonesPerSec: 0,
    };
    const { building, core, elements, level } = cell;
    const footprint = footprintAt(building.id, cell);
    const contacts = footprint.flatMap((target) => neighborsOf(layout, target).map((neighbor) => ({ target, neighbor })));
    const unique = new Map<CaveCellState, (typeof contacts)[number]>();
    for (const contact of contacts) if (contact.neighbor.anchor !== cell.anchor && !unique.has(contact.neighbor.anchor)) {
      unique.set(contact.neighbor.anchor, contact);
    }
    const neighbors = [...unique.values()].map(({ neighbor }) => neighbor);
    const wood = neighbors.filter((neighbor) => neighbor.elements.includes('wood'));
    if (elements.includes('water') && wood.length >= 2) addFormation('water_wood', [cell, ...wood]);
    if (elements.includes('water') || building.thunder) {
      const swords = neighbors.filter((neighbor) => neighbor.building.sword);
      if (swords.length >= 2) addFormation('yin_yang_swords', [cell, ...swords]);
    }
    if (building.role === 'furnace' && wood.length >= 2) addFormation('samadhi_fire', [cell, ...wood]);

    let generatesBonusCount = 0;
    let generationBonus = 0;
    let compoundedGeneration = 1;
    const counters: PlacedBuilding[] = [];
    for (const { neighbor, target } of unique.values()) {
      const from = positionOf(neighbor);
      const sharesPocket = !!core !== !!neighbor.core;
      if (sharesPocket || neighbor.elements.some((element) =>
        elements.some((own) => ELEMENT_META[element][rules.reversed ? 'counters' : 'generates'] === own))) {
        generatesBonusCount++;
        const wonderBonus = neighbor.building.footprint ? rules.wonderOutwardBonus ?? 0 : 0;
        const delta = genStep + (neighbor.building.outwardResonance ?? 0) + wonderBonus;
        generationBonus += delta;
        if (rules.compoundedGeneration) compoundedGeneration *= 1 + delta;
        relations.push({ from, to: target, kind: 'generate', delta });
      }
      if ((neighbor.building.id === 'bane_banner' && elements.length > 0) || (!building.allElements && !neighbor.building.allElements &&
        neighbor.elements.some((element) => elements.some((own) => ELEMENT_META[element][rules.reversed ? 'generates' : 'counters'] === own)))) {
        counters.push(neighbor);
        relations.push({ from, to: target, kind: counterStep > 0 ? 'resonate' : 'counter', delta: counterStep });
      }
    }
    if (rules.reverseBane !== false && (counters.length >= 2 || building.id === 'bane_banner')) addFormation('reverse_bane', [cell, ...counters]);

    const effectiveLevel = level + 2 * neighbors.filter((n) => n.building.aura).length;
    const growth = buildingLevelMultiplier(effectiveLevel) * buildingBlueprintMultiplier(rules.blueprints?.[building.id]);
    const eye = footprint.map((position) => leylines.get(positionKey(position))).find(Boolean);
    const eyeMult = eye ? 1 + (LEYLINE_OUTPUT_MULTIPLIER - 1) * leylineAmplification : 1;
    const adjacency = Math.max(.25, (rules.compoundedGeneration ? compoundedGeneration : 1 + generationBonus) + counters.length * counterStep);
    const efficiencyMult = adjacency * cycleMult * growth * eyeMult;
    const attributeMultiplier = footprint.some(({ row, col }) => palaceCells.has(layout[row][col]!)) ? CAVE_FORMATIONS.celestial_palace.attributeMultiplier : 1;
    const qiPerSec = (core?.qiPerSec ?? building.baseQiPerSec * (rules.leylineQi ?? 1)) * efficiencyMult;
    const spiritPerSec = (core?.spiritPerSec ?? building.baseSpiritPerSec) * efficiencyMult;
    const stonesPerSec = (building.baseStonesPerSec ?? 0) * efficiencyMult;
    totalQiPerSec += qiPerSec;
    totalSpiritPerSec += spiritPerSec;
    totalStonesPerSec += stonesPerSec;

    for (const [stat, points] of Object.entries(building.attributes ?? {})) {
      attributes[stat as AttributeId] = points * efficiencyMult;
    }
    if (eye) {
      const { attribute, points } = CAVE_LEYLINES[eye];
      attributes[attribute] = (attributes[attribute] ?? 0) + points * growth * leylineAmplification;
    }
    if (building.sword) attributes.swordDao = (attributes.swordDao ?? 0) + 10 * growth * eyeMult;
    if (building.role === 'furnace') {
      furnaceQualityBonus += .08 * efficiencyMult;
      const waste = .45 * counters.length * growth * eyeMult;
      wastePillToxicityBonus += waste;
      attributes.karmaBane = (attributes.karmaBane ?? 0) + 20 * waste;
    }
    if (building.role === 'pool') {
      swordPoolCount++;
      relicExpPerSec += RELIC_POOL_EXP_PER_SEC * growth * eyeMult;
    }
    if (core) relicExpPerSec += core.relicExpPerSec * efficiencyMult;
    if (building.swordWarmthMultiplier) warmthMultiplier += (building.swordWarmthMultiplier - 1) * efficiencyMult;
    thunderDamageBonus += (building.thunderDamageBonus ?? 0) * efficiencyMult;

    return {
      ...to, attributes, generatesBonusCount, counteredCount: counters.length, efficiencyMult,
      effectiveLevel, attributeMultiplier, qiPerSec, spiritPerSec, stonesPerSec,
    };
  }));

  const samadhi = formations.has('samadhi_fire') ? CAVE_FORMATIONS.samadhi_fire : null;
  const bane = formations.has('reverse_bane') ? CAVE_FORMATIONS.reverse_bane : null;
  const resonance = 1 + Math.max(0, formations.size - 1) * (rules.formationResonance ?? 0);
  if (resonance > 1) {
    for (const cell of cells.flat()) {
      if (!cell.effectiveLevel) continue;
      cell.qiPerSec *= resonance;
      cell.spiritPerSec *= resonance;
      cell.stonesPerSec *= resonance;
      cell.efficiencyMult *= resonance;
      for (const stat of Object.keys(cell.attributes) as AttributeId[]) cell.attributes[stat]! *= resonance;
    }
  }
  return {
    cells, formations: Array.from(formations, ([id, patterns]) => ({ id, patterns })),
    hasFiveElementCycle, cycle, cycleMultiplier, relations,
    totalQiPerSec: totalQiPerSec * resonance, totalSpiritPerSec: totalSpiritPerSec * resonance, totalStonesPerSec: totalStonesPerSec * resonance,
    furnaceQualityBonus: furnaceQualityBonus * resonance + (samadhi?.furnaceQualityBonus ?? 0),
    doublePillChance: (samadhi?.doublePillChance ?? 0) + (rules.doublePillBonus ?? 0), extraWastePills: bane?.extraWastePills ?? 0,
    wastePillToxicityBonus: wastePillToxicityBonus + (bane?.wastePillToxicityBonus ?? 0),
    thunderDamageBonus: thunderDamageBonus * resonance, swordPoolCount, relicExpPerSec: relicExpPerSec * warmthMultiplier * resonance * (rules.warmthBonus ?? 1),
  };
}


export function recordCaveProof(state: GameState, caveGrid: CaveCellState[][], wonderPlaced?: GridPosition) {
  const staged = { ...state, caveGrid };
  const cave = evaluateGameCave(staged);
  const active = cave.formations.filter(({ id }) => id !== 'reverse_bane').map(({ id }) => id);
  const e = state.daoEvidence;
  const clue = state.daoClues.find(({ dao }) => dao === 'cave_world');
  const anchor = clue?.anchor;
  const atAnchor = wonderPlaced && anchor && wonderPlaced.row === anchor.row && wonderPlaced.col === anchor.col;
  const wonder = anchor && caveGrid[anchor.row][anchor.col].buildingId;
  const wonderAtCrossing = atAnchor && wonder ? wonder : e.wonderAtCrossing === wonder ? wonder : undefined;
  const occupants = wonderAtCrossing && anchor ? new Set(footprintAt(wonderAtCrossing, anchor).map(cavePositionKey)) : null;
  const established = !!occupants && cave.formations.some(({ patterns }) =>
    patterns.some((pattern) => pattern.some((pos) => occupants.has(cavePositionKey(pos)))));
  const placedWonder = !!e.placedWonder || established;
  const proof = established ? verifyDaoClue(staged, 'cave_world', 'cave') : {};
  const embedded = caveGrid.flat().find((cell) => cell.pocketCoreId !== undefined && cell.pocketCoreId === e.sealedCore);
  const secondaryCycle = !!e.secondaryCycle || !!embedded && (cave.cycle.some(({ row, col }) => row === embedded.row && col === embedded.col) ||
    cave.hasFiveElementCycle && findCycle(caveLayout(caveGrid, state.pocketCores), generationOrder(caveRules(state).reversed), embedded).length >= 10);
  let training: Partial<GameState> = {};
  if (state.grandTowerScale === 600) for (const id of new Set(active)) {
    if (e.formations?.includes(id)) continue;
    const earned = grantDaoPracticeExpPatch({ ...state, ...training }, 'cave_world',
      DAO_PRACTICE_XP_EVENTS.cave_world.formation, 'formation', id);
    training = { ...training, ...earned };
  }
  return {
    ...active.length ? recordCaveClue(staged) : {},
    ...training,
    ...proof,
    daoEvidence: { ...e, formations: [...new Set([...(e.formations ?? []), ...active])],
      placedWonder, wonderAtCrossing, secondaryCycle, reversedResonance: !!e.reversedResonance || cave.relations.some(({ kind }) => kind === 'resonate') },
  };
}

export function recordCaveClue(state: GameState, random = Math.random) {
  return recordDaoActivity(state, 'cave_world', [{ source: 'cave', anchor: caveClueAnchor(state) }], random);
}
