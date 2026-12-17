import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ChevronUp, Flame, Maximize2, Minimize2, Pause, RotateCcw, Settings2, X } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { useInkScene } from '../../audio/useInkScene';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { CURIO_MAP } from '../../data/curios';
import { RTS_DRILLS, type RtsDrillId } from '../../data/sectRtsDrills';
import { RIVALS, RIVAL_BY_ID } from '../../data/sectRivals';
import { VEIN_MAP } from '../../data/sect';
import { setBattleActive } from '../../engine/combat/battleActivity';
import type { SectRtsLaunchConfig, SectRtsRewards } from '../../engine/sectRtsBridge';
import {
  clampCamera,
  edgePanDelta,
  fitCamera,
  offscreenAlerts,
  zoomCameraAt,
  type RtsCameraState,
} from '../../engine/sectRtsCamera';
import { formatNumber } from '../../utils/format';
import {
  RTS_AI_LABELS,
  RTS_COMMANDERS,
  RTS_DOCTRINES,
  RTS_FAITH_CAP,
  RTS_FORGE,
  RTS_HOLY_BUILDINGS,
  RTS_MAP_IDS,
  RTS_NODE_LABELS,
  RTS_REFORGE_KINDS,
  RTS_ROOTS,
  RTS_SECT_SEALS,
  RTS_SKILLS,
  RTS_TRAIT_IDS,
  RTS_TRAITS,
  rtsDaoPressure,
  rtsMap,
  rtsMapName,
  rtsRootName,
  rtsTraitName,
  type RtsAi,
  type RtsMapId,
  type RtsNodeKind,
  type RtsRatio,
  type RtsRoot,
  type RtsSide,
  type RtsTrait,
} from '../../data/sectRts';
import {
  armyPosition,
  ascendHolyBuilding,
  canBuild,
  castCommanderSkill,
  castSectSeal,
  conversionCost,
  createSectRts,
  dispatchTroops,
  forgeCount,
  holyBuildingFor,
  holyCost,
  moraleTier,
  nodeCapacity,
  reforgeNode,
  sectRtsOutcome,
  sectSealReady,
  setRally,
  sideTotals,
  skillCooldown,
  skillReady,
  skillTarget,
  upgradeCost,
  upgradeNode,
  useSovereignCommand,
  validSkillTarget,
  type RtsBattle,
  type RtsNode,
  type RtsSandboxOptions,
} from '../../engine/sectRtsEngine';
import {
  RTS_COLORS,
  SKILL_COLORS,
  boardPoint,
  boardToWorld,
  displayedTroops,
  drawSectRts,
  drawSectRtsTerrain,
  hitNode,
  magneticDispatchTarget,
  magneticSkillTarget,
  mapViewport,
  nodeVisualScale,
  stageToViewport,
  sweptNode,
  tacticalFocusCamera,
  validSectSealTarget,
  viewportToStage,
  viewportDelta,
  worldScale,
  type AimSlot,
  type BattleMotion,
  type BoardSize,
  type DragLine,
  type Point,
  type SkillDrag,
} from './sectRtsCanvas';
import {
  DAO_TIER_NUMERAL,
  DAO_TIER_TITLES,
  DEPUTY_AURA_TEXT,
  DOCTRINE_DETAIL,
  DRILL_PRESENTATION,
  buildBattleReview,
  daoTierBadge,
  describeMapMutators,
  describeRelicEffect,
  describeSupplyEffect,
  rivalOpeningQuote,
  rivalShortName,
  sideUnlockedAuthorities,
  SectRtsFrames,
} from './sectRtsPresentation';
import { getPowerMode, mountPower, paintDpr, subscribePower } from '../../utils/powerProfile';
import { SectRtsStageClock, type SectRtsSpeed } from './sectRtsStageClock';
import { clearOrderPoint, FORMATIONS, orderPreview } from './sectRtsOrders';
import './sectRtsSandbox.css';
import './sectRtsStage.css';
import SectRtsTutorial from './SectRtsTutorial';

// Both entries live behind the same scene boundary, so sharing the
// simulation and painter adds no new eager preload files.
export { SectRtsTutorial };

const RATIOS = [1, 0.75, 0.5, 0.25] as const;
const SLOTS = ['minor', 'major'] as const;
const OWNER_NAMES = { player: '我方', enemy: '赤霄', rival: '幽冥', neutral: '中立' };
const ownerName = (battle: RtsBattle, owner: keyof typeof OWNER_NAMES) =>
  owner === 'player' || owner === 'neutral' ? OWNER_NAMES[owner] : battle.sides[owner].sectName ?? OWNER_NAMES[owner];
const REFORGE_LABELS = { camp: '转营', tower: '转塔', forge: '转炉' };
const NODE_RULES: Record<RtsNodeKind, string> = {
  camp: '持续产兵，可升阶提速与扩容',
  tower: '不产兵，自动剑气狙杀路过敌军',
  forge: `一至三座剑炉使全军破城累计 +${RTS_FORGE.attack.slice(1).map((bonus) => Math.round(bonus * 100)).join('/')}%`,
  shrine: '加速凝聚香火，更快施展主帅双技',
  pass: '可借道敌关。守军足六兵时会拖慢过路敌军，每排截杀一兵',
  portal: '占领后可跨图奇袭敌后，无视沿途剑塔',
};
const timeLabel = (remaining: number) => `${Math.floor(Math.max(0, remaining) / 60)}:${String(Math.max(0, remaining) % 60).padStart(2, '0')}`;
const locationStyle = (point: Point) => ({ left: point.x, top: point.y });
const OCTAGON_POINTS = '15,2 33,2 46,15 46,33 33,46 15,46 2,33 2,15';
const OCTAGON_PERIMETER = 152;

interface Press extends DragLine {
  pointer: number;
  from: string;
  start: Point;
  moved: boolean;
  lastCueTarget: string | null;
}

interface SkillPress extends SkillDrag {
  pointer: number;
  start: Point;
  ready: boolean;
  targeted: boolean;
  moved: boolean;
}

interface PanGesture {
  pointer: number;
  start: Point;
  last: Point;
  lastAt: number;
  moved: boolean;
  vx: number;
  vy: number;
}

interface PinchGesture {
  dist: number;
  mid: Point;
  camera: RtsCameraState;
}

interface CameraAnim {
  from: RtsCameraState;
  to: RtsCameraState;
  start: number;
  duration: number;
}

interface BarkState {
  sect: string;
  commander: string;
  color: string;
  text: string;
}

function FactionSeal({
  battle,
  side,
  compact,
  ffa,
  onInspect,
}: {
  battle: RtsBattle;
  side: RtsSide;
  compact: boolean;
  ffa: boolean;
  onInspect: () => void;
}) {
  const info = battle.sides[side];
  const { root, morale } = info;
  const tier = moraleTier(morale);
  const forges = forgeCount(battle, side);
  const forgeText = Number.isInteger(forges) ? String(forges) : forges.toFixed(1);
  const shortSect = side === 'player' ? '' : rivalShortName(info.sectId, info.sectName ?? OWNER_NAMES[side]);
  const tierText = compact ? `宗${info.daoTier}` : daoTierBadge(info.daoTier);
  const showForges = battle.features.allowReforge && (!compact || (!ffa && forges > 0));

  return (
    <button
      type="button"
      className="rts-lamps rts-seal-btn"
      data-side={side}
      data-compact={compact}
      onClick={onInspect}
      title="轻点查看敌我军情底牌"
      aria-label={`${ownerName(battle, side)}，${rtsRootName(root)}，宗道${info.daoTier}阶，战意 ${tier}/5${battle.features.allowReforge ? `，炼剑炉 ${forgeText} 座` : ''}，点选查看军情`}
    >
      <span className="rts-root-glyph" aria-hidden="true">{rtsRootName(root)[0]}</span>
      <span className="rts-faction-meta">
        <span className="rts-faction-tag">
          {shortSect && <b className="rts-sect-short">{shortSect}</b>}
          <em className="rts-dao-pill">{tierText}</em>
        </span>
        {compact ? (
          <span className="rts-morale-badge" aria-hidden="true">
            <b>✦{tier}</b>
            <i style={{ '--charge': `${morale % 100}%` } as CSSProperties} />
          </span>
        ) : (
          <span className="rts-hearts" aria-hidden="true">
            {Array.from({ length: 5 }, (_, index) => (
              <i
                key={index}
                className="rts-heart"
                data-lit={index < tier}
                style={{ '--charge': `${Math.max(0, Math.min(100, morale - index * 100))}%` } as CSSProperties}
              />
            ))}
          </span>
        )}
      </span>
      {showForges && (
        <span className="rts-forges" data-lit={forges > 0}>
          <Flame size={11} />
          {forgeText}
        </span>
      )}
    </button>
  );
}

