import type { DefenseRun } from './cave/LivingFormation';
import { DutyButton } from '../shell/Delegation';
import { SceneResources } from '../shell/ResourceBook';
import {witness} from '../layout/lessonBridge';
import { SINK_CURVES } from '../../data/balance';
import { caveOpportunities } from '../../engine/uxSignals';
import { sinkLevelCost } from '../../engine/sinkEngine';
import { carriesUnusedProof } from '../../engine/daoInheritanceEngine';
import { DaoGate } from '../layout/SingularityEntry';
import { caveDisclosure } from '../../engine/craftDisclosure';
import { caveExpansionUnlocked, caveWondersUnlocked } from '../../engine/progressionUnlocks';
import { CAVE_EXPANSION, canExpandCave, caveOccupants, cavePositionKey, footprintAt, moveCaveFootprint, withPlacement } from '../../engine/caveFootprint';
import { buildCaveCell } from '../../engine/caveBlueprint';
import { caveBuildPayment, caveDemolitionRefund, caveUpgradeCost } from '../../engine/caveGrid';
import { useShallow } from 'zustand/react/shallow';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowUpCircle, Compass, Droplets, Eye, Gem, Hammer, Package, Plus, Sprout, Trash2 } from 'lucide-react';
import { RedDotBadge } from '../gameUi';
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
import {
  infusionCost, canPlantHerb, herbSeedPrice, caveCareOf, herbRings, agedHerbYield,
  GARDEN_YEAR_SEC, caveEfficiencyProfile,
} from '../../engine/farmEngine';
import { previewHerbImmediateUse } from '../../engine/herbImmediateUse';
import { caveInfusionRate } from '../../engine/mathCurves';
import { placePocketCore } from '../../engine/pocketCosmosEngine';
import { getEffectiveCapsWithDao } from '../../engine/realmCapEngine';
import { CapOverrideBadge } from '../playerLoop/CapOverrideBadge';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { AttributeId } from '../../types/attributes';
import type { CaveBuildingConfig, CaveCellState, CaveLeyline, ElementType, HerbConfig } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { Garden, Courtyard } from '../visuals/Garden';
import { buildingGlyph, herbGlyph, InkGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { CraftCueText } from './crafts/CraftCueText';
import { PocketCosmosSheet } from './PocketCosmosSheet';
import { Action, JadeControl, JadeLedger, OneLine, SceneSeal, SilkScroll } from '../system';
import '../../styles/scenes/life.css';

const LivingFormation = lazy(() => import('./cave/LivingFormation'));

const LevelSinkSheet = lazy(() => import('../layout/RetreatActions').then(m => ({ default: m.LevelSinkSheet })));
const LazyTerm = lazy(() => import('../glossary/TermText').then(m => ({ default: m.TermText })));
function TermText({ text }: { text: string }) {
  return <Suspense fallback={text}><LazyTerm text={text} /></Suspense>;
}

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
  spirit_spring: '水泉',
  herb_plot: '灵田',
  pill_furnace_node: '丹台',
  meditation_mat: '蒲团',
  sword_pool: '剑池',
  wind_bell_pavilion: '风剑阁',
  thunder_pavilion: '引雷塔',
  celestial_observatory: '观星台',
  treasure_basin: '聚宝盆',
  soul_stele: '炼体碑',
  aura_monolith: '增幅碑',
  bane_banner: '聚毒幡',
  jade_temper_pool: '温玉池',
  taiyin_pool: '水木池',
  bagua_furnace: '八卦炉',
  sword_tomb: '古剑冢',
  pocket_core: '洞天核', sword_corridor: '剑长廊', thunder_hall: '天雷殿', taiji_pool: '五行池',
};

const BUILDING_GROUPS = { base: '基础五行', craft: '专精图谱', wonder: '多格奇观' } as const;
const FORMATION_SHORT: Record<CaveFormationId, string> = {
  water_wood: '水木', yin_yang_swords: '两仪', samadhi_fire: '三昧', four_symbols: '四象',
  reverse_bane: '聚煞', five_element_cycle: '周天', celestial_palace: '天枢',
};

// 数量只着金，得失保留文字和正负号，弱视或关色后仍能判断。
function CaveCue({ text, tone }: { text: string; tone?: 'benefit' | 'risk' }) {
  const value = text.split(/(\d[\d,]*(?:\.\d+)?(?:%|万|亿|兆)?)/g).map((part, i) => i % 2
    ? <CraftCueText key={i} kind="number">{part}</CraftCueText> : part);
  return tone ? <CraftCueText kind={tone}>{value}</CraftCueText> : <>{value}</>;
}

