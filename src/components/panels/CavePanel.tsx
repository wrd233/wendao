import { SINK_CURVES } from '../../data/balance';
import { sinkLevelCost } from '../../engine/sinkEngine';
import { LevelSinkSheet } from '../layout/RetreatActions';
import { carriesUnusedProof } from '../../engine/daoInheritanceEngine';
import { DaoGate } from '../layout/SingularityEntry';
import { caveExpansionUnlocked, caveWondersUnlocked, pocketCoresUnlocked } from '../../engine/progressionUnlocks';
import { CAVE_EXPANSION, canExpandCave, caveOccupants, cavePositionKey, footprintAt, moveCaveFootprint, withPlacement } from '../../engine/caveFootprint';
import { buildCaveCell } from '../../engine/caveBlueprint';
import { caveBuildPayment, caveDemolitionRefund, caveUpgradeCost } from '../../engine/caveGrid';
import { useShallow } from 'zustand/react/shallow';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowUpCircle, Droplets, Gem, Grid2X2, Orbit, Plus, Sparkles, Sprout, Trash2 } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import {
  buildingBlueprintMultiplier, buildingTier, canBuildCaveBuilding,
  CAVE_BUILDINGS, CAVE_BUILDING_MAP, ELEMENT_META, MAX_BUILDING_LEVEL, POCKET_CORE_BUILDING, WONDER_IDS, WONDER_SOURCES,
} from '../../data/buildings';
import { CAVE_FORMATIONS, CAVE_LEYLINES, LEYLINE_OUTPUT_MULTIPLIER, type CaveFormationId } from '../../data/formations';
import { HERB_MAP, HERBS } from '../../data/herbs';
import { planCaveMove, reverseCaveMove, type CaveMove } from '../../engine/caveFootprint';
import { canUseCaveBlueprint, captureCaveBlueprint, planCaveRestoration } from '../../engine/caveBlueprint';
import {
  caveRules, elementGenerationBonus, evaluateCaveGrid, generationOrder,
  type CaveEvalSummary, type GridPosition,
} from '../../engine/caveGrid';
import { caveBestPlacements, CAVE_TEMPLATES, planCaveTemplate, type CaveTemplateId } from '../../engine/caveAdvisor';
import { infusionCost, canPlantHerb, herbSeedPrice, caveCareOf, herbRings, agedHerbYield, GARDEN_YEAR_SEC } from '../../engine/farmEngine';
import { caveInfusionRate } from '../../engine/mathCurves';
import { inspectPocketSeal, placePocketCore, preserveFormationCost } from '../../engine/pocketCosmosEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { AttributeId } from '../../types/attributes';
import type { CaveBuildingConfig, CaveCellState, CaveLeyline, ElementType, HerbConfig } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { InkSheet } from '../modals/InkSheet';
import { Garden, Courtyard } from '../visuals/Garden';
import { buildingGlyph, herbGlyph, InkGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { PocketCosmosSheet } from './PocketCosmosSheet';
import './caveCraft.css';

const LivingFormation = lazy(() => import('./cave/LivingFormation'));

const ORNAMENTS = [
  { id: 'pine', name: '松石泉景', verse: '一窗松影，满院泉声。' },
  { id: 'sword', name: '旧剑架', verse: '旧剑曾随我，今朝听雨眠。' },
  { id: 'tea', name: '丹香茶案', verse: '一炉丹熟，一盏茶温。' },
] as const;

/** 同一幅小景既作陈设签，又挂在阵盘外沿，不占五行格。 */
function Ornament({ id }: { id: typeof ORNAMENTS[number]['id'] }) {
  return <svg viewBox="0 0 108 68" className="home-vignette" aria-hidden="true" fill="none"
    strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="54" cy="58" rx="47" ry="6" fill="#061717" opacity=".64"/>
    {id === 'pine' ? <>
      <path stroke="#74bdbb" fill="#164b4c" d="M8 56Q17 49 41 51T97 57Q85 64 61 62T8 56Z"/>
      <path stroke="#86b8a6" fill="#193e40" d="m42 51 8-27 8-4 6 17 9-5 12 22z"/>
      <path stroke="#d8f5e2" strokeWidth="1.7" d="M58 36q-6 7-4 18m8-19-3 13m-11 8h16m10 1h8"/>
      <path stroke="#996e44" strokeWidth="4" d="M34 53Q46 46 36 38T44 22L60 9M40 42l-12-8M37 30l-13-8"/>
      <path stroke="#e0bd88" d="M34 53Q46 46 36 38T44 22L60 9"/>
      <path fill="#30675a" stroke="#9dcda3" d="M12 26q-1-8 7-7 8-10 21-1l3 4-15 4zm26-9 6-7q9-11 16-4 12-1 16 8zM7 39q5-11 11-7 10-6 18 4l-6 4zm43-16q5-6 14-4 11-5 19 5l-24 2Z"/>
      <path fill="#365651" stroke="#819c87" d="m20 54 7-9 10 2 4 7z"/>
    </> : id === 'sword' ? <>
      <path stroke="#d6aa71" fill="#482c23" d="M15 57h80v-6H15zm9-6h6l4-32-4-1zm48 0h6l-4-32-4 1z"/>
      <path stroke="#e2bc81" fill="#385658" d="M7 13 74 25l-1 5-60-12zM18 32l59 4v5l-54-4z"/>
      <path stroke="#e7cb81" strokeWidth="3" d="m75 20-2 14m3-7 20 3m-17 3-1 11m3-5 12 1"/>
      <path stroke="#c95941" strokeWidth="2" d="M95 30q9 6-3 14l-3 8m3-8v8"/>
    </> : <>
      <path stroke="#d8af6b" fill="#452620" d="M9 39h85v6H9zm10 6h7l-3 11h-7zm62 0h7l2 11h-7z"/>
      <path stroke="#a2c9ba" fill="#37716a" d="M14 31h17q-2 8-8 8t-9-8zm51 0h19q-2 8-9 8t-10-8z"/>
      <path stroke="#f6ca77" fill="#8b5933" d="M40 18h16q13 13 0 20H39q-8-6-5-13l-6-5 3-2 7 3zm0 0q8-14 16 0zm18 5q18-3 3 11z"/>
      <path stroke="#f8ead6" opacity=".65" d="M16 27Q6 11 18 6m3 22q5-4 1-13m51 11q7-9 0-20m7 21q5-7 2-14"/>
    </>}
  </svg>;
}

const BUILDING_SHORT_NAMES: Record<string, string> = {
  spirit_spring: '灵泉',
  herb_plot: '灵田',
  pill_furnace_node: '丹台',
  meditation_mat: '蒲团',
  sword_pool: '剑池',
  wind_bell_pavilion: '听风阁',
  thunder_pavilion: '引雷阁',
  celestial_observatory: '观星台',
  treasure_basin: '聚宝盆',
  soul_stele: '镇魂碑',
  aura_monolith: '传功石',
  bane_banner: '聚煞幡',
  jade_temper_pool: '温玉池',
  taiyin_pool: '太阴池',
  bagua_furnace: '八卦炉',
  sword_tomb: '剑冢',
  pocket_core: '洞天核', sword_corridor: '剑魄长廊', thunder_hall: '引雷殿', taiji_pool: '造化池',
};

const BUILDING_GROUPS = { base: '基础五行', craft: '专精图谱', wonder: '多格奇观' } as const;
const FORMATION_SHORT: Record<CaveFormationId, string> = {
  water_wood: '水木', yin_yang_swords: '两仪', samadhi_fire: '三昧', four_symbols: '四象',
  reverse_bane: '聚煞', five_element_cycle: '周天', celestial_palace: '天枢',
};

// 青灵草旧词条的固定时长已过期；两个入口都以真实生长周期为准。
function herbStory(herb: HerbConfig) {
  return herb.id === 'green_spirit_grass'
    ? '聚气丹主药。基础生长期 ' + formatDuration(herb.growthSec) + '，与灵泉相邻可早熟。'
    : herb.description;
}

function rate(value: number) {
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

function signedGain(value: number) {
  return (value > 0 ? '+' : value < 0 ? '−' : '') + rate(Math.abs(value));
}

function templateGainText(id: CaveTemplateId, gain: ReturnType<typeof planCaveTemplate>['gain']) {
  if (id === 'herbs') return `灵草 ${signedGain(gain.herbs)}/分 · 双丹 ${signedGain(gain.furnace * 100)} 个百分点`;
  if (id === 'swords') return `温养 ${signedGain(gain.warmth)}/秒`;
  return `灵气 ${signedGain(gain.qi)}/秒`;
}

const LEYLINE_META: Record<CaveLeyline['kind'], { label: string; short: string; color: string; bg: string }> = {
  qi: { label: '灵脉地眼', short: '灵', color: '#5eead4', bg: 'rgba(94, 234, 212, 0.14)' },
  sword: { label: '剑脉地眼', short: '剑', color: '#bae6fd', bg: 'rgba(186, 230, 253, 0.14)' },
  fortune: { label: '气运地眼', short: '运', color: '#fcd34d', bg: 'rgba(252, 211, 77, 0.14)' },
  spirit: { label: '神识地眼', short: '神', color: '#d8b4fe', bg: 'rgba(216, 180, 254, 0.15)' },
};

const ATTRIBUTE_ORDER: AttributeId[] = ['qiPower', 'physique', 'swordDao', 'spiritSense', 'fortune', 'karmaBane'];

interface FormationGuideSpec {
  id: CaveFormationId;
  cols: 3 | 4;
  diagram: Array<{ label: string; element?: ElementType; accent?: 'core' | 'sword' | 'bane' | 'dim' }>;
  condition: string;
  effect: string;
}

type DragSource =
  | { kind: 'palette'; buildingId: string }
  | { kind: 'cell'; row: number; col: number; buildingId: string; level?: number; pocketCoreId?: number };

interface ActiveDrag {
  pointerId: number;
  source: DragSource;
  x: number;
  y: number;
  target: GridPosition | null;
  overRecycle: boolean;
}

interface PendingDrag {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  source: DragSource;
  dockTop?: number;
}

function samePos(a: GridPosition | null | undefined, b: GridPosition | null | undefined) {
  return !!a && !!b && a.row === b.row && a.col === b.col;
}

function formationGuides(order: readonly ElementType[], cycleMultiplier: number): FormationGuideSpec[] {
  const cyclePattern = [order[0], order[1], order[2], order[3], order[4], 'none', 'none', order[4], order[3], order[2], order[1], order[0]] as const;
  return [
    {
      id: 'water_wood',
      cols: 3,
      diagram: [
        { label: '·', accent: 'dim' }, { label: '木', element: 'wood' }, { label: '·', accent: 'dim' },
        { label: '木', element: 'wood' }, { label: '水', element: 'water' }, { label: '·', accent: 'dim' },
        { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' },
      ],
      condition: '水系建筑正交相邻至少 2 座木系建筑。',
      effect: '灵力 +20，灵草生长 ×1.5，灵田变异率 +12%。',
    },
    {
      id: 'yin_yang_swords',
      cols: 3,
      diagram: [
        { label: '·', accent: 'dim' }, { label: '剑', element: 'metal', accent: 'sword' }, { label: '·', accent: 'dim' },
        { label: '·', accent: 'dim' }, { label: '水', element: 'water' }, { label: '剑', element: 'metal', accent: 'sword' },
        { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' },
      ],
      condition: '两座剑类建筑（庚金剑池/听风剑阁/太古剑冢）正交夹住水系建筑或引雷阁。',
      effect: '两仪剑阵：剑道 +65，飞剑暴击 +12%。',
    },
    {
      id: 'samadhi_fire',
      cols: 3,
      diagram: [
        { label: '·', accent: 'dim' }, { label: '木', element: 'wood' }, { label: '·', accent: 'dim' },
        { label: '木', element: 'wood' }, { label: '丹', element: 'fire' }, { label: '·', accent: 'dim' },
        { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' },
      ],
      condition: '丹台类建筑（赤炎丹台/兜率八卦炉）正交相邻至少 2 座木系建筑。',
      effect: '神识 +35，炼丹品质 +15%，双倍成丹概率 +35%。',
    },
    {
      id: 'four_symbols',
      cols: 3,
      diagram: [
        { label: '金', element: 'metal' }, { label: '·', accent: 'dim' }, { label: '水', element: 'water' },
        { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' }, { label: '·', accent: 'dim' },
        { label: '火', element: 'fire' }, { label: '·', accent: 'dim' }, { label: '木', element: 'wood' },
      ],
      condition: '棋盘四角均落有建筑，且含至少 3 种五行（或四角皆达 7 级以上）。',
      effect: '全洞府六维属性贡献 ×1.45。',
    },
    {
      id: 'reverse_bane',
      cols: 3,
      diagram: [
        { label: '·', accent: 'dim' }, { label: '水', element: 'water' }, { label: '·', accent: 'dim' },
        { label: '水', element: 'water' }, { label: '丹', element: 'fire' }, { label: '·', accent: 'dim' },
        { label: '·', accent: 'dim' }, { label: '幡', element: 'fire', accent: 'bane' }, { label: '·', accent: 'dim' },
      ],
      condition: '令任一建筑承受至少 2 处相克，或直接落位聚煞魔幡。',
      effect: '逆行聚煞阵：异煞 +60，废丹毒性 +60%，额外废丹 +2，废丹药效与毒爆 ×1.5。',
    },
    {
      id: 'five_element_cycle',
      cols: 4,
      diagram: cyclePattern.map((el) => (
        el === 'none' ? { label: '·', accent: 'dim' } : { label: ELEMENT_META[el].label, element: el }
      )),
      condition: `沿外圈顺时针按 ${order.map((el) => ELEMENT_META[el].label).join('→')} 循环两轮首尾相生。`,
      effect: `全洞府灵气、神识与灵石产出 ×${cycleMultiplier.toFixed(1)}。`,
    },
    {
      id: 'celestial_palace',
      cols: 3,
      diagram: [
        { label: '阵' }, { label: '阵' }, { label: '阵' },
        { label: '阵' }, { label: '枢', accent: 'core' }, { label: '阵' },
        { label: '阵' }, { label: '阵' }, { label: '阵' },
      ],
      condition: '填满任意 3×3 方阵，且中心为传功道石、双属性奇观或掌中洞天核。',
      effect: '天枢九宫阵：九宫内建筑六维属性贡献 ×1.8。',
    },
  ];
}

export function CavePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [formationOpen, setFormationOpen] = useState(false);
  const closeFormation = useCallback(() => setFormationOpen(false), []);
  const [receipt, showReceipt] = useState('');
  useEffect(() => {
    if (!state.lastHarvest) return;
    showReceipt(state.lastHarvest);
    const timer = window.setTimeout(() => showReceipt(''), 3500);
    return () => window.clearTimeout(timer);
  }, [state.lastHarvest]);
  const [hovered, setHovered] = useState<GridPosition | null>(null);
  const [selected, setSelected] = useState<GridPosition | null>(null);
  const [planting, setPlanting] = useState(false);
  const [pocketPlacement, setPocketPlacement] = useState<number | null>(null);
  const [buildingGroup, setBuildingGroup] = useState<CaveBuildingConfig['category']>('base');
  const [templatePreview, setTemplatePreview] = useState<CaveTemplateId | null>(null);
  const [moving, setMoving] = useState<GridPosition | null>(null);
  const [pinned, setPinned] = useState<GridPosition | null>(null);
  const [lastMove, setLastMove] = useState<CaveMove | null>(null);
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [dropRipple, setDropRipple] = useState<{ row: number; col: number; seq: number } | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const recycleRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<PendingDrag | null>(null);
  const dragRef = useRef<ActiveDrag | null>(null);
  const suppressClickRef = useRef(false);
  const rippleTimerRef = useRef<number | null>(null);
  const lastBuilding = useRef(state.selectedBuildingId ?? 'spirit_spring');

  function triggerDropRipple(pos: GridPosition) {
    if (rippleTimerRef.current !== null) window.clearTimeout(rippleTimerRef.current);
    setDropRipple({ row: pos.row, col: pos.col, seq: Date.now() });
    rippleTimerRef.current = window.setTimeout(() => {
      setDropRipple(null);
      rippleTimerRef.current = null;
    }, 950);
  }

  useEffect(() => () => {
    if (rippleTimerRef.current !== null) window.clearTimeout(rippleTimerRef.current);
  }, []);

  const rules = useGameStore(useShallow(caveRules));
  const cave = useMemo(() => evaluateCaveGrid(state.caveGrid, rules), [state.caveGrid, rules]);
  const boardSize = state.caveGrid.length;
  const care = caveCareOf(state);
  const gardens = state.caveGrid.flat().filter(c => c.buildingId === 'herb_plot' && c.farm?.herbId);
  const kept = gardens.filter(c => c.farm?.keptSec !== undefined);
  const ripe = !care.autoGather && gardens.filter(({ farm }) => farm?.herbId && farm.keptSec === undefined &&
    farm.progressSec >= HERB_MAP[farm.herbId]?.growthSec).length;
  const inverse = useMemo(() => lastMove && reverseCaveMove(state.caveGrid, lastMove), [state.caveGrid, lastMove]);
  useEffect(() => {
    if (lastMove && !inverse) setLastMove(null);
  }, [lastMove, inverse]);
  const destination = moving ? pinned ?? hovered ?? selected : null;
  const dragged = drag?.source.kind === 'cell' ? drag.source : null;
  const origin = dragged ?? moving;
  const landing = drag ? drag.target : destination;
  const cherished = dragged && state.caveGrid[dragged.row][dragged.col].farm?.keptSec !== undefined;
  const [mode, setMode] = useState<'garden' | 'build' | 'study'>('garden');
  const [pending, setPending] = useState<GridPosition | null>(null);
  const resting = mode === 'garden' && drag?.source.kind !== 'palette' && !templatePreview && !planting && pocketPlacement === null;
  const buildSelection = mode === 'build' && !planting && pocketPlacement === null ? state.selectedBuildingId : null;
  const placements = useMemo(() => buildSelection && !templatePreview
    ? caveBestPlacements(state.caveGrid, buildSelection, rules, boardSize ** 2) : [],
    [buildSelection, templatePreview, state.caveGrid, rules, boardSize]);
  const placementHints = placements.length && placements.some(p => p.qiDelta !== placements[0].qiDelta || p.formations.length)
    ? placements.slice(0, 3) : [];
  const templates = sheet === 'cave:layout' || templatePreview
    ? (Object.keys(CAVE_TEMPLATES) as CaveTemplateId[]).filter((id) => sheet === 'cave:layout' || id === templatePreview)
      .map((id) => ({ id, ...CAVE_TEMPLATES[id], plan: planCaveTemplate(state, id) })) : [];
  const previewTemplate = templates.find(({ id }) => id === templatePreview);
  const occupied = useMemo(() => caveOccupants(state.caveGrid), [state.caveGrid]);
  const caveTitle = boardSize === 6 ? '六方洞府' : '五方洞府';
  const roomTitle = boardSize === 6 ? '六方阵盘' : '拓宽洞府';
  const order = generationOrder(rules.reversed);
  const leylines = state.caveLeylines ?? [];
  const leylineMap = useMemo(
    () => new Map(leylines.map((line) => [`${line.row}:${line.col}`, line])),
    [leylines],
  );
  const formationTileSet = useMemo(() => {
    const map = new Map<string, CaveFormationId[]>();
    for (const formation of cave.formations) {
      for (const pattern of formation.patterns) {
        for (const pos of pattern) {
          const key = `${pos.row}:${pos.col}`;
          const list = map.get(key);
          if (!list) map.set(key, [formation.id]);
          else if (!list.includes(formation.id)) list.push(formation.id);
        }
      }
    }
    return map;
  }, [cave.formations]);

  const freeWonder = carriesUnusedProof(state, 'cave_world');
  const buildingPrice = (id: string) => caveBuildPayment(state, id, freeWonder && !!CAVE_BUILDING_MAP[id].footprint).stones;
  const canChooseBuilding = (id: string) => canBuildCaveBuilding(state, id) || freeWonder && !!CAVE_BUILDING_MAP[id].footprint;
  const dockBuildings = useMemo(
    () => CAVE_BUILDINGS.filter((b) => !b.blueprint || caveWondersUnlocked(state) &&
      (canBuildCaveBuilding(state, b.id) || freeWonder && !!b.footprint)),
    [freeWonder, state.bazaar.blueprints, state.daoTiers, state.awakenedSingularities, state.realmIndex],
  );

  const groups = (Object.keys(BUILDING_GROUPS) as CaveBuildingConfig['category'][])
    .filter((group) => dockBuildings.some((building) => building.category === group));
  const activeGroup = groups.includes(buildingGroup) ? buildingGroup : 'base';
  const visibleBuildings = dockBuildings.filter((building) => building.category === activeGroup);

  const canSeePocket = pocketCoresUnlocked(state);
  const seed = HERB_MAP[state.selectedSeedId];
  const selectedCell = selected && state.caveGrid[selected.row][selected.col];
  const cellBuilding = CAVE_BUILDING_MAP[selectedCell?.buildingId ?? ''];
  const cellHerb = HERB_MAP[selectedCell?.farm?.herbId ?? ''];
  const yieldList = agedHerbYield(selectedCell?.farm);
  const buildingDetail = sheet?.startsWith('cave:building:') ? CAVE_BUILDING_MAP[sheet.slice('cave:building:'.length)] : undefined;
  const seedDetail = sheet?.startsWith('cave:seed:') ? HERB_MAP[sheet.slice('cave:seed:'.length)] : undefined;
  const restoration = sheet === 'cave:blueprint' && canUseCaveBlueprint(state) ? planCaveRestoration(state) : null;

  // Keep latest state actions accessible to window pointer listeners without re-binding mid-drag.
  const latestRef = useRef({ state, chooseBuildingSilent, moveBuilding, openSheet });
  function moveBuilding(source: GridPosition, target: GridPosition, undo = false) {
    const live = useGameStore.getState();
    const plan = planCaveMove(live.caveGrid, source, target);
    if (!plan || !live.moveOrSwapCaveCell(plan.from.row, plan.from.col, plan.to.row, plan.to.col)) return;
    setLastMove(undo ? null : plan);
    leaveTools();
    inkSynth.playChime(3);
    triggerDropRipple(plan.to);
  }

  function chooseBuildingSilent(id: string) {
    setMoving(null);
    setPinned(null);
    setTemplatePreview(null);
    setMode('build');
    lastBuilding.current = id;
    setPlanting(false);
    setPocketPlacement(null);
    state.selectBuilding(id);
  }
  latestRef.current = { state, chooseBuildingSilent, moveBuilding, openSheet };

  function computeHit(clientX: number, clientY: number, source: DragSource) {
    const boardRect = boardRef.current?.getBoundingClientRect();
    let target: GridPosition | null = null;
    if (boardRect && clientX >= boardRect.left && clientX <= boardRect.right && clientY >= boardRect.top && clientY <= boardRect.bottom) {
      const size = latestRef.current.state.caveGrid.length;
      const col = Math.max(0, Math.min(size - 1, Math.floor(((clientX - boardRect.left) / boardRect.width) * size)));
      const row = Math.max(0, Math.min(size - 1, Math.floor(((clientY - boardRect.top) / boardRect.height) * size)));
      target = { row, col };
    }
    let overRecycle = false;
    if (source.kind === 'cell') {
      const recycleRect = recycleRef.current?.getBoundingClientRect();
      const inRecycle = !!recycleRect &&
        clientX >= recycleRect.left && clientX <= recycleRect.right &&
        clientY >= recycleRect.top && clientY <= recycleRect.bottom;
      overRecycle = inRecycle;
    }
    return { target, overRecycle };
  }

  useEffect(() => {
    function handleMove(event: PointerEvent) {
      const activeDrag = dragRef.current;
      if (activeDrag) {
        if (event.pointerId !== activeDrag.pointerId) return;
        const { target, overRecycle } = computeHit(event.clientX, event.clientY, activeDrag.source);
        const next: ActiveDrag = {
          ...activeDrag,
          x: event.clientX,
          y: event.clientY,
          target,
          overRecycle,
        };
        dragRef.current = next;
        setDrag(next);
        return;
      }

      const pending = pendingRef.current;
      if (!pending || event.pointerId !== pending.pointerId) return;
      const dx = event.clientX - pending.startX;
      const dy = event.clientY - pending.startY;
      const dist = Math.hypot(dx, dy);

      if (pending.source.kind === 'palette' && pending.pointerType !== 'mouse') {
        // Allow smooth horizontal swipe in wonder dock without hijacking into drag.
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.35 && event.clientY >= (pending.dockTop ?? 0) - 4) {
          pendingRef.current = null;
          return;
        }
        const draggedOutUp = pending.dockTop !== undefined && event.clientY < pending.dockTop + 6;
        const verticalDrag = Math.abs(dy) >= 8 && Math.abs(dy) >= Math.abs(dx) * 0.7;
        if (!draggedOutUp && !verticalDrag) return;
      } else {
        const threshold = pending.pointerType === 'mouse' ? 6 : 7;
        if (dist < threshold) return;
      }

      pendingRef.current = null;
      suppressClickRef.current = true;
      const { target, overRecycle } = computeHit(event.clientX, event.clientY, pending.source);
      const started: ActiveDrag = {
        pointerId: pending.pointerId,
        source: pending.source,
        x: event.clientX,
        y: event.clientY,
        target,
        overRecycle,
      };
      dragRef.current = started;
      setDrag(started);
      setHovered(null);
    }

    function finishDrag(event: PointerEvent, cancelled: boolean) {
      const activeDrag = dragRef.current;
      if (pendingRef.current?.pointerId === event.pointerId) {
        pendingRef.current = null;
      }
      if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;

      dragRef.current = null;
      setDrag(null);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      if (cancelled) return;

      const { state: s, chooseBuildingSilent: selectB, moveBuilding: swap } = latestRef.current;
      const { source } = activeDrag;
      const { target, overRecycle } = computeHit(event.clientX, event.clientY, source);

      if (source.kind === 'palette') {
        if (target && !s.caveGrid[target.row][target.col].buildingId) {
          selectB(source.buildingId);
          setPending(target);
          setSelected(target);
        }
      } else if (overRecycle) {
        if (source.buildingId === POCKET_CORE_BUILDING) {
          if (s.stowPocket(source.row, source.col)) {
            s.saveNow();
            setSelected(null);
          }
        } else {
          // 拖出阵盘不是拆除授权，松手只进入二次确认。
          setSelected({ row: source.row, col: source.col });
          latestRef.current.openSheet('cave:reclaim');
        }
      } else if (target && (target.row !== source.row || target.col !== source.col)) {
        swap(source, target);
      }
    }

    const onUp = (event: PointerEvent) => finishDrag(event, false);
    const onCancel = (event: PointerEvent) => finishDrag(event, true);

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, []);

  function startPalettePointer(event: ReactPointerEvent, buildingId: string) {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    pendingRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      source: { kind: 'palette', buildingId },
      dockTop: dockRef.current?.getBoundingClientRect().top,
    };
  }

  function startCellPointer(event: ReactPointerEvent, cell: CaveCellState) {
    if (moving || !cell.buildingId || templatePreview) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    pendingRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      source: {
        kind: 'cell',
        row: cell.row,
        col: cell.col,
        buildingId: cell.buildingId,
        level: cell.level,
        pocketCoreId: cell.pocketCoreId,
      },
    };
  }

  // Live preview calculation (supports drag placement, drag swap, and keyboard/hover preview)
  const previewState = useMemo(() => {
    const active = (drag || moving) ? landing : (pending ?? hovered ?? selected);
    const emptyResult = {
      summary: cave,
      focusPositions: active ? [active] : [] as GridPosition[],
      newlyActivated: [] as CaveFormationId[],
      brokenFormations: [] as CaveFormationId[],
      isSimulated: false,
    };

    const currentIds = new Set(cave.formations.map((f) => f.id));

    if (drag || moving) {
      if (!landing || drag?.overRecycle) return { ...emptyResult, focusPositions: [] };
      const { row, col } = landing;
      if (drag?.source.kind === 'palette') {
        const simGrid = withPlacement(state.caveGrid, buildCaveCell(row, col, drag.source.buildingId, state.lastSavedAt));
        if (!simGrid) return emptyResult;
        const sim = evaluateCaveGrid(simGrid, rules);
        const newlyActivated = sim.formations.map((f) => f.id).filter((id) => !currentIds.has(id));
        return { summary: sim, focusPositions: [landing], newlyActivated, brokenFormations: [], isSimulated: true };
      }

      // 拖动、点选、键盘推演必须与实际换位使用同一个阵盘。
      if (!origin || samePos(origin, landing)) return emptyResult;
      const toCell = occupied.get(cavePositionKey(landing));
      const simGrid = moveCaveFootprint(state.caveGrid, origin, landing);
      if (!simGrid) return emptyResult;
      const sim = evaluateCaveGrid(simGrid, rules);
      const simIds = new Set(sim.formations.map((f) => f.id));
      const newlyActivated = sim.formations.map((f) => f.id).filter((id) => !currentIds.has(id));
      const brokenFormations = cave.formations.map((f) => f.id).filter((id) => !simIds.has(id));
      const focusPositions = [toCell && !samePos(toCell, origin) ? toCell : landing, origin];
      return { summary: sim, focusPositions, newlyActivated, brokenFormations, isSimulated: true };
    }

    if (!active || (!buildSelection && pocketPlacement === null)) return emptyResult;
    const activeCell = state.caveGrid[active.row][active.col];
    if (pocketPlacement !== null) {
      const corePreview = placePocketCore(state, pocketPlacement, active.row, active.col);
      if (corePreview) {
        const sim = evaluateCaveGrid(corePreview, rules);
        const newlyActivated = sim.formations.map((f) => f.id).filter((id) => !currentIds.has(id));
        return { summary: sim, focusPositions: [active], newlyActivated, brokenFormations: [], isSimulated: true };
      }
    }
    if (!activeCell.buildingId && state.selectedBuildingId && !planting && pocketPlacement === null) {
      const simGrid = withPlacement(state.caveGrid, buildCaveCell(active.row, active.col, state.selectedBuildingId, state.lastSavedAt));
      if (!simGrid) return emptyResult;
      const sim = evaluateCaveGrid(simGrid, rules);
      const newlyActivated = sim.formations.map((f) => f.id).filter((id) => !currentIds.has(id));
      return { summary: sim, focusPositions: footprintAt(state.selectedBuildingId, active), newlyActivated, brokenFormations: [], isSimulated: true };
    }
    return emptyResult;
  }, [cave, buildSelection, pending, drag, hovered, occupied, pocketPlacement, planting, rules, selected, state, moving, origin, landing]);

  const isFocusPos = (pos: GridPosition) => previewState.focusPositions.some((p) => samePos(p, pos));
  const baseRelationKeys = useMemo(
    () => new Set(cave.relations.map(({ from, to, kind }) => `${from.row}-${from.col}-${to.row}-${to.col}-${kind}`)),
    [cave.relations],
  );
  const allRelations = previewState.summary.relations;
  const focusedRelations = allRelations.filter(({ from, to }) => isFocusPos(from) || isFocusPos(to));
  const cyclePoints = previewState.summary.cycle.map(({ row, col }) => `${col + 0.5},${row + 0.5}`).join(' ');
  const leylineLevel = state.leylineLevel ?? 0;
  const leylineCost = sinkLevelCost('leyline', leylineLevel);
  const canUpgradeLeyline = state.realmIndex >= SINK_CURVES.leyline.realm &&
    Number.isSafeInteger(leylineCost) && state.spiritStones >= leylineCost;

  // Next-level upgrade preview for currently open cell detail sheet
  const cellUpgradePreview = useMemo(() => {
    if (sheet !== 'cave:cell' || !selectedCell?.buildingId || selectedCell.buildingId === POCKET_CORE_BUILDING) return null;
    const level = selectedCell.level ?? 1;
    const currEval = cave.cells[selectedCell.row][selectedCell.col];
    if (level >= MAX_BUILDING_LEVEL) {
      return { level, maxed: true as const, currEval };
    }
    const cost = caveUpgradeCost(state, selectedCell.buildingId, level);
    const simGrid = state.caveGrid.map((line, r) => line.map((c, ci) => (
      r === selectedCell.row && ci === selectedCell.col ? { ...c, level: level + 1 } : c
    )));
    const nextEval: CaveEvalSummary['cells'][number][number] = evaluateCaveGrid(simGrid, rules).cells[selectedCell.row][selectedCell.col];
    const attrDeltas = ATTRIBUTE_ORDER
      .map((attr) => ({
        id: attr,
        label: ATTRIBUTE_LABELS[attr],
        curr: currEval.attributes[attr] ?? 0,
        delta: (nextEval.attributes[attr] ?? 0) - (currEval.attributes[attr] ?? 0),
      }))
      .filter((item) => item.delta > 0.05);
    return {
      level,
      maxed: false as const,
      cost,
      canAfford: state.qi >= cost.qi && state.spiritStones >= cost.stones,
      currEval,
      nextEval,
      qiDelta: nextEval.qiPerSec - currEval.qiPerSec,
      spiritDelta: nextEval.spiritPerSec - currEval.spiritPerSec,
      stonesDelta: nextEval.stonesPerSec - currEval.stonesPerSec,
      attrDeltas,
    };
  }, [cave, rules, selectedCell, sheet, state.caveGrid, state.qi, state.spiritStones]);

  function chooseBuilding(id: string) {
    chooseBuildingSilent(id);
    closeSheet();
  }

  function handleDockTileClick(buildingId: string) {
    if (suppressClickRef.current) return;
    const isAlreadySelected = mode === 'build' && !templatePreview && !planting && pocketPlacement === null && state.selectedBuildingId === buildingId;
    if (isAlreadySelected) openSheet(`cave:building:${buildingId}`);
    else chooseBuildingSilent(buildingId);
  }

  function chooseSeed(id: string) {
    setTemplatePreview(null);
    if (!state.selectedBuildingId) state.selectBuilding(lastBuilding.current);
    state.selectSeed(id);
    setPending(null);
    setMode('garden');
    setPlanting(true);
    setPocketPlacement(null);
    closeSheet();
  }

  function canSow(cell: CaveCellState) {
    return cell.buildingId === 'herb_plot' && cell.farm?.keptSec === undefined && canPlantHerb(seed, state) &&
      cell.farm?.herbId !== seed.id && state.spiritStones >= herbSeedPrice(seed, state);
  }

  function actOnTile(cell: CaveCellState) {
    if (suppressClickRef.current || templatePreview) return;
    const { row, col } = cell;
    setSelected(cell);
    if (moving) {
      setPinned(samePos(cell, moving) ? null : { row, col });
      return;
    }
    const guided = guide?.anchor === `cave-cell-${row}-${col}`;
    if (pocketPlacement !== null && !cell.buildingId) {
      if (state.installPocket(pocketPlacement, row, col)) setPocketPlacement(null);
      return;
    }
    if (cell.pocketCoreId !== undefined) {
      openSheet(`cave:pocket-core:${cell.pocketCoreId}`);
      return;
    }
    if (!cell.buildingId) {
      if (mode === 'study' && !guided) return;
      if (!planting || guided) {
        const buildId = state.selectedBuildingId ?? lastBuilding.current;
        if (mode !== 'build' || !state.selectedBuildingId) chooseBuildingSilent(buildId);
        setPending(cell);
      }
      return;
    }
    if ((planting || guided) && canSow(cell)) {
      if (!state.selectedBuildingId) state.selectBuilding(lastBuilding.current);
      state.clickCaveCell(row, col);
      leaveTools();
      return;
    }
    openSheet('cave:cell');
  }

  function leaveTools(next: typeof mode = 'garden') {
    setMoving(null);
    setPinned(null);
    setPending(null);
    setTemplatePreview(null);
    setPocketPlacement(null);
    setPlanting(false);
    setMode(next);
    setSelected(null);
    setHovered(null);
  }

  useEffect(() => {
    if (formationOpen || (!pending && !moving) || sheet || drag) return;
    function cancel(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setMoving(null);
      setPinned(null);
      setPending(null);
      setSelected(null);
    }
    window.addEventListener('keydown', cancel, true);
    return () => window.removeEventListener('keydown', cancel, true);
  }, [pending, moving, sheet, drag, formationOpen]);

  const candidate = pending && buildSelection && !templatePreview && placements.find(pos => samePos(pos, pending));
  const proposal = buildSelection && CAVE_BUILDING_MAP[buildSelection];
  const coverage = candidate && proposal ? footprintAt(proposal.id, candidate) : [];
  const payment = proposal && caveBuildPayment(state, proposal.id, freeWonder && !!proposal.footprint);
  function commitPlot() {
    if (!pending || !candidate || !proposal) return;
    if (state.placeCaveBuilding(pending.row, pending.col, proposal.id)) {
      inkSynth.playChime(3);
      triggerDropRipple(pending);
      leaveTools();
    }
  }

  const stageBanner = (() => {
    const qiDelta = previewState.summary.totalQiPerSec - cave.totalQiPerSec;
    if (origin && !drag?.overRecycle) {
      if (!landing || samePos(landing, origin)) return { tone: 'neutral' as const, text: dragged ? '拖到阵盘内试摆 · 松手换位' : '点一格试摆 · 换位不耗灵石' };
      if (!previewState.isSimulated) return { tone: 'warn' as const, text: '此处放不下，请换一格' };
      const changes = [...previewState.newlyActivated.map(id => '成' + FORMATION_SHORT[id]),
        ...previewState.brokenFormations.map(id => '散' + FORMATION_SHORT[id])];
      return { tone: (qiDelta < 0 || previewState.brokenFormations.length) ? 'warn' as const : 'ready' as const,
        text: '全阵 ' + rate(cave.totalQiPerSec) + ' → ' + rate(previewState.summary.totalQiPerSec) + '/秒' +
          (changes.length ? ' · ' + changes.join('、') : '') };
    }
    if (drag) {
      const b = CAVE_BUILDING_MAP[drag.source.buildingId];
      if (drag.source.kind === 'cell' && drag.overRecycle) {
        if (cherished) return { tone: 'warn' as const, text: '此田留有珍株，不可拆除' };
        const refund = caveDemolitionRefund(state.caveGrid[drag.source.row][drag.source.col]);
        return {
          tone: 'danger' as const,
          text: drag.source.buildingId === POCKET_CORE_BUILDING
            ? '松手收起洞天核'
            : `松手进入拆除确认 · 可返 ${formatNumber(refund)} 灵石`,
        };
      }
      if (previewState.brokenFormations.length > 0) {
        return { tone: 'warn' as const, text: '将散 · ' + previewState.brokenFormations.map(id => CAVE_FORMATIONS[id].name).join('、') };
      }
      if (previewState.newlyActivated.length > 0) {
        return {
          tone: 'formation' as const,
          text: `✦ 成【${CAVE_FORMATIONS[previewState.newlyActivated[0]].name}】${Math.abs(qiDelta) >= 0.05 ? ` · 聚灵 ${signedGain(qiDelta)}/秒` : ''}`,
        };
      }
      if (drag.source.kind === 'palette' && drag.target) {
        if (!previewState.isSimulated) return { tone: 'warn' as const, text: '此处余地不足' };
        if (b && state.spiritStones < buildingPrice(b.id)) return { tone: 'warn' as const, text: `灵石不足（需 ${buildingPrice(b.id)}）` };
        return {
          tone: 'ready' as const,
          text: `落此格 · 聚灵 ${signedGain(qiDelta)}/秒`,
        };
      }
      return { tone: 'neutral' as const, text: '拖往阵盘空地' };
    }
    if (dropRipple && !pending) return { tone: 'ready' as const, text: '阵脉已通 · 全阵聚灵 ' + rate(cave.totalQiPerSec) + '/秒' };
    if (previewTemplate) return { tone: 'formation' as const, text: `预览 · ${previewTemplate.name}` };
    if (pending && buildSelection && !candidate) return { tone: 'warn' as const, text: '此处余地不足，请另选空地' };
    if (buildSelection && (previewState.isSimulated || placementHints.length > 0)) {
      const best = placementHints[0];
      const qi = previewState.isSimulated ? qiDelta : best.qiDelta;
      const formation = previewState.isSimulated ? previewState.newlyActivated[0] : best.formations[0];
      return {
        tone: formation ? 'formation' as const : 'ready' as const,
        text: previewState.isSimulated
          ? (formation ? `✦ 成【${CAVE_FORMATIONS[formation].name}】 · 聚灵 ${signedGain(qi)}/秒` : `落此格 · 聚灵 ${signedGain(qi)}/秒`)
          : `推荐位 · 聚灵 ${signedGain(qi)}/秒${formation ? ` · ✦ 成【${CAVE_FORMATIONS[formation].name}】` : ''}`,
      };
    }
    if (previewState.newlyActivated.length > 0) {
      return {
        tone: 'formation' as const,
        text: `✦ 成【${CAVE_FORMATIONS[previewState.newlyActivated[0]].name}】`,
      };
    }
    if (pocketPlacement !== null) return { tone: 'ready' as const, text: '点选空地嵌入掌中洞天核' };
    if (planting) return { tone: 'ready' as const, text: `待播 · ${seed.name}` };
    const chosen = CAVE_BUILDING_MAP[state.selectedBuildingId ?? lastBuilding.current];
    return { tone: 'neutral' as const, text: `布阵 · ${BUILDING_SHORT_NAMES[chosen?.id ?? ''] ?? chosen?.name ?? '灵泉'}` };
  })();

  const ghostBuilding = drag ? CAVE_BUILDING_MAP[drag.source.buildingId] : null;
  const activeFormationSet = useMemo(() => new Set(cave.formations.map((f) => f.id)), [cave.formations]);
  const clueAnchor = state.daoClues.find(({ dao }) => dao === 'cave_world')?.anchor;
  const guides = useMemo(() => formationGuides(order, cave.cycleMultiplier), [order, cave.cycleMultiplier]);

  return (
    <SceneFrame variant="cave" title={caveTitle} status={<>
      <span className="ink-tag num-tabular"><Gem size={13} aria-hidden="true" />{formatNumber(state.spiritStones)}</span>
      <span className="ink-tag num-tabular"><Droplets size={13} aria-hidden="true" />+{rate(cave.totalQiPerSec)}/秒</span>
      {cave.formations.length > 0 && (
        <button type="button" className="ink-tag ink-tag-gold cave-formation-tag"
          onClick={() => openSheet('cave:layout')} title="打开阵法参谋">
          <Sparkles size={12} aria-hidden="true" />{cave.formations.length} 阵
        </button>
      )}
    </>} tools={
      <div className="cave-toolset" ref={dockRef}>
        <div className="cave-dock-bar">
          <div className="cave-dock-actions">
            <button type="button" className="ink-action wfl-entry" data-cave-entry="" aria-haspopup="dialog"
              title="护山大阵 · 守过五关，点亮五脉" onClick={() => setFormationOpen(true)}>
              <svg viewBox="0 0 26 26" aria-hidden="true" fill="none" stroke="currentColor">
                <circle cx="13" cy="13" r="11" strokeDasharray="11.5 2.3" />
                <path d="m13 4 8.5 6-3.2 10.2H7.7L4.5 10Z M13 4l5.3 16.2L4.5 10h17L7.7 20.2Z" />
              </svg>
              演阵御潮
            </button>
            <button className="ink-action" aria-pressed={!resting && mode === 'build'} onClick={() => resting ? chooseBuildingSilent(lastBuilding.current) : leaveTools()}>{resting ? '营造' : '收起'}</button>
            <button className="ink-action" aria-pressed={mode === 'study'} onClick={() => leaveTools(mode === 'study' ? 'garden' : 'study')}>观阵</button>
            <button
              type="button"
              className={`ink-action sink-level-btn ${canUpgradeLeyline ? 'has-upgrade-dot' : ''}`}
              data-guide="leyline-sink"
              aria-label={leylineLevel > 0 ? `地脉温养，当前第 ${leylineLevel} 重${canUpgradeLeyline ? '，可升级' : ''}` : `地脉温养${canUpgradeLeyline ? '，可升级' : ''}`}
              onClick={() => openSheet('cave:leyline')}
            >
              {leylineLevel > 0 ? `地脉 · ${leylineLevel}重` : '地脉温养'}
              {canUpgradeLeyline && <span className="sink-ready-dot is-jade" aria-hidden="true" />}
            </button>
            {caveExpansionUnlocked(state) && <button className="ink-action" onClick={() => openSheet('cave:expansion')}>{boardSize === 6 ? '六方' : '拓府'}</button>}
            {caveWondersUnlocked(state) && <button className="ink-action" onClick={() => openSheet('cave:wonders')}>奇观</button>}
            <button type="button" className="ink-action" data-guide="cave-seed" aria-pressed={planting} onClick={() => openSheet('cave:seeds')}>
              <Sprout size={14} aria-hidden="true" />种子
            </button>
            <button type="button" className="ink-action" onClick={() => openSheet('cave:layout')}>
              <Grid2X2 size={14} aria-hidden="true" />阵法参谋{cave.formations.length > 0 ? ` ${cave.formations.length}` : ''}
            </button>
            {canUseCaveBlueprint(state) && (
              <button type="button" className="ink-action" onClick={() => openSheet('cave:blueprint')}>阵图</button>
            )}
            {canSeePocket && (
              <button type="button" className="ink-action" aria-label="掌中洞天" aria-pressed={pocketPlacement !== null}
                onClick={() => openSheet('cave:pocket')}><Orbit size={14} aria-hidden="true" />洞天核</button>
            )}
          </div>
          {state.realmIndex >= 7 && !canSeePocket && <span className="progression-whisper">炼虚启掌中洞天</span>}
        </div>

        {drag?.source.kind === 'cell' && (
          <div className="cave-drag-guide">
            <span>{drag.overRecycle ? (drag.source.buildingId === POCKET_CORE_BUILDING ? '收起后可重新落位' : '松手后还需确认')
              : !drag.target ? '松在阵盘之外可取消' : previewState.isSimulated ? '松手免费换位 · 可撤回' : '换一处试试'}</span>
            {!cherished && <div ref={recycleRef} className={drag.overRecycle ? 'is-armed' : ''}>
              <Trash2 size={14} aria-hidden="true"/>
              {drag.source.buildingId === POCKET_CORE_BUILDING ? '拖来收起' : '拖来拆除'}
            </div>}
          </div>
        )}
        {buildSelection && <><div className="cave-building-tabs" role="group" aria-label="建筑用途">
          {groups.map((group) => (
            <button key={group} type="button" aria-pressed={activeGroup === group}
              onClick={() => setBuildingGroup(group)}>{BUILDING_GROUPS[group]}</button>
          ))}
        </div>
        <div className="cave-dock-stage">
            <div ref={horizontalWheelRef} className={`cave-tools-strip ${activeGroup === 'base' ? 'is-basic' : 'is-wonder'}`} data-local-scroll aria-label="洞府建筑">
              {visibleBuildings.map((building) => {
                const copies = state.bazaar.blueprints[building.id] ?? 0;
                const cost = buildingPrice(building.id);
                const affordable = state.spiritStones >= cost;
                const selectedNow = !planting && pocketPlacement === null && state.selectedBuildingId === building.id;
                return (
                  <ItemTile
                    key={building.id}
                    glyph={buildingGlyph(building)} artwork={<Garden id={building.id} stage={-1}/>}
                    name={`${building.name}（${cost}灵石）`}
                    short={BUILDING_SHORT_NAMES[building.id] ?? building.name}
                    roleLabel={building.shortRole}
                    badge={cost}
                    rank={building.secondaryElement ? 'mythic' : building.blueprint ? 'epic' : undefined}
                    marked={selectedNow ? 'active' : !affordable ? 'locked' : undefined}
                    className={`cave-dock-tile ${drag?.source.kind === 'palette' && drag.source.buildingId === building.id ? 'is-dragging' : ''}`}
                    onPointerDown={(event) => startPalettePointer(event, building.id)}
                    onClick={() => handleDockTileClick(building.id)}
                    title={`${building.name}${copies > 1 ? ` · 图纸×${copies}` : ''} · 拖拽落位或点选`}
                  />
                );
              })}
            </div>
        </div></>}
      </div>
    }>
      {formationOpen && <Suspense fallback={<p className="wfl-opening" role="status">雾开，阵台初现…</p>}>
        <LivingFormation onClose={closeFormation} />
      </Suspense>}
      <div className={`cave-stage ${resting ? 'garden-view' : 'garden-plan'}`}>
        <div className={`cave-mode-banner is-${stageBanner.tone}`} role="status" aria-live="polite">
          {origin ? <div className="cave-craft-rail">
            <span>{stageBanner.text}</span>
            {previewState.isSimulated && <strong className="cave-net" data-v8-cave="net">净 {signedGain(previewState.summary.totalQiPerSec - cave.totalQiPerSec)}/秒</strong>}
            {moving && <>
              <button type="button" className="ink-action" onClick={() => leaveTools()}>取消</button>
              <button type="button" className="ink-primary" data-v8-cave="confirm" disabled={!pinned || !previewState.isSimulated}
                onClick={() => pinned && moveBuilding(moving, pinned)}>确认换位</button>
            </>}
          </div> : resting && !drag ? <>
            <div className="cave-craft-rail">
              <button type="button" className="cave-home-action" data-v8-cave="auto" aria-pressed={care.autoGather}
                onClick={() => state.tendCave({ type: 'auto' })}>
                <Sprout size={15} aria-hidden="true"/>成熟自动归仓 <b>{care.autoGather ? '开' : '关'}</b>
              </button>
              {!care.autoGather && <button type="button" className="cave-home-action" data-v8-cave="gather" disabled={!ripe}
                onClick={() => state.tendCave({ type: 'gather' })}>{ripe ? '采收 ' + ripe + ' 田' : '待成熟'}</button>}
              <button type="button" className="cave-home-action" data-v8-cave="decor"
                onClick={() => openSheet('cave:decor')}>添景 <b>{care.decor.length}/2</b></button>
              {inverse && <button type="button" className="cave-home-action" data-v8-cave="undo" aria-label="撤回上次换位"
                onClick={() => moveBuilding(inverse.from, inverse.to, true)}>↶ 撤回</button>}
            </div>
            <div className="cave-home-whisper">{dropRipple ? stageBanner.text : receipt && care.autoGather ? '新收入仓 · ' + receipt
              : kept.length ? '留养 ' + kept.length + ' 株 · 采收不动珍株'
              : '拖动换位 · 点灵田可留养珍株'}</div>
          </> : mode === 'study' && !drag ? order.map(e => ELEMENT_META[e].label).join(' → ') + ' · 实线生 · 虚线克 · 金线共鸣'
            : stageBanner.text}
          {!drag && candidate && proposal && <div className="plot-details" data-local-scroll>
            {focusedRelations.map(({from,to,kind,delta}) => {
              const name = (pos: GridPosition) => BUILDING_SHORT_NAMES[coverage.some(point => samePos(pos,point)) ? proposal.id : occupied.get(cavePositionKey(pos))?.buildingId ?? ''];
              return <span key={cavePositionKey(from)+kind+cavePositionKey(to)}>{name(from)}{kind==='generate'?'生':kind==='counter'?'克':'应'}{name(to)} {signedGain(delta*100)}%</span>;
            })}
            <span>全阵 {rate(cave.totalQiPerSec)} → {rate(previewState.summary.totalQiPerSec)}/秒</span>
            {!!candidate.spiritDelta && <span>神识 {signedGain(candidate.spiritDelta)}/秒</span>}
            {!!candidate.warmthDelta && <span>温养 {signedGain(candidate.warmthDelta)}/秒</span>}
          </div>}
          {previewTemplate && <button type="button" className="ink-action" onClick={() => setTemplatePreview(null)}>结束预览</button>}
        </div>
        {pending && proposal && payment && !previewTemplate && <div className="plot-decision">
          <button className="ink-action" onClick={() => { setPending(null); setSelected(null); }}>撤选</button>
          <button className="ink-primary" disabled={!candidate || payment.stones > state.spiritStones || !canChooseBuilding(proposal.id)} onClick={commitPlot}>
            {!candidate ? '此处放不下' : `${BUILDING_SHORT_NAMES[proposal.id]} · ${payment.stones} 灵石${payment.bound ? ' + ' + payment.bound + ' 传承灵石' : ''}${payment.stones > state.spiritStones ? '不足' : ' · 确认落位'}`}
          </button>
        </div>}
        <div ref={boardRef} className={`cave-board ${drag ? 'is-dragging' : ''} ${previewState.summary.hasFiveElementCycle ? 'has-cycle' : ''}`} data-guide="cave-grid" tabIndex={-1} aria-label="五行阵盘">
          <Courtyard/>
          {resting && care.decor.map(id => <span key={id} className="cave-ornament" data-ornament={id} role="img"
            aria-label={ORNAMENTS.find(entry => entry.id === id)?.name}><Ornament id={id}/></span>)}
          <div className="cave-grid" style={{ gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`, gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))` }}>
            {state.caveGrid.flat().map((cell) => {
              const { row, col } = cell;
              const coveredBy = occupied.get(cavePositionKey(cell));
              if (coveredBy && coveredBy !== cell) return null;
              const building = CAVE_BUILDING_MAP[cell.buildingId ?? ''];
              const footprint = building?.footprint;
              const core = cell.pocketCoreId === undefined ? null : state.pocketCores.find((entry) => entry.id === cell.pocketCoreId);
              const element = building && !core ? ELEMENT_META[building.element] : null;
              const secondaryElement = building?.secondaryElement ? ELEMENT_META[building.secondaryElement] : null;
              const farm = HERB_MAP[cell.farm?.herbId ?? ''];
              const progress = farm && cell.farm ? Math.min(1, cell.farm.progressSec / farm.growthSec) : 0;
              const rings = cell.farm?.keptSec === undefined ? null : herbRings(cell.farm.keptSec);
              const inCycle = previewState.summary.cycle.some((member) => member.row === row && member.col === col);
              const leyline = leylineMap.get(`${row}:${col}`);
              const leyMeta = leyline ? LEYLINE_META[leyline.kind] : null;
              const cellEval = cave.cells[row][col];
              const level = building && !core ? (cell.level ?? 1) : 0;
              const tier = level > 0 ? buildingTier(level) : undefined;
              const auraBoosted = level > 0 && cellEval.effectiveLevel > level;
              const inFormation = formationTileSet.has(`${row}:${col}`);
              const isDragOrigin = samePos(origin, cell);
              const isDragTarget = (drag || moving) && !drag?.overRecycle && !isDragOrigin && samePos(landing, cell);
              const isInvalidDrop = isDragTarget && !previewState.isSimulated;
              const ghost = previewState.isSimulated && origin && landing && (isDragTarget || isDragOrigin)
                ? (isDragTarget ? state.caveGrid[origin.row][origin.col] : occupied.get(cavePositionKey(landing))) : null;
              const hasRipple = !!dropRipple && dropRipple.row === row && dropRipple.col === col;
              const relation = focusedRelations.find(({ from, to }) => !isFocusPos(cell) &&
                ((from.row === row && from.col === col) || (to.row === row && to.col === col)));
              const tileBg = building
                ? (element && secondaryElement
                  ? `linear-gradient(145deg, ${element.bg} 0%, ${secondaryElement.bg} 55%, rgba(14, 23, 28, 0.88) 100%)`
                  : element
                    ? `linear-gradient(155deg, ${element.bg} 0%, rgba(14, 23, 28, 0.88) 100%)`
                    : undefined)
                : leyMeta
                  ? `radial-gradient(circle at 50% 50%, ${leyMeta.bg} 0%, rgba(12, 21, 25, 0.42) 82%)`
                  : undefined;

              const yieldHere = placements.find(entry => samePos(entry, cell));
              const hint = placementHints.find((entry) => samePos(entry, cell));
              const formationHint = hint?.formations[0];
              const hintLabel = formationHint ? `成·${FORMATION_SHORT[formationHint]}` : '荐';
              return (
                <div
                  key={`${row}-${col}`}
                  data-tier={tier}
                  data-plant={rings?.tier}
                  data-placement={formationHint ? 'formation' : hint ? 'generate' : undefined}
                  data-leyline={leyline?.kind}
                  className={[
                    'cave-tile',
                    samePos(pending, cell) && buildSelection ? 'plot-pinned' : '',
                    coverage.some(pos => samePos(pos,cell)) ? 'plot-span' : '',
                    building ? 'has-building' : leyMeta ? 'is-leyline-empty' : 'is-empty',
                    footprint ? 'cave-wonder-tile' : '',
                    isFocusPos(cell) ? 'is-active' : '',
                    relation?.kind ?? '',
                    inCycle ? 'in-cycle' : '',
                    inFormation ? 'in-formation' : '',
                    core ? 'pocket-cell' : '',
                    pocketPlacement !== null && !building ? 'pocket-target' : '',
                    leyline ? 'has-leyline' : '',
                    row === clueAnchor?.row && col === clueAnchor.col ? 'dao-cave-crossing' : '',
                    isDragOrigin ? 'is-drag-origin' : '',
                    isDragTarget ? (isInvalidDrop ? 'is-drop-invalid' : 'is-drop-target') : '',
                  ].filter(Boolean).join(' ')}
                  style={{ background: resting ? undefined : tileBg, gridRow: `${row + 1} / span ${footprint?.rows ?? 1}`, gridColumn: `${col + 1} / span ${footprint?.cols ?? 1}` }}
                  onPointerEnter={() => { if (!dragRef.current) setHovered(cell); }}
                  onPointerLeave={() => { if (!dragRef.current) setHovered(null); }}
                >
                  {hasRipple && <span key={dropRipple.seq} className="cave-drop-ripple" aria-hidden="true" />}
                  {leyMeta && (
                    <span className={`cave-leyline-mark ${building ? 'is-occupied' : ''}`}
                      style={{ color: leyMeta.color }} aria-hidden="true">
                      <svg viewBox="0 0 32 32" className="cave-leyline-svg">
                        <polygon points="16,2 30,16 16,30 2,16" />
                        <circle cx="16" cy="16" r="6" />
                      </svg>
                      {!building && <b>{leyMeta.short}眼</b>}
                    </span>
                  )}
                  <button
                    type="button"
                    onPointerDown={(event) => startCellPointer(event, cell)}
                    onFocus={() => setSelected(cell)}
                    onClick={() => actOnTile(cell)}
                    aria-label={`第 ${row + 1} 行第 ${col + 1} 列，${building ? `${building.name}${level ? ` Lv.${level}` : ''}` : '空地'}${leyMeta ? `，${leyMeta.label}` : ''}${farm ? `，${farm.name}生长 ${Math.floor(progress * 100)}%` : ''}${rings ? '，' + rings.tier + '珍株，' + rings.years + ' 年' : ''}${inCycle ? '，大周天阵位' : ''}${hint ? `，建议落位：${hintLabel}` : ''}${row === clueAnchor?.row && col === clueAnchor.col ? '，寻龙交汇位' : ''}`}
                    data-guide={`cave-cell-${row}-${col}`}
                    className={`cave-tile-action ${building ? 'is-draggable' : ''}`}
                  >
                    {ghost?.buildingId && <span className="cave-landing-art" aria-hidden="true">
                      <Garden id={ghost.buildingId} level={ghost.level ?? 1} stage={ghost.farm?.herbId
                        ? Math.min(4, Math.floor(ghost.farm.progressSec / HERB_MAP[ghost.farm.herbId].growthSec * 4)) : -1}/>
                    </span>}
                    {building || resting ? <>
                      <Garden id={building?.id ?? ''} level={level || 1} stage={farm ? Math.floor(progress*4) : -1}/>
                      {resting && core && <span className="plot-name">{core.generation}代</span>}
                      {farm && <span className="ink-meter cave-farm-meter"><span style={{width: progress*100+'%'}}/></span>}
                    </> : !leyMeta ? (
                      <Plus size={16} className="cave-empty-mark" aria-hidden="true" />
                    ) : null}

                    {rings && <span className="cave-kept" title={rings.aroma + ' · ' + rings.years + ' 年'}>{rings.tier}</span>}
                    {yieldHere && !building && <span className="placement-rate">{signedGain(yieldHere.qiDelta)}</span>}
                    {hint && <span className="cave-placement-hint" aria-hidden="true">{hintLabel}</span>}
                    {element && (
                      <span className="cave-element" style={{ color: element.color }}>
                        {element.label}
                        {secondaryElement && <i style={{ color: secondaryElement.color }}>{secondaryElement.label}</i>}
                      </span>
                    )}
                    {core && <span className="cave-element pocket-generation">{core.generation}代</span>}
                    {level > 0 && (
                      <span className={`cave-level-badge ${auraBoosted ? 'is-aura' : ''}`} data-tier={tier}>
                        Lv.{level}{auraBoosted ? '⁺' : ''}
                      </span>
                    )}
                    {leyMeta && building && (
                      <span className="cave-leyline-dot" style={{ backgroundColor: leyMeta.color }} title={leyMeta.label} />
                    )}
                  </button>
                </div>
              );
            })}
            {!drag && candidate && proposal && <div className="proposed-plot" aria-hidden="true"
              style={{gridRow: `${candidate.row+1} / span ${proposal.footprint?.rows ?? 1}`, gridColumn: `${candidate.col+1} / span ${proposal.footprint?.cols ?? 1}`}}>
              <Garden id={proposal.id} stage={-1}/>
            </div>}
            {previewTemplate && [
              ...Array.from(previewTemplate.plan.recommended, ([key, buildingId]) => {
                const [row, col] = key.split(':').map(Number);
                return { row, col, buildingId, missing: false };
              }),
              ...previewTemplate.plan.missing.map((slot) => ({ ...slot, missing: true })),
            ].map(({ row, col, buildingId, missing }) => (
              <span key={`${row}:${col}:${buildingId}`} style={{ gridArea: `${row + 1} / ${col + 1}` }}
                className={`cave-template-marker ${missing ? 'is-missing' : ''}`}>
                {BUILDING_SHORT_NAMES[buildingId]}{missing ? ' · 缺' : ''}
              </span>
            ))}
          </div>
          <svg viewBox={`0 0 ${boardSize} ${boardSize}`} preserveAspectRatio="none" className="cave-links" data-predict={!!origin} data-focused={(!resting || !!origin) && focusedRelations.length > 0} aria-hidden="true">
            {cyclePoints && (
              <>
                <polygon points={cyclePoints} className="cave-cycle-base" />
                <polygon points={cyclePoints} className="cave-cycle-flow" />
              </>
            )}
            {allRelations.map(({ from, to, kind }) => {
              const key = `${from.row}-${from.col}-${to.row}-${to.col}-${kind}`;
              const isPreview = previewState.isSimulated && !baseRelationKeys.has(key);
              const isFocused = isFocusPos(from) || isFocusPos(to);
              const dx = to.col - from.col;
              const dy = to.row - from.row;
              const sx = from.col + 0.5 + dx * 0.32;
              const sy = from.row + 0.5 + dy * 0.32;
              const ex = from.col + 0.5 + dx * 0.68;
              const ey = from.row + 0.5 + dy * 0.68;
              const d = `M${sx} ${sy} L${ex} ${ey}`;
              const isPositive = kind === 'generate' || kind === 'resonate';
              return (
                <g key={key} className={`cave-vein is-${kind} ${isPreview ? 'is-preview' : ''} ${isFocused ? 'is-focused' : ''}`}>
                  <path className={`cave-vein-base ${kind}`} d={d} />
                  {isPositive && <path className={`cave-vein-flow ${kind}`} d={d} pathLength={10} />}
                  <circle cx={sx} cy={sy} r="0.042" className={`cave-vein-node ${kind}`} />
                  <polygon transform={`translate(${ex} ${ey}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`}
                    points=".055,0 -.06,-.06 -.06,.06" style={{fill:kind==='counter'?'#eea08c':kind==='resonate'?'#ffd586':'#9adac6'}}/>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Floating ink ghost during pointer drag */}
      {drag && ghostBuilding && !(dragged && previewState.isSimulated) && (
        <div
          className={`cave-drag-ghost ${drag.overRecycle ? 'is-recycle' : previewState.newlyActivated.length > 0 ? 'is-formation' : ''}`}
          style={{ transform: `translate3d(${drag.x}px, ${drag.y}px, 0)` }}
          aria-hidden="true"
        >
          <InkGlyph {...buildingGlyph(ghostBuilding)} />
          <strong>{BUILDING_SHORT_NAMES[ghostBuilding.id] ?? ghostBuilding.name}</strong>
          <span>
            {drag.overRecycle
              ? (drag.source.buildingId === POCKET_CORE_BUILDING ? '收起' : '待确认')
              : drag.source.kind === 'cell' && drag.source.level
                ? `Lv.${drag.source.level}`
                : `${buildingPrice(ghostBuilding.id)}石`}
          </span>
        </div>
      )}

      {sheet === 'cave:reclaim' && selectedCell && cellBuilding && <InkSheet id={sheet} title={'拆除' + cellBuilding.name + '？'} eyebrow="收回阵位">
        <p>拆除后可收回 {formatNumber(caveDemolitionRefund(selectedCell))} 灵石。{(selectedCell.level ?? 1) > 1 && '建筑等级会清除。'}
          {cellHerb && '田里这株' + cellHerb.name + '也将消失。'}拆除不能撤回。</p>
        <div className="sheet-actions">
          <button type="button" className="ink-primary" onClick={closeSheet}>留在原处</button>
          <button type="button" className="ink-action" disabled={selectedCell.farm?.keptSec !== undefined} onClick={() => {
            if (state.demolishCaveCell(selectedCell.row, selectedCell.col)) {
              state.saveNow();
              inkSynth.playChime(1);
              setSelected(null);
              closeSheet();
            }
          }}>确认拆除</button>
        </div>
      </InkSheet>}
      {sheet === 'cave:decor' && <InkSheet id={sheet} eyebrow="小院闲趣" title="庭前添景">
        <p>院边可安放两件小景。不占阵位，不费灵石。</p>
        <div className="cave-decor-book">
          {ORNAMENTS.map(({ id, name, verse }) => {
            const placed = care.decor.includes(id);
            return <button key={id} type="button" aria-pressed={placed} disabled={!placed && care.decor.length >= 2}
              data-v8-cave={'decor-' + id} onClick={() => state.tendCave({ type: 'decor', id })}>
              <Ornament id={id}/>
              <span><strong>{name}</strong><small>{verse}</small></span>
              <b>{placed ? '收起' : care.decor.length >= 2 ? '已满' : '安放'}</b>
            </button>;
          })}
        </div>
        <button className="ink-primary" type="button" onClick={closeSheet}>回院赏景</button>
      </InkSheet>}

      {sheet === 'cave:pluck' && selectedCell && yieldList && <InkSheet id={sheet} eyebrow={cellHerb.name} title="采珍留根">
        <p>可得 {yieldList.map(({ id, count }) => HERB_MAP[id].name + ' ×' + count).join('、')}。</p>
        <p>这次采下药材与药韵，根还留在院里，仍受保护。花叶和年轮将重新生长。</p>
        <div className="sheet-actions">
          <button className="ink-action" onClick={() => openSheet('cave:cell')}>再养些时日</button>
          <button className="ink-primary" onClick={() => {
            if (state.tendCave({ type: 'pluck', row: selectedCell.row, col: selectedCell.col })) {
              inkSynth.playChime(5);
              closeSheet();
            }
          }}>确认采珍</button>
        </div>
      </InkSheet>}

      {sheet === 'cave:release' && selectedCell && cellHerb && <InkSheet id={sheet} eyebrow={cellHerb.name} title="不再留养？">
        <p>这株草将回到普通灵田，年轮与药韵散去。{care.autoGather ? '成熟后就会自动采收。' : '成熟后可与别的草一同采收。'}</p>
        <div className="sheet-actions">
          <button className="ink-action" onClick={() => openSheet('cave:cell')}>继续留养</button>
          <button className="ink-primary" onClick={() => {
            if (selectedCell.farm?.keptSec !== undefined) state.tendCave({ type: 'keep', row: selectedCell.row, col: selectedCell.col });
            closeSheet();
          }}>解除留养</button>
        </div>
      </InkSheet>}

      {sheet === 'cave:leyline' && <LevelSinkSheet id="leyline" sheet={sheet} />}
      {sheet === 'cave:expansion' && caveExpansionUnlocked(state) && <InkSheet id="cave:expansion" title={roomTitle} eyebrow={caveTitle}>
        {boardSize < CAVE_EXPANSION.size ? <>
          <p>向东开一列，向南开一行。原有阵位仍在原处。</p>
          <p>金丹大道 · {formatNumber(CAVE_EXPANSION.stones)} 灵石 · {formatNumber(CAVE_EXPANSION.qi)} 灵气</p>
          <button className="ink-primary" data-guide="cave-expansion" disabled={!canExpandCave(state)} onClick={() => { if (state.expandCave()) closeSheet(); }}>拓为六方阵盘</button>
        </> : <p>六方阵盘已成。</p>}
      </InkSheet>}
      {sheet === 'cave:wonders' && caveWondersUnlocked(state) && <InkSheet id="cave:wonders" title="洞府奇观">
        <div className="tile-grid" data-guide="cave-wonders">
          {WONDER_IDS.map((id) => {
            const building = CAVE_BUILDING_MAP[id];
            const owned = canChooseBuilding(id);
            return <ItemTile key={id} name={building.name} glyph={buildingGlyph(building)} rank="mythic"
              className={owned ? undefined : 'v5-veiled-item'} badge={owned ? `${footprintAt(id, { row: 0, col: 0 }).length} 格` : '未见图'}
              onClick={() => openSheet(`cave:building:${id}`)} />;
          })}
        </div>
      </InkSheet>}
      {sheet && buildingDetail && (
        <InkSheet
          id={sheet}
          title={buildingDetail.name}
          eyebrow={`${ELEMENT_META[buildingDetail.element].label}${buildingDetail.secondaryElement ? `·${ELEMENT_META[buildingDetail.secondaryElement].label}` : ''}行${buildingDetail.blueprint ? '奇观' : '建筑'}`}
        >
          <SheetItem glyph={buildingGlyph(buildingDetail)}>
            <p>{buildingDetail.description}</p>
            {buildingDetail.footprint && <p>图纸见于{WONDER_SOURCES[buildingDetail.id as keyof typeof WONDER_SOURCES]}。</p>}
          </SheetItem>
          <dl className="sheet-metrics">
            <div><dt>造价</dt><dd>{freeWonder && buildingDetail.footprint ? '真证免灵石' : `${buildingPrice(buildingDetail.id)} 灵石实付`}</dd></div>
            <div><dt>聚灵</dt><dd>+{buildingDetail.baseQiPerSec}/秒</dd></div>
            <div><dt>温养神识</dt><dd>+{buildingDetail.baseSpiritPerSec}/秒</dd></div>
            {buildingDetail.baseStonesPerSec && <div><dt>产灵石</dt><dd>+{buildingDetail.baseStonesPerSec}/秒</dd></div>}
            {Object.entries(buildingDetail.attributes ?? {}).map(([attr, pts]) => (
              <div key={attr}><dt>{ATTRIBUTE_LABELS[attr as AttributeId]}</dt><dd>+{pts}</dd></div>
            ))}
            {(state.bazaar.blueprints[buildingDetail.id] ?? 0) > 0 && (
              <div><dt>图纸复本</dt><dd>×{state.bazaar.blueprints[buildingDetail.id]} (×{buildingBlueprintMultiplier(state.bazaar.blueprints[buildingDetail.id]).toFixed(2)})</dd></div>
            )}
          </dl>
          <div className="sheet-actions">
            <button className="ink-primary" data-guide={`cave-building-${buildingDetail.id}`} disabled={!canChooseBuilding(buildingDetail.id)}
              onClick={() => chooseBuilding(buildingDetail.id)}>{canChooseBuilding(buildingDetail.id) ? '选此建筑' : '需先得图纸'}</button>
          </div>
        </InkSheet>
      )}

      {sheet === 'cave:seeds' && (
        <InkSheet id="cave:seeds" title="灵田种子">
          <div className="tile-grid">
            {HERBS.filter((herb) => canPlantHerb(herb, state)).map((herb) => (
              <ItemTile key={herb.id} name={herb.name} glyph={herbGlyph(herb)} rank={herb.rarity}
                badge={state.herbs[herb.id] ?? 0} marked={state.selectedSeedId === herb.id ? 'active' : undefined}
                onClick={() => openSheet(`cave:seed:${herb.id}`)} />
            ))}
          </div>
        </InkSheet>
      )}

      {sheet && seedDetail && (
        <InkSheet id={sheet} title={seedDetail.name} eyebrow="灵田种子">
          <SheetItem glyph={herbGlyph(seedDetail)}><p><TermText text={herbStory(seedDetail)} /></p></SheetItem>
          <dl className="sheet-metrics">
            <div><dt>播种费用</dt><dd>{state.bazaar.seeds[seedDetail.id] > 0 ? '1 枚库存种子' : `${seedDetail.seedCostStones} 灵石`}</dd></div>
            <div><dt>成熟</dt><dd>{formatDuration(seedDetail.growthSec)}</dd></div>
            <div><dt>灵草库存</dt><dd>{state.herbs[seedDetail.id] ?? 0}</dd></div>
          </dl>
          <div className="sheet-actions">
            <button className="ink-primary" data-guide={`cave-seed-${seedDetail.id}`}
              disabled={!canPlantHerb(seedDetail, state)} onClick={() => chooseSeed(seedDetail.id)}>选择种子</button>
            <button className="ink-action" onClick={() => openSheet('cave:seeds')}>种子列表</button>
          </div>
        </InkSheet>
      )}

      {/* Enhanced Cell Detail Sheet: Upgrade + Next-Level 6-Dim Gains + Leyline + Formations + Farm + Demolish */}
      {sheet === 'cave:cell' && selectedCell && cellBuilding && (() => {
        const cellEval = cave.cells[selectedCell.row][selectedCell.col];
        const level = selectedCell.level ?? 1;
        const tier = buildingTier(level);
        const leyline = leylineMap.get(`${selectedCell.row}:${selectedCell.col}`);
        const leyMeta = leyline ? LEYLINE_META[leyline.kind] : null;
        const leyInfo = leyline ? CAVE_LEYLINES[leyline.kind] : null;
        const cellFormations = formationTileSet.get(`${selectedCell.row}:${selectedCell.col}`) ?? [];
        const neighbor = (pos: GridPosition) => {
          const id = occupied.get(cavePositionKey(pos))?.buildingId;
          return (id ? BUILDING_SHORT_NAMES[id] ?? CAVE_BUILDING_MAP[id].name : '') + `（${pos.row+1},${pos.col+1}）`;
        };
        const cellRelations = cave.relations.filter(({ from, to }) => samePos(from, selectedCell) || samePos(to, selectedCell));
        const refund = caveDemolitionRefund(selectedCell);
        const rings = selectedCell.farm?.keptSec === undefined ? null : herbRings(selectedCell.farm.keptSec);
        const copies = state.bazaar.blueprints[cellBuilding.id] ?? 0;

        return (
          <InkSheet
            id="cave:cell"
            title={cellHerb ? `${cellBuilding.name} · ${cellHerb.name}` : cellBuilding.name}
            eyebrow={`${tier}品 Lv.${level}${cellEval.effectiveLevel > level ? ` (传功等效 Lv.${cellEval.effectiveLevel})` : ''} · 第 ${selectedCell.row + 1} 行第 ${selectedCell.col + 1} 列`}
          >
            <SheetItem glyph={cellHerb ? herbGlyph(cellHerb) : buildingGlyph(cellBuilding)}>
              <p><TermText text={cellHerb ? herbStory(cellHerb) : cellBuilding.description} /></p>
            </SheetItem>
            <div className="cave-cell-craft">
              <button type="button" className="ink-action" data-v8-cave="move" onClick={() => {
                leaveTools();
                setMoving({ row: selectedCell.row, col: selectedCell.col });
                closeSheet();
              }}>免费换位</button>
              {cellHerb && <button type="button" className="ink-action" data-v8-cave="keep" aria-pressed={!!rings}
                disabled={!rings && kept.length >= 2}
                onClick={() => rings ? openSheet('cave:release') : state.tendCave({ type: 'keep', row: selectedCell.row, col: selectedCell.col })}>
                {rings ? '已留养 · 解除' : kept.length >= 2 ? '已留满两株' : '留养珍株'}
              </button>}
            </div>
            {cellHerb && <div className="cave-age-scroll">
              {rings ? <><strong>{rings.aroma} · {rings.years ? rings.years + ' 年' : '初留'}</strong>
                <span>每 {GARDEN_YEAR_SEC / 60} 分钟长一圈年轮，百年凝髓，千年回香。换位不伤根，成熟不自动采。</span>
                {yieldList ? <button className="ink-primary" data-v8-cave="pluck" onClick={() => openSheet('cave:pluck')}>采珍留根</button>
                  : <span>成熟且满百年后，可手采药韵。</span>}</>
                : <span>留养的草不采收，日久会长出百年、千年药韵。已留 {kept.length}/2 株。</span>}
            </div>}

            <dl className="sheet-metrics">
              <div><dt>阵位效率</dt><dd>×{cellEval.efficiencyMult.toFixed(2)}</dd></div>
              <div><dt>当前聚灵</dt><dd>+{rate(cellEval.qiPerSec)}/秒</dd></div>
              {cellEval.spiritPerSec > 0 && <div><dt>当前神识</dt><dd>+{cellEval.spiritPerSec.toFixed(1)}/秒</dd></div>}
              {cellEval.stonesPerSec > 0 && <div><dt>当前灵石</dt><dd>+{cellEval.stonesPerSec.toFixed(2)}/秒</dd></div>}
              {copies > 1 && <div><dt>图纸复本</dt><dd>×{copies} (+{Math.round((buildingBlueprintMultiplier(copies) - 1) * 100)}%)</dd></div>}
              {!!cellHerb && (
                <div><dt>生长 · {rings ? '留养' : care.autoGather ? '自动归仓' : '手采'}</dt><dd>{Math.min(100, Math.floor((selectedCell.farm?.progressSec ?? 0) / cellHerb.growthSec * 100))}%</dd></div>
              )}
            </dl>

            {/* Current 6-dim contribution & One-click Upgrade */}
            {cellUpgradePreview && (
              <section className="cave-upgrade-card">
                <header className="cave-upgrade-head">
                  <strong>
                    <ArrowUpCircle size={15} aria-hidden="true" />
                    <TermText text="建筑升阶" /> · {tier}品 Lv.{level}/{MAX_BUILDING_LEVEL}
                  </strong>
                  {!cellUpgradePreview.maxed && (
                    <span className="cave-upgrade-cost">
                      需 {formatNumber(cellUpgradePreview.cost.qi)} 灵气 · {formatNumber(cellUpgradePreview.cost.stones)} 灵石
                    </span>
                  )}
                </header>
                {cellUpgradePreview.maxed ? (
                  <p className="cave-upgrade-max">已臻天品圆满，阵位威能全开。</p>
                ) : (
                  <>
                    <div className="cave-upgrade-gains">
                      <span>下一级 ({buildingTier(level + 1)}品 Lv.{level + 1}) 增益：</span>
                      {cellUpgradePreview.qiDelta > 0.05 && <b>聚灵 +{formatNumber(cellUpgradePreview.qiDelta)}/秒</b>}
                      {cellUpgradePreview.spiritDelta > 0.01 && <b>神识 +{cellUpgradePreview.spiritDelta.toFixed(2)}/秒</b>}
                      {cellUpgradePreview.stonesDelta > 0.005 && <b>灵石 +{cellUpgradePreview.stonesDelta.toFixed(2)}/秒</b>}
                      {cellUpgradePreview.attrDeltas.map((item) => (
                        <b key={item.id} className="is-attr">{item.label} +{item.delta.toFixed(1)}</b>
                      ))}
                    </div>
                    <div className="sheet-actions">
                      <button type="button" className="ink-primary" disabled={!cellUpgradePreview.canAfford} onClick={() => {
                        if (state.upgradeCaveCell(selectedCell.row, selectedCell.col)) inkSynth.playChime(5);
                      }}>
                        一键升阶至 Lv.{level + 1}
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}

            {/* Leyline & Active Formations for this cell */}
            {(leyMeta || cellFormations.length > 0) && (
              <div className="cave-cell-bonuses">
                {leyMeta && leyInfo && (
                  <div className="cave-bonus-pill is-leyline" style={{ borderColor: leyMeta.color }}>
                    <b style={{ color: leyMeta.color }}>{leyMeta.label}</b>
                    <span><TermText text={`先天灵脉地眼：产出 ×${LEYLINE_OUTPUT_MULTIPLIER}，${ATTRIBUTE_LABELS[leyInfo.attribute]} +${Math.round(cellEval.attributes[leyInfo.attribute] ?? leyInfo.points)}`} /></span>
                  </div>
                )}
                {cellFormations.length > 0 && (
                  <div className="cave-bonus-pill is-formation">
                    <b>归属阵法</b>
                    <span><TermText text={cellFormations.map((id) => CAVE_FORMATIONS[id].name).join(' · ')} /></span>
                  </div>
                )}
              </div>
            )}

            {selectedCell.buildingId === 'herb_plot' && !rings && (
              <div className="sheet-actions">
                {cellHerb && (
                  <button className="ink-action" disabled={state.qi < 80}
                    onClick={() => state.infuseQiIntoFarm(selectedCell.row, selectedCell.col)}>灌注 +35%（{formatNumber(infusionCost(state.qi))} 灵气）</button>
                )}
                <button className="ink-primary" disabled={!canSow(selectedCell)} onClick={() => {
                  if (!state.selectedBuildingId) state.selectBuilding(lastBuilding.current);
                  state.clickCaveCell(selectedCell.row, selectedCell.col);
                  closeSheet();
                }}>播种 · {seed.name} · {herbSeedPrice(seed,state)} 灵石{cellHerb && ' · 替换原作物'}</button>
                <button className="ink-action" onClick={() => openSheet('cave:seeds')}>换种子</button>
              </div>
            )}

            {cellRelations.length > 0 && (
              <ul className="sheet-list" aria-label="相邻生克">
                {cellRelations.map(({ from, to, kind, delta }) => (
                  <li key={`${from.row}-${from.col}-${to.row}-${to.col}-${kind}`}>
                    {neighbor(from)} → {neighbor(to)} · {kind === 'generate' ? '相生 +' : kind === 'resonate' ? '共鸣 +' : '相克 −'}{Math.round(Math.abs(delta) * 100)}%
                  </li>
                ))}
              </ul>
            )}

            <div className="sheet-actions cave-cell-footer">
              <button type="button" className="ink-action cave-demolish-btn" disabled={!!rings} data-guide="cave-remove"
                onClick={() => openSheet('cave:reclaim')}>
                {rings ? '留有珍株，不可拆除' : <><Trash2 size={14} aria-hidden="true" />拆除返石 (+{formatNumber(refund)}){level > 1 && ' · 等级清除'}{cellHerb && ' · 作物消失'}</>}
              </button>
            </div>
          </InkSheet>
        );
      })()}

      {/* 7 Major Formations Compendium Sheet */}
      {sheet === 'cave:layout' && (
        <InkSheet id="cave:layout" title="阵法参谋" eyebrow={`已激活 ${cave.formations.length} / 7 阵`} wide>
          {!caveWondersUnlocked(state) ? <DaoGate id="cave_world" tier={1} />
            : state.realmIndex >= 4 && !caveExpansionUnlocked(state) ? <DaoGate id="cave_world" tier={2} /> : null}
          <div className="cave-advisor-list" data-guide="cave-layout">
            {templates.map(({ id, name, purpose, plan }) => {
              const gain = plan.gain;
              const missing = new Map<string, number>();
              for (const { buildingId } of plan.missing) missing.set(buildingId, (missing.get(buildingId) ?? 0) + 1);
              return (
                <section key={id} className="cave-advisor-plan">
                  <h3>{name}</h3>
                  <p>{purpose}</p>
                  <p>按已有建筑 · {templateGainText(id, gain)}</p>
                  {gain.formations.length > 0 && <small>{gain.formations.map((formation) => CAVE_FORMATIONS[formation].name).join(' · ')}</small>}
                  {missing.size > 0 && <p>待补 {Array.from(missing, ([buildingId, count]) => BUILDING_SHORT_NAMES[buildingId] + (count > 1 ? '×' + count : '')).join('、')}
                    {plan.cost > 0 && ` · 可补建需 ${formatNumber(plan.cost)} 灵石`}
                    {plan.missing.some(({ canAdd }) => !canAdd) && ' · 部分阵位须腾空'}</p>}
                  {plan.cost > 0 && <p>补建后 · {templateGainText(id, plan.builtGain)}</p>}
                  <div className="cave-advisor-actions">
                    <button type="button" className="ink-action" onClick={() => {
                      leaveTools(); setTemplatePreview(id); closeSheet();
                    }}>在阵盘标出推荐位</button>
                    <button type="button" className="ink-action" disabled={!plan.changed} onClick={() => {
                      if (state.arrangeCaveTemplate(id)) { setTemplatePreview(null); closeSheet(); }
                    }}>按已有建筑一键排布</button>
                    {plan.cost > 0 && <button type="button" className="ink-action" disabled={state.spiritStones < plan.cost}
                      onClick={() => { if (state.arrangeCaveTemplate(id, true)) { setTemplatePreview(null); closeSheet(); } }}>
                      补建并排布
                    </button>}
                  </div>
                </section>
              );
            })}
          </div>
          <details className="cave-formation-reference">
            <summary>七大阵谱</summary>
            <div className="formation-codex-grid">
              {guides.map((spec) => {
                const activeNow = activeFormationSet.has(spec.id);
                return (
                  <article key={spec.id} className={`formation-card ${activeNow ? 'is-active' : ''}`}>
                    <div className={`formation-mini-grid cols-${spec.cols}`} aria-hidden="true">
                      {spec.diagram.map((cell, idx) => {
                        const meta = cell.element ? ELEMENT_META[cell.element] : null;
                        return (
                          <span
                            key={idx}
                            className={`formation-mini-cell ${cell.accent ? `is-${cell.accent}` : ''}`}
                            style={meta ? { color: meta.color, background: meta.bg } : undefined}
                          >
                            {cell.label}
                          </span>
                        );
                      })}
                    </div>
                    <div className="formation-card-body">
                      <header className="formation-card-head">
                        <strong><TermText text={CAVE_FORMATIONS[spec.id].name} /></strong>
                        <span className={`formation-state ${activeNow ? 'is-active' : ''}`}>
                          {activeNow ? '已激活' : '未成阵'}
                        </span>
                      </header>
                      <p className="formation-cond"><TermText text={spec.condition} /></p>
                      <p className="formation-eff"><TermText text={spec.effect} /></p>
                    </div>
                  </article>
                );
              })}
            </div>
          </details>
          <dl className="sheet-metrics">
            <div><dt>相生</dt><dd>+{Math.round(elementGenerationBonus(rules.boosted) * 100)}%</dd></div>
            <div><dt>相克</dt><dd>{rules.counterResonance ? `共鸣 +${Math.round(rules.counterResonance * 100)}%` : '−35%'}</dd></div>
            <div><dt>阵法聚灵</dt><dd>{rate(cave.totalQiPerSec)}/秒</dd></div>
            <div><dt>纳入吐纳</dt><dd>{formatNumber(caveInfusionRate(cave.totalQiPerSec))}/秒</dd></div>
            <div><dt>神识温养</dt><dd>+{formatNumber(cave.totalSpiritPerSec)}/秒</dd></div>
            {cave.totalStonesPerSec > 0 && <div><dt>阵法灵石</dt><dd>+{cave.totalStonesPerSec.toFixed(2)}/秒</dd></div>}
            <div><dt>相克废丹</dt><dd>+{Math.round(cave.wastePillToxicityBonus * 100)}%</dd></div>
          </dl>
          {rules.reversed && <p>本世逆行五行试炼生效。</p>}
        </InkSheet>
      )}

      {restoration && (
        <InkSheet id="cave:blueprint" title="阵图铭心">
          <p>阵图跨世保留。复原按原价落于空地，已有建筑和灵草照常生长。</p>
          {state.caveBlueprint && (
            <p>待建 {restoration.missing} 格 · 共 {restoration.totalCost} 灵石
              {restoration.conflicts > 0 && ` · ${restoration.conflicts} 格已占`}</p>
          )}
          <div className="sheet-actions">
            <button className="ink-action" disabled={!captureCaveBlueprint(state)}
              onClick={state.saveCaveBlueprint}>{state.caveBlueprint ? '更新阵图' : '保存当前阵图'}</button>
            <button className="ink-primary" disabled={!restoration.placements.length} onClick={state.rebuildCaveBlueprint}>
              一键复原{restoration.placements.length > 0 && ` ${restoration.placements.length} 格 · ${restoration.cost} 灵石`}
            </button>
          </div>
        </InkSheet>
      )}

      {canSeePocket && sheet === 'cave:pocket-confirm' ? (() => {
        const draft = inspectPocketSeal(state, cave);
        const cost = preserveFormationCost(state);
        return <InkSheet id={sheet} title="封装掌中洞天" eyebrow={'第 ' + draft.yield.generation + ' 代'}>
          <dl className="sheet-metrics">
            <div><dt>聚灵 / 秒</dt><dd>{formatNumber(draft.yield.qiPerSec)}</dd></div>
            <div><dt>神识 / 秒</dt><dd>{formatNumber(draft.yield.spiritPerSec)}</dd></div>
            <div><dt>灵性 / 分</dt><dd>{formatNumber(draft.yield.relicExpPerSec * 60)}</dd></div>
          </dl>
          {!!draft.absorbed.length && <p>{draft.absorbed.length} 枚已嵌洞天核将融入新核，原处留空。</p>}
          <div className="cave-age-scroll">
            <strong>留住原阵，另结新天</strong>
            <span>等级、灵田和珍株都还在原处。{cost ? '护阵按重建所需灵石计。' : '头一回护阵免费，往后收取重建所需的灵石。'}</span>
          </div>
          <button type="button" className="ink-primary" data-v8-cave="gentle"
            disabled={!!draft.reason || state.spiritStones < cost}
            onClick={() => { if (state.sealPocket(undefined, true)) openSheet('cave:pocket'); }}>
            原阵升华 · {cost ? formatNumber(cost) + ' 灵石' + (state.spiritStones < cost ? '不足' : '') : '免费'}
          </button>
          <p>{kept.length ? '清阵前请先解除留养，或选原阵升华。' : '若选清阵，建筑和灵田都会消失，不返还灵石。'}</p>
          <div className="sheet-actions">
            <button type="button" className="ink-action" disabled={!!draft.reason || !!kept.length}
              onClick={() => { if (state.sealPocket()) openSheet('cave:pocket'); }}>封装并清空阵盘</button>
            <button type="button" className="ink-action" onClick={() => openSheet('cave:pocket')}>回洞天匣</button>
          </div>
        </InkSheet>;
      })() : canSeePocket && sheet?.startsWith('cave:pocket') && (
        <PocketCosmosSheet cave={cave} onChooseCore={(id) => {
          if (!state.selectedBuildingId) state.selectBuilding(lastBuilding.current);
          setPlanting(false);
          leaveTools(); setPocketPlacement(id);
          closeSheet();
        }} />
      )}
    </SceneFrame>
  );
}
