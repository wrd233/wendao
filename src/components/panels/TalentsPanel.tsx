import { LevelSinkSheet } from '../layout/RetreatActions';
import { DaoGate } from '../layout/SingularityEntry';
import { starExtensionsUnlocked, starFusionUnlocked } from '../../engine/progressionUnlocks';
import { useEffect, useState, type CSSProperties } from 'react';
import { Bookmark, Check, Compass, Flame, Lock, Orbit, RotateCcw, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { DEDUCTION_SPIRIT_COST } from '../../data/attributes';
import { SINK_CURVES } from '../../data/balance';
import {
  CONSTELLATIONS,
  CONSTELLATION_MAP,
  CONSTELLATION_POINT_COST,
  type ConstellationId,
} from '../../data/constellations';
import { getRealmByIndex } from '../../data/realms';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { STAR_CORES, STAR_CORE_MAP, STAR_CORE_REALMS, type StarCoreId } from '../../data/starCores';
import {
  DEDUCTION_EXCHANGE_LIMIT,
  TALENT_BRANCHES,
  TALENT_MAP,
  TALENT_NODES,
  WISH_CHANGE_SPIRIT,
  type TalentBranch,
  type TalentNode,
} from '../../data/talents';
import {
  constellationAffinity,
  constellationSlots,
  hasConstellation,
  hasStarCore,
  palaceAmplification,
  palaceInvestment,
  starRank,
  talentPointLimit,
  TALENT_PRESET_LIMIT,
} from '../../engine/constellationEngine';
import {
  deductionTalentCost,
  hasTalent,
  starIdleStatus,
  talentRespecCost,
  talentUnlockStatus,
} from '../../engine/talentEngine';
import { sinkLevelCost } from '../../engine/sinkEngine';
import { BuildChanges } from './BuildChanges';
import { unlockTalent } from '../../engine/talentEngine';
import { useGameStore } from '../../store/useGameStore';
import type { ArchetypeTag } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { InkSheet } from '../modals/InkSheet';

type StarViewTab = TalentBranch | 'constellations';

const BRANCH_STYLE: Record<TalentBranch, { short: string; pigment: string; rune: string }> = {
  path: { short: '主干', pigment: '#e5b95c', rune: '道' },
  cave: { short: '洞天', pigment: '#4fd1c5', rune: '阵' },
  sword: { short: '剑道', pigment: '#ebe4d5', rune: '剑' },
  alchemy: { short: '丹毒', pigment: '#a855f7', rune: '丹' },
  fortune: { short: '天机', pigment: '#e5b95c', rune: '机' },
  spirit: { short: '神念', pigment: '#a855f7', rune: '念' },
  body: { short: '体修', pigment: '#e5534b', rune: '体' },
  thunder: { short: '雷火', pigment: '#e5b95c', rune: '雷' },
  outer: { short: '辅星', pigment: '#b9c9ed', rune: '垣' },
  hybrid: { short: '跨系融合', pigment: '#4fd1c5', rune: '合' },
};

const TAB_ORDER: readonly StarViewTab[] = [
  'path', 'cave', 'sword', 'alchemy', 'fortune', 'spirit', 'body', 'thunder', 'outer', 'hybrid', 'constellations',
];

const branches = Object.fromEntries(
  (Object.keys(TALENT_BRANCHES) as TalentBranch[]).map((branch) => [
    branch,
    TALENT_NODES.filter((node) => node.branch === branch),
  ]),
) as Record<TalentBranch, TalentNode[]>;

const WISH_OPTIONS: ReadonlyArray<{ value: ArchetypeTag | null; label: string }> = [
  { value: null, label: '随缘' },
  { value: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', label: ARCHETYPE_LABEL.universal },
];

const PRESET_NUMERALS = ['一', '二', '三'] as const;

function mapCoord(x: number, y: number) {
  return { x: 6 + x * 0.87, y: 12 + y * 0.76 };
}

const CONSTELLATION_POINTS = CONSTELLATIONS.map((star, index) => {
  const angle = (index / CONSTELLATIONS.length) * 2 * Math.PI - Math.PI / 2;
  return { star, x: 50 + Math.cos(angle) * 39, y: 50 + Math.sin(angle) * 39 };
});

function nodeEdges(node: TalentNode, branchNodes: readonly TalentNode[]): string[] {
  const ids = new Set(branchNodes.map((entry) => entry.id));
  const sources: string[] = [];
  if (node.requiresAny?.length) {
    for (const id of node.requiresAny) if (ids.has(id)) sources.push(id);
    if (node.apex && node.requires && ids.has(node.requires)) sources.push(node.requires);
  } else if (node.requires && ids.has(node.requires)) {
    sources.push(node.requires);
  }
  return sources;
}

export function TalentsPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [selectedView, setView] = useViewSelection<StarViewTab>('star-view', 'path');
  const extensions = starExtensionsUnlocked(state);
  const fusion = starFusionUnlocked(state);
  const view = selectedView === 'hybrid' && !fusion || (selectedView === 'constellations' || selectedView === 'outer') && !extensions ? 'path' : selectedView;

  useEffect(() => {
    if (guide?.anchor === 'talents-constellations' && extensions) setView('constellations');
    else if (guide?.anchor === 'talents-hybrid' && fusion) setView('hybrid');
  }, [guide, extensions, fusion]);
  const [litPulseId, setLitPulseId] = useState<string | null>(null);
  const [statusFlash, setStatusFlash] = useState<string | null>(null);
  const [activeSocketIndex, setActiveSocketIndex] = useState<number>(0);
  const [presetNames, setPresetNames] = useState<string[]>(() =>
    Array.from({ length: TALENT_PRESET_LIMIT }, (_, i) => state.talentPresets[i]?.name ?? `方案${PRESET_NUMERALS[i]}`),
  );

  useEffect(() => {
    if (!litPulseId) return;
    const timer = window.setTimeout(() => setLitPulseId(null), 460);
    return () => window.clearTimeout(timer);
  }, [litPulseId]);

  useEffect(() => {
    if (!statusFlash) return;
    const timer = window.setTimeout(() => setStatusFlash(null), 2200);
    return () => window.clearTimeout(timer);
  }, [statusFlash]);

  const conversionCost = deductionTalentCost(state);
  const exchangesRemaining = state.deductionTalentExchanges < DEDUCTION_EXCHANGE_LIMIT && state.talentPointsEarned < talentPointLimit(state);
  const canBurnSpirit = state.spirit >= DEDUCTION_SPIRIT_COST;
  const canConvertNow = state.realmIndex >= 1 && exchangesRemaining && state.deductionPoints >= conversionCost;
  const canEnlighten = canBurnSpirit || canConvertNow;

  const respecCost = talentRespecCost(state);
  const canRespec = state.unlockedTalents.length > 0 && state.spirit >= respecCost;
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;

  const filledCores = state.starCoreSockets.filter(Boolean).length;
  const unlockedCoreSlots = STAR_CORE_REALMS.filter((realm) => state.realmIndex >= realm).length;
  const maxConstellations = constellationSlots(state);
  const affinityMap = constellationAffinity(state);

  const activeNodeId = sheet?.startsWith('talents:node:') ? sheet.slice('talents:node:'.length) : null;
  const activeNode = activeNodeId ? TALENT_MAP[activeNodeId] : null;
  const preview = activeNode && unlockTalent(state, activeNode.id);
  const linked = activeNode ? TALENT_NODES.filter(n => n.requires === activeNode.id || n.requiresAny?.includes(activeNode.id)) : [];
  const activeNodeStatus = activeNode ? talentUnlockStatus(state, activeNode) : null;

  const activeStarId = sheet?.startsWith('talents:star:') ? (sheet.slice('talents:star:'.length) as ConstellationId) : null;
  const activeStar = activeStarId ? CONSTELLATION_MAP[activeStarId] : null;

  function handleEnlighten() {
    let burned = false;
    let gainedPoint = false;
    const beforeDeduce = useGameStore.getState().deductionPoints;

    if (useGameStore.getState().spirit >= DEDUCTION_SPIRIT_COST) {
      burned = state.myriadDeduce(1);
    }

    const fresh = useGameStore.getState();
    const cost = deductionTalentCost(fresh);
    if (
      fresh.realmIndex >= 1 &&
      fresh.deductionPoints >= cost &&
      fresh.deductionTalentExchanges < DEDUCTION_EXCHANGE_LIMIT &&
      fresh.talentPointsEarned < talentPointLimit(fresh)
    ) {
      gainedPoint = state.convertDeductionToTalentPoint();
    }

    if (!burned && !gainedPoint) return;

    if (gainedPoint) {
      inkSynth.playBreakthrough();
      setStatusFlash('星光凝成 · 悟道点 +1');
    } else {
      inkSynth.playChime(4);
      const after = useGameStore.getState();
      const delta = after.deductionPoints - beforeDeduce;
      setStatusFlash(`神识化星 +${delta.toFixed(1)}`);
    }
  }

  function handleWish(next: ArchetypeTag | null) {
    if (state.wishArchetype === next) return;
    if (state.setWishArchetype(next)) inkSynth.playChime(next ? 3 : 1);
  }

  function handleUnlock(node: TalentNode) {
    if (!state.unlockTalent(node.id)) return;
    setLitPulseId(node.id);
    inkSynth.playChime(4);
    if (node.keystone || node.apex) inkSynth.playBreakthrough();
    const nextRank = starRank(useGameStore.getState(), node.id);
    if (nextRank >= node.maxRank) closeSheet();
  }

  function handleRespec() {
    if (!state.respecTalents()) return;
    inkSynth.playChime(2);
    closeSheet();
  }

  function renderPalaceCanvas(branch: TalentBranch) {
    const nodes = branches[branch];
    const style = BRANCH_STYLE[branch];
    const isPalace = branch !== 'path' && branch !== 'hybrid' && branch !== 'outer';
    const coords = Object.fromEntries(nodes.map((node,i) => [node.id, mapCoord(node.x, branch === 'path' ? 50 + Math.sin(i * 1.24) * 26 : node.y)]));

    return (
      <div
        className={`talent-canvas talent-v5-stars ${isPalace ? 'is-palace-web' : ''}`}
        data-branch={branch}
        data-local-scroll
        style={{
          '--branch-pigment': style.pigment,
          '--branch-glow': `${style.pigment}55`,
        } as CSSProperties}
      >
        <div className="talent-web-plane" data-guide={branch === 'hybrid' ? 'talents-hybrid' : undefined}>
          <svg className="talent-lines-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {nodes.flatMap((node) =>
              nodeEdges(node, nodes).map((parentId) => {
                const from = coords[parentId];
                const to = coords[node.id];
                const rank = starRank(state, node.id);
                const status = talentUnlockStatus(state, node);
                const parentLit = hasTalent(state, parentId);
                const edgeClass = rank > 0 && parentLit
                  ? 'is-lit'
                  : status === 'available' && parentLit
                    ? 'is-ready'
                    : 'is-locked';
                return (
                  <line
                    key={`${parentId}-${node.id}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    className={`talent-edge ${edgeClass}`}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              }),
            )}
          </svg>

          {nodes.map((node, nodeIdx) => {
            const point = coords[node.id];
            const status = talentUnlockStatus(state, node);
            const rank = starRank(state, node.id);
            const sealed = status === 'sealed';
            const isMax = rank >= node.maxRank;
            const isPartial = rank > 0 && !isMax;
            const isFork = !!node.exclusiveGroup;
            const mobileMeta = isMax
              ? '已圆满'
              : status === 'available'
                ? `可点亮 · ${node.cost}点`
                : status === 'realm'
                  ? `${getRealmByIndex(node.minRealm).name}启`
                  : sealed
                    ? '已封缄'
                    : status === 'points' ? `缺 ${node.cost - state.talentPoints} 点`
                    : node.requires ? `先点${TALENT_MAP[node.requires].name}` : '查看前置';
            return (
              <button
                key={node.id}
                type="button"
                data-guide={node.id === 'path_breath' ? 'nascent-first-star' : undefined}
                data-status={status}
                data-partial={isPartial ? 'true' : undefined}
                data-parity={nodeIdx % 2 === 0 ? 'even' : 'odd'}
                className={`ink-action talent-star-node ${node.keystone || node.apex ? 'is-keystone' : ''} ${node.apex ? 'is-apex' : ''} ${isFork ? 'is-fork' : ''} ${litPulseId === node.id ? 'is-just-lit' : ''}`}
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                onClick={() => openSheet(`talents:node:${node.id}`)}
                aria-label={`${node.name}，${node.maxRank > 1 ? `第${rank}/${node.maxRank}重，` : ''}${sealed ? '已封缄' : isMax ? '已圆满' : '查看星印'}`}
              >
                <span className="talent-star-ring" aria-hidden="true">
                  {litPulseId === node.id && <span className="talent-lit-ripple" />}
                  {node.maxRank > 1 && (
                    <span className="talent-rank-pips">
                      {Array.from({ length: node.maxRank }, (_, i) => (
                        <i key={i} className={i < rank ? 'is-filled' : ''} />
                      ))}
                    </span>
                  )}
                  <span className="talent-star-core">
                    {isMax ? (
                      <Check size={14} />
                    ) : sealed || status === 'realm' || status === 'fusion' ? (
                      <Lock size={12} />
                    ) : (
                      <span className="talent-star-rune">{node.apex ? '极' : style.rune}</span>
                    )}
                  </span>
                </span>
                <span className="talent-star-label">
                  <strong>{node.name}</strong>
                  {node.maxRank > 1 && <small className="num-tabular">{rank}/{node.maxRank}</small>}
                  {sealed && <small className="is-sealed-tag">封缄</small>}
                  {branch === 'path' && <em className="talent-path-meta">{mobileMeta}</em>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  function renderConstellationWheel() {
    return (
      <div
        className="talent-canvas talent-v5-stars is-constellation-wheel"
        data-local-scroll
        style={{ '--branch-pigment': '#e5b95c', '--branch-glow': '#e5b95c55' } as CSSProperties}
      >
        <div className="constellation-wheel-plane" data-guide="talents-constellations">
          <svg className="talent-lines-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <circle cx="50" cy="50" r="39" className="talent-constellation-halo" />
            <circle cx="50" cy="50" r="24" className="talent-constellation-halo is-outer" />
            {CONSTELLATION_POINTS.map(({ star, x, y }) => {
              const active = hasConstellation(state, star.id);
              const lit = state.litConstellations.includes(star.id);
              return (
                <line
                  key={star.id}
                  x1="50"
                  y1="50"
                  x2={x}
                  y2={y}
                  className={`talent-edge ${active ? 'is-lit' : lit ? 'is-ready' : 'is-locked'}`}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>

          <div className="constellation-center-hub">
            <strong>十二星宿</strong>
            <span className="num-tabular">激活 {state.activeConstellations.length} / {maxConstellations}</span>
            <small className="num-tabular">已点亮 {state.litConstellations.length} / 12</small>
          </div>

          {CONSTELLATION_POINTS.map(({ star, x, y }) => {
            const lit = state.litConstellations.includes(star.id);
            const active = hasConstellation(state, star.id);
            const aff = affinityMap[star.id];
            const canLight = !lit && aff >= star.affinity && state.talentPoints >= CONSTELLATION_POINT_COST;
            const status = active ? 'unlocked' : lit || canLight ? 'available' : 'prerequisite';
            return (
              <button
                key={star.id}
                type="button"
                data-status={status}
                className={`ink-action talent-star-node constellation-node ${active ? 'is-keystone' : ''} ${litPulseId === star.id ? 'is-just-lit' : ''}`}
                style={{ left: `${x}%`, top: `${y}%` }}
                onClick={() => openSheet(`talents:star:${star.id}`)}
                aria-label={`${star.name}，${active ? '已激活' : lit ? '已点亮' : `亲和${aff}/${star.affinity}`}`}
              >
                <span className="talent-star-ring" aria-hidden="true">
                  {litPulseId === star.id && <span className="talent-lit-ripple" />}
                  <span className="talent-star-core">
                    {active ? <Check size={14} /> : lit ? <Sparkles size={13} /> : <span className="talent-star-rune">{star.name[0]}</span>}
                  </span>
                </span>
                <span className="talent-star-label">
                  <strong>{star.name}</strong>
                  {active ? (
                    <small className="is-jade-tag">在位</small>
                  ) : lit ? (
                    <small>已亮</small>
                  ) : (
                    <small className="num-tabular">{aff}/{star.affinity}</small>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const idle = starIdleStatus(state);
  const statusBar = (
    <>
      <span className="ink-tag ink-tag-gold talent-points-pill num-tabular">
        <Sparkles size={13} aria-hidden="true" />
        悟道点 <strong>{state.talentPoints}</strong>
        <small>{idle.remaining > 0 ? `观星 ${Math.min(99, Math.floor(state.starIdleProgressSec / idle.interval * 100))}%` : '观星已满'}</small>
      </span>
      <span className="ink-tag num-tabular">神识 {formatNumber(state.spirit)}</span>
      {pendingPicks > 0 && (
        <button
          type="button"
          className="ink-action talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />择宝 ×{pendingPicks}
        </button>
      )}
    </>
  );

  const enlightenSub = canConvertNow
    ? '凝 +1 点'
    : exchangesRemaining
      ? `${state.deductionPoints.toFixed(1)}/${conversionCost}`
      : '化神识';

  const wishLabel = state.wishArchetype ? ARCHETYPE_LABEL[state.wishArchetype] : '随缘';
  const activeNodeRank = activeNode ? starRank(state, activeNode.id) : 0;
  const dustLevel = state.starDustLevel;
  const dustCost = sinkLevelCost('starDust', dustLevel);
  const canUpgradeDust = state.realmIndex >= SINK_CURVES.starDust.realm && state.starDust >= dustCost;
  const isActivePalace = view !== 'constellations' && view !== 'path' && view !== 'hybrid' && view !== 'outer';
  const activePalaceAmp = isActivePalace ? palaceAmplification(state, view) : 1;

  const toolsBar = (
    <>
      <button
        type="button"
        className={`ink-action sink-level-btn talent-dust-btn num-tabular ${canUpgradeDust ? 'has-upgrade-dot' : ''}`}
        aria-label={dustLevel > 0 ? `星辉余悟，当前第 ${dustLevel} 重，持有 ${state.starDust} 星辉${canUpgradeDust ? '，可升级' : ''}` : `星辉余悟，持有 ${state.starDust} 星辉${canUpgradeDust ? '，可升级' : ''}`}
        onClick={() => openSheet('talents:dust')}
      >
        {dustLevel > 0 ? `星辉 · ${dustLevel}重` : `星辉余悟 ${state.starDust}`}
        {canUpgradeDust && <span className="sink-ready-dot is-violet" aria-hidden="true" />}
      </button>
      <button
        type="button"
        className={`ink-action talent-convert-btn ${canBurnSpirit ? 'glow-jade-action' : ''}`}
        data-guide="talent-enlighten"
        disabled={!canEnlighten}
        onClick={handleEnlighten}
        title="将神识化作星光与悟道点，并提升神识与气运"
      >
        <Flame size={14} aria-hidden="true" />
        <span>燃念悟道</span>
        <small className="num-tabular">{enlightenSub}</small>
      </button>

      {extensions && <button
        type="button"
        className="ink-action talent-core-btn num-tabular"
        onClick={() => openSheet('talents:cores')}
        title="镶嵌规则改写型太古星核"
      >
        <Orbit size={13} aria-hidden="true" />
        <span>星孔 {filledCores}/6</span>
      </button>}

      <button
        type="button"
        className="ink-action talent-preset-btn"
        onClick={() => openSheet('talents:presets')}
        title="管理三套星图方案与道心牵引"
      >
        <Bookmark size={13} aria-hidden="true" />
        <span>方案与道心</span>
        <small>{wishLabel}</small>
      </button>

      <button
        type="button"
        className="ink-action talent-respec-btn"
        disabled={!state.unlockedTalents.length}
        onClick={() => openSheet('talents:respec')}
        title={respecCost ? `归元洗点需 ${respecCost} 神识` : '本世首次免费'}
      >
        <RotateCcw size={13} aria-hidden="true" />
        <span>洗点</span>
      </button>
    </>
  );

  return (
    <SceneFrame variant="talents" title="问道星盘" status={statusBar} tools={toolsBar}>
      {sheet === 'talents:dust' && <LevelSinkSheet id="starDust" sheet={sheet} />}
      <div className="talent-stage">
        <div ref={horizontalWheelRef} className="talent-v5-tabs" data-guide="talents-palace" role="group" aria-label="切换星域" data-local-scroll>
          {TAB_ORDER.filter((id) => id === 'hybrid' ? fusion : id === 'constellations' || id === 'outer' ? extensions : true).map((id) => {
            const isConst = id === 'constellations';
            const pigment = isConst ? '#e5b95c' : BRANCH_STYLE[id].pigment;
            const label = isConst ? `十二星宿 ${state.activeConstellations.length}/${maxConstellations}` : BRANCH_STYLE[id].short;
            const invested = isConst ? 0 : palaceInvestment(state, id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                className={`ink-action talent-branch-pill ${invested > 0 ? 'has-invested' : ''}`}
                style={{ '--branch-pigment': pigment } as CSSProperties}
                onClick={() => { setView(id); inkSynth.playChime(1); }}
              >
                <span>{label}</span>
                {invested > 0 && <em className="talent-branch-count num-tabular">·{invested}</em>}
              </button>
            );
          })}
          {(!extensions || !fusion) && (
            <span data-guide={!extensions ? 'talents-constellations' : 'talents-hybrid'}>
              <DaoGate id="talent_sovereign" tier={!extensions ? 1 : 2} />
            </span>
          )}
        </div>

        {view === 'constellations' ? renderConstellationWheel() : renderPalaceCanvas(view)}

        {isActivePalace && (
          <div className="talent-palace-footer num-tabular">
            <span>{TALENT_BRANCHES[view].name} · 已入 <strong>{palaceInvestment(state, view)}</strong> 重</span>
            {activePalaceAmp > 1 && <span className="ink-tag ink-tag-jade">星核增幅 +25%</span>}
          </div>
        )}
      </div>

      {statusFlash && <p className="sr-only" role="status">{statusFlash}</p>}

      {/* 星印详情抽屉 */}
      {sheet && activeNode && activeNodeStatus && (
        <InkSheet
          id={sheet}
          title={activeNode.name}
          eyebrow={`${TALENT_BRANCHES[activeNode.branch].name} · ${getRealmByIndex(activeNode.minRealm).name}`}
        >
          <div
            className={`talent-sheet-hero ${activeNode.keystone || activeNode.apex ? 'is-keystone' : ''}`}
            style={{ '--branch-pigment': BRANCH_STYLE[activeNode.branch].pigment } as CSSProperties}
          >
            <div className={`talent-sheet-emblem ${activeNode.keystone || activeNode.apex ? 'is-keystone' : ''} ${activeNodeRank > 0 ? 'is-lit' : ''}`}>
              <span>{activeNode.apex ? '极' : BRANCH_STYLE[activeNode.branch].rune}</span>
            </div>
            <div className="talent-sheet-copy">
              <div className="ink-tags">
                <span className={`ink-tag ${activeNode.apex ? 'ink-tag-gold' : activeNode.keystone ? 'ink-tag-gold' : ''}`}>
                  {activeNode.apex ? '终极基石' : activeNode.keystone ? '质变星印' : `${activeNode.cost} 悟道点`}
                </span>
                {activeNode.maxRank > 1 && (
                  <span className="ink-tag ink-tag-jade num-tabular">第 {activeNodeRank} / {activeNode.maxRank} 重</span>
                )}
                {activeNodeRank >= activeNode.maxRank && <span className="ink-tag ink-tag-jade">已圆满</span>}
                {activeNode.exclusiveGroup && <span className="ink-tag ink-tag-crimson">双轨互斥</span>}
              </div>
              <p className="talent-sheet-desc">{activeNode.description}</p>
            </div>
          </div>

          {preview && <><p>悟道点 {state.talentPoints} → {preview.talentPoints}</p>
            <BuildChanges state={state} patch={preview} /></>}
          {linked.length > 0 && <div className="star-links">后续星轨
            {linked.map(n => <button key={n.id} className="ink-action" onClick={() => openSheet(`talents:node:${n.id}`)}>{n.name}</button>)}
          </div>}
          <ul className="talent-req-list num-tabular">
            <li className={state.realmIndex >= activeNode.minRealm ? 'is-met' : 'is-short'}>
              <span>境界</span>
              <strong>{getRealmByIndex(activeNode.minRealm).name}</strong>
            </li>
            {activeNode.requires && (
              <li className={hasTalent(state, activeNode.requires) ? 'is-met' : 'is-short'}>
                <span>前置</span>
                <button className="ink-action" onClick={() => openSheet(`talents:node:${activeNode.requires}`)}>{TALENT_MAP[activeNode.requires].name}</button>
              </li>
            )}
            {activeNode.requiresAny && (
              <li className={activeNode.requiresAny.some((id) => hasTalent(state, id)) ? 'is-met' : 'is-short'}>
                <span>任一星轨</span>
                <strong>{activeNode.requiresAny.map((id) => TALENT_MAP[id].name).join(' 或 ')}</strong>
              </li>
            )}
            {activeNode.requiresEarlierFork && (
              <li className={state.unlockedTalents.some((id) => TALENT_MAP[id]?.exclusiveGroup === activeNode.requiresEarlierFork) ? 'is-met' : 'is-short'}>
                <span>中段抉择</span>
                <strong>须先点亮本宫中段分叉</strong>
              </li>
            )}
            {activeNode.hybridBranches?.map((id) => {
              const invested = palaceInvestment(state, id);
              return (
                <li key={id} className={invested >= 5 ? 'is-met' : 'is-short'}>
                  <span>{TALENT_BRANCHES[id].name}</span>
                  <strong>{invested} / 5 重</strong>
                </li>
              );
            })}
            {hasStarCore(state, 'boundary_core') && !activeNode.apex && activeNodeStatus === 'available' && activeNode.requires && !hasTalent(state, activeNode.requires) && (
              <li className="is-met">
                <span>破界星核</span>
                <strong>本次可越过前置连线</strong>
              </li>
            )}
            {activeNodeStatus === 'sealed' && <li className="is-short"><span>分叉封缄</span><strong>同组另一星印已入盘，洗点后可重择</strong></li>}
            <li className={state.talentPoints >= activeNode.cost || activeNodeStatus === 'unlocked' ? 'is-met' : 'is-short'}>
              <span>悟道点</span>
              <strong>{activeNodeStatus === 'unlocked' ? '已圆满' : `${state.talentPoints} / ${activeNode.cost}`}</strong>
            </li>
          </ul>

          <div className="sheet-actions">
            {activeNodeStatus === 'dao-apex' || activeNodeStatus === 'dao-fusion' ? (
              <DaoGate id="talent_sovereign" tier={activeNodeStatus === 'dao-apex' ? 3 : 2} />
            ) : activeNodeStatus === 'unlocked' ? (
              <button type="button" className="ink-action" disabled>
                <Check size={15} aria-hidden="true" /> 已圆满
              </button>
            ) : (
              <button
                type="button"
                className={activeNodeStatus === 'available' ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={activeNodeStatus !== 'available'}
                onClick={() => handleUnlock(activeNode)}
              >
                <Sparkles size={15} aria-hidden="true" />
                {activeNodeStatus === 'available'
                  ? activeNodeRank > 0
                    ? `升至第 ${activeNodeRank + 1} 重 (${activeNode.cost}点)`
                    : `参悟点亮 (${activeNode.cost}点)`
                  : activeNodeStatus === 'realm'
                    ? `需${getRealmByIndex(activeNode.minRealm).name}`
                    : activeNodeStatus === 'prerequisite'
                      ? '前置星轨未通'
                      : activeNodeStatus === 'sealed'
                        ? '已封缄'
                        : activeNodeStatus === 'fusion'
                          ? '两宫各需五重'
                          : '悟道点不足'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {/* 上古星宿详情抽屉 */}
      {sheet && activeStar && (
        <InkSheet
          id={sheet}
          title={activeStar.name}
          eyebrow={`上古星宿 · 亲和 ${affinityMap[activeStar.id]}/${activeStar.affinity}`}
        >
          <div className="talent-sheet-hero is-keystone" style={{ '--branch-pigment': '#e5b95c' } as CSSProperties}>
            <div className={`talent-sheet-emblem is-keystone ${hasConstellation(state, activeStar.id) ? 'is-lit' : ''}`}>
              <span>{activeStar.name[0]}</span>
            </div>
            <div className="talent-sheet-copy">
              <div className="ink-tags">
                <span className="ink-tag ink-tag-gold">
                  {activeStar.palaces.map((p) => BRANCH_STYLE[p].short).join(' · ')}
                </span>
                {hasConstellation(state, activeStar.id) ? (
                  <span className="ink-tag ink-tag-jade">正在星位</span>
                ) : state.litConstellations.includes(activeStar.id) ? (
                  <span className="ink-tag">已点亮</span>
                ) : (
                  <span className="ink-tag">{CONSTELLATION_POINT_COST} 悟道点</span>
                )}
              </div>
              <p className="talent-sheet-desc">{activeStar.description}</p>
            </div>
          </div>

          <ul className="talent-req-list num-tabular">
            {activeStar.palaces.map((p) => (
              <li key={p} className="is-met">
                <span>{TALENT_BRANCHES[p].name}</span>
                <strong>已入 {palaceInvestment(state, p)} 重</strong>
              </li>
            ))}
            <li className={affinityMap[activeStar.id] >= activeStar.affinity ? 'is-met' : 'is-short'}>
              <span>双宫总亲和</span>
              <strong>{affinityMap[activeStar.id]} / {activeStar.affinity}</strong>
            </li>
            <li className="is-met">
              <span>星宿席位</span>
              <strong>{state.activeConstellations.length} / {maxConstellations} 席</strong>
            </li>
          </ul>

          <div className="sheet-actions">
            {!state.litConstellations.includes(activeStar.id) ? (
              <button
                type="button"
                className={affinityMap[activeStar.id] >= activeStar.affinity && state.talentPoints >= CONSTELLATION_POINT_COST ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={affinityMap[activeStar.id] < activeStar.affinity || state.talentPoints < CONSTELLATION_POINT_COST}
                onClick={() => {
                  if (state.lightConstellation(activeStar.id)) {
                    setLitPulseId(activeStar.id);
                    inkSynth.playBreakthrough();
                  }
                }}
              >
                <Sparkles size={15} aria-hidden="true" />
                {affinityMap[activeStar.id] < activeStar.affinity
                  ? `双宫亲和需满 ${activeStar.affinity}`
                  : state.talentPoints < CONSTELLATION_POINT_COST
                    ? `需 ${CONSTELLATION_POINT_COST} 悟道点`
                    : `点亮星宿 (${CONSTELLATION_POINT_COST}点)`}
              </button>
            ) : hasConstellation(state, activeStar.id) ? (
              <button
                type="button"
                className="ink-action"
                onClick={() => {
                  if (state.setConstellationActive(activeStar.id, false)) {
                    inkSynth.playChime(2);
                    closeSheet();
                  }
                }}
              >
                暂卸星宿
              </button>
            ) : (
              <button
                type="button"
                className={state.activeConstellations.length < maxConstellations ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={state.activeConstellations.length >= maxConstellations}
                onClick={() => {
                  if (state.setConstellationActive(activeStar.id, true)) {
                    setLitPulseId(activeStar.id);
                    inkSynth.playChime(4);
                    closeSheet();
                  }
                }}
              >
                {state.activeConstellations.length >= maxConstellations ? `星位已满 (${maxConstellations}席)` : '迎入星位'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {/* 六枚虚空星孔抽屉 */}
      {sheet === 'talents:cores' && (
        <InkSheet id="talents:cores" title="虚空星孔" eyebrow={extensions ? `已启 ${unlockedCoreSlots}/6 孔 · 已藏 ${state.ownedStarCores.length}/${STAR_CORES.length} 枚星核` : undefined}>
          {extensions ? <>
          <div className="star-core-socket-grid" data-guide="talents-cores">
            {STAR_CORE_REALMS.map((realmIdx, index) => {
              const unlocked = state.realmIndex >= realmIdx;
              const coreId = state.starCoreSockets[index];
              const core = coreId ? STAR_CORE_MAP[coreId] : null;
              const selected = activeSocketIndex === index;
              return (
                <button
                  key={index}
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={selected}
                  className={`ink-action star-socket-card ${core ? 'is-filled' : ''} ${selected ? 'is-selected' : ''}`}
                  onClick={() => setActiveSocketIndex(index)}
                >
                  <span className="star-socket-idx">第 {index + 1} 孔</span>
                  <strong>{!unlocked ? `${getRealmByIndex(realmIdx).name}启` : core ? core.name : '虚位以待'}</strong>
                  <small>{!unlocked ? '未开' : core ? core.description : '点选下方星核镶嵌'}</small>
                </button>
              );
            })}
          </div>

          <div className="star-core-tray">
            <div className="star-core-tray-head">
              <strong>为第 {activeSocketIndex + 1} 孔择核</strong>
              {state.starCoreSockets[activeSocketIndex] && (
                <button
                  type="button"
                  className="ink-action"
                  onClick={() => {
                    if (state.socketStarCore(activeSocketIndex, null)) inkSynth.playChime(2);
                  }}
                >
                  取下当前星核
                </button>
              )}
            </div>
            {state.ownedStarCores.length === 0 ? (
              <p className="sheet-empty">尚未觅得太古星核。破锁妖塔高阶妖王、胜论道群英连斩或于奇珍合炼炉可得。</p>
            ) : (
              <div className="star-core-list">
                {state.ownedStarCores.map((coreId: StarCoreId) => {
                  const core = STAR_CORE_MAP[coreId];
                  const inSlot = state.starCoreSockets.indexOf(coreId);
                  const isCurrent = inSlot === activeSocketIndex;
                  const unlocked = state.realmIndex >= STAR_CORE_REALMS[activeSocketIndex];
                  return (
                    <button
                      key={coreId}
                      type="button"
                      disabled={!unlocked || isCurrent}
                      className={`ink-action star-core-item ${isCurrent ? 'is-current' : ''}`}
                      onClick={() => {
                        if (state.socketStarCore(activeSocketIndex, coreId)) {
                          inkSynth.playChime(4);
                        }
                      }}
                    >
                      <div className="star-core-item-top">
                        <strong>{core.name}</strong>
                        <span className="ink-tag">
                          {isCurrent ? '已嵌本孔' : inSlot >= 0 ? `第 ${inSlot + 1} 孔` : '镶嵌'}
                        </span>
                      </div>
                      <p>{core.description}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          </> : <div data-guide="talents-cores"><DaoGate id="talent_sovereign" tier={1} /></div>}
        </InkSheet>
      )}

      {/* 三套星图方案与道心抽屉 */}
      {sheet === 'talents:presets' && (
        <InkSheet id="talents:presets" title="方案与道心" eyebrow="道心牵引 · 三套星图非战瞬切">
          <section className="wish-sheet-section" aria-label="道心牵引">
            <div className="wish-sheet-head">
              <strong><Compass size={14} aria-hidden="true" />道心牵引 · {wishLabel}</strong>
              <small className="num-tabular">
                {state.wishArchetype ? `更换需 ${WISH_CHANGE_SPIRIT} 神识` : '择定后偏向对应流派机缘'}
              </small>
            </div>
            <div className="wish-pills wish-sheet-pills" role="group" aria-label="选择道心流派">
              {WISH_OPTIONS.map((option) => {
                const active = state.wishArchetype === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    className="ink-action wish-pill"
                    data-archetype={option.value ?? 'none'}
                    aria-pressed={active}
                    disabled={!active && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
                    onClick={() => handleWish(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="preset-sheet-list">
            {Array.from({ length: TALENT_PRESET_LIMIT }, (_, slot) => {
              const preset = state.talentPresets[slot];
              const count = preset ? Object.values(preset.talentRanks).reduce((a, b) => a + b, 0) : 0;
              return (
                <div key={slot} className="preset-slot-card">
                  <div className="preset-slot-row">
                    <input
                      type="text"
                      maxLength={16}
                      className="ink-input preset-name-input"
                      aria-label={`方案 ${slot + 1} 名称`}
                      value={presetNames[slot] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPresetNames((prev) => prev.map((name, i) => (i === slot ? val : name)));
                      }}
                      onBlur={() => {
                        if (preset && presetNames[slot]?.trim()) {
                          state.renameTalentPreset(slot, presetNames[slot]);
                        }
                      }}
                    />
                    <span className="ink-tag num-tabular">
                      {preset ? `${count} 重 · ${preset.activeConstellations.length} 宿` : '空白'}
                    </span>
                  </div>
                  <div className="sheet-actions">
                    <button
                      type="button"
                      className="ink-action"
                      onClick={() => {
                        const label = presetNames[slot]?.trim() || `方案${PRESET_NUMERALS[slot]}`;
                        if (state.saveTalentPreset(slot, label)) {
                          inkSynth.playChime(3);
                          setStatusFlash(`已存「${label}」`);
                        }
                      }}
                    >
                      存入当前星盘
                    </button>
                    {preset && (
                      <button
                        type="button"
                        className="ink-primary"
                        onClick={() => {
                          if (state.applyTalentPreset(slot)) {
                            inkSynth.playChime(4);
                            setStatusFlash(`已切至「${preset.name}」`);
                            closeSheet();
                          }
                        }}
                      >
                        一键切换
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </InkSheet>
      )}

      {/* 归元洗点抽屉 */}
      {sheet === 'talents:respec' && (
        <InkSheet id="talents:respec" title="归元洗点" eyebrow={`返还 ${state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST} 悟道点`}>
          <p>清空本世星印并返还对应悟道点（已点亮的星宿保留）。</p>
          <dl className="sheet-metrics num-tabular">
            <div><dt>已点亮星印</dt><dd>{state.unlockedTalents.length} 枚</dd></div>
            <div><dt>消耗</dt><dd>{respecCost === 0 ? '首次免费' : `${formatNumber(respecCost)} 神识`}</dd></div>
          </dl>
          <div className="sheet-actions">
            <button type="button" className="ink-primary" disabled={!canRespec} onClick={handleRespec}>
              <RotateCcw size={14} aria-hidden="true" />
              {canRespec ? '确认洗点' : '神识不足'}
            </button>
            <button type="button" className="ink-action" onClick={closeSheet}>保留</button>
          </div>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