// 用图谱里的短名与真实生长时间说明用途，不把旧词条的固定时长带到田里。
const BUILDING_CUES: Record<string, string> = {
  spirit_spring: '贴着灵田摆，灵草长得快；和丹台相克。',
  herb_plot: '近灵泉早熟，挨着丹台可助炼丹。',
  pill_furnace_node: '木能助火，丹药品质更高；遇水多出废丹。',
  meditation_mat: '温养神识，也能滋养旁边的金行建筑。',
  sword_pool: '温养本命法宝，邻近的灵泉也会受益。',
  wind_bell_pavilion: '养剑道、温法宝，也能布两仪剑阵。',
  thunder_pavilion: '提升雷伤，可与两座剑池成阵。',
  celestial_observatory: '同时提升气运和神识。',
  treasure_basin: '产出灵石，也能提升气运。',
  soul_stele: '提升根骨和神识。',
  aura_monolith: '上下左右的建筑等效等级 +2。',
  bane_banner: '克制四邻，聚煞入阵。',
  jade_temper_pool: '让全府的法宝温养得更快。',
  taiyin_pool: '水木兼备，可居九宫阵心。',
  bagua_furnace: '火土兼备，既能炼丹，也能居九宫阵心。',
  sword_tomb: '金火兼备，能作两仪阵翼或九宫阵心。',
  sword_corridor: '横占 2 格，温养法宝、加强相生。',
  thunder_hall: '竖占 2 格，提升雷伤。',
  taiji_pool: '占 2×2 格，五行俱全，滋养四邻。',
};
function herbStory(herb: HerbConfig) {
  const next = herb.mutatesIntoId && HERB_MAP[herb.mutatesIntoId];
  return `基础生长期 ${formatDuration(herb.growthSec)}${next ? '，有机会长出' + next.name : ''}。`;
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

type DragSource =
  | { kind: 'palette'; buildingId: string }
  | { kind: 'cell'; row: number; col: number; buildingId: string; level?: number };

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

// 逐格写法保留可照摆的方位，生克顺序跟随本世试炼。
function formationGuides(order: readonly ElementType[], multiplier: number, pocket: boolean) {
  const elements = order.map(e => ELEMENT_META[e].label);
  const cycle = [...elements, '·', '·', ...[...elements].reverse()];
  const make = (id: CaveFormationId, diagram: string[], condition: string, effect: string) =>
    ({ id, diagram, condition, effect, cols: diagram.length === 12 ? 4 : 3 });
  return [
    make('water_wood', [...'·木·木水····'], '让 2 座木属性建筑紧挨 1 座水泉。', '灵力 +20，灵草生长 ×1.5，变异率 +12%'),
    make('yin_yang_swords', [...'·剑··水剑···'], '水泉或引雷塔旁边摆 2 座剑类建筑。', '剑道 +65，飞剑暴击 +12%'),
    make('samadhi_fire', [...'·木·木丹····'], '1 座炼丹火台紧挨 2 座木属性建筑。', '神识 +35，炼丹品质 +15%，双丹 +35%'),
    make('four_symbols', [...'金·水···火·木'], '洞府四角凑齐 3 种五行，或四角建筑都升到 7 级。', '全洞府六维加成 ×1.45'),
    make('reverse_bane', [...'·水·水丹··幡·'], '1 座建筑被克制 2 次，或直接摆下聚毒魔幡。', '异煞 +60，废丹 +2，毒性 +60%，药效与毒爆 ×1.5'),
    make('five_element_cycle', cycle, `按 ${elements.join(' → ')} 相邻连满 2 圈并首尾相接。`,
      `全洞府灵气、神识与灵石 ×${rate(multiplier)}`),
    make('celestial_palace', [...'阵阵阵阵枢阵阵阵阵'], `摆满 3×3 九格，正中间放增幅灵碑、双属性奇观${pocket ? '或洞天核' : ''}。`, '阵内六维加成 ×1.8'),
  ];
}

export function CavePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, memory, returnToHub } = useSceneUi();
  const [formationOpen, setFormationOpen] = useState(false);
  const defenseKey = ['formation', state.saveEpoch, state.reincarnationCount, state.ascensionCount].join('/');
  const retained = memory.current.get(defenseKey) as DefenseRun | undefined;
  const closeFormation = useCallback((pause?: DefenseRun) => {
    if (pause) memory.current.set(defenseKey, pause);
    else memory.current.delete(defenseKey);
    setFormationOpen(false);
  }, [memory, defenseKey]);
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
  const [draftBuilding, setDraftBuilding] = useState<string | null>(null);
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
  const plots = state.caveGrid.flat().filter(cell => cell.buildingId === 'herb_plot');
  const kept = plots.filter(c => c.farm?.keptSec !== undefined);
  const growth = plots.flatMap(({ farm }) => farm?.herbId && HERB_MAP[farm.herbId] && farm.keptSec === undefined
    ? [farm.progressSec / HERB_MAP[farm.herbId].growthSec] : []);
  const ripe = growth.filter(progress => progress >= 1).length;
  const unplanted = plots.some(cell => !cell.farm?.herbId);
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
  const buildSelection = mode === 'build' && !planting && pocketPlacement === null ? draftBuilding ?? state.selectedBuildingId : null;
  const placements = useMemo(() => buildSelection && !templatePreview
    ? caveBestPlacements(state.caveGrid, buildSelection, rules, boardSize ** 2) : [],
    [buildSelection, templatePreview, state.caveGrid, rules, boardSize]);
  // Only the requested lesson needs a proven link, independent of the best total output.
  const pair = useMemo(() => guide?.course === 'cave' && buildSelection ? placements.find(pos => {
    const placed=withPlacement(state.caveGrid,buildCaveCell(pos.row,pos.col,buildSelection,0));
    return placed && evaluateCaveGrid(placed,rules).relations.some(r=>r.kind==='generate' && (samePos(pos,r.from)||samePos(pos,r.to)));
  }) : undefined, [guide,buildSelection,placements,state.caveGrid,rules]);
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
  const leylineMap = useMemo(() => new Map(state.caveLeylines?.map(line => [cavePositionKey(line), line])), [state.caveLeylines]);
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
  const [played, remember] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem('wendao:cave-book:v1');
      if (!raw) return;
      void import('../../engine/caveDao/archive').then(({ readCaveBook }) => {
        remember(readCaveBook(useGameStore.getState()).attempts > 0);
      });
    } catch { return; }
  }, []);
  const visible = caveDisclosure(state, { history: played, generating: cave.relations.some(r => r.kind === 'generate'), guide: guide?.anchor, sheet });
  const buildingPrice = (id: string) => caveBuildPayment(state, id, freeWonder && !!CAVE_BUILDING_MAP[id].footprint).stones;
  const canChooseBuilding = (id: string) => canBuildCaveBuilding(state, id) || freeWonder && !!CAVE_BUILDING_MAP[id].footprint;
  const dockBuildings = CAVE_BUILDINGS.filter(b => !b.blueprint ||
    visible.wonders && caveWondersUnlocked(state) && canChooseBuilding(b.id));
  const groups = (Object.keys(BUILDING_GROUPS) as CaveBuildingConfig['category'][])
    .filter(group => dockBuildings.some(b => b.category === group));
  const activeGroup = groups.includes(buildingGroup) ? buildingGroup : 'base';
  const visibleBuildings = dockBuildings.filter(b => b.category === activeGroup);
  const seed = HERB_MAP[state.selectedSeedId];
  const selectedCell = selected && state.caveGrid[selected.row][selected.col];
  const cellBuilding = CAVE_BUILDING_MAP[selectedCell?.buildingId ?? ''];
  const cellHerb = HERB_MAP[selectedCell?.farm?.herbId ?? ''];
  const yieldList = agedHerbYield(selectedCell?.farm);
  const buildingDetail = sheet?.startsWith('cave:building:') ? CAVE_BUILDING_MAP[sheet.slice('cave:building:'.length)] : undefined;
  const caveEff = useMemo(() => caveEfficiencyProfile(state, cave), [state, cave]);
  const totalHeldHerbs = Object.values(state.herbs).reduce((sum, n) => sum + (n > 0 ? n : 0), 0);
  const seedDetail = sheet?.startsWith('cave:seed:') ? HERB_MAP[sheet.slice('cave:seed:'.length)] : undefined;
  const restoration = sheet === 'cave:blueprint' && canUseCaveBlueprint(state) ? planCaveRestoration(state) : null;

  // 窗口级手势只绑定一次，落位以最新阵盘为准。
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
    if (!canChooseBuilding(id) || CAVE_BUILDING_MAP[id].blueprint && !caveWondersUnlocked(state)) id = 'spirit_spring';
    setMode('build');
    // 未用的真证可以免图建造；仅把试摆保留在当前面板，实付仍由引擎裁定。
    setDraftBuilding(id);
    setBuildingGroup(CAVE_BUILDING_MAP[id].category);
    lastBuilding.current = id;
    setPlanting(false);
    setPocketPlacement(null);
    state.selectBuilding(id);
  }
  latestRef.current = { state, chooseBuildingSilent, moveBuilding, openSheet };

  function computeHit({ clientX: x, clientY: y }: PointerEvent, source: DragSource) {
    const within = (element: HTMLElement | null) => {
      const rect = element?.getBoundingClientRect();
      return rect && x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom ? rect : null;
    };
    const board = within(boardRef.current);
    const size = latestRef.current.state.caveGrid.length;
    const target = board ? {
      col: Math.floor(((x - board.left) / board.width) * size),
      row: Math.floor(((y - board.top) / board.height) * size),
    } : null;
    return { target, overRecycle: source.kind === 'cell' && !!within(recycleRef.current) };
  }

  useEffect(() => {
    function handleMove(event: PointerEvent) {
      const pointer = dragRef.current ?? pendingRef.current;
      if (!pointer || event.pointerId !== pointer.pointerId) return;
      const { pointerId, source } = pointer;
      const { clientX: x, clientY: y } = event;
      if ('startX' in pointer) {
        const dx = Math.abs(x - pointer.startX), dy = Math.abs(y - pointer.startY);
        if (source.kind === 'palette' && pointer.pointerType !== 'mouse') {
          // 横滑浏览画签，往上提才拿起；不要抢走横向滚动。
          const top = pointer.dockTop ?? 0;
          if (dx > 12 && dx > dy * 1.35 && y >= top - 4) {
            pendingRef.current = null;
            return;
          }
          if (y >= top + 6 && (dy < 8 || dy < dx * .7)) return;
        } else if (Math.hypot(dx, dy) < (pointer.pointerType === 'mouse' ? 6 : 7)) return;
        pendingRef.current = null;
        suppressClickRef.current = true;
        setHovered(null);
      }
      const next = { pointerId, source, x, y, ...computeHit(event, source) };
      dragRef.current = next;
      setDrag(next);
    }

    function clearDrag() {
      pendingRef.current = null;
      dragRef.current = null;
      setDrag(null);
      window.setTimeout(() => { suppressClickRef.current = false; }, 0);
    }

    function finishDrag(event: PointerEvent) {
      if (pendingRef.current?.pointerId === event.pointerId) pendingRef.current = null;
      const active = dragRef.current;
      if (!active || event.pointerId !== active.pointerId) return;
      clearDrag();
      if (event.type === 'pointercancel') return;
      const { state: s, chooseBuildingSilent: select, moveBuilding: swap, openSheet: show } = latestRef.current;
      const { source } = active;
      const { target, overRecycle } = computeHit(event, source);
      if (source.kind === 'palette') {
        if (target && !s.caveGrid[target.row][target.col].buildingId) {
          select(source.buildingId);
          setPending(target);
          setSelected(target);
        }
      } else if (overRecycle) {
        if (source.buildingId === POCKET_CORE_BUILDING) {
          if (s.stowPocket(source.row, source.col)) { s.saveNow(); setSelected(null); }
        } else {
          // 拖离阵盘不可直接拆除；仅拖入回收区才显示二次确认。
          setSelected({ row: source.row, col: source.col });
          show('cave:reclaim');
        }
      } else if (target && !samePos(target, source)) swap(source, target);
    }

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', clearDrag);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('blur', clearDrag);
    };
  }, []);

  function startPointer(event: ReactPointerEvent, source: DragSource) {
    if (moving || templatePreview || dragRef.current || pendingRef.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pendingRef.current = {
      pointerId: event.pointerId, pointerType: event.pointerType, source,
      startX: event.clientX, startY: event.clientY,
      dockTop: source.kind === 'palette' ? dockRef.current?.getBoundingClientRect().top : undefined,
    };
  }

  // 点击、拖动和键盘共用一次推演，永远不写回存档。
  const previewState = useMemo(() => {
    const active = drag || moving ? landing : pending ?? hovered ?? selected;
    const idle = {
      summary: cave, focusPositions: active && !drag?.overRecycle ? [active] : [],
      newlyActivated: [] as CaveFormationId[], brokenFormations: [] as CaveFormationId[], isSimulated: false,
    };
    if (!active || drag?.overRecycle) return idle;
    let grid: CaveCellState[][] | null;
    let focusPositions: GridPosition[] = [active];
    if (origin) {
      if (samePos(origin, active)) return idle;
      grid = moveCaveFootprint(state.caveGrid, origin, active);
      const owner = occupied.get(cavePositionKey(active));
      focusPositions = [owner && !samePos(owner, origin) ? owner : active, origin];
    } else if (pocketPlacement !== null) {
      grid = placePocketCore(state, pocketPlacement, active.row, active.col);
    } else {
      const id = drag?.source.kind === 'palette' ? drag.source.buildingId : buildSelection;
      if (!id || templatePreview) return idle;
      grid = withPlacement(state.caveGrid, buildCaveCell(active.row, active.col, id, state.lastSavedAt));
      focusPositions = footprintAt(id, active);
    }
    if (!grid) return idle;
    const summary = evaluateCaveGrid(grid, rules);
    const added = (a: CaveEvalSummary, b: CaveEvalSummary) => a.formations
      .filter(({ id }) => !b.formations.some(other => other.id === id)).map(({ id }) => id);
    return { summary, focusPositions, newlyActivated: added(summary, cave), brokenFormations: added(cave, summary), isSimulated: true };
  }, [cave, buildSelection, pending, drag, hovered, occupied, pocketPlacement, rules, selected, state, moving, origin, landing, templatePreview]);

  const isFocusPos = (pos: GridPosition) => previewState.focusPositions.some((p) => samePos(p, pos));
  const baseRelationKeys = useMemo(
    () => new Set(cave.relations.map(({ from, to, kind }) => `${from.row}-${from.col}-${to.row}-${to.col}-${kind}`)),
    [cave.relations],
  );
  const allRelations = previewState.summary.relations;
  const focusedRelations = allRelations.filter(({ from, to }) => isFocusPos(from) || isFocusPos(to));
  const cyclePoints = previewState.summary.cycle.map(({ row, col }) => `${col + 0.5},${row + 0.5}`).join(' ');
  const leylineLevel = state.leylineLevel ?? 0;
  const opportunities = caveOpportunities(state, cave);
  const archiveReady = opportunities.leyline || !!opportunities.plans.length || opportunities.seal;
  const leylineCost = sinkLevelCost('leyline', leylineLevel);
  const canUpgradeLeyline = state.realmIndex >= SINK_CURVES.leyline.realm &&
    Number.isSafeInteger(leylineCost) && state.spiritStones >= leylineCost;

  // 仅打开详情时推演升阶，避免每次拖动都多算一遍。
  const cellUpgradePreview = useMemo(() => {
    if (sheet !== 'cave:cell' || !selectedCell?.buildingId || selectedCell.buildingId === POCKET_CORE_BUILDING) return null;
    const level = selectedCell.level ?? 1;
    const currEval = cave.cells[selectedCell.row][selectedCell.col];
    if (level >= MAX_BUILDING_LEVEL) {
      return { maxed: true as const };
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
        delta: (nextEval.attributes[attr] ?? 0) - (currEval.attributes[attr] ?? 0),
      }))
      .filter((item) => item.delta > 0.05);
    return {
      maxed: false as const,
      cost,
      canAfford: state.qi >= cost.qi && state.spiritStones >= cost.stones,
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
    const isAlreadySelected = !templatePreview && buildSelection === buildingId;
    if (isAlreadySelected) openSheet(`cave:building:${buildingId}`);
    else chooseBuildingSilent(buildingId);
  }

  function chooseSeed(id: string) {
    setTemplatePreview(null);
    state.selectSeed(id);
    setMoving(null);
    setPinned(null);
    setDraftBuilding(null);
    setPending(null);
    setMode('garden');
    setPlanting(true);
    setPocketPlacement(null);
    closeSheet();
  }

  function sowingCost(herb: HerbConfig) {
    if (herb.id === 'green_spirit_grass' && state.sectLegacySupplies.grass > 0) return '传承种子 1 枚';
    return state.bazaar.seeds[herb.id] > 0 ? '种子 1 枚' : `${herbSeedPrice(herb, state)} 灵石`;
  }

  function sow(row: number, col: number) {
    // 旧档可停在拆除态；播种前务必选回一座实际可选的基础建筑。
    if (!useGameStore.getState().selectedBuildingId) state.selectBuilding('herb_plot');
    state.clickCaveCell(row, col);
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
        if (!buildSelection) chooseBuildingSilent(state.selectedBuildingId ?? lastBuilding.current);
        setPending(cell);
      }
      return;
    }
    if ((planting || guided) && canSow(cell)) {
      sow(row, col);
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
    setDraftBuilding(null);
    setSelected(null);
    setHovered(null);
  }

  useEffect(() => {
    // 同一存档可连续从主线回到阵盘，原来的试摆或换位不能盖住这次的引路目标。
    if (guide && !guide.sheet) leaveTools();
  }, [guide]);

  // 满盘时，先照亮一座未播种的普通建筑。轻点只打开详情，仍由玩家择位、再确认。
  const reclaimTarget = (() => {
    if (guide?.anchor !== 'cave-remove' || sheet) return;
    const buildings = state.caveGrid.flat().filter(c => c.buildingId && c.pocketCoreId === undefined);
    return buildings.find(c => c.buildingId && !c.farm?.herbId && CAVE_BUILDING_MAP[c.buildingId].category === 'base')
      ?? buildings.find(c => c.farm?.keptSec === undefined) ?? buildings[0];
  })();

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
    if (witness('cave',pending.row+','+pending.col+':'+proposal.id,()=>state.placeCaveBuilding(pending.row, pending.col, proposal.id))) {
      inkSynth.playChime(3);
      triggerDropRipple(pending);
      leaveTools();
    }
  }

  const qiDelta = previewState.summary.totalQiPerSec - cave.totalQiPerSec;
  const stageBanner = (() => {
    const hint = (text: string, tone = 'neutral') => ({ text, tone });
    if (dragged && drag?.overRecycle) {
      if (cherished) return hint('田里留着珍株，不能拆', 'warn');
      const refund = caveDemolitionRefund(state.caveGrid[dragged.row][dragged.col]);
      return hint(dragged.buildingId === POCKET_CORE_BUILDING ? '松手收起洞天核' : `松手后确认拆除，返 ${formatNumber(refund)} 灵石`, 'danger');
    }
    if (origin) {
      if (!landing || samePos(landing, origin)) return hint(dragged ? '拖到阵盘内，松手换位' : '点另一格试摆，换位免费');
      if (!previewState.isSimulated) return hint('这里放不下，请换一处', 'warn');
      const changes = [...previewState.newlyActivated.map(id => '成' + FORMATION_SHORT[id]),
        ...previewState.brokenFormations.map(id => '散' + FORMATION_SHORT[id])];
      return hint(changes.join('、') || '换位后', qiDelta < 0 || previewState.brokenFormations.length ? 'warn' : 'ready');
    }
    if (previewTemplate) return hint('预览 · ' + previewTemplate.name, 'formation');
    if (pocketPlacement !== null) return hint('点空地，嵌入掌中洞天核', 'ready');
    if (planting) return hint(`点灵田播下${seed.name}，替换原作物`, 'ready');
    if (dropRipple && !pending && !drag) return hint(`聚灵 ${rate(cave.totalQiPerSec)}/秒`, 'ready');
    if (drag && !drag.target) return hint('拖到一处空地');
    if (pending && !candidate || drag?.target && !previewState.isSimulated) return hint('这里放不下，请换一处', 'warn');
    const id = drag?.source.kind === 'palette' ? drag.source.buildingId : buildSelection;
    if (!id) return hint('');
    if (drag?.target && state.spiritStones < buildingPrice(id)) return hint(`灵石不足，需 ${buildingPrice(id)} 灵石`, 'warn');
    const best = placementHints[0];
    if (!previewState.isSimulated && !best) return hint(`选一处空地放${BUILDING_SHORT_NAMES[id]}`);
    const formation = previewState.isSimulated ? previewState.newlyActivated[0] : best.formations[0];
    const qi = previewState.isSimulated ? qiDelta : best.qiDelta;
    const label = formation ? '成' + CAVE_FORMATIONS[formation].name : previewState.isSimulated ? '此处' : '推荐位';
    return hint(`${label} · 聚灵 ${signedGain(qi)}/秒`, qi < 0 ? 'warn' : formation ? 'formation' : 'ready');
  })();

  const ghostBuilding = drag ? CAVE_BUILDING_MAP[drag.source.buildingId] : null;
  const activeFormationSet = useMemo(() => new Set(cave.formations.map((f) => f.id)), [cave.formations]);
  const clueAnchor = state.daoClues.find(({ dao }) => dao === 'cave_world')?.anchor;
  const guides = sheet === 'cave:layout' ? formationGuides(order, cave.cycleMultiplier, visible.pocket)
    .filter(({ id }) => activeFormationSet.has(id) ||
      (id !== 'reverse_bane' || rules.reverseBane) && (id !== 'celestial_palace' || visible.wonders)) : [];

  const caveToolsNav = (
    <div className="wd-cave-toolbar" role="navigation" aria-label="洞府">
      <Action
        tone={buildSelection ? 'battle' : 'secondary'}
        size="compact"
        icon={<Hammer size={15} aria-hidden="true" />}
        verb={resting ? '建造' : '收起'}
        pressed={!!buildSelection}
        dataAttrs={{ 'data-cave-tool': 'build' }}
        onIntent={() => resting ? chooseBuildingSilent(lastBuilding.current) : leaveTools()}
      />
      {canUseCaveBlueprint(state) && <DutyButton duty={{ kind: 'cave' }} />}
      <Action
        tone="secondary"
        size="compact"
        icon={<Eye size={15} aria-hidden="true" />}
        verb="相生线"
        pressed={mode === 'study'}
        dataAttrs={{ 'data-cave-tool': 'study' }}
        onIntent={() => leaveTools(mode === 'study' ? 'garden' : 'study')}
      />
      {visible.defense && (
        <Action
          tone="secondary"
          size="compact"
          verb={retained ? '续守 · ' + retained.game.map.name : '护山大阵'}
          ariaLabel={retained ? '护山大阵 · 续守' + retained.game.map.name + '，已守过 ' + retained.game.cleared + ' 波' : '护山大阵 · 演阵御潮'}
          dataAttrs={{ 'data-guide': 'cave-defense', 'data-cave-entry': '' }}
          onIntent={() => { remember(true); setFormationOpen(true); }}
        />
      )}
      <Action
        tone="secondary"
        size="compact"
        icon={<Compass size={15} aria-hidden="true" />}
        verb="方案"
        ariaLabel={`方案 · 阵法参谋，已成 ${cave.formations.length} 阵`}
        dataAttrs={{ 'data-cave-tool': 'layout' }}
        onIntent={() => openSheet('cave:layout')}
      />
      {guide?.anchor === 'leyline-sink' && !sheet ? (
        <Action
          tone="secondary"
          size="compact"
          icon={<Gem size={15} aria-hidden="true" />}
          verb="地脉"
          ariaLabel="地脉温养"
          dataAttrs={{ 'data-cave-tool': 'leyline', 'data-guide': 'leyline-sink' }}
          onIntent={() => openSheet('cave:leyline')}
        />
      ) : (
        <Action
          tone="secondary"
          size="compact"
          icon={<Package size={15} aria-hidden="true" />}
          verb={archiveReady ? '仓库·有事' : '仓库'}
          dataAttrs={{ 'data-cave-tool': 'archive' }}
          onIntent={() => openSheet('cave:archive')}
        />
      )}
    </div>
  );

  return (
    <section className="wd-cave-scene" data-ui="v16" data-scene="cave" aria-label={caveTitle}>
      <SceneSeal
        title={caveTitle}
        back={{ label: '仙山', onBack: returnToHub }}
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)' }}>
            <span className="wd-life-tag wd-num" title="灵石">
              <Gem size={13} aria-hidden="true" />{formatNumber(state.spiritStones)}
            </span>
            <span className="wd-life-tag wd-num" data-tone="jade" title="洞府聚灵">
              <Droplets size={13} aria-hidden="true" />+{rate(cave.totalQiPerSec)}/秒
            </span>
          </div>
        }
      />

      {formationOpen && (
        <Suspense fallback={<p className="wd-t2" role="status">雾开，阵台初现…</p>}>
          <LivingFormation retained={retained} onClose={closeFormation} />
        </Suspense>
      )}

      <div className="wd-scroll-layout">
        <div className="wd-life-backdrop" aria-hidden="true">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-cave-p.webp" />
            <img className="wd-life-backdrop-art" src="/art/scene-cave.webp" alt="" />
          </picture>
          <div className="wd-life-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-life-rail-offset" data-local-scroll="" aria-label="洞府器具">
          <div className="wd-life-card">
            <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>洞府总务</span>
            <p className="wd-t2 wd-num" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
              聚灵 ×{caveEff.qiMultiplier.toFixed(2)} · 灵草 ×{caveEff.herbGrowthMultiplier.toFixed(2)}
            </p>
            <Action tone="secondary" size="compact" fullWidth icon={<Sprout size={15} aria-hidden="true" />} verb={`选草种${totalHeldHerbs > 0 ? ` (${totalHeldHerbs})` : ''}`} onIntent={() => openSheet('cave:seeds')} />
            <Action tone="secondary" size="compact" fullWidth icon={<Compass size={15} aria-hidden="true" />} verb="阵法参谋" onIntent={() => openSheet('cave:layout')} />
            <Action tone="secondary" size="compact" fullWidth icon={<Package size={15} aria-hidden="true" />} verb={archiveReady ? '洞府藏卷·有事' : '洞府藏卷'} onIntent={() => openSheet('cave:archive')} />
            {state.grandTowerScale === 600 && (() => {
              const caps = getEffectiveCapsWithDao(state);
              return <CapOverrideBadge line={caps.lines.formation} realmName={caps.realm.realmName} compact theme="ink" />;
            })()}
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-life-scroll" data-local-scroll="">
            <div className="wd-life-card" ref={dockRef}>
              {caveToolsNav}

              {drag?.source.kind === 'cell' && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="wd-t2">
                    {drag.overRecycle ? (drag.source.buildingId === POCKET_CORE_BUILDING ? '收起后可重新落位' : '松手后还需确认')
                      : !drag.target ? '松在阵盘之外可取消' : previewState.isSimulated ? '松手免费换位 · 可撤回' : '换一处试试'}
                  </span>
                  {!cherished && (
                    <div ref={recycleRef} className="wd-life-tag" data-tone={drag.overRecycle ? 'loss' : undefined}>
                      <Trash2 size={14} aria-hidden="true" />
                      {drag.source.buildingId === POCKET_CORE_BUILDING ? '拖来收起' : '拖来拆除'}
                    </div>
                  )}
                </div>
              )}

              {buildSelection && (
                <>
                  {groups.length > 1 && (
                    <JadeControl
                      kind="single"
                      label="建筑用途"
                      value={activeGroup}
                      options={groups.map((group) => ({ value: group, label: BUILDING_GROUPS[group] }))}
                      onDraft={(g) => setBuildingGroup(g as CaveBuildingConfig['category'])}
                    />
                  )}
                  <div ref={horizontalWheelRef} className={`cave-tools-strip ${activeGroup === 'base' ? 'is-basic' : 'is-wonder'}`} data-local-scroll="" aria-label="洞府建筑">
                    {visibleBuildings.map((building) => {
                      const copies = state.bazaar.blueprints[building.id] ?? 0;
                      const cost = buildingPrice(building.id);
                      const affordable = state.spiritStones >= cost;
                      const selectedNow = buildSelection === building.id;
                      return (
                        <ItemTile
                          key={building.id}
                          glyph={buildingGlyph(building)}
                          artwork={<Garden id={building.id} stage={building.id === 'herb_plot' ? 3 : -1} />}
                          name={`${building.name}（${cost}灵石）`}
                          short={BUILDING_SHORT_NAMES[building.id] ?? building.name}
                          badge={<CraftCueText kind={affordable ? 'number' : 'risk'}>{cost}</CraftCueText>}
                          rank={building.secondaryElement ? 'mythic' : building.blueprint ? 'epic' : undefined}
                          marked={selectedNow ? 'active' : !affordable ? 'locked' : undefined}
                          className={`cave-dock-tile ${drag?.source.kind === 'palette' && drag.source.buildingId === building.id ? 'is-dragging' : ''}`}
                          onPointerDown={(event) => startPointer(event, { kind: 'palette', buildingId: building.id })}
                          onClick={() => handleDockTileClick(building.id)}
                          title={`${building.name}${copies > 1 ? ` · 图纸×${copies}` : ''} · 拖拽落位或点选`}
                        />
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="wd-life-card wd-cave-board-wrap">
              <div style={{ inlineSize: '100%', display: 'grid', gap: 'var(--wd-space-8)' }}>
                {origin ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }} role="status">
                    <span className="wd-t2"><CaveCue text={stageBanner.text} tone={stageBanner.tone === 'warn' || stageBanner.tone === 'danger' ? 'risk' : undefined} /></span>
                    {previewState.isSimulated && (
                      <strong className="wd-t2 wd-num" data-v8-cave="net">
                        <CaveCue text={`净 ${signedGain(qiDelta)}/秒`} tone={qiDelta < 0 ? 'risk' : 'benefit'} />
                      </strong>
                    )}
                    {moving && (
                      <>
                        <Action tone="secondary" size="compact" verb="取消" onIntent={() => leaveTools()} />
                        <Action
                          tone="battle"
                          size="compact"
                          verb="确认换位"
                          state={!pinned || !previewState.isSimulated ? 'disabled' : 'idle'}
                          dataAttrs={{ 'data-v8-cave': 'confirm' }}
                          onIntent={() => pinned && moveBuilding(moving, pinned)}
                        />
                      </>
                    )}
                  </div>
                ) : resting && !drag ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-4)', flexWrap: 'wrap' }}>
                      <Action
                        tone="secondary"
                        size="compact"
                        icon={<Sprout size={15} aria-hidden="true" />}
                        verb={`选草种${totalHeldHerbs > 0 ? ` (${totalHeldHerbs})` : ''}`}
                        ariaLabel="选草种"
                        dataAttrs={{ 'data-guide': 'cave-seed' }}
                        onIntent={() => openSheet('cave:seeds')}
                      />
                      <span className="wd-life-tag wd-num" data-tone="jade" aria-label="洞府效率倍率">
                        聚灵 ×{caveEff.qiMultiplier.toFixed(2)} · 灵草 ×{caveEff.herbGrowthMultiplier.toFixed(2)}
                      </span>
                      <Action
                        tone="secondary"
                        size="compact"
                        verb={`普通田轮收·${care.autoGather ? '开' : '关'}`}
                        pressed={care.autoGather}
                        dataAttrs={{ 'data-v8-cave': 'auto' }}
                        onIntent={() => state.tendCave({ type: 'auto' })}
                      />
                      {!care.autoGather && growth.length > 0 && (
                        <Action
                          tone={ripe ? 'battle' : 'secondary'}
                          size="compact"
                          verb={ripe ? `收获 ${ripe} 田` : `生长 ${Math.floor(Math.max(...growth) * 100)}%`}
                          state={!ripe ? 'disabled' : 'idle'}
                          dataAttrs={{ 'data-v8-cave': 'gather' }}
                          onIntent={() => state.tendCave({ type: 'gather' })}
                        />
                      )}
                      {inverse && (
                        <Action
                          tone="secondary"
                          size="compact"
                          verb="撤回"
                          ariaLabel="撤回上次换位"
                          dataAttrs={{ 'data-v8-cave': 'undo' }}
                          onIntent={() => moveBuilding(inverse.from, inverse.to, true)}
                        />
                      )}
                    </div>
                    <OneLine
                      kind={dropRipple || receipt ? 'progress' : 'info'}
                      value={
                        dropRipple ? stageBanner.text
                          : receipt ? `已收好 · ${receipt}`
                          : reclaimTarget ? '点建筑看返还 · 拆前需确认'
                          : kept.length ? `已养护 ${kept.length} 株灵草，收割不伤根`
                          : unplanted ? '选好种子后，点空田播种'
                          : plots.length ? '点空地可建造 · 拖动建筑免费换位'
                          : occupied.size === boardSize ** 2 ? '点建筑可升级或腾空位'
                          : '点任意空地，建灵泉或灵田'
                      }
                    />
                  </>
                ) : mode === 'study' && !drag ? (
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }} className="wd-t2">
                    <CraftCueText kind="benefit">实线相生</CraftCueText>
                    <CraftCueText kind="risk">虚线相克</CraftCueText>
                    <span>金线共鸣</span>
                  </div>
                ) : (
                  <OneLine
                    kind={stageBanner.tone === 'warn' || stageBanner.tone === 'danger' ? 'risk' : 'progress'}
                    value={stageBanner.text}
                  />
                )}

                {!drag && candidate && proposal && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} className="wd-t1 wd-num">
                    {focusedRelations.map(({ from, to, kind, delta }) => {
                      const name = (pos: GridPosition) => BUILDING_SHORT_NAMES[coverage.some(point => samePos(pos, point)) ? proposal.id : occupied.get(cavePositionKey(pos))?.buildingId ?? ''];
                      return (
                        <span key={cavePositionKey(from) + kind + cavePositionKey(to)} className="wd-life-tag" data-tone={kind === 'counter' ? 'loss' : 'jade'}>
                          {name(from)}{kind === 'generate' ? '生' : kind === 'counter' ? '克' : '应'}{name(to)} {signedGain(delta * 100)}%
                        </span>
                      );
                    })}
                    <span className="wd-life-tag">全阵 {rate(cave.totalQiPerSec)} → {rate(previewState.summary.totalQiPerSec)}/秒</span>
                  </div>
                )}

                {previewTemplate && (
                  <Action tone="secondary" size="compact" verb="结束预览" onIntent={() => setTemplatePreview(null)} />
                )}

                {pending && proposal && payment && !previewTemplate && (
                  <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                    <Action tone="secondary" size="compact" verb="撤选" onIntent={() => { setPending(null); setSelected(null); }} />
                    <Action
                      tone="battle"
                      size="compact"
                      verb={!candidate ? '此处放不下' : `${BUILDING_SHORT_NAMES[proposal.id]} · 确认落位`}
                      price={candidate ? `${payment.stones} 灵石${payment.bound ? ' + ' + payment.bound + ' 传承灵石' : ''}` : undefined}
                      state={!candidate || payment.stones > state.spiritStones || !canChooseBuilding(proposal.id) ? 'disabled' : 'idle'}
                      dataAttrs={{ 'data-tutorial': proposal.id === 'spirit_spring' ? 'place-spring' : undefined }}
                      onIntent={commitPlot}
                    />
                  </div>
                )}
              </div>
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
              const leyline = footprint ? footprintAt(building.id, cell).map(pos => leylineMap.get(cavePositionKey(pos))).find(Boolean)
                : leylineMap.get(`${row}:${col}`);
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
              const tileBg = element || leyMeta
                ? `radial-gradient(closest-side, ${element?.bg ?? leyMeta?.bg}, ${secondaryElement?.bg ?? 'transparent'})` : undefined;
              const yieldHere = placements.find(entry => samePos(entry, cell));
              const hint = placementHints.find((entry) => samePos(entry, cell));
              const formationHint = hint?.formations[0];
              const hintLabel = formationHint ? `成·${FORMATION_SHORT[formationHint]}` : '荐';
              return (
                <div
                  key={`${row}-${col}`}
                  data-guide={reclaimTarget === cell ? 'cave-remove' : footprint && guide?.anchor && footprintAt(building.id, cell).some(part =>
                    !samePos(part, cell) && guide.anchor === `cave-cell-${part.row}-${part.col}`) ? guide.anchor : undefined}
                  data-tier={tier}
                  data-plant={rings?.tier}
                  data-study-link={pair && samePos(pair,cell) || undefined}
                  data-placement={formationHint ? 'formation' : hint ? 'generate' : undefined}
                  data-leyline={leyline?.kind}
                  className={[
                    'cave-tile',
                    samePos(pending, cell) && buildSelection ? 'plot-pinned' : '',
                    coverage.some(pos => samePos(pos,cell)) ? 'plot-span' : '',
                    building ? 'has-building' : leyMeta ? 'is-leyline-empty' : 'is-empty',
                    footprint ? 'cave-wonder-tile' : '',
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
                    onPointerDown={(event) => cell.buildingId && startPointer(event, { kind: 'cell', row, col, buildingId: cell.buildingId, level: cell.level })}
                    onFocus={() => setSelected(cell)}
                    onClick={() => actOnTile(cell)}
                    aria-label={`第 ${row + 1} 行第 ${col + 1} 列，${building ? `${building.name}${level ? ` ${level} 级` : ''}` : '空地'}${leyMeta ? `，${leyMeta.label}` : ''}${farm ? `，${farm.name}生长 ${Math.floor(progress * 100)}%` : ''}${rings ? '，' + rings.tier + '珍株，' + rings.years + ' 年' : ''}${inCycle ? '，大周天阵位' : ''}${hint ? `，建议落位：${hintLabel}` : ''}${row === clueAnchor?.row && col === clueAnchor.col ? '，寻龙交汇位' : ''}`}
                    data-tutorial={`site-${row}-${col}`} data-guide={`cave-cell-${row}-${col}`}
                    className={`cave-tile-action ${building ? 'is-draggable' : ''}`}
                  >
                    <RedDotBadge compact show={opportunities.plant.includes(cell) || opportunities.harvest.includes(cell)} />
                    {ghost?.buildingId && <span className="cave-landing-art" aria-hidden="true">
                      <Garden id={ghost.buildingId} level={ghost.level ?? 1} stage={ghost.farm?.herbId
                        ? Math.min(4, Math.floor(ghost.farm.progressSec / HERB_MAP[ghost.farm.herbId].growthSec * 4)) : -1}/>
                    </span>}
                    {building || resting ? <>
                      <Garden id={building?.id ?? ''} level={level || 1} stage={farm ? Math.floor(progress*4) : -1}/>
                      {resting && core && <span className="plot-name">{core.generation}代</span>}
                      {building?.id === 'herb_plot' && !farm && <span className="plot-name is-bare">待播</span>}
                      {farm && <span className="ink-meter cave-farm-meter"><span style={{width: progress*100+'%'}}/></span>}
                    </> : !leyMeta ? (
                      <Plus size={16} className="cave-empty-mark" aria-hidden="true" />
                    ) : null}

                    {rings && <span className="cave-kept" title={rings.aroma + ' · ' + rings.years + ' 年'}>{rings.tier}</span>}
                    {yieldHere && !building && (hint || isFocusPos(cell)) && <span className="placement-rate">{signedGain(yieldHere.qiDelta)}</span>}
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
                        {level}级{auraBoosted ? '⁺' : ''}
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
              <Garden id={proposal.id} stage={proposal.id === 'herb_plot' ? 3 : -1}/>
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
          </div>
        </div>

        <aside className="wd-scroll-right wd-life-rail-offset" data-local-scroll="" aria-label="洞府灵脉概览">
          <JadeLedger
            mode="inline"
            subject={caveTitle}
            snapshot={`已成 ${cave.formations.length} 阵 · 聚灵 +${rate(cave.totalQiPerSec)}/秒`}
            sections={[
              {
                id: 'cave-eff',
                title: '阵盘效率',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2 wd-num">
                    <p style={{ margin: 0 }}>聚灵 ×{caveEff.qiMultiplier.toFixed(2)} · 灵草生长 ×{caveEff.herbGrowthMultiplier.toFixed(2)}</p>
                    <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>
                      {cave.formations.length > 0
                        ? `当前阵势：${cave.formations.map((f) => CAVE_FORMATIONS[f.id].name).join('、')}`
                        : '点空地摆放灵泉与灵田，相生即可成阵。'}
                    </p>
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>

      {/* 走出阵盘时，浮起手中所持的建筑。 */}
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
                ? `${drag.source.level}级`
                : `${buildingPrice(ghostBuilding.id)}石`}
          </span>
        </div>
      )}

      {sheet === 'cave:reclaim' && selectedCell && cellBuilding && (
        <SilkScroll
          sheetId={sheet}
          title={'拆除' + cellBuilding.name + '？'}
          eyebrow="收回阵位"
          purpose="confirm"
          onClose={closeSheet}
          actions={
            <>
              <Action tone="battle" size="compact" verb="留在原处" onIntent={closeSheet} />
              <Action
                tone="secondary"
                size="compact"
                verb="确认拆除"
                state={selectedCell.farm?.keptSec !== undefined ? 'disabled' : 'idle'}
                onIntent={() => {
                  if (state.demolishCaveCell(selectedCell.row, selectedCell.col)) {
                    state.saveNow();
                    inkSynth.playChime(1);
                    setSelected(null);
                    closeSheet();
                  }
                }}
              />
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
            <CaveCue tone="benefit" text={`收回 ${formatNumber(caveDemolitionRefund(selectedCell))} 灵石`} />
            <CraftCueText kind="risk">
              {(selectedCell.level ?? 1) > 1 && '建筑等级清除。'}
              {cellHerb && '田里的' + cellHerb.name + '也将消失。'}拆除不能撤回。
            </CraftCueText>
          </div>
        </SilkScroll>
      )}

      {sheet === 'cave:archive' && (
        <SilkScroll
          sheetId={sheet}
          title="洞府藏卷"
          eyebrow={caveTitle}
          purpose="directory"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div className="wd-life-list" aria-label="府藏">
            <Action tone="secondary" size="compact" fullWidth verb="地脉温养" price={canUpgradeLeyline ? '可温养' : leylineLevel ? `第 ${leylineLevel} 重` : '未温养'} dataAttrs={{ 'data-guide': 'leyline-sink' }} onIntent={() => openSheet('cave:leyline')} />
            <Action tone="secondary" size="compact" fullWidth verb="陈设小景" price={`已置 ${care.decor.length}/2`} dataAttrs={{ 'data-v8-cave': 'decor' }} onIntent={() => openSheet('cave:decor')} />
            {visible.wonders && (
              <Action tone="secondary" size="compact" fullWidth verb="奇观建造" price={freeWonder ? '真证免灵石' : `图纸 ${WONDER_IDS.filter(canChooseBuilding).length}/${WONDER_IDS.length}`} onIntent={() => openSheet('cave:wonders')} />
            )}
            {visible.blueprints && (
              <Action tone="secondary" size="compact" fullWidth verb="阵图铭心" price={state.caveBlueprint ? '复原或更新' : '保存阵图'} onIntent={() => openSheet('cave:blueprint')} />
            )}
            {visible.expansion && (
              <Action tone="secondary" size="compact" fullWidth verb="六方拓府" price={boardSize === 6 ? '已拓至 6×6' : '5×5 → 6×6'} onIntent={() => openSheet('cave:expansion')} />
            )}
            {visible.pocket && (
              <Action tone="secondary" size="compact" fullWidth verb="掌中洞天" price={state.pocketCores.length ? `藏核 ${state.pocketCores.length} 枚` : '洞天封核'} onIntent={() => openSheet('cave:pocket')} />
            )}
          </div>
        </SilkScroll>
      )}

      {sheet === 'cave:decor' && (
        <SilkScroll
          sheetId={sheet}
          eyebrow="小院闲趣"
          title="庭前添景"
          purpose="choice"
          onClose={closeSheet}
          actions={<Action tone="battle" size="compact" verb="回院赏景" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-quiet)' }}>院边可安放两件小景。不占阵位，不费灵石。</p>
            <div className="wd-life-list">
              {ORNAMENTS.map(({ id, name, verse }) => {
                const placed = care.decor.includes(id);
                return (
                  <div key={id} className="wd-life-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 64 }}><Ornament id={id} /></div>
                      <div>
                        <strong className="wd-t2">{name}</strong>
                        <p className="wd-t1" style={{ margin: 0, color: 'var(--wd-quiet)' }}>{verse}</p>
                      </div>
                    </div>
                    <Action
                      tone={placed ? 'battle' : 'secondary'}
                      size="compact"
                      verb={placed ? '收起' : care.decor.length >= 2 ? '已满' : '安放'}
                      pressed={placed}
                      state={!placed && care.decor.length >= 2 ? 'disabled' : 'idle'}
                      dataAttrs={{ 'data-v8-cave': 'decor-' + id }}
                      onIntent={() => state.tendCave({ type: 'decor', id })}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </SilkScroll>
      )}

      {sheet === 'cave:pluck' && selectedCell && yieldList && (
        <SilkScroll
          sheetId={sheet}
          eyebrow={cellHerb.name}
          title="采珍留根"
          purpose="confirm"
          onClose={closeSheet}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="再养些时日" onIntent={() => openSheet('cave:cell')} />
              <Action
                tone="battle"
                size="compact"
                verb="确认采珍"
                onIntent={() => {
                  if (state.tendCave({ type: 'pluck', row: selectedCell.row, col: selectedCell.col })) {
                    inkSynth.playChime(5);
                    closeSheet();
                  }
                }}
              />
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
            <CaveCue tone="benefit" text={'可得 ' + yieldList.map(({ id, count }) => HERB_MAP[id].name + ' ×' + count).join('、')} />
            <CraftCueText kind="risk">根仍受保护，花叶与年轮从头生长。</CraftCueText>
          </div>
        </SilkScroll>
      )}

      {sheet === 'cave:release' && selectedCell && cellHerb && (
        <SilkScroll
          sheetId={sheet}
          eyebrow={cellHerb.name}
          title="不再留养？"
          purpose="confirm"
          onClose={closeSheet}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="继续留养" onIntent={() => openSheet('cave:cell')} />
              <Action
                tone="battle"
                size="compact"
                verb="解除留养"
                onIntent={() => {
                  if (selectedCell.farm?.keptSec !== undefined) state.tendCave({ type: 'keep', row: selectedCell.row, col: selectedCell.col });
                  closeSheet();
                }}
              />
            </>
          }
        >
          <CraftCueText kind="risk">年轮与药韵散去。{care.autoGather ? '成熟后自动采收。' : '成熟后可以手采。'}</CraftCueText>
        </SilkScroll>
      )}

      {sheet === 'cave:leyline' && (
        <Suspense fallback={<p role="status" className="wd-t2">地脉初显…</p>}>
          <LevelSinkSheet id="leyline" sheet={sheet} />
        </Suspense>
      )}

      {sheet === 'cave:expansion' && (
        <SilkScroll
          sheetId={sheet}
          title={roomTitle}
          eyebrow={caveTitle}
          purpose="confirm"
          onClose={closeSheet}
          actions={
            boardSize < CAVE_EXPANSION.size ? (
              <Action
                tone="rite"
                size="compact"
                verb="拓为六方阵盘"
                state={!canExpandCave(state) ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-guide': 'cave-expansion' }}
                onIntent={() => { if (state.expandCave()) closeSheet(); }}
              />
            ) : (
              <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
            )
          }
        >
          {boardSize < CAVE_EXPANSION.size ? (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
              <p style={{ margin: 0 }}>东、南各添一排，原阵不动。</p>
              <CaveCue tone="risk" text={`消耗 ${formatNumber(CAVE_EXPANSION.stones)} 灵石 · ${formatNumber(CAVE_EXPANSION.qi)} 灵气`} />
              {!caveExpansionUnlocked(state) && <DaoGate id="cave_world" tier={2} />}
            </div>
          ) : (
            <p className="wd-t2" data-guide="cave-expansion" tabIndex={-1}>已是六方阵盘。</p>
          )}
        </SilkScroll>
      )}

      {sheet === 'cave:wonders' && (
        <SilkScroll
          sheetId={sheet}
          title="洞府奇观"
          purpose="choice"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <div className="wd-life-tile-grid" data-guide="cave-wonders">
              {[...new Set([...opportunities.plans, ...WONDER_IDS])].map((id) => {
                const building = CAVE_BUILDING_MAP[id];
                const owned = canChooseBuilding(id);
                return (
                  <ItemTile
                    key={id}
                    name={building.name}
                    glyph={buildingGlyph(building)}
                    rank="mythic"
                    badge={owned ? `${footprintAt(id, { row: 0, col: 0 }).length} 格` : '未见图'}
                    onClick={() => openSheet(`cave:building:${id}`)}
                  />
                );
              })}
            </div>
            {!caveWondersUnlocked(state) && <DaoGate id="cave_world" tier={1} />}
          </div>
        </SilkScroll>
      )}

      {sheet && buildingDetail && (
        <SilkScroll
          sheetId={sheet}
          title={buildingDetail.name}
          eyebrow={`${ELEMENT_META[buildingDetail.element].label}${buildingDetail.secondaryElement ? '·' + ELEMENT_META[buildingDetail.secondaryElement].label : ''}行${buildingDetail.footprint ? '奇观' : '建筑'}`}
          purpose="choice"
          onClose={closeSheet}
          actions={
            <Action
              tone="battle"
              size="compact"
              verb={canChooseBuilding(buildingDetail.id) ? '选此建筑' : '需先得图纸'}
              state={!canChooseBuilding(buildingDetail.id) || (!!buildingDetail.blueprint && !caveWondersUnlocked(state)) ? 'disabled' : 'idle'}
              dataAttrs={{ 'data-guide': `cave-building-${buildingDetail.id}` }}
              onIntent={() => chooseBuilding(buildingDetail.id)}
            />
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <SheetItem glyph={buildingGlyph(buildingDetail)}>
              <CaveCue text={BUILDING_CUES[buildingDetail.id] ?? buildingDetail.shortRole} tone="benefit" />
              {buildingDetail.footprint && <p>图纸见于{WONDER_SOURCES[buildingDetail.id as keyof typeof WONDER_SOURCES]}。</p>}
            </SheetItem>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} className="wd-num">
              <span className="wd-life-tag" data-tone="jade">聚灵 +{rate(buildingDetail.baseQiPerSec)}/秒</span>
              {!!buildingDetail.baseSpiritPerSec && <span className="wd-life-tag" data-tone="jade">神识 +{rate(buildingDetail.baseSpiritPerSec)}/秒</span>}
              {!!buildingDetail.baseStonesPerSec && <span className="wd-life-tag" data-tone="jade">灵石 +{rate(buildingDetail.baseStonesPerSec)}/秒</span>}
              {Object.entries(buildingDetail.attributes ?? {}).map(([attr, pts]) => (
                <span key={attr} className="wd-life-tag">{ATTRIBUTE_LABELS[attr as AttributeId]} +{pts}</span>
              ))}
              {(state.bazaar.blueprints[buildingDetail.id] ?? 0) > 0 && (
                <span className="wd-life-tag" data-tone="gold">
                  图纸 {state.bazaar.blueprints[buildingDetail.id]} 份 · 产出 ×{rate(buildingBlueprintMultiplier(state.bazaar.blueprints[buildingDetail.id]))}
                </span>
              )}
            </div>
            <CaveCue text={freeWonder && buildingDetail.footprint ? '真证免灵石' : `需 ${buildingPrice(buildingDetail.id)} 灵石`} tone="risk" />
            {buildingDetail.blueprint && !caveWondersUnlocked(state) && <DaoGate id="cave_world" tier={1} />}
          </div>
        </SilkScroll>
      )}

      {sheet === 'cave:seeds' && (
        <SilkScroll
          sheetId={sheet}
          title="灵田选种与草仓"
          eyebrow={`生长 ×${caveEff.herbGrowthMultiplier.toFixed(2)} · 异变 ×${caveEff.mutationMultiplier.toFixed(2)}`}
          purpose="choice"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <div>
              <SceneResources v16 section="cave" label="玉兰与星莲仓藏" />
            </div>
            <div className="wd-life-tile-grid">
              {HERBS.filter((herb) => canPlantHerb(herb, state)).map((herb) => (
                <ItemTile
                  key={herb.id}
                  name={herb.name}
                  glyph={herbGlyph(herb)}
                  rank={herb.rarity}
                  badge={state.herbs[herb.id] ?? 0}
                  marked={state.selectedSeedId === herb.id ? 'active' : undefined}
                  onClick={() => openSheet(`cave:seed:${herb.id}`)}
                />
              ))}
            </div>
            {totalHeldHerbs > 0 && (
              <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                {state.unlockedSystems.includes('alchemy')
                  ? '点任意已持有灵草，可即时汲灵/换石，或在控火丹房炼成价值 ×3 的上品丹。'
                  : '点任意已持有灵草，筑基期当下就能「汲灵化气」或「售草换石」（金丹开丹房后炼丹价值约 ×3）。'}
              </p>
            )}
          </div>
        </SilkScroll>
      )}

      {sheet && seedDetail && (() => {
        const qiPrev = previewHerbImmediateUse(state, seedDetail.id, 'qi', 1);
        const stonePrev = previewHerbImmediateUse(state, seedDetail.id, 'stones', 1);
        const held = state.herbs[seedDetail.id] ?? 0;
        return (
          <SilkScroll
            sheetId={sheet}
            title={seedDetail.name}
            eyebrow="灵田种子与即时转化"
            purpose="choice"
            onClose={closeSheet}
            actions={
              <>
                <Action tone="secondary" size="compact" verb="换一种" onIntent={() => openSheet('cave:seeds')} />
                <Action
                  tone="battle"
                  size="compact"
                  verb="选择种子"
                  state={!canPlantHerb(seedDetail, state) ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-guide': `cave-seed-${seedDetail.id}` }}
                  onIntent={() => chooseSeed(seedDetail.id)}
                />
              </>
            }
          >
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              <SheetItem glyph={herbGlyph(seedDetail)}><CaveCue text={herbStory(seedDetail)} tone="benefit" /></SheetItem>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} className="wd-num">
                <span className="wd-life-tag" data-tone="loss">每畦用 {sowingCost(seedDetail)}</span>
                <span className="wd-life-tag" data-tone="jade">已有灵草 {held} 株</span>
              </div>
              {held > 0 && (
                <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                  <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                    {qiPrev.alchemyUnlocked
                      ? '当下可即时转化；进控火丹房炼丹价值约 ×3。'
                      : `当下即可直接用掉；留至金丹开丹房入炉炼丹价值约 ×${qiPrev.alchemyValueMultiplier}。`}
                  </p>
                  <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                    <Action
                      tone="secondary"
                      size="compact"
                      verb={`汲灵 +${formatNumber(qiPrev.qiGain)} 灵气`}
                      state={!qiPrev.ok ? 'disabled' : 'idle'}
                      dataAttrs={{ 'data-cave-herb': 'qi' }}
                      onIntent={() => {
                        if (useGameStore.getState().convertHerb(seedDetail.id, 'qi', 1)) inkSynth.playChime(3);
                      }}
                    />
                    <Action
                      tone="secondary"
                      size="compact"
                      verb={`换石 +${formatNumber(stonePrev.stonesGain)} 灵石`}
                      state={!stonePrev.ok ? 'disabled' : 'idle'}
                      dataAttrs={{ 'data-cave-herb': 'stones' }}
                      onIntent={() => {
                        if (useGameStore.getState().convertHerb(seedDetail.id, 'stones', 1)) inkSynth.playChime(2);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          </SilkScroll>
        );
      })()}

      {sheet === 'cave:cell' && selectedCell && cellBuilding && (() => {
        const { row, col, farm, level = 1 } = selectedCell;
        const cellEval = cave.cells[row][col];
        const covered = footprintAt(cellBuilding.id, selectedCell);
        const leyline = covered.map(pos => leylineMap.get(cavePositionKey(pos))).find(Boolean);
        const cellFormations = [...new Set(covered.flatMap(pos => formationTileSet.get(cavePositionKey(pos)) ?? []))];
        const onPlot = (pos: GridPosition) => samePos(occupied.get(cavePositionKey(pos)), selectedCell);
        const cellRelations = cave.relations.filter(({ from, to }) => onPlot(from) || onPlot(to));
        const neighbor = (pos: GridPosition) => BUILDING_SHORT_NAMES[occupied.get(cavePositionKey(pos))?.buildingId ?? ''];
        const rings = farm?.keptSec === undefined ? null : herbRings(farm.keptSec);
        const copies = state.bazaar.blueprints[cellBuilding.id] ?? 0;
        const upgrade = cellUpgradePreview;
        const effect = cellEval.effectiveLevel > level ? ` · 传功至 ${cellEval.effectiveLevel} 级` : '';
        return (
          <SilkScroll
            sheetId={sheet}
            title={cellHerb ? `${cellBuilding.name} · ${cellHerb.name}` : cellBuilding.name}
            eyebrow={`${buildingTier(level)}品 ${level} 级${effect} · 第 ${row + 1} 行第 ${col + 1} 列`}
            purpose="choice"
            onClose={closeSheet}
            actions={
              <>
                <Action
                  tone="secondary"
                  size="compact"
                  icon={<Trash2 size={14} aria-hidden="true" />}
                  verb={rings ? '留珍不可拆' : `拆除·返${formatNumber(caveDemolitionRefund(selectedCell))}`}
                  state={rings ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-guide': 'cave-remove' }}
                  onIntent={() => openSheet('cave:reclaim')}
                />
                <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
              </>
            }
          >
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
              <SheetItem glyph={cellHerb ? herbGlyph(cellHerb) : buildingGlyph(cellBuilding)}>
                <CaveCue tone="benefit" text={cellHerb ? herbStory(cellHerb) : BUILDING_CUES[cellBuilding.id] ?? cellBuilding.shortRole} />
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }} className="wd-num">
                  {cellHerb && <span className="wd-life-tag" data-tone="jade">已长成 {Math.min(100, Math.floor((farm?.progressSec ?? 0) / cellHerb.growthSec * 100))}%</span>}
                  <span className="wd-life-tag" data-tone="jade">聚灵 +{rate(cellEval.qiPerSec)}/秒</span>
                  {cellEval.spiritPerSec > 0 && <span className="wd-life-tag">神识 +{rate(cellEval.spiritPerSec)}/秒</span>}
                  {cellEval.stonesPerSec > 0 && <span className="wd-life-tag">灵石 +{rate(cellEval.stonesPerSec)}/秒</span>}
                </div>
              </SheetItem>

              {selectedCell.buildingId === 'herb_plot' && !rings && (
                <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                  {cellHerb && (
                    <Action
                      tone="secondary"
                      size="compact"
                      verb="灌注灵气"
                      price={`耗 ${formatNumber(infusionCost(state.qi))} 灵气 · +35%`}
                      state={state.qi < infusionCost(state.qi) ? 'disabled' : 'idle'}
                      onIntent={() => state.infuseQiIntoFarm(row, col)}
                    />
                  )}
                  <Action tone="secondary" size="compact" verb="换种子" onIntent={() => openSheet('cave:seeds')} />
                  {cellHerb?.id !== seed.id && (
                    <Action
                      tone="battle"
                      size="compact"
                      verb={`${cellHerb ? '替换为' : '播种'}${seed.name}`}
                      price={sowingCost(seed)}
                      state={!canSow(selectedCell) ? 'disabled' : 'idle'}
                      onIntent={() => { sow(row, col); closeSheet(); }}
                    />
                  )}
                </div>
              )}

              <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                <Action
                  tone="secondary"
                  size="compact"
                  verb="免费换位"
                  dataAttrs={{ 'data-v8-cave': 'move' }}
                  onIntent={() => { leaveTools(); setMoving({ row, col }); closeSheet(); }}
                />
                {cellHerb && (
                  <Action
                    tone="secondary"
                    size="compact"
                    verb={rings ? '解除留养' : kept.length >= 2 ? '已留满两株' : '留养珍株'}
                    pressed={!!rings}
                    state={!rings && kept.length >= 2 ? 'disabled' : 'idle'}
                    dataAttrs={{ 'data-v8-cave': 'keep' }}
                    onIntent={() => rings ? openSheet('cave:release') : state.tendCave({ type: 'keep', row, col })}
                  />
                )}
              </div>

              {rings && (
                <div className="wd-life-row">
                  <CaveCue tone="benefit" text={`${rings.aroma} · ${rings.years} 年，每 ${GARDEN_YEAR_SEC / 60} 分钟长一岁。`} />
                  {yieldList ? (
                    <Action tone="rite" size="compact" verb="采珍留根" dataAttrs={{ 'data-v8-cave': 'pluck' }} onIntent={() => openSheet('cave:pluck')} />
                  ) : (
                    <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>不会自动采收。满百年且成熟后可采珍。</span>
                  )}
                </div>
              )}

              {upgrade && (
                <div className="wd-life-card" style={{ background: 'var(--wd-silk)' }}>
                  <strong className="wd-t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ArrowUpCircle size={16} aria-hidden="true" /><TermText text="建筑升阶" /> · {level}/{MAX_BUILDING_LEVEL} 级
                  </strong>
                  {upgrade.maxed ? (
                    <span className="wd-t2" style={{ color: 'var(--wd-jade)' }}>已达天品圆满</span>
                  ) : (
                    <>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} className="wd-num">
                        {upgrade.qiDelta > .005 && <span className="wd-life-tag" data-tone="jade">聚灵 +{rate(upgrade.qiDelta)}/秒</span>}
                        {upgrade.spiritDelta > .005 && <span className="wd-life-tag">神识 +{rate(upgrade.spiritDelta)}/秒</span>}
                        {upgrade.stonesDelta > .005 && <span className="wd-life-tag">灵石 +{rate(upgrade.stonesDelta)}/秒</span>}
                        {upgrade.attrDeltas.map(item => <span key={item.id} className="wd-life-tag">{item.label} +{rate(item.delta)}</span>)}
                      </div>
                      <Action
                        tone="battle"
                        size="compact"
                        verb={`升至 ${level + 1} 级`}
                        price={`${formatNumber(upgrade.cost.qi)} 灵气 · ${formatNumber(upgrade.cost.stones)} 灵石`}
                        state={!upgrade.canAfford ? 'disabled' : 'idle'}
                        onIntent={() => { if (state.upgradeCaveCell(row, col)) inkSynth.playChime(5); }}
                      />
                    </>
                  )}
                </div>
              )}

              <JadeControl kind="disclosure" label={`阵位生克 · 效率 ×${rate(cellEval.efficiencyMult)}`}>
                <ul style={{ margin: 0, paddingLeft: 18 }} className="wd-t2">
                  {copies > 1 && <li>图纸 {copies} 份 · 产出 ×{rate(buildingBlueprintMultiplier(copies))}</li>}
                  {leyline && (
                    <li>
                      {LEYLINE_META[leyline.kind].label} · 产出 ×{rate(1 + (LEYLINE_OUTPUT_MULTIPLIER - 1) * (rules.leylineAmplification ?? 1))} · {ATTRIBUTE_LABELS[CAVE_LEYLINES[leyline.kind].attribute]} {rate(cellEval.attributes[CAVE_LEYLINES[leyline.kind].attribute] ?? 0)}
                    </li>
                  )}
                  {!!cellFormations.length && <li><TermText text={cellFormations.map(id => CAVE_FORMATIONS[id].name).join(' · ')} /></li>}
                  {cellRelations.map(({ from, to, kind, delta }) => (
                    <li key={cavePositionKey(from) + kind + cavePositionKey(to)}>
                      {neighbor(from)} → {neighbor(to)} · {kind === 'generate' ? '相生' : kind === 'counter' ? '相克' : '共鸣'} {signedGain(delta * 100)}%
                    </li>
                  ))}
                  {!cellRelations.length && <li>周围暂无相生相克。</li>}
                </ul>
              </JadeControl>
            </div>
          </SilkScroll>
        );
      })()}

      {sheet === 'cave:layout' && (
        <SilkScroll
          sheetId={sheet}
          title="阵法参谋"
          eyebrow={`已成 ${cave.formations.length} 阵`}
          purpose="choice"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }} data-guide="cave-layout">
            {templates.map(({ id, name, plan }) => {
              const missing = new Map<string, number>();
              for (const { buildingId } of plan.missing) missing.set(buildingId, (missing.get(buildingId) ?? 0) + 1);
              const gainText = templateGainText(id, plan.gain);
              return (
                <section key={id} className="wd-life-card" style={{ background: 'var(--wd-silk)' }}>
                  <h3 className="wd-t3" style={{ margin: 0 }}>{name}</h3>
                  <CaveCue text={`现有建筑 · ${gainText}`} tone={gainText.includes('−') ? 'risk' : 'benefit'} />
                  {!!plan.gain.formations.length && <p className="wd-t2" style={{ margin: 0 }}>{plan.gain.formations.map(fid => CAVE_FORMATIONS[fid].name).join(' · ')}</p>}
                  {!!missing.size && (
                    <CaveCue tone="risk" text={`缺 ${Array.from(missing, ([key, n]) => BUILDING_SHORT_NAMES[key] + (n > 1 ? '×' + n : '')).join('、')}${plan.missing.some(m => !m.canAdd) ? ' · 请先腾位' : ''}`} />
                  )}
                  {plan.cost > 0 && (
                    <p className="wd-t2 wd-num" style={{ margin: 0 }}>
                      补建需 {formatNumber(plan.cost)} 灵石 · 补建后 {templateGainText(id, plan.builtGain)}
                    </p>
                  )}
                  <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                    <Action tone="secondary" size="compact" verb="预览" onIntent={() => { leaveTools(); setTemplatePreview(id); closeSheet(); }} />
                    <Action tone="secondary" size="compact" verb="只排已有" state={!plan.changed ? 'disabled' : 'idle'} onIntent={() => { if (state.arrangeCaveTemplate(id)) { leaveTools(); closeSheet(); } }} />
                    {plan.cost > 0 && (
                      <Action tone="battle" size="compact" verb="补建并排布" price={`${formatNumber(plan.cost)} 灵石`} state={state.spiritStones < plan.cost ? 'disabled' : 'idle'} onIntent={() => { if (state.arrangeCaveTemplate(id, true)) { leaveTools(); closeSheet(); } }} />
                    )}
                  </div>
                </section>
              );
            })}

            <JadeControl kind="disclosure" label={`阵谱图录 · ${guides.length} 式`}>
              <div className="wd-life-list">
                {guides.map((spec) => {
                  const activeNow = activeFormationSet.has(spec.id);
                  return (
                    <div key={spec.id} className="wd-life-row">
                      <div>
                        <strong className="wd-t2"><TermText text={CAVE_FORMATIONS[spec.id].name} /></strong>{' '}
                        <span className="wd-life-tag" data-tone={activeNow ? 'jade' : undefined}>{activeNow ? '已成阵' : '未成阵'}</span>
                        <p className="wd-t1" style={{ margin: '4px 0 0', color: 'var(--wd-quiet)' }}>{spec.condition}</p>
                        <p className="wd-t1" style={{ margin: '2px 0 0', color: 'var(--wd-jade)' }}>{spec.effect}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </JadeControl>

            <JadeControl kind="disclosure" label="生克与产出">
              <div style={{ display: 'grid', gap: 4 }} className="wd-t2 wd-num">
                <p style={{ margin: 0 }}>{order.map(e => ELEMENT_META[e].label).join(' → ')}{rules.reversed ? ' · 本世逆行' : ''}</p>
                <p style={{ margin: 0 }}>
                  相生 +{rate((elementGenerationBonus(rules.boosted) + (rules.leylineAdjacency ?? 0)) * 100)}% · {rules.counterResonance ? `共鸣 +${rate(rules.counterResonance * 100)}%` : '相克 −35%'}
                </p>
                <p style={{ margin: 0 }}>聚灵 {rate(cave.totalQiPerSec)}/秒 · 吐纳 {formatNumber(caveInfusionRate(cave.totalQiPerSec))}/秒 · 神识 +{rate(cave.totalSpiritPerSec)}/秒</p>
              </div>
            </JadeControl>
          </div>
        </SilkScroll>
      )}

      {sheet === 'cave:blueprint' && (
        <SilkScroll
          sheetId={sheet}
          title="阵图铭心"
          purpose="choice"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }} className="wd-t2">
            <p style={{ margin: 0 }}>只补空位，原有建筑和灵草不动。阵图可带入来世。</p>
            {state.caveBlueprint && (
              <CaveCue text={`已记 ${state.caveBlueprint.flat().filter(Boolean).length} 座建筑`} tone="benefit" />
            )}
            {restoration ? (
              <>
                {state.caveBlueprint && (
                  <CaveCue tone="risk" text={`待建 ${restoration.missing} 格 · 共 ${formatNumber(restoration.totalCost)} 灵石${restoration.conflicts > 0 ? ` · ${restoration.conflicts} 格已占` : ''}`} />
                )}
                <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                  <Action
                    tone="battle"
                    size="compact"
                    verb={state.caveBlueprint ? '更新阵图' : '保存当前阵图'}
                    state={!captureCaveBlueprint(state) ? 'disabled' : 'idle'}
                    onIntent={state.saveCaveBlueprint}
                  />
                  <DutyButton duty={{ kind: 'cave' }} secondary />
                </div>
              </>
            ) : (
              <p style={{ margin: 0, color: 'var(--wd-quiet)' }}>点亮道果「阵图铭心」或仙才「不灭阵图」后可保存。炼虚且阵道三阶也能用。</p>
            )}
            {!visible.expansion && caveExpansionUnlocked(state) && (
              <Action tone="secondary" size="compact" verb="六方拓府 · 查看所需" onIntent={() => openSheet('cave:expansion')} />
            )}
          </div>
        </SilkScroll>
      )}

      {sheet?.startsWith('cave:pocket') && (
        <PocketCosmosSheet
          cave={cave}
          onChooseCore={(id) => {
            leaveTools(); setPocketPlacement(id); closeSheet();
          }}
        />
      )}
    </section>
  );
}