function IntelOverlay({
  battle,
  focusSide,
  onClose,
}: {
  battle: RtsBattle;
  focusSide: RtsSide;
  onClose: () => void;
}) {
  const mutators = describeMapMutators(battle.mapId);
  const pressure = rtsDaoPressure(battle.sides.player.daoTier, battle.sides.enemy.daoTier);

  return (
    <div
      className="rts-intel-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="战场军情底牌"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="rts-intel-card" data-local-scroll>
        <header className="rts-intel-head">
          <div>
            <h2>军情底牌 · {rtsMapName(battle.mapId)}</h2>
            <p className="rts-intel-sub">
              {pressure.daoGap > 0
                ? `${pressure.daoGap === 1 ? '逆境夺脉' : '逆天越阶'}（敌高 ${pressure.daoGap} 阶 · 敌初始香火 +${pressure.faith} / 战意 +${pressure.morale} / 攻防 +${Math.round((pressure.power - 1) * 100)}%）`
                : pressure.daoGap < 0
                  ? `道境占优（我高 ${-pressure.daoGap} 阶）`
                  : '同境对决 · 拼操作与流派克制'}
            </p>
          </div>
          <button type="button" className="rts-intel-close" autoFocus onClick={onClose} aria-label="合上军情继续作战">
            <X size={16} />
          </button>
        </header>

        <div className="rts-intel-sides">
          {battle.activeSides.map((side) => {
            const info = battle.sides[side];
            const auths = sideUnlockedAuthorities(info.daoTier);
            const seal = RTS_SECT_SEALS[info.doctrine];
            const doctrineInfo = DOCTRINE_DETAIL[info.doctrine];
            const activeDoc = info.modifiers.authorities.allowDoctrine;
            return (
              <article key={side} className="rts-intel-side" data-side={side} data-focus={focusSide === side}>
                <div className="rts-intel-side-top">
                  <strong>{info.sectName ?? ownerName(battle, side)}</strong>
                  <span className="rts-intel-tier">
                    宗道{DAO_TIER_NUMERAL[info.daoTier] ?? info.daoTier}阶 · {DAO_TIER_TITLES[info.daoTier]?.split(' · ')[0] ?? ''}
                  </span>
                </div>
                <p className="rts-intel-line">
                  主帅：{info.commanderName ?? '宗门长老'} · {rtsRootName(info.root)}
                  {info.trait ? `（${rtsTraitName(info.trait)}）` : ''}
                </p>
                {info.deputy && (
                  <p className="rts-intel-line rts-intel-deputy">
                    英灵副帅：{info.deputy.name}（{rtsRootName(info.deputy.root)} ·{' '}
                    {info.deputy.resonant ? '同系道统共鸣：主帅被动 +35% · 宗气 +25%' : DEPUTY_AURA_TEXT[info.deputy.root]}）
                  </p>
                )}
                <p className="rts-intel-line">
                  流派定式：{RTS_DOCTRINES[info.doctrine].name}
                  {!activeDoc ? '（宗三解锁）' : info.doctrineFull ? '（全效）' : '（本系半效）'}
                  {' · '}{doctrineInfo.counter}
                </p>
                {activeDoc && <p className="rts-intel-muted">{doctrineInfo.summary}</p>}
                {info.modifiers.authorities.allowSectSeal && (
                  <p className="rts-intel-line">宗印 · 【{seal.name}】：{doctrineInfo.sealTip}</p>
                )}
                {side === 'player' && (info.relicEffect || info.supplyEffect) && (
                  <p className="rts-intel-muted">
                    {info.relicEffect && `赐宝：${describeRelicEffect(info.relicEffect)}`}
                    {info.relicEffect && info.supplyEffect && ' ｜ '}
                    {info.supplyEffect && `战备：${describeSupplyEffect(info.supplyEffect)}`}
                  </p>
                )}
                <div className="rts-intel-auths">
                  {auths.length > 0 ? auths.map((a) => (
                    <span key={a.key} className="rts-intel-pill">{a.label}</span>
                  )) : <span className="rts-intel-pill">基础夺脉 · 合围 · 双技</span>}
                </div>
              </article>
            );
          })}
        </div>

        <div className="rts-intel-foot">
          {mutators.length > 0 && (
            <div className="rts-intel-mutators">
              {mutators.map((m) => (
                <span key={m.id} className="rts-intel-mutator" data-tone={m.tone}>
                  <b>{m.label}</b> · {m.detail}
                </span>
              ))}
            </div>
          )}
          <p className="rts-intel-rule">
            战意与悲愿：高战意提升攻防移速（最高 +30% 攻 / +40% 速）；低战意损兵触发最高 2.6×「悲愿」香火回能，可借双技连招反扑。
          </p>
        </div>
      </section>
    </div>
  );
}

function canPlayBattleSound(muted: boolean) {
  return !muted && useGameStore.getState().soundEnabled && !document.hidden && navigator.userActivation?.hasBeenActive !== false;
}

function playNewCues(battle: RtsBattle, played: WeakSet<object>, muted: boolean) {
  const audible = canPlayBattleSound(muted);
  for (const effect of battle.effects) {
    if (played.has(effect)) continue;
    played.add(effect);
    if (!audible) continue;
    if (effect.type === 'dispatch' && effect.side === 'player') {
      inkSynth.playInk('出山', .13, [['brush', 1900, 510, .085, .025], ['sine', 880, 875, .19, .03]]);
    } else if (effect.type === 'shot') {
      inkSynth.playInk('交锋', .18, [['brush', 2600, 950, .07, .02], ['triangle', 210, 86, .1, .016]]);
    }
    else if (effect.type === 'skill') inkSynth.playChime(effect.side === 'player' ? 4 : 2);
    else if (effect.type === 'rush') inkSynth.playEventCard();
    else if (effect.type === 'inscription') {
      if (effect.text === '夺脉') inkSynth.playChime(3);
      else if (effect.text === '合围破防') inkSynth.playClash();
      else if (effect.text === '一息护脉') inkSynth.playParry();
      else if (effect.text === '破阵降阶') inkSynth.playPoiseBreak();
    }
  }
}

export function radialPositions(board: BoardSize, node: RtsNode, nodes: RtsNode[], count: number) {
  const center = boardPoint(board, node);
  const vScale = nodeVisualScale(board);
  const compact = board.width <= 520;
  const buttonRadius = compact ? 22 : 23;
  const radius = compact ? 61 : Math.max(62, 66 * vScale);
  const gap = count >= 4 ? (compact ? 0.78 : 0.84) : (compact ? 0.86 : 0.94);
  const railWidth = compact ? 44 : Math.min(55, Math.max(44, board.width * 0.05)) + 2;
  const railRight = board.portrait ? 6 : 5 + railWidth + (compact ? 6 : 8);
  const railHalfH = 116 + buttonRadius;
  const obstacles = nodes.map((other) => ({
    ...boardPoint(board, other),
    halfName: other.name.length * 5.2 * vScale + 5,
  }));
  let best: Point[] = [];
  let bestScore = -Infinity;
  for (const reach of [radius, radius + 8, radius + 16, radius + 24, radius + 34]) {
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32 - 0.25) * Math.PI * 2;
      const points = Array.from({ length: count }, (_, index) => {
        const theta = angle + (index - (count - 1) / 2) * gap;
        return { x: center.x + reach * Math.cos(theta), y: center.y + reach * Math.sin(theta) };
      });
      let hudClearance = Infinity;
      let nodeClearance = Infinity;
      let nameClearance = Infinity;
      for (const { x, y } of points) {
        const inLeftRailBand = Math.abs(y - board.height / 2) < railHalfH;
        const leftLimit = (inLeftRailBand ? railRight : 6) + buttonRadius;
        const rightLimit = board.width - 6 - buttonRadius;
        const topLimit = (board.width < 850 ? 108 : 62) + buttonRadius;
        const bottomLimit = board.height - (board.portrait ? 140 : 80) - buttonRadius;
        hudClearance = Math.min(hudClearance, x - leftLimit, rightLimit - x, y - topLimit, bottomLimit - y);
        for (const other of obstacles) {
          const dx = Math.abs(x - other.x);
          const dy = y - other.y;
          const fromNameX = dx - other.halfName;
          const fromNameY = Math.max(Math.min(18, 18 * vScale) - dy, dy - Math.max(50, 50 * vScale));
          nameClearance = Math.min(
            nameClearance,
            Math.hypot(Math.max(0, fromNameX), Math.max(0, fromNameY)) + Math.min(0, Math.max(fromNameX, fromNameY)),
          );
          nodeClearance = Math.min(nodeClearance, Math.hypot(dx, dy) - 26 * vScale - buttonRadius);
        }
      }
      const hudPenalty = hudClearance < 0 ? -2_000 + hudClearance * 20 : 0;
      const namePenalty = nameClearance < buttonRadius + 2 ? -1_000 : 0;
      const rightBias = center.x < board.width * 0.28 ? Math.cos(angle) * 6 : 0;
      const score = Math.min(hudClearance, nodeClearance, nameClearance - buttonRadius) +
        hudPenalty + namePenalty + rightBias - (reach - radius) * 0.35;
      if (score > bestScore) {
        best = points;
        bestScore = score;
      }
    }
  }
  return best;
}

// A rapid drag followed by a touch sometimes has no synthesized click.
// Commit once on a captured release inside the seal; preserve keyboard clicks.
function tempoPress(toggle: () => void) {
  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.isPrimary && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp(event: PointerEvent<HTMLButtonElement>) {
      const button = event.currentTarget;
      if (event.isPrimary && event.button === 0 && button.hasPointerCapture(event.pointerId) &&
        button.contains(document.elementFromPoint(event.clientX, event.clientY))) toggle();
    },
    onClick(event: { detail: number }) { if (event.detail === 0) toggle(); },
  };
}

interface FormalBattle {
  showTactics?: boolean;
  launch: SectRtsLaunchConfig;
  onExit: () => void;
  onRetry: () => void;
  onStartDrill?: (drillId: RtsDrillId) => void;
}

export default function SectRtsStage({ formal }: { formal?: FormalBattle }) {
  const launch = formal?.launch;
  const vein = launch && VEIN_MAP[launch.veinId];
  const battleName = launch ? rtsMapName(launch.mapId) : undefined;
  const battleRef = useRef<RtsBattle>(null);
  const battle = battleRef.current ??= launch
    ? createSectRts(launch.mapId, launch.root, launch.ai, launch.attackBonus, launch.trait, launch)
    : createSectRts('jade_spring', 'fire');
  const templates = useGameStore((state) => state.sectRts.clearedRivalSects);
  const sandbox = useRef<RtsSandboxOptions | undefined>(undefined);
  const controls = useRef({
    ratio: 0.5 as RtsRatio,
    speed: 1 as SectRtsSpeed,
    paused: false,
    rehearsing: false,
    preview: null as DragLine | null,
    destination: null as { pointer: number; from: string; to: string } | null,
    muted: false,
    awaitingStart: true,
    rallyFrom: null as string | null,
    ratioPointer: null as number | null,
    selected: null as string | null,
    armed: null as AimSlot | null,
    press: null as Press | null,
    inspect: null as string | null,
    skillPress: null as SkillPress | null,
    pan: null as PanGesture | null,
    pinch: null as PinchGesture | null,
    inertia: { vx: 0, vy: 0 },
    cameraAnim: null as CameraAnim | null,
    lastBlankTap: { at: 0, x: 0, y: 0 },
    pointers: new Map<number, Point>(),
  }).current;
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const [settings, setSettings] = useState(false);
  const [intelSide, setIntelSide] = useState<RtsSide | null>(null);
  const intelWasPaused = useRef(false);
  const intelOrigin = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (intelSide === null && intelOrigin.current) {
      intelOrigin.current.focus({ preventScroll: true });
      intelOrigin.current = null;
    }
  }, [intelSide]);
  const [settled, setSettled] = useState<SectRtsRewards | false | null>(null);
  const [tactics, setTactics] = useState(formal?.showTactics !== false);
  const [note, setNote] = useState<{ text: string } | null>(null);
  const clock = useRef(new SectRtsStageClock()).current;
  const frames = useRef<SectRtsFrames | null>(null);
  const tutorialButton = useRef<HTMLButtonElement>(null);
  const covered = () => document.hidden || controls.rehearsing;
  const tell = (text: string) => setNote({ text });
  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), 2350);
    return () => window.clearTimeout(timer);
  }, [note]);
  const [openingBarkVisible, setOpeningBarkVisible] = useState(true);
  const [sealBark, setSealBark] = useState<BarkState | null>(null);
  const enemySealCounts = useRef({ enemy: 0, rival: 0 });
  const mainSound = useGameStore((state) => state.soundEnabled);
  const played = useRef(new WeakSet<object>()).current;
  const [heldSkill, setHeldSkill] = useState<AimSlot | null>(null);
  const hold = useRef({ timer: 0, shown: false });
  const motion = useRef<BattleMotion>({
    now: 0,
    ripples: new Map(),
    nodes: new WeakMap(),
    impact: null,
    sealWave: null,
    sovereignWave: null,
    reduced: false,
  }).current;
  const settingsButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const resultTitle = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const landscape = useRef<HTMLCanvasElement>(null);
  const size = useRef<BoardSize>({ width: 0, height: 0, scale: 1, camera: fitCamera() });
  const nodes = Object.values(battle.nodes);
  const intelPaused = intelSide !== null;
  const locked = !!battle.result || intelPaused || controls.rehearsing;
  const result = battle.result;
  useInkScene(!result && !controls.rehearsing && !controls.awaitingStart && !controls.muted ? 'battle' : null);
  // The independent rehearsal entry bypasses GameApp, which normally owns this subscription.
  useLayoutEffect(() => { if (!launch) return mountPower(); }, [launch]);
  const outcome = sectRtsOutcome(battle);

  const defaultCameraFor = useEffectEvent((active: RtsBattle, board: BoardSize): RtsCameraState => {
    if (board.width > 0 && board.width <= 560 && !board.portrait && !active.drill) {
      return tacticalFocusCamera(active, board, 1.40);
    }
    return fitCamera();
  });

  const animateCameraTo = useEffectEvent((target: RtsCameraState, duration = 220) => {
    const board = size.current;
    if (board.width <= 0) return;
    const clamped = clampCamera(target, mapViewport(board));
    controls.inertia.vx = 0;
    controls.inertia.vy = 0;
    if (motion.reduced || duration <= 0) {
      board.camera = clamped;
      controls.cameraAnim = null;
      refresh();
      return;
    }
    controls.cameraAnim = {
      from: { ...(board.camera ?? fitCamera()) },
      to: clamped,
      start: performance.now(),
      duration,
    };
  });

  useEffect(() => {
    if (!launch) return;
    setBattleActive(launch, true);
    return () => setBattleActive(launch, false);
  }, [launch]);

  useEffect(() => {
    if (!sealBark) return;
    const timer = window.setTimeout(() => setSealBark(null), 2900);
    return () => window.clearTimeout(timer);
  }, [sealBark]);

  useEffect(() => {
    if (controls.awaitingStart || !openingBarkVisible) return;
    const timer = window.setTimeout(() => setOpeningBarkVisible(false), 3600);
    return () => window.clearTimeout(timer);
  }, [controls.awaitingStart, openingBarkVisible]);

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    return () => modal.close();
  }, []);

  useEffect(() => {
    if (!result) return;
    setIntelSide(null);
    resultTitle.current?.focus();
    if (!launch) return;
    const resolved = sectRtsOutcome(battle)!;
    void useGameStore.getState().finishSectRts(launch, resolved).then((applied) => {
      if (battleRef.current === battle) setSettled(applied);
    });
  }, [battle, launch, result]);

  // Non-passive wheel zoom listener so preventDefault works cleanly
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      if (battleRef.current?.result || intelSide !== null || covered()) return;
      event.preventDefault();
      const box = el.getBoundingClientRect();
      const board = size.current;
      const anchor = stageToViewport(board, { x: event.clientX - box.left, y: event.clientY - box.top });
      const current = board.camera ?? fitCamera();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      controls.cameraAnim = null;
      controls.inertia.vx = 0;
      controls.inertia.vy = 0;
      board.camera = zoomCameraAt(current, mapViewport(board), anchor, current.zoom * factor);
      refresh();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [controls, intelSide]);

  useEffect(() => {
    const board = stage.current!;
    const surface = canvas.current!;
    const ctx = surface.getContext('2d')!;
    const ground = landscape.current!;
    const groundCtx = ground.getContext('2d')!;
    const isCovered = () => document.hidden || controls.rehearsing;
    let initializedCamera = false;
    let lastTerrainKey = '';
    let lastOverlaySync = 0;

    const resize = () => {
      if (isCovered()) return;
      const { width, height } = board.getBoundingClientRect();
      const dpr = paintDpr();
      motion.reduced = getPowerMode() === 'still';
      motion.eco = getPowerMode() === 'eco';
      const scale = Math.min(1.32, Math.max(0.72, Math.min(width / 640, height / 530)));
      const nextBoard: BoardSize = { width, height, scale, camera: size.current.camera, portrait: width <= 520 && height >= Math.max(600, width * 1.5) };
      if (!initializedCamera && width > 0) {
        nextBoard.camera = defaultCameraFor(battleRef.current!, nextBoard);
        initializedCamera = true;
      } else if (width > 0) {
        nextBoard.camera = clampCamera(nextBoard.camera ?? fitCamera(), mapViewport(nextBoard));
      }
      size.current = nextBoard;
      const widthPx = Math.round(width * dpr);
      const heightPx = Math.round(height * dpr);
      // Assigning unchanged dimensions clears both layers on return from rehearsal.
      if (surface.width !== widthPx) ground.width = surface.width = widthPx;
      if (surface.height !== heightPx) ground.height = surface.height = heightPx;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      groundCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lastTerrainKey = '';
      refresh();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(board);
    const unsubscribe = subscribePower(resize);

    let previous = performance.now();
    let hudAt = previous;
    let previousBattle = battleRef.current!;
    const animate = (now: number, paint: boolean) => {
      const active = battleRef.current!;
      const dtReal = Math.max(0, Math.min((now - previous) / 1000, 0.08));
      if (active !== previousBattle) {
        previousBattle = active;
        size.current.camera = defaultCameraFor(active, size.current);
        controls.cameraAnim = null;
        controls.inertia.vx = 0;
        controls.inertia.vy = 0;
        lastTerrainKey = '';
      }

      // 1. Camera animation
      const camAnim = controls.cameraAnim;
      if (camAnim) {
        const t = Math.min(1, (now - camAnim.start) / camAnim.duration);
        const ease = 1 - (1 - t) ** 3;
        size.current.camera = clampCamera({
          cx: camAnim.from.cx + (camAnim.to.cx - camAnim.from.cx) * ease,
          cy: camAnim.from.cy + (camAnim.to.cy - camAnim.from.cy) * ease,
          zoom: camAnim.from.zoom + (camAnim.to.zoom - camAnim.from.zoom) * ease,
        }, mapViewport(size.current));
        if (t >= 1) controls.cameraAnim = null;
      } else if (!controls.pan && !controls.pinch && (Math.abs(controls.inertia.vx) > 0.25 || Math.abs(controls.inertia.vy) > 0.25)) {
        const cam = size.current.camera ?? fitCamera();
        const factor = worldScale(size.current);
        size.current.camera = clampCamera({
          ...cam,
          cx: cam.cx - (controls.inertia.vx * dtReal) / factor,
          cy: cam.cy - (controls.inertia.vy * dtReal) / factor,
        }, mapViewport(size.current));
        controls.inertia.vx *= 0.85;
        controls.inertia.vy *= 0.85;
      }

      // 2. Edge auto-pan while dragging troops near viewport borders
      const press = controls.press;
      if (press?.moved && size.current.width > 0) {
        const cam = size.current.camera ?? fitCamera();
        const delta = edgePanDelta(stageToViewport(size.current, press.point), cam, mapViewport(size.current), dtReal, 36);
        if (Math.abs(delta.x) > 1e-4 || Math.abs(delta.y) > 1e-4) {
          size.current.camera = clampCamera({ ...cam, cx: cam.cx + delta.x, cy: cam.cy + delta.y }, mapViewport(size.current));
          const target = magneticDispatchTarget(active, size.current, press)?.id ?? null;
          if (target !== press.target) {
            press.target = target;
            press.lockedAt = now;
          }
        }
      }

      // 3. Sync terrain canvas & overlays whenever camera/map changes
      const cam = size.current.camera ?? fitCamera();
      const terrainKey = `${active.mapId}|${size.current.width}|${size.current.height}|${cam.cx.toFixed(2)}|${cam.cy.toFixed(2)}|${cam.zoom.toFixed(3)}`;
      if (paint && terrainKey !== lastTerrainKey && size.current.width > 0) {
        drawSectRtsTerrain(groundCtx, size.current, active.mapId);
        lastTerrainKey = terrainKey;
        if (now - lastOverlaySync >= 32) {
          lastOverlaySync = now;
          refresh();
        }
      }

      // 4. Simulation step
      if (!controls.awaitingStart && !controls.paused && !active.result) {
        clock.advance(active, now);
        // Detect enemy/rival Sect Seal R cast for battle bark
        for (const side of ['enemy', 'rival'] as const) {
          const count = active.counts[side].sectSealCast;
          if (count > enemySealCounts.current[side]) {
            enemySealCounts.current[side] = count;
            const info = active.sides[side];
            const profile = info.sectId ? RIVAL_BY_ID[info.sectId] : null;
            setSealBark({
              sect: rivalShortName(info.sectId, info.sectName),
              commander: profile?.commander ?? info.commanderName ?? '敌宗主帅',
              color: profile?.color ?? RTS_COLORS[side],
              text: profile?.seal ?? RTS_SECT_SEALS[info.doctrine].name,
            });
          }
        }
        const capturedInspection = controls.inspect && active.nodes[controls.inspect].owner === 'player';
        if (active.result || capturedInspection || now - hudAt >= 100) {
          if (capturedInspection) controls.inspect = null;
          if (controls.selected && active.nodes[controls.selected].owner !== 'player') controls.selected = null;
          if (controls.rallyFrom && active.nodes[controls.rallyFrom].owner !== 'player') controls.rallyFrom = null;
          refresh();
          hudAt = now;
        }
      }
      playNewCues(active, played, controls.muted);
      previous = now;
      if (!paint || !size.current.width || !size.current.height) return;
      motion.now = now;
      const gesture = controls.skillPress;
      if (controls.preview?.target && active.nodes[controls.preview.target].owner === 'player') controls.preview = null;
      drawSectRts(
        ctx,
        size.current,
        active,
        controls.selected,
        controls.press?.moved ? controls.press :
          controls.selected && !controls.rallyFrom && !controls.armed ? controls.preview : null,
        controls.ratio,
        controls.armed,
        controls.rallyFrom,
        active.drill?.mapId === 'drill_flank' && controls.awaitingStart && !controls.press?.moved ? now : null,
        !active.result && gesture?.moved && gesture.targeted && gesture.ready ? gesture : null,
        motion,
      );
    };
    const loop = new SectRtsFrames(window, {
      covered: isCovered,
      wake: () => {
        previous = performance.now();
        clock.rebase(previous);
        resize();
      },
      frame: animate,
    });
    frames.current = loop;
    const syncVisibility = () => {
      if (document.hidden) {
        controls.pointers.clear();
        controls.press = controls.pan = controls.pinch = controls.destination = null;
        controls.ratioPointer = null;
        clearSkillPress();
      }
      loop.sync();
    };
    document.addEventListener('visibilitychange', syncVisibility);
    loop.sync();
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      observer.disconnect();
      unsubscribe();
      loop.stop();
      frames.current = null;
    };
  }, [clock, controls, motion, played]);

  useEffect(() => {
    const gesture = hold.current;
    return () => window.clearTimeout(gesture.timer);
  }, []);

  function changeTempo(paused: boolean, speed = controls.speed) {
    if (covered()) return;
    clock.advance(battle, performance.now(), paused || controls.awaitingStart ? 0 : speed);
    controls.speed = speed;
    controls.paused = paused;
    refresh();
  }

  function rehearse(open: boolean) {
    if (battle.result || intelPaused || open === controls.rehearsing) return;
    controls.rehearsing = open;
    controls.press = controls.pan = controls.pinch = controls.destination = null;
    controls.pointers.clear();
    controls.ratioPointer = null;
    clearSkillPress();
    setSettings(false);
    setNote(null);
    frames.current?.sync();
    refresh();
    if (!open) tutorialButton.current?.focus({ preventScroll: true });
  }

  function openIntel(side: RtsSide) {
    if (battle.result) return;
    if (intelSide === null) {
      intelOrigin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      intelWasPaused.current = controls.paused;
      changeTempo(true);
    }
    controls.press = null;
    controls.pan = null;
    controls.pinch = null;
    clearSkillPress();
    setSettings(false);
    setIntelSide(side);
    refresh();
  }

  function closeIntel() {
    if (intelSide === null) return;
    setIntelSide(null);
    changeTempo(intelWasPaused.current);
    refresh();
  }

  function closeSettings() {
    setSettings(false);
    settingsButton.current?.focus();
  }

  function restart(
    map = battle.mapId,
    root = battle.sides.player.root,
    ai = battle.ai,
    bonus = battle.bonus,
    trait = battle.sides.player.trait,
    options = sandbox.current,
  ) {
    sandbox.current = options;
    battleRef.current = createSectRts(map, root, ai, bonus, trait, launch, options);
    enemySealCounts.current = { enemy: 0, rival: 0 };
    setSettled(null);
    setNote(null);
    setIntelSide(null);
    setSealBark(null);
    setOpeningBarkVisible(true);
    controls.selected = controls.armed = controls.rallyFrom = controls.press = controls.inspect = null;
    controls.pan = controls.pinch = null;
    controls.pointers.clear();
    clearSkillPress();
    motion.ripples.clear();
    motion.impact = null;
    motion.sealWave = null;
    motion.sovereignWave = null;
    motion.formationWave = motion.avatarWave = null;
    controls.preview = controls.destination = null;
    controls.paused = false;
    controls.awaitingStart = true;
    clock.reset(performance.now());
    refresh();
  }

  function startBattle() {
    if (!controls.awaitingStart) return;
    if (launch && !useGameStore.getState().commitSectRts(launch)) {
      restart();
      return;
    }
    controls.awaitingStart = false;
    clock.reset(performance.now(), controls.paused ? 0 : controls.speed);
  }

  function sendTroops(from: string, to: string) {
    if (!dispatchTroops(battle, from, to, controls.ratio)) return false;
    motion.ripples.set(from, performance.now());
    controls.preview = null;
    setNote(null);
    setOpeningBarkVisible(false);
    startBattle();
    return true;
  }

  function pause() {
    if (battle.result || intelSide !== null) return;
    changeTempo(!controls.paused);
    controls.press = controls.destination = null;
    clearSkillPress();
    setOpeningBarkVisible(false);
    if (controls.paused) tell('山河暂歇，仍可照常下令。');
    else setNote(null);
  }

  function toggleCameraOverview() {
    const cam = size.current.camera ?? fitCamera();
    if (cam.zoom > 1.08) animateCameraTo(fitCamera(), 220);
    else animateCameraTo(tacticalFocusCamera(battle, size.current, 1.45), 220);
  }

  function chooseSkill(slot: AimSlot) {
    if (locked || covered()) return;
    const commander = battle.sides.player;
    if (slot !== 'seal' && !skillReady(battle, slot)) {
      const left = Math.ceil(commander.readyAt[slot] - battle.time);
      const missing = Math.ceil(RTS_SKILLS[slot].cost - commander.faith);
      const name = slot === 'major' ? '法相' : RTS_COMMANDERS[commander.root].minor;
      tell(left > 0 ? `${name}再等 ${left} 秒。` : `${name}还缺 ${missing} 香火。`);
      return;
    }
    setNote(null);
    controls.inspect = null;
    if (slot === 'seal') {
      if (!sectSealReady(battle)) {
        tell(`宗气还差 ${Math.ceil(100 - commander.sectQi)} 点，夺脉或接战都能蓄势。`);
        return;
      }
      if (controls.armed === 'seal') controls.armed = null;
      else {
        controls.selected = controls.rallyFrom = null;
        if (RTS_SECT_SEALS[battle.sides.player.doctrine].target === 'none') return applySkill('seal');
        controls.armed = 'seal';
      }
      refresh();
      return;
    }
    if (controls.armed === slot) controls.armed = null;
    else if (skillReady(battle, slot)) {
      controls.selected = controls.rallyFrom = null;
      if (skillTarget(battle, slot) === 'none') return applySkill(slot);
      controls.armed = slot;
    }
    refresh();
  }

  function applySkill(slot: AimSlot, target?: string | number, point?: Point) {
    if (locked) return;
    if (slot === 'seal') {
      const targetId = typeof target === 'string' ? target : undefined;
      if (castSectSeal(battle, targetId)) {
        controls.armed = null;
        const doctrine = battle.sides.player.doctrine;
        const hq = Object.values(battle.nodes).find((n) => n.owner === 'player' && n.hq) ?? Object.values(battle.nodes)[0];
        const origin = point ?? (targetId ? battle.nodes[targetId] : hq);
        const radius = doctrine === 'blitz' ? RTS_SECT_SEALS.blitz.radius
          : doctrine === 'arcane' ? RTS_SECT_SEALS.arcane.radius : 0;
        if (origin) {
          motion.sealWave = { point: origin, color: '#f6cd86', radius, at: performance.now() };
        }
        startBattle();
      }
      refresh();
      return;
    }
    if (castCommanderSkill(battle, slot, target)) {
      controls.armed = null;
      const position = point ?? (typeof target === 'string' ? battle.nodes[target] : undefined);
      const at = performance.now();
      if (position) motion.impact = { point: position, color: SKILL_COLORS[battle.sides.player.root], at };
      if (slot === 'major') {
        const { cx, cy } = size.current.camera ?? fitCamera();
        motion.avatarWave = { point: position ?? { x: cx, y: cy }, at };
        tell(`法相降临 · ${RTS_COMMANDERS[battle.sides.player.root].major}`);
        if (canPlayBattleSound(controls.muted)) inkSynth.playInk('法相', .65, [
          ['triangle', 116, 55, .38, .06], ['brush', 1080, 140, .33, .032],
          ['sine', 440, 440, .74, .025, .05], ['sine', 665, 659, .58, .024, .085],
        ]);
      } else {
        tell(RTS_COMMANDERS[battle.sides.player.root].minor);
      }
      startBattle();
    }
    refresh();
  }

  function triggerSovereign() {
    if (locked) return;
    if (useSovereignCommand(battle)) {
      const hq = Object.values(battle.nodes).find((n) => n.owner === 'player' && n.hq) ?? Object.values(battle.nodes)[0];
      if (hq) motion.sovereignWave = { point: hq, at: performance.now() };
      if (canPlayBattleSound(controls.muted)) inkSynth.playEventCard();
      startBattle();
      refresh();
    }
  }

  function skillPoint(event: PointerEvent<HTMLButtonElement>) {
    const box = stage.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function clearSkillPress() {
    window.clearTimeout(hold.current.timer);
    controls.skillPress = null;
    setHeldSkill(null);
  }

  function beginSkillPress(event: PointerEvent<HTMLButtonElement>, slot: AimSlot, ready: boolean) {
    if (event.button !== 0 || controls.skillPress || controls.press || locked || covered()) return;
    const point = skillPoint(event);
    const targeted = slot === 'seal'
      ? RTS_SECT_SEALS[battle.sides.player.doctrine].target !== 'none'
      : skillTarget(battle, slot) !== 'none';
    controls.skillPress = {
      pointer: event.pointerId,
      slot,
      ready,
      targeted,
      start: point,
      point,
      moved: false,
    };
    hold.current.shown = false;
    setHeldSkill(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.pointerType === 'touch') {
      hold.current.timer = window.setTimeout(() => {
        hold.current.shown = true;
        setHeldSkill(slot);
      }, 400);
    }
  }

  function advanceSkillPress(press: SkillPress, point: Point) {
    press.point = point;
    if (press.moved || Math.hypot(point.x - press.start.x, point.y - press.start.y) <= 8) return;
    press.moved = true;
    window.clearTimeout(hold.current.timer);
    setHeldSkill(null);
    if (press.ready && press.targeted) {
      controls.armed = controls.selected = controls.rallyFrom = controls.inspect = null;
    }
    refresh();
  }

  function finishSkillPress(event: PointerEvent<HTMLButtonElement>) {
    const press = controls.skillPress;
    if (press?.pointer !== event.pointerId) return;
    advanceSkillPress(press, skillPoint(event));
    controls.skillPress = null;
    window.clearTimeout(hold.current.timer);
    if (!press.moved) {
      setHeldSkill(null);
      if (!hold.current.shown) chooseSkill(press.slot);
      return;
    }
    if (!press.ready || locked) return;
    if (press.targeted) {
      const target = magneticSkillTarget(battle, size.current, press);
      if (target) applySkill(press.slot, target.id, target.position);
    } else {
      const dockTop = event.currentTarget.closest('.rts-dock')!.getBoundingClientRect().top;
      if (event.clientY < dockTop && press.start.y - press.point.y > 48) applySkill(press.slot);
    }
    refresh();
  }

  function cancelCommand() {
    if (intelSide !== null) {
      closeIntel();
      return;
    }
    if (settings) {
      closeSettings();
      return;
    }
    controls.armed = controls.selected = controls.rallyFrom = controls.press = controls.inspect = null;
    controls.preview = controls.destination = null;
    setNote(null);
    clearSkillPress();
    refresh();
  }

  function chooseFormation(ratio: RtsRatio) {
    if (locked || covered()) return;
    const formation = FORMATIONS[ratio];
    if (controls.ratio !== ratio) {
      controls.ratio = ratio;
      motion.formationWave = { at: performance.now(), color: formation.color };
      if (canPlayBattleSound(controls.muted)) inkSynth.playInk('换阵', .17, [
        ['triangle', 204, 100, .12, .031], ['sine', 587, 588, .16, .02, .05],
      ]);
    }
    tell(`${formation.name} · ${formation.tip}`);
    refresh();
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (covered() || battle.result || event.isComposing) return;
    if (event.key === 'Escape') return cancelCommand();
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat ||
      (event.target instanceof Element && event.target.closest('select, input, textarea, [contenteditable]'))) return;
    if (intelSide !== null || settings) return;
    if (event.code === 'Space') {
      // A control keeps its normal keyboard activation; only the map grabs Space.
      if (event.target instanceof Element && event.target.closest('button, [role="button"], a[href], summary')) return;
      event.preventDefault();
      animateCameraTo(fitCamera(), 220);
      return;
    }
    const ratio = RATIOS[4 - Number(event.key)];
    if (ratio) {
      chooseFormation(ratio);
    } else if (event.key.toLowerCase() === 'q') chooseSkill('minor');
    else if (event.key.toLowerCase() === 'e') chooseSkill('major');
    else if (event.key.toLowerCase() === 'r') chooseSkill('seal');
    playNewCues(battle, played, controls.muted);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  function chooseNode(node: RtsNode, keyboard = false) {
    if (locked || covered()) return;
    controls.inspect = null;
    if (controls.rallyFrom) {
      if (node.owner !== 'player') controls.inspect = node.id;
      else if (node.id === controls.rallyFrom || setRally(battle, controls.rallyFrom, node.id)) {
        controls.selected = controls.rallyFrom = null;
      }
      refresh();
      return;
    }
    if (controls.armed) {
      applySkill(controls.armed, node.id);
      return;
    }
    const from = controls.selected;
    if (from && from !== node.id && (keyboard || node.owner !== 'player')) {
      if (sendTroops(from, node.id)) {
        controls.selected = null;
        refresh();
        return;
      }
      tell('此刻走不通，换一条山路。');
      return;
    }
    controls.selected = node.owner === 'player' && from !== node.id ? node.id : null;
    controls.preview = controls.selected ? orderPreview(battle, size.current, node, performance.now()) : null;
    if (node.owner !== 'player') controls.inspect = node.id;
    if (controls.selected || controls.inspect) {
      const kind = node.holy ? RTS_HOLY_BUILDINGS[node.holy].name : node.name;
      tell(`${kind} · ${NODE_RULES[node.kind]}`);
    } else setNote(null);
    refresh();
  }

  function pointerPoint(event: PointerEvent<HTMLDivElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || locked || covered() || controls.skillPress || (event.target as Element).closest('.rts-radial, .rts-edge-alert')) return;
    const point = pointerPoint(event);
    setOpeningBarkVisible(false);
    controls.pointers.set(event.pointerId, point);
    event.currentTarget.setPointerCapture(event.pointerId);

    // Two-finger pinch zoom takes precedence cleanly
    if (controls.pointers.size === 2) {
      controls.destination = null;
      controls.press = null;
      controls.pan = null;
      controls.cameraAnim = null;
      controls.inertia.vx = 0;
      controls.inertia.vy = 0;
      const [a, b] = [...controls.pointers.values()];
      controls.pinch = {
        dist: Math.max(12, Math.hypot(b.x - a.x, b.y - a.y)),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        camera: { ...(size.current.camera ?? fitCamera()) },
      };
      return;
    }
    if (controls.pointers.size > 2 || controls.press) return;

    const node = hitNode(nodes, size.current, point);
    if (controls.rallyFrom) {
      if (node) chooseNode(node);
      else {
        controls.selected = controls.rallyFrom = controls.inspect = null;
        refresh();
      }
      return;
    }
    if (controls.armed) {
      if (controls.armed === 'seal') {
        if (node && validSectSealTarget(battle, node.id)) applySkill('seal', node.id);
        else if (!node) controls.armed = null;
      } else if (node && validSkillTarget(battle, controls.armed, node.id)) {
        applySkill(controls.armed, node.id);
      } else if (skillTarget(battle, controls.armed) === 'march') {
        const army = battle.armies.find((item) => {
          if (item.side !== 'player' || item.demon) return false;
          const pos = boardPoint(size.current, armyPosition(item));
          return Math.hypot(point.x - pos.x, point.y - pos.y) <= 24;
        });
        if (army) applySkill(controls.armed, army.id, armyPosition(army));
        else if (!node) controls.armed = null;
      } else if (!node) {
        controls.armed = null;
      }
      refresh();
      return;
    }
    if (node && node.owner !== 'player' && controls.selected) {
      const from = controls.selected;
      controls.destination = { pointer: event.pointerId, from, to: node.id };
      controls.preview = orderPreview(battle, size.current, battle.nodes[from], performance.now(), node);
      return;
    }
    if (node?.owner === 'player') {
      controls.cameraAnim = null;
      controls.inertia.vx = controls.inertia.vy = 0;
      controls.press = {
        pointer: event.pointerId,
        from: node.id,
        sources: new Set([node.id]),
        point,
        start: point,
        moved: false,
        target: null,
        lockedAt: 0,
        lastCueTarget: null,
      };
      return;
    }
    if (node) {
      chooseNode(node);
      return;
    }
    controls.preview = null;
    // Blank space: begin pan gesture (also handles double-tap toggle on pointerUp)
    controls.cameraAnim = null;
    controls.inertia.vx = 0;
    controls.inertia.vy = 0;
    controls.pan = {
      pointer: event.pointerId,
      start: point,
      last: point,
      lastAt: performance.now(),
      moved: false,
      vx: 0,
      vy: 0,
    };
  }

  function advancePress(press: Press, point: Point) {
    const now = performance.now();
    const previous = press.point;
    press.point = point;
    if (!press.moved) {
      if (Math.hypot(point.x - press.start.x, point.y - press.start.y) <= 7) return;
      press.moved = true;
      setNote(null);
      motion.ripples.set(press.from, now);
    }
    for (const node of nodes) {
      if (node.owner === 'player' && !press.sources.has(node.id) && sweptNode(size.current, node, previous, point)) {
        press.sources.add(node.id);
        motion.ripples.set(node.id, now);
      }
    }
    const target = magneticDispatchTarget(battle, size.current, press)?.id ?? null;
    if (target !== press.target) {
      press.target = target;
      press.lockedAt = now;
      if (target && target !== press.lastCueTarget) {
        press.lastCueTarget = target;
        if (canPlayBattleSound(controls.muted)) inkSynth.playClash();
      }
    }
    if (controls.selected || controls.inspect) {
      controls.selected = controls.inspect = null;
      refresh();
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const point = pointerPoint(event);
    if (controls.selected && !controls.press && event.pointerType === 'mouse' && !event.buttons) {
      const node = hitNode(nodes, size.current, point);
      if (node && node.owner !== 'player' && controls.preview?.target !== node.id) {
        controls.preview = orderPreview(battle, size.current, battle.nodes[controls.selected], performance.now(), node);
      }
    }
    if (controls.pointers.has(event.pointerId)) controls.pointers.set(event.pointerId, point);

    // Two-finger pinch zoom
    if (controls.pinch && controls.pointers.size >= 2) {
      const [a, b] = [...controls.pointers.values()];
      const dist = Math.max(12, Math.hypot(b.x - a.x, b.y - a.y));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const board = size.current;
      const viewport = mapViewport(board);
      const ratio = dist / controls.pinch.dist;
      let next = zoomCameraAt(controls.pinch.camera, viewport, stageToViewport(board, controls.pinch.mid), controls.pinch.camera.zoom * ratio);
      const factor = next.zoom * Math.min(viewport.width / 200, viewport.height / 126);
      const delta = viewportDelta(board, mid.x - controls.pinch.mid.x, mid.y - controls.pinch.mid.y);
      next = clampCamera({
        ...next,
        cx: next.cx - delta.x / factor,
        cy: next.cy - delta.y / factor,
      }, viewport);
      board.camera = next;
      return;
    }

    const press = controls.press;
    if (press?.pointer === event.pointerId && !locked) {
      advancePress(press, point);
      return;
    }

    const pan = controls.pan;
    if (pan?.pointer === event.pointerId && !locked) {
      const now = performance.now();
      const { x: dx, y: dy } = viewportDelta(size.current, point.x - pan.last.x, point.y - pan.last.y);
      if (!pan.moved && Math.hypot(point.x - pan.start.x, point.y - pan.start.y) > 6) {
        pan.moved = true;
        if (controls.selected || controls.inspect) {
          controls.selected = controls.inspect = null;
          refresh();
        }
      }
      if (pan.moved) {
        const dt = Math.max(0.008, (now - pan.lastAt) / 1000);
        const factor = worldScale(size.current);
        const cam = size.current.camera ?? fitCamera();
        size.current.camera = clampCamera({ ...cam, cx: cam.cx - dx / factor, cy: cam.cy - dy / factor }, mapViewport(size.current));
        pan.vx = pan.vx * 0.45 + (dx / dt) * 0.55;
        pan.vy = pan.vy * 0.45 + (dy / dt) * 0.55;
      }
      pan.last = point;
      pan.lastAt = now;
    }
  }

  function forgetPointer(event: PointerEvent<HTMLDivElement>) {
    controls.pointers.delete(event.pointerId);
    if (controls.press?.pointer === event.pointerId) controls.press = null;
    if (controls.pan?.pointer === event.pointerId) controls.pan = null;
    if (controls.destination?.pointer === event.pointerId) controls.destination = null;
    if (controls.pinch && controls.pointers.size < 2) controls.pinch = null;
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    controls.pointers.delete(event.pointerId);
    if (controls.pinch && controls.pointers.size < 2) {
      controls.pinch = null;
      refresh();
      return;
    }

    const destination = controls.destination;
    if (destination?.pointer === event.pointerId) {
      controls.destination = null;
      const node = hitNode(nodes, size.current, pointerPoint(event));
      if (node?.id === destination.to && destination.from === controls.selected && node.owner !== 'player') chooseNode(node);
      return;
    }
    const press = controls.press;
    if (press?.pointer === event.pointerId) {
      controls.press = null;
      if (locked) return;
      advancePress(press, pointerPoint(event));
      if (press.moved) {
        if (press.target) for (const from of press.sources) sendTroops(from, press.target);
        refresh();
      } else chooseNode(battle.nodes[press.from]);
      return;
    }

    const pan = controls.pan;
    if (pan?.pointer === event.pointerId) {
      controls.pan = null;
      if (locked) return;
      if (pan.moved) {
        const clampedSpeed = (v: number) => Math.max(-720, Math.min(720, v));
        controls.inertia.vx = clampedSpeed(pan.vx);
        controls.inertia.vy = clampedSpeed(pan.vy);
        refresh();
      } else {
        const point = pointerPoint(event);
        const now = performance.now();
        const last = controls.lastBlankTap;
        if (now - last.at <= 280 && Math.hypot(point.x - last.x, point.y - last.y) <= 28) {
          controls.lastBlankTap = { at: 0, x: 0, y: 0 };
          const cam = size.current.camera ?? fitCamera();
          if (cam.zoom > 1.08) animateCameraTo(fitCamera(), 220);
          else animateCameraTo(tacticalFocusCamera(battle, size.current, 1.45, boardToWorld(size.current, point)), 220);
        } else {
          controls.lastBlankTap = { at: now, x: point.x, y: point.y };
          controls.selected = controls.inspect = null;
          refresh();
        }
      }
    }
  }

  function slideRatio(event: PointerEvent<HTMLDivElement>, announce = false) {
    const { top, height, left, width } = event.currentTarget.getBoundingClientRect();
    const position = width > height ? (event.clientX - left) / width : (event.clientY - top) / height;
    const index = Math.min(3, Math.max(0, Math.floor(position * RATIOS.length)));
    if (announce || RATIOS[index] !== controls.ratio) chooseFormation(RATIOS[index]);
  }

  const playerFaith = battle.sides.player;
  const command = RTS_COMMANDERS[playerFaith.root];
  const standings = battle.activeSides.map((side) => ({ side, ...sideTotals(battle, side) }));
  const remaining = Math.ceil(battle.duration - battle.time);
  const ffa = battle.activeSides.length === 3;
  const compactHud = size.current.width > 0 && size.current.width <= 560;
  const selected = controls.selected ? battle.nodes[controls.selected] : undefined;
  const acting = !locked && !controls.rallyFrom && selected?.owner === 'player' ? selected : undefined;
  const actions: { label: string; name: string; cost: number | null; run: () => boolean | void }[] = [];
  if (acting) {
    const levelCost = upgradeCost(battle, acting);
    if (levelCost !== undefined) actions.push({ label: '升阶', name: '升阶', cost: levelCost, run: () => upgradeNode(battle, acting.id) });
    const holy = holyBuildingFor(acting);
    if (holy && !acting.holy && playerFaith.modifiers.authorities.allowHolyBuild) {
      actions.push({
        label: '升圣筑',
        name: RTS_HOLY_BUILDINGS[holy].name,
        cost: holyCost(battle, 'player'),
        run: () => ascendHolyBuilding(battle, acting.id),
      });
    }
    if (!acting.holy && battle.features.allowReforge && RTS_REFORGE_KINDS.some((kind) => kind === acting.kind)) {
      for (const kind of RTS_REFORGE_KINDS.filter((kind) => kind !== acting.kind)) {
        actions.push({
          label: REFORGE_LABELS[kind],
          name: `重铸为${RTS_NODE_LABELS[kind]}`,
          cost: conversionCost(battle, acting, kind),
          run: () => reforgeNode(battle, acting.id, kind),
        });
      }
    }
    if (battle.features.allowRally && acting.rallyTo) {
      actions.push({ label: '停援', name: '停援 · 关闭自动补给线', cost: null, run: () => { setRally(battle, acting.id, null); } });
    } else if (battle.features.allowRally && standings[0].nodes > 1) {
      actions.push({ label: '援兵', name: '援兵 · 设置自动补给线', cost: null, run: () => { controls.rallyFrom = acting.id; } });
    }
  }
  const radialOrigin = acting && boardPoint(size.current, acting);
  const strip = !!size.current.portrait && !!acting && actions.length > 0;
  const positions = acting && actions.length && !strip ? radialPositions(size.current, acting, nodes, actions.length) : [];
  const showBanners = !result && !strip && !intelPaused && !settings && !controls.rehearsing;

  const camera = size.current.camera ?? fitCamera();
  const isZoomed = camera.zoom > 1.08;
  const edgeAlerts = !result && size.current.width > 0
    ? offscreenAlerts(battle.alerts, camera, mapViewport(size.current), 24)
    : [];

  const settingsLabel = formal ? '战场设置' : '演武设置';
  const victoryTitle = launch?.mode === 'defense'
    ? '护宗告捷'
    : launch?.mode === 'rival'
      ? '叩山告捷'
      : battle.drill
        ? '演武过关'
        : launch && settled
          ? '夺脉告捷 · 已纳入山门'
          : '夺脉告捷';
  const seal = RTS_SECT_SEALS[playerFaith.doctrine];
  const sealReady = !locked && sectSealReady(battle);
  const sealProgress = Math.min(100, Math.max(0, playerFaith.sectQi)) / 100;
  const drillMeta = battle.drill ? DRILL_PRESENTATION[battle.drill.mapId] : null;
  const openingQuote = !battle.drill ? rivalOpeningQuote(battle) : null;
  const playerWon = result === 'player';
  const rivalLoss = playerWon && battle.sides.enemy.sectId && RIVAL_BY_ID[battle.sides.enemy.sectId].defeat;
  const review = outcome ? buildBattleReview(battle, outcome) : null;

  const stageUi = (
    <main
      className="rts-sandbox"
      aria-label="宗道 · 九州夺脉战"
      data-paused={controls.paused || intelPaused || controls.rehearsing}
      data-speed={controls.speed}
      data-power={getPowerMode()}
      data-battle-time={battle.time.toFixed(2)}
      data-rehearsing={controls.rehearsing}
      data-tactics={tactics}
      data-portrait={!!size.current.portrait}
      onPointerDown={() => playNewCues(battle, played, controls.muted)}
      onPointerUp={() => playNewCues(battle, played, controls.muted)}
      onClick={() => playNewCues(battle, played, controls.muted)}
    >
      <div
        className="rts-stage"
        inert={!result && (settings || intelPaused)}
        ref={stage}
        data-map={battle.mapId}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={forgetPointer}
        onLostPointerCapture={forgetPointer}
      >
        <canvas ref={landscape} aria-hidden="true" />
        <canvas ref={canvas} aria-hidden="true" />
        {size.current.width > 0 && nodes.filter(node => {
          const point = boardPoint(size.current, node);
          return clearOrderPoint(size.current, point);
        }).map((node) => (
          <button
            key={node.id}
            type="button"
            className="rts-point"
            data-node-id={node.id}
            data-owner={node.owner}
            data-troops={displayedTroops(node.troops)}
            style={locationStyle(boardPoint(size.current, node))}
            disabled={locked}
            aria-pressed={node.id === controls.selected}
            aria-label={`${node.name}，${ownerName(battle, node.owner)}${node.holy ? RTS_HOLY_BUILDINGS[node.holy].name : RTS_NODE_LABELS[node.kind]}，当前 ${displayedTroops(node.troops)} 兵，自然产兵上限 ${Math.floor(nodeCapacity(battle, node))}，${node.level} 阶`}
            onClick={(event) => { if (event.detail === 0) chooseNode(node, true); }}
          />
        ))}

        {/* Offscreen directional ink alerts (max 3) */}
        {edgeAlerts.map((alert) => {
          const pos = viewportToStage(size.current, { x: alert.edgeX, y: alert.edgeY });
          const alertLabel = alert.kind === 'portal'
            ? '传送偷家告警，点此定位'
            : alert.kind === 'danger'
              ? '己方据点遇险，点此定位'
              : alert.kind === 'surge'
                ? '灵泉或劫雷预警，点此定位'
                : '潮汐断桥变化，点此定位';
          return (
            <button
              key={`${alert.kind}-${alert.id}`}
              type="button"
              className="rts-edge-alert"
              data-kind={alert.kind}
              style={{ left: pos.x, top: pos.y }}
              aria-label={alertLabel}
              onClick={(event) => {
                event.stopPropagation();
                animateCameraTo({ cx: alert.worldX, cy: alert.worldY, zoom: Math.max(camera.zoom, 1.42) }, 220);
              }}
            >
              <span className="rts-edge-arrow" style={{ transform: `rotate(${alert.angle - (size.current.portrait ? Math.PI / 2 : 0)}rad)` }} aria-hidden="true" />
            </button>
          );
        })}

        {acting && radialOrigin && actions.length > 0 && (
          <div key={acting.id} className="rts-radial" role="group" aria-label={`${acting.name}操作`}>
            {strip && <span className="rts-camp-order" role="status">{note?.text ?? acting.name}</span>}
            {actions.map((action, index) => (
              <button
                type="button"
                key={action.label}
                style={strip ? undefined : {
                  ...locationStyle(positions[index]),
                  '--from-x': `${radialOrigin.x - positions[index].x}px`,
                  '--from-y': `${radialOrigin.y - positions[index].y}px`,
                  '--idx': index,
                } as CSSProperties}
                aria-label={action.cost === null ? action.name : `${action.name}，${action.cost} 兵`}
                disabled={!canBuild(battle, acting) || (action.cost !== null && acting.troops < action.cost)}
                onClick={() => { if (!locked && action.run()) startBattle(); refresh(); }}
              >
                <span>{action.label === '升阶' && <ChevronUp size={9} />}{action.label}</span>
                {action.cost !== null && <small>{action.cost} 兵</small>}
              </button>
            ))}
          </div>
        )}
        {result && (
          <div className="rts-result" role="status">
            <div className="rts-result-card">
              <h1 ref={resultTitle} tabIndex={-1}>
                {result === 'player' ? victoryTitle : result === 'draw' ? '平分灵脉' : `${ownerName(battle, result)}夺脉`}
              </h1>
              {outcome && (
                <p className="rts-result-stats" data-rts-telemetry={JSON.stringify(outcome.telemetry)}>
                  {formal && !battle.drill ? '实战' : '演武'} · {outcome.clearSec.toFixed(1)} 秒 · 合围 {outcome.telemetry.flankCount} · 护脉 {outcome.telemetry.recaptureCount}
                  {outcome.telemetry.sectSealCast > 0 ? ` · 宗印 ${outcome.telemetry.sectSealCast}` : ''}
                </p>
              )}
              {rivalLoss && launch?.mode === 'rival' && <p className="rts-rival-quote">「{rivalLoss}」</p>}
              {review && (
                <div className="rts-review-box">
                  <span className="rts-review-badge">{playerWon ? '战局简评' : '一语复盘'}</span>
                  {review.lines.map((text, idx) => <p key={idx}>{text}</p>)}
                </div>
              )}
              {formal ? result === 'player' ? (
                <>
                  {settled === null ? <p>战报在途…</p> : settled === false ? <p>战报已送抵山门。</p> : (
                    <>
                      <div className="rts-result-rewards">
                        {settled.upset && <span className="ink-tag ink-tag-gold">以弱胜强 · 越阶破宗</span>}
                        {settled.rivalSeal && <span className="ink-tag ink-tag-gold">破宗印信</span>}
                        {!!settled.faith && <span className="ink-tag ink-tag-gold">亲征首胜 · 香火 +{formatNumber(settled.faith)}</span>}
                        {settled.curio && <span className="ink-tag ink-tag-gold">奇珍 · {CURIO_MAP[settled.curio].name}</span>}
                        {!!settled.points && <span className="ink-tag ink-tag-gold">悟道点 +{settled.points}</span>}
                        {!!settled.stones && <span className="ink-tag ink-tag-gold">灵石 +{formatNumber(settled.stones)}</span>}
                      </div>
                      {launch?.mode === 'conquest' && vein && (
                        <p className="rts-result-vein">
                          灵脉供奉 · 香火 +{Number((vein.faithRate * 60).toFixed(1))}/分 · 灵石 +{Number((vein.stonesRate * 60).toFixed(1))}/分
                        </p>
                      )}
                    </>
                  )}
                  <div className="rts-result-actions">
                    <button type="button" className="rts-result-primary" disabled={settled === null} onClick={formal.onExit}>凯旋归山</button>
                  </div>
                </>
              ) : (
                <div className="rts-result-actions">
                  <button type="button" className="rts-result-primary" onClick={formal.onRetry}>再战一局</button>
                  {review?.drillSuggestion && formal.onStartDrill && (
                    <button
                      type="button"
                      className="rts-result-drill"
                      onClick={() => formal.onStartDrill!(review.drillSuggestion!.id)}
                    >
                      {review.drillSuggestion.label}
                    </button>
                  )}
                  <button type="button" onClick={formal.onExit}>返回山门</button>
                </div>
              ) : (
                <>
                  <p className="rts-result-vein">
                    {standings.map(({ side, nodes: n, troops }) => `${ownerName(battle, side)} ${n} 点 ${Math.round(troops)} 兵`).join(' · ')}
                  </p>
                  <div className="rts-result-actions">
                    <button type="button" className="rts-result-primary" onClick={() => restart()}>再战一局</button>
                    {!playerWon && review?.drillSuggestion && (
                      <button
                        type="button"
                        className="rts-result-drill"
                        onClick={() => {
                          const d = RTS_DRILLS.find((entry) => entry.mapId === review.drillSuggestion!.id);
                          if (d) restart(d.mapId, d.root, rtsMap(d.mapId).defaultAi, 0, null);
                        }}
                      >
                        {review.drillSuggestion.label}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <header className="rts-header" data-ffa={ffa} data-compact={compactHud} inert={!!result || intelPaused}>
        <FactionSeal battle={battle} side="player" compact={compactHud} ffa={ffa} onInspect={() => openIntel('player')} />
        <div className="rts-score" data-rushed={battle.rushed}>
          <div
            className="rts-balance"
            role="img"
            aria-label={`总兵力 · ${standings.map(({ side, troops }) => `${ownerName(battle, side)} ${Math.round(troops)}`).join(' · ')}`}
          >
            {['tail', 'lead'].map(layer => (
              <div className={`rts-balance-${layer}`} key={layer}>
                {standings.map(({ side, troops }) => (
                  <span key={side} data-side={side} style={{ background: RTS_COLORS[side], flexGrow: Math.max(0.5, troops) }} />
                ))}
              </div>
            ))}
          </div>
          <div className="rts-clock">
            <span className="rts-strength" data-side="player">{Math.round(standings[0].troops)}</span>
            <time aria-label="剩余时间">{timeLabel(remaining)}</time>
            <span className="rts-strength" data-side="enemy">{Math.round(standings[1].troops)}</span>
            {ffa && <span className="rts-strength" data-side="rival">{Math.round(standings[2].troops)}</span>}
            {battle.rushed && <span className="rts-rush">沸腾</span>}
          </div>
        </div>
        <div className="rts-opponents">
            {battle.activeSides.slice(1).map((side) => (
              <FactionSeal key={side} battle={battle} side={side} compact={compactHud} ffa={ffa} onInspect={() => openIntel(side)} />
            ))}
          </div>
        <div className="rts-nav">
            <button
              type="button"
              className="rts-pause"
              aria-pressed={controls.paused}
              disabled={intelPaused}
              {...tempoPress(pause)}
            >
              {controls.paused ? '继续' : <><Pause size={13} aria-hidden="true" />暂歇</>}
            </button>
            <button
              type="button"
              className="rts-pace"
              aria-pressed={controls.speed === 1.5}
              disabled={intelPaused}
              {...tempoPress(() => changeTempo(controls.paused, controls.speed === 1 ? 1.5 : 1))}
            >
              {controls.speed === 1.5 ? '疾行 1.5×' : controls.speed === .75 ? '缓行' : '常速'}
            </button>
            <button type="button" className="rts-rehearse" ref={tutorialButton} onClick={() => rehearse(true)}>
              重温演练
            </button>
            <button
              ref={settingsButton}
              type="button"
              aria-label={settingsLabel}
              title={settingsLabel}
              aria-expanded={settings}
              aria-controls={settings ? 'rts-settings' : undefined}
              onClick={() => {
                controls.armed = controls.selected = controls.rallyFrom = controls.press = controls.inspect = null;
                clearSkillPress();
                setIntelSide(null);
                setSettings(!settings);
              }}
            >
              <Settings2 size={16} />
            </button>
            {formal ? (
              <button type="button" onClick={formal.onExit} aria-label="归山" title="归山"><ArrowLeft size={16} /></button>
            ) : (
              <a className="rts-back" href="./" aria-label="返回仙山" title="返回仙山"><ArrowLeft size={16} /></a>
            )}
        </div>
      </header>

      {/* Restrained top banners: Drill objective / Opening rival bark / Enemy Sect Seal bark */}
      {showBanners && sealBark && !controls.paused && !controls.selected && !controls.armed && (
        <div className="rts-seal-bark" role="status" style={{ '--bark-color': sealBark.color } as CSSProperties}>
          <span className="rts-bark-dot" aria-hidden="true" />
          <strong>{sealBark.sect} · {sealBark.commander}</strong>
          <span>「{sealBark.text}」</span>
        </div>
      )}

      {showBanners && !sealBark && drillMeta && !note && !controls.selected && !controls.armed && (
        <div className="rts-start-banner rts-drill-banner" role="status">
          <span>{drillMeta.stageGuide}</span>
          {controls.awaitingStart && (
            <button type="button" className="rts-start-btn" onClick={() => { startBattle(); refresh(); }}>开始演武</button>
          )}
        </div>
      )}

      {showBanners && !sealBark && !drillMeta && controls.awaitingStart && !note && !controls.selected && !controls.armed && (
        <div className="rts-start-banner rts-banner-compact" role="status">
          <strong>{formal ? battleName : '演武 · 不计战绩'}</strong>
          <button type="button" className="rts-start-btn" onClick={() => { startBattle(); refresh(); }}>开战</button>
        </div>
      )}

      {showBanners && !sealBark && !drillMeta && !controls.awaitingStart && !controls.paused && !controls.armed && !note && openingBarkVisible && openingQuote && (
        <div className="rts-seal-bark rts-opening-fade" role="status" style={{ '--bark-color': openingQuote.color } as CSSProperties}>
          <span className="rts-bark-dot" aria-hidden="true" />
          <strong>{openingQuote.commander}</strong>
          <span>「{openingQuote.quote}」</span>
        </div>
      )}

      {showBanners && !sealBark && note && !controls.armed && !heldSkill && (
        <div className="rts-order-note" role="status">{note.text}</div>
      )}

      {intelSide !== null && !result && <IntelOverlay battle={battle} focusSide={intelSide} onClose={closeIntel} />}

      {settings && !result && <div className="rts-settings-dismiss" onClick={closeSettings} />}
      {settings && !result && (
        <aside className="rts-settings" id="rts-settings" aria-label={settingsLabel}>
          {!formal && (
            <>
              <label>
                灵脉
                <select
                  value={battle.mapId}
                  onChange={(event) => {
                    const map = event.target.value as RtsMapId;
                    restart(map, battle.sides.player.root, rtsMap(map).defaultAi);
                  }}
                >
                  {RTS_MAP_IDS.map((map) => <option key={map} value={map}>{rtsMapName(map)}</option>)}
                </select>
              </label>
              <label title={command.passive}>
                主帅
                <select value={battle.sides.player.root} onChange={(event) => restart(battle.mapId, event.target.value as RtsRoot)}>
                  {RTS_ROOTS.map((root) => <option key={root} value={root}>{rtsRootName(root)}</option>)}
                </select>
              </label>
              <label title={playerFaith.trait ? RTS_TRAITS[playerFaith.trait].tip : undefined}>
                天赋
                <select
                  value={playerFaith.trait ?? ''}
                  onChange={(event) => restart(
                    battle.mapId,
                    battle.sides.player.root,
                    battle.ai,
                    battle.bonus,
                    (event.target.value || null) as RtsTrait | null,
                  )}
                >
                  <option value="">无</option>
                  {RTS_TRAIT_IDS.map((trait) => <option key={trait} value={trait}>{rtsTraitName(trait)}</option>)}
                </select>
              </label>
              <label>
                对手
                <select
                  value={battle.ai}
                  onChange={(event) => restart(
                    battle.mapId,
                    playerFaith.root,
                    event.target.value as RtsAi,
                    battle.bonus,
                    playerFaith.trait,
                    sandbox.current && { ...sandbox.current, template: undefined },
                  )}
                >
                  {Object.entries(RTS_AI_LABELS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              {templates.length > 0 && (
                <div className="rts-settings-templates" role="group" aria-label="破宗演武模板">
                  <button
                    type="button"
                    aria-pressed={!sandbox.current?.template}
                    onClick={() => restart(
                      battle.mapId,
                      playerFaith.root,
                      rtsMap(battle.mapId).defaultAi,
                      battle.bonus,
                      playerFaith.trait,
                      { player: playerFaith.daoTier, enemy: battle.sides.enemy.daoTier },
                    )}
                  >
                    自由对抗
                  </button>
                  {RIVALS.filter(({ id }) => templates.includes(id)).map((rival) => (
                    <button
                      type="button"
                      key={rival.id}
                      aria-pressed={sandbox.current?.template === rival.id}
                      onClick={() => restart(
                        battle.mapId,
                        playerFaith.root,
                        battle.ai,
                        battle.bonus,
                        playerFaith.trait,
                        { player: playerFaith.daoTier, enemy: battle.sides.enemy.daoTier, template: rival.id },
                      )}
                    >
                      {rival.name}
                    </button>
                  ))}
                </div>
              )}
              <label>
                攻城
                <select
                  value={battle.bonus}
                  onChange={(event) => restart(battle.mapId, battle.sides.player.root, battle.ai, Number(event.target.value))}
                >
                  <option value={0}>0%</option>
                  <option value={0.1}>+10%</option>
                  <option value={0.12}>+12%</option>
                </select>
              </label>
              <div className="rts-settings-tiers">
                {(['player', 'enemy'] as const).map((side) => (
                  <label key={side}>
                    {side === 'player' ? `我方宗${battle.sides.player.daoTier}` : `敌宗宗${battle.sides.enemy.daoTier}`}
                    <input
                      type="range"
                      min={1}
                      max={7}
                      step={1}
                      value={battle.sides[side].daoTier}
                      onChange={(event) => restart(
                        battle.mapId,
                        playerFaith.root,
                        battle.ai,
                        battle.bonus,
                        playerFaith.trait,
                        { ...sandbox.current, player: battle.sides.player.daoTier, enemy: battle.sides.enemy.daoTier, [side]: Number(event.target.value) },
                      )}
                    />
                  </label>
                ))}
              </div>
            </>
          )}
          <label className="rts-relaxed">
            <input
              type="checkbox"
              checked={controls.speed === .75}
              onChange={event => changeTempo(controls.paused, event.target.checked ? .75 : 1)}
            />
            缓行 · 四分之三速
          </label>
          <label className="rts-relaxed">
            <input
              type="checkbox"
              checked={mainSound && !controls.muted}
              disabled={!mainSound}
              onChange={(event) => { controls.muted = !event.target.checked; refresh(); }}
            />
            {mainSound ? '战场音效' : '战场音效（主游戏已静音）'}
          </label>
          {formal && <button type="button" className="rts-retreat-btn" onClick={formal.onExit}>撤退回山门</button>}
        </aside>
      )}

      {/* Left rail: Camera Overview/Focus toggle + Troop Ratio rail */}
      <div className="rts-left-rail" inert={!!result || intelPaused || settings}>
        <button
          type="button"
          className="rts-zoom-toggle"
          aria-pressed={isZoomed}
          aria-label={isZoomed ? '切换至全图总览' : '切换至战术聚焦'}
          title={isZoomed ? '全图总览' : '战术聚焦'}
          onClick={toggleCameraOverview}
        >
          <span className="rts-zoom-text">{isZoomed ? '全图' : '聚焦'}</span>
          {isZoomed ? <Minimize2 size={10} aria-hidden="true" /> : <Maximize2 size={10} aria-hidden="true" />}
        </button>

        {tactics && <div
          className="rts-ratios"
          role="group"
          aria-label="派兵比例"
          onPointerDown={(event) => {
            if (event.button !== 0 || controls.ratioPointer !== null) return;
            controls.ratioPointer = event.pointerId;
            event.currentTarget.setPointerCapture(event.pointerId);
            slideRatio(event, true);
          }}
          onPointerMove={(event) => { if (controls.ratioPointer === event.pointerId) slideRatio(event); }}
          onPointerUp={(event) => {
            if (controls.ratioPointer === event.pointerId) {
              slideRatio(event);
              controls.ratioPointer = null;
            }
          }}
          onLostPointerCapture={(event) => { if (controls.ratioPointer === event.pointerId) controls.ratioPointer = null; }}
        >
          {RATIOS.map((ratio, index) => (
            <button
              key={ratio}
              type="button"
              title={FORMATIONS[ratio].tip}
              aria-keyshortcuts={String(4 - index)}
              aria-pressed={ratio === controls.ratio}
              aria-label={`${FORMATIONS[ratio].name} · 派兵比例 ${ratio * 100}%`}
              onClick={event => { if (!event.detail) chooseFormation(ratio); }}
            >
              <span>{FORMATIONS[ratio].name}</span>
              <small>{ratio * 100}%</small>
            </button>
          ))}
        </div>}
      </div>

      <footer className="rts-dock" data-has-seal={playerFaith.modifiers.authorities.allowSectSeal} data-has-sovereign={playerFaith.modifiers.authorities.allowSovereign} aria-label="演武指令" inert={!!result || intelPaused || settings}>
        {controls.rallyFrom && <span className="rts-rally-hint" role="status">援兵 · 点选己方通路连通的目标</span>}
        <div className="rts-faith">
          <span>香火 <strong>{Math.floor(playerFaith.faith)}</strong><small>/{RTS_FAITH_CAP}</small></span>
          <div className="rts-faith-track">
            <progress aria-label="香火" max={RTS_FAITH_CAP} value={playerFaith.faith} />
            {SLOTS.map((slot) => (
              <i key={slot} style={{ left: `${RTS_SKILLS[slot].cost / RTS_FAITH_CAP * 100}%` }}>{RTS_SKILLS[slot].cost}</i>
            ))}
          </div>
        </div>
        {formal?.showTactics === false && (
          <button
            type="button"
            className="rts-tactics"
            aria-expanded={tactics}
            onClick={() => {
              if (tactics) cancelCommand();
              setTactics(!tactics);
            }}
          >
            {tactics ? '收起' : '军略'}
          </button>
        )}
        {tactics && <div className="rts-skills" role="group" aria-label="主帅技能与宗印">
          {SLOTS.map((slot, i) => {
            const cooldown = Math.max(0, playerFaith.readyAt[slot] - battle.time);
            const duration = skillCooldown(battle, slot);
            const tip = command[slot === 'minor' ? 'minorTip' : 'majorTip'];
            const ready = !locked && skillReady(battle, slot);
            const drag = controls.skillPress;
            return (
              <div
                className="rts-skill"
                key={slot}
                data-held={heldSkill === slot}
                data-armed={controls.armed === slot}
                data-dragging={drag?.slot === slot && drag.ready && drag.moved}
              >
                <button
                  type="button"
                  data-slot={slot}
                  aria-label={`${slot === 'major' ? '法相降临 · ' : ''}${command[slot]}，${RTS_SKILLS[slot].cost} 香火，${tip}`}
                  aria-keyshortcuts={i === 0 ? 'Q' : 'E'}
                  aria-pressed={controls.armed === slot}
                  aria-disabled={!ready}
                  data-ready={ready}
                  data-full={playerFaith.faith >= RTS_SKILLS.minor.cost + RTS_SKILLS.major.cost && SLOTS.every((key) => skillReady(battle, key))}
                  style={{ '--cooldown': `${Math.min(1, cooldown / duration)}turn` } as CSSProperties}
                  onPointerDown={(event) => beginSkillPress(event, slot, ready)}
                  onPointerMove={(event) => {
                    const press = controls.skillPress;
                    if (press?.pointer === event.pointerId) advanceSkillPress(press, skillPoint(event));
                  }}
                  onPointerUp={finishSkillPress}
                  onLostPointerCapture={(event) => {
                    if (controls.skillPress?.pointer === event.pointerId) { clearSkillPress(); refresh(); }
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={(event) => { if (event.detail === 0) { setHeldSkill(null); chooseSkill(slot); } }}
                >
                  <span>{slot === 'major' ? '法相' : command.seals[i]}</span>
                  <small>{cooldown > 0 ? `${Math.ceil(cooldown)}秒` : RTS_SKILLS[slot].cost}</small>
                </button>
                <span className="rts-skill-tip" aria-hidden="true">{command[slot]} · {tip}</span>
              </div>
            );
          })}
          {playerFaith.modifiers.authorities.allowSectSeal && (
            <div
              className="rts-skill rts-sect-seal"
              data-held={heldSkill === 'seal'}
              data-armed={controls.armed === 'seal'}
              data-dragging={controls.skillPress?.slot === 'seal' && controls.skillPress.ready && controls.skillPress.moved}
            >
              <button
                type="button"
                aria-label={`宗印 ${seal.name}，宗气 ${Math.floor(playerFaith.sectQi)}/100，${DOCTRINE_DETAIL[playerFaith.doctrine].sealTip}`}
                aria-keyshortcuts="R"
                aria-pressed={controls.armed === 'seal'}
                aria-disabled={!sealReady}
                data-ready={sealReady}
                onPointerDown={(event) => beginSkillPress(event, 'seal', sealReady)}
                onPointerMove={(event) => {
                  const press = controls.skillPress;
                  if (press?.pointer === event.pointerId) advanceSkillPress(press, skillPoint(event));
                }}
                onPointerUp={finishSkillPress}
                onLostPointerCapture={(event) => {
                  if (controls.skillPress?.pointer === event.pointerId) { clearSkillPress(); refresh(); }
                }}
                onContextMenu={(event) => event.preventDefault()}
                onClick={(event) => { if (event.detail === 0) { setHeldSkill(null); chooseSkill('seal'); } }}
              >
                <svg className="rts-seal-ring" viewBox="0 0 48 48" aria-hidden="true">
                  <polygon className="rts-seal-track" points={OCTAGON_POINTS} />
                  <polygon
                    className="rts-seal-arc"
                    points={OCTAGON_POINTS}
                    strokeDasharray={OCTAGON_PERIMETER}
                    strokeDashoffset={OCTAGON_PERIMETER * (1 - sealProgress)}
                  />
                </svg>
                <span>{seal.name.slice(0, 2)}</span>
                <small>{sealReady ? '满' : Math.floor(playerFaith.sectQi)}</small>
              </button>
              <span className="rts-skill-tip" aria-hidden="true">宗印 · {DOCTRINE_DETAIL[playerFaith.doctrine].sealTip}</span>
            </div>
          )}
        </div>}
        <div className="rts-transport">
          {tactics && playerFaith.modifiers.authorities.allowSovereign && (
            <button
              type="button"
              className="rts-sovereign-btn"
              title="万宗号令（全军 8 秒 攻防 +15%、移速 +20%，各点 +4 兵、战意 +50，每局一次）"
              aria-label="万宗号令"
              data-ready={!locked && !playerFaith.sovereignUsed}
              disabled={locked || playerFaith.sovereignUsed}
              onClick={triggerSovereign}
            >
              令
            </button>
          )}
          {!formal && (
            <button type="button" aria-label="重开" title="重开" onClick={() => restart()}>
              <RotateCcw size={14} />
            </button>
          )}
        </div>
      </footer>
      {controls.rehearsing && (
        <SectRtsTutorial muted={controls.muted || !mainSound} onClose={() => rehearse(false)} />
      )}
    </main>
  );

  return formal ? createPortal(
    <dialog
      className="rts-formal"
      aria-label={battleName}
      ref={dialog}
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (controls.rehearsing || event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        cancelCommand();
      }}
    >
      {stageUi}
    </dialog>,
    document.body,
  ) : stageUi;
}
