import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Check, Compass, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { getRealmByIndex } from '../../data/realms';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import {
  DEDUCTION_EXCHANGE_LIMIT,
  TALENT_BRANCHES,
  TALENT_MAP,
  TALENT_NODES,
  TALENT_POINT_LIMIT,
  WISH_CHANGE_SPIRIT,
  type TalentBranch,
  type TalentNode,
} from '../../data/talents';
import {
  deductionTalentCost,
  hasTalent,
  primaryTalentWish,
  talentRespecCost,
  talentUnlockStatus,
} from '../../engine/talentEngine';
import { useGameStore } from '../../store/useGameStore';
import type { ArchetypeTag } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';

type SideBranch = Exclude<TalentBranch, 'path'>;

interface StarCoord {
  x: number;
  y: number;
}

const SIDE_BRANCH_ORDER: readonly SideBranch[] = ['cave', 'sword', 'alchemy', 'fortune', 'spirit'];

const BRANCH_STYLE: Record<TalentBranch, { short: string; motif: string; pigment: string; glow: string; rune: string }> = {
  path: { short: '主干', motif: '大道脊柱 · 贯通诸境', pigment: '#f3cb74', glow: '#f3cb7455', rune: '道' },
  cave: { short: '洞天', motif: '五方阵眼 · 洞天即身', pigment: '#6fd8b4', glow: '#5fcfa855', rune: '阵' },
  sword: { short: '剑道', motif: '青锋伐戮 · 剑意无垠', pigment: '#7fd4f5', glow: '#6cc8ee55', rune: '剑' },
  alchemy: { short: '丹毒', motif: '丹火异煞 · 以煞养道', pigment: '#c397f7', glow: '#b280ee55', rune: '丹' },
  fortune: { short: '天机', motif: '气运筹算 · 气运加身', pigment: '#f2c464', glow: '#eab44c55', rune: '机' },
  spirit: { short: '神念', motif: '万念分身 · 万念归一', pigment: '#9da4fa', glow: '#8b92f055', rune: '念' },
};

const WISH_OPTIONS: ReadonlyArray<{ value: ArchetypeTag | null; label: string }> = [
  { value: null, label: '随缘' },
  { value: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', label: ARCHETYPE_LABEL.universal },
];

const PATH_COORDS: readonly StarCoord[] = [
  { x: 50, y: 89 },
  { x: 35, y: 76 },
  { x: 64, y: 63 },
  { x: 36, y: 50 },
  { x: 64, y: 37 },
  { x: 36, y: 24 },
  { x: 50, y: 11 },
];

const SIDE_COORDS: Record<SideBranch, readonly StarCoord[]> = {
  cave: [
    { x: 14, y: 72 },
    { x: 32, y: 42 },
    { x: 51, y: 66 },
    { x: 69, y: 38 },
    { x: 86, y: 26 },
  ],
  sword: [
    { x: 13, y: 74 },
    { x: 31, y: 56 },
    { x: 49, y: 44 },
    { x: 68, y: 32 },
    { x: 86, y: 22 },
  ],
  alchemy: [
    { x: 14, y: 68 },
    { x: 32, y: 38 },
    { x: 50, y: 62 },
    { x: 68, y: 36 },
    { x: 86, y: 26 },
  ],
  fortune: [
    { x: 14, y: 70 },
    { x: 32, y: 52 },
    { x: 51, y: 34 },
    { x: 69, y: 54 },
    { x: 86, y: 24 },
  ],
  spirit: [
    { x: 14, y: 66 },
    { x: 32, y: 36 },
    { x: 50, y: 56 },
    { x: 68, y: 30 },
    { x: 86, y: 24 },
  ],
};

function defaultSideBranch(unlocked: string[], wish: ArchetypeTag | null): SideBranch {
  for (const branch of SIDE_BRANCH_ORDER) {
    if (unlocked.some((id) => TALENT_MAP[id]?.branch === branch)) return branch;
  }
  if (wish) {
    const match = SIDE_BRANCH_ORDER.find((branch) => TALENT_BRANCHES[branch].archetype === wish);
    if (match) return match;
  }
  return 'sword';
}

export function TalentsPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [sideBranch, setSideBranch] = useState<SideBranch>(() => defaultSideBranch(state.unlockedTalents, state.wishArchetype));
  const [mobileBranch, setMobileBranch] = useState<TalentBranch>(() =>
    hasTalent(state, 'path_breath') ? defaultSideBranch(state.unlockedTalents, state.wishArchetype) : 'path',
  );
  const [litPulseId, setLitPulseId] = useState<string | null>(null);

  useEffect(() => {
    if (!litPulseId) return;
    const timer = window.setTimeout(() => setLitPulseId(null), 950);
    return () => window.clearTimeout(timer);
  }, [litPulseId]);

  const nodesByBranch = useMemo(() => {
    const grouped: Record<TalentBranch, TalentNode[]> = {
      path: [],
      cave: [],
      sword: [],
      alchemy: [],
      fortune: [],
      spirit: [],
    };
    for (const node of TALENT_NODES) grouped[node.branch].push(node);
    return grouped;
  }, []);

  const conversionCost = deductionTalentCost(state);
  const canConvert =
    state.realmIndex >= 1 &&
    state.deductionPoints >= conversionCost &&
    state.deductionTalentExchanges < DEDUCTION_EXCHANGE_LIMIT &&
    state.talentPointsEarned < TALENT_POINT_LIMIT;

  const respecCost = talentRespecCost(state);
  const canRespec = state.unlockedTalents.length > 0 && state.spirit >= respecCost;
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;
  const mainWish = primaryTalentWish(state);

  const activeNodeId = sheet?.startsWith('talents:node:') ? sheet.slice('talents:node:'.length) : null;
  const activeNode = activeNodeId ? TALENT_MAP[activeNodeId] : null;
  const activeNodeStatus = activeNode ? talentUnlockStatus(state, activeNode) : null;

  function branchStats(branch: TalentBranch) {
    const nodes = nodesByBranch[branch];
    const lit = nodes.filter((node) => hasTalent(state, node.id)).length;
    const ready = nodes.some((node) => talentUnlockStatus(state, node) === 'available');
    return { lit, total: nodes.length, ready };
  }

  function handleSelectSide(branch: SideBranch) {
    setSideBranch(branch);
    setMobileBranch(branch);
    inkSynth.playChime(1);
  }

  function handleConvert() {
    if (!state.convertDeductionToTalentPoint()) return;
    inkSynth.playChime(4);
  }

  function handleWish(next: ArchetypeTag | null) {
    if (state.wishArchetype === next) return;
    if (state.setWishArchetype(next)) inkSynth.playChime(next ? 3 : 1);
  }

  function handleUnlock(node: TalentNode) {
    if (!state.unlockTalent(node.id)) return;
    setLitPulseId(node.id);
    if (node.keystone) inkSynth.playBreakthrough();
    else inkSynth.playChime(node.branch === 'path' ? 3 : 4);
    closeSheet();
  }

  function handleRespec() {
    if (!state.respecTalents()) return;
    inkSynth.playChime(2);
    closeSheet();
  }

  function renderConstellation(branch: TalentBranch, coords: readonly StarCoord[], compactSpine = false) {
    const nodes = nodesByBranch[branch];
    const style = BRANCH_STYLE[branch];
    const rootUnlocked = hasTalent(state, 'path_breath');

    return (
      <div
        className={`talent-canvas ${compactSpine ? 'is-spine' : 'is-side'}`}
        style={{ '--branch-pigment': style.pigment, '--branch-glow': style.glow } as CSSProperties}
      >
        <svg className="talent-lines-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {/* Decorative celestial rings */}
          {!compactSpine && (
            <>
              <circle cx="86" cy="24" r="14" className="talent-constellation-halo" vectorEffect="non-scaling-stroke" />
              <circle cx="86" cy="24" r="22" className="talent-constellation-halo is-outer" vectorEffect="non-scaling-stroke" />
            </>
          )}
          {/* Root tether for side branches */}
          {!compactSpine && coords[0] && (
            <line
              x1="0"
              y1={coords[0].y + 8}
              x2={coords[0].x}
              y2={coords[0].y}
              className={`talent-edge ${rootUnlocked ? 'is-ready' : 'is-locked'}`}
              vectorEffect="non-scaling-stroke"
            />
          )}
          {nodes.map((node, index) => {
            if (index === 0) return null;
            const prev = coords[index - 1];
            const curr = coords[index];
            const prevLit = hasTalent(state, nodes[index - 1].id);
            const currStatus = talentUnlockStatus(state, node);
            const edgeState = currStatus === 'unlocked'
              ? 'is-lit'
              : prevLit && (currStatus === 'available' || currStatus === 'points')
                ? 'is-ready'
                : 'is-locked';
            return (
              <line
                key={`${nodes[index - 1].id}-${node.id}`}
                x1={prev.x}
                y1={prev.y}
                x2={curr.x}
                y2={curr.y}
                className={`talent-edge ${edgeState}`}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {!compactSpine && (
          <div className={`talent-root-anchor ${rootUnlocked ? 'is-lit' : ''}`} aria-hidden="true">
            <span>{rootUnlocked ? '一炁已通' : '需先悟「一炁开天」'}</span>
          </div>
        )}

        {nodes.map((node, index) => {
          const coord = coords[index];
          const status = talentUnlockStatus(state, node);
          const isLit = status === 'unlocked';
          const isReady = status === 'available';
          const isPulse = litPulseId === node.id;
          const realmName = getRealmByIndex(node.minRealm).name;

          return (
            <button
              key={node.id}
              type="button"
              className={`talent-star-node ${node.keystone ? 'is-keystone' : ''} ${isPulse ? 'is-just-lit' : ''}`}
              data-status={status}
              style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
              onClick={() => openSheet(`talents:node:${node.id}`)}
              aria-label={`${node.name}，${TALENT_BRANCHES[node.branch].name}，${node.keystone ? '终极质变大节点，' : ''}${
                isLit ? '已参悟' : isReady ? `可参悟，消耗 ${node.cost} 悟道点` : `未解锁，需 ${realmName}`
              }`}
            >
              <span className="talent-star-ring" aria-hidden="true">
                <span className="talent-star-core">
                  {isLit ? (
                    <Check size={node.keystone ? 17 : 13} strokeWidth={2.6} />
                  ) : status === 'realm' || status === 'prerequisite' ? (
                    <Lock size={node.keystone ? 14 : 11} />
                  ) : (
                    <span className="talent-star-rune">{node.keystone ? style.rune : node.cost}</span>
                  )}
                </span>
              </span>
              <span className="talent-star-label">
                <strong>{node.name}</strong>
                {!isLit && (
                  <small className="num-tabular">
                    {status === 'realm' ? realmName.slice(0, 2) : `${node.cost}点`}
                  </small>
                )}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  const activeSideMeta = BRANCH_STYLE[sideBranch];
  const activeSideStats = branchStats(sideBranch);
  const pathStats = branchStats('path');

  const statusBar = (
    <>
      <span className="ink-tag ink-tag-gold talent-points-pill num-tabular">
        <Sparkles size={13} aria-hidden="true" />
        <TermText text="悟道点" />
        <strong>{state.talentPoints}</strong>
        <small>/{state.talentPointsEarned}</small>
      </span>
      <span className="ink-tag num-tabular">
        已悟 {state.unlockedTalents.length}/{TALENT_NODES.length}
      </span>
      {pendingPicks > 0 && (
        <button
          type="button"
          className="ink-action glow-gold-ready talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />
          天机择宝 ×{pendingPicks}
        </button>
      )}
    </>
  );

  return (
    <SceneFrame variant="talents" title="问道天赋星盘" status={statusBar}>
      <div className="talent-stage">
        <div className="talent-control-bar">
          <div className="talent-control-actions">
            <button
              type="button"
              className={`ink-action talent-convert-btn ${canConvert ? 'glow-jade-action' : ''}`}
              disabled={!canConvert}
              onClick={handleConvert}
              title={`消耗 ${conversionCost} 推演点换取 1 悟道点（当前推演点 ${formatNumber(state.deductionPoints)}）`}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>万念化悟道点</span>
              <small className="num-tabular">
                {state.deductionTalentExchanges >= DEDUCTION_EXCHANGE_LIMIT
                  ? '已满'
                  : `${conversionCost}推演 · ${state.deductionTalentExchanges}/${DEDUCTION_EXCHANGE_LIMIT}`}
              </small>
            </button>

            <button
              type="button"
              className="ink-action talent-respec-btn"
              disabled={!state.unlockedTalents.length}
              onClick={() => openSheet('talents:respec')}
              title={respecCost ? `洗点返还全部悟道点，需 ${respecCost} 神识` : '本世首次洗点免费'}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>归元洗点</span>
              <small className="num-tabular">{respecCost ? `${respecCost}神识` : '免费'}</small>
            </button>
          </div>

          <div className="wish-strip talent-wish-strip" role="group" aria-label="本世道心牵引">
            <span className="wish-label">
              <Compass size={14} aria-hidden="true" />
              <TermText text="道心牵引" />
            </span>
            <div className="wish-pills">
              {WISH_OPTIONS.map((option) => {
                const active = state.wishArchetype === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    className="wish-pill"
                    data-archetype={option.value ?? 'none'}
                    aria-pressed={active}
                    disabled={!active && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
                    title={state.wishArchetype && !active ? `更换牵引需 ${WISH_CHANGE_SPIRIT} 神识` : undefined}
                    onClick={() => handleWish(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile 6-branch switcher (hidden on wide desktop where spine + side split) */}
        <div className="talent-mobile-tabs" role="tablist" aria-label="切换星盘分枝">
          {(['path', ...SIDE_BRANCH_ORDER] as const).map((branch) => {
            const meta = BRANCH_STYLE[branch];
            const info = branchStats(branch);
            const selected = mobileBranch === branch;
            return (
              <button
                key={branch}
                type="button"
                role="tab"
                aria-selected={selected}
                className="talent-branch-pill"
                style={{ '--branch-pigment': meta.pigment } as CSSProperties}
                onClick={() => {
                  setMobileBranch(branch);
                  if (branch !== 'path') setSideBranch(branch);
                  inkSynth.playChime(1);
                }}
              >
                <span>{meta.short}</span>
                <em className="num-tabular">{info.lit}/{info.total}</em>
                {info.ready && <i className="talent-pill-dot" aria-label="有可点亮星点" />}
              </button>
            );
          })}
        </div>

        <div className="talent-constellation-grid" data-mobile-branch={mobileBranch}>
          {/* Spine column: always shown on desktop, toggled on mobile */}
          <section
            className={`talent-pane talent-spine-pane ${mobileBranch === 'path' ? 'is-mobile-active' : ''}`}
            aria-label="主干大道星枝"
          >
            <header className="talent-pane-head">
              <div>
                <h3>主干大道</h3>
                <span className="talent-pane-sub">{BRANCH_STYLE.path.motif}</span>
              </div>
              <span className="ink-tag ink-tag-gold num-tabular">{pathStats.lit}/{pathStats.total}</span>
            </header>
            {renderConstellation('path', PATH_COORDS, true)}
          </section>

          {/* Side branch column */}
          <section
            className={`talent-pane talent-side-pane ${mobileBranch !== 'path' ? 'is-mobile-active' : ''}`}
            aria-label={`${TALENT_BRANCHES[sideBranch].name}星枝`}
          >
            <header className="talent-pane-head is-side">
              <div className="talent-side-tabs" role="tablist" aria-label="切换五大旁系星枝">
                {SIDE_BRANCH_ORDER.map((branch) => {
                  const meta = BRANCH_STYLE[branch];
                  const info = branchStats(branch);
                  const selected = sideBranch === branch;
                  return (
                    <button
                      key={branch}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      className="talent-branch-pill"
                      style={{ '--branch-pigment': meta.pigment } as CSSProperties}
                      onClick={() => handleSelectSide(branch)}
                    >
                      <span>{meta.short}</span>
                      <em className="num-tabular">{info.lit}/{info.total}</em>
                      {info.ready && <i className="talent-pill-dot" aria-label="有可点亮星点" />}
                    </button>
                  );
                })}
              </div>
              <div className="talent-side-caption">
                <strong style={{ color: activeSideMeta.pigment }}>{TALENT_BRANCHES[sideBranch].name}</strong>
                <span>{activeSideMeta.motif}</span>
                <em className="num-tabular">{activeSideStats.lit}/{activeSideStats.total}</em>
              </div>
            </header>

            {renderConstellation(sideBranch, SIDE_COORDS[sideBranch], false)}

            <footer className="talent-pane-foot">
              <span>点击任意星印查勘前置并参悟；末端菱形大星印为<strong>质变星印</strong>。</span>
              {mainWish && (
                <span className="talent-main-wish">
                  当前主修感应：<b>{ARCHETYPE_LABEL[mainWish]}</b>
                </span>
              )}
            </footer>
          </section>
        </div>
      </div>

      {sheet && activeNode && activeNodeStatus && (
        <InkSheet
          id={sheet}
          title={activeNode.name}
          eyebrow={`${TALENT_BRANCHES[activeNode.branch].name} · ${activeNode.keystone ? '终极质变星印' : '星盘星点'} · ${getRealmByIndex(activeNode.minRealm).name}`}
        >
          <div
            className={`talent-sheet-hero ${activeNode.keystone ? 'is-keystone' : ''}`}
            style={{ '--branch-pigment': BRANCH_STYLE[activeNode.branch].pigment } as CSSProperties}
          >
            <div className={`talent-sheet-emblem ${activeNode.keystone ? 'is-keystone' : ''} ${activeNodeStatus === 'unlocked' ? 'is-lit' : ''}`}>
              <span>{BRANCH_STYLE[activeNode.branch].rune}</span>
            </div>
            <div className="talent-sheet-copy">
              <div className="ink-tags">
                <span className={`ink-tag ${activeNode.keystone ? 'ink-tag-gold' : ''}`}>
                  {activeNode.keystone ? '质变大节点' : '基础星点'}
                </span>
                <span className="ink-tag num-tabular">消耗 {activeNode.cost} 悟道点</span>
                {activeNodeStatus === 'unlocked' && <span className="ink-tag ink-tag-jade">已参悟点亮</span>}
              </div>
              <p className="talent-sheet-desc">
                <TermText text={activeNode.description} />
              </p>
            </div>
          </div>

          <ul className="talent-req-list num-tabular">
            <li className={state.realmIndex >= activeNode.minRealm ? 'is-met' : 'is-short'}>
              <span>境界要求</span>
              <strong>{getRealmByIndex(activeNode.minRealm).name}（{state.realmIndex >= activeNode.minRealm ? '已达标' : '未达标'}）</strong>
            </li>
            {activeNode.requires && (
              <li className={hasTalent(state, activeNode.requires) ? 'is-met' : 'is-short'}>
                <span>前置星印</span>
                <strong>
                  {TALENT_MAP[activeNode.requires].name}（{hasTalent(state, activeNode.requires) ? '已点亮' : '未参悟'}）
                </strong>
              </li>
            )}
            <li className={state.talentPoints >= activeNode.cost || activeNodeStatus === 'unlocked' ? 'is-met' : 'is-short'}>
              <span>悟道点储备</span>
              <strong>
                {activeNodeStatus === 'unlocked' ? '已消耗入盘' : `${state.talentPoints} / ${activeNode.cost} 点`}
              </strong>
            </li>
          </ul>

          <div className="sheet-actions">
            {activeNodeStatus === 'unlocked' ? (
              <button type="button" className="ink-action" disabled>
                <Check size={15} aria-hidden="true" /> 已参悟点亮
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
                  ? `参悟点亮（消耗 ${activeNode.cost} 悟道点）`
                  : activeNodeStatus === 'realm'
                    ? `需先突破至${getRealmByIndex(activeNode.minRealm).name}`
                    : activeNodeStatus === 'prerequisite'
                      ? `需先点亮【${TALENT_MAP[activeNode.requires!].name}】`
                      : `悟道点不足（需 ${activeNode.cost} 点）`}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'talents:respec' && (
        <InkSheet
          id="talents:respec"
          title="归元洗点 · 重演星盘"
          eyebrow={`返还全部 ${state.talentPointsEarned} 悟道点`}
        >
          <p>
            <TermText text="洗点将清空本世已点亮的全部星印，并全额返还悟道点以便改换流派构筑。" />
          </p>
          <dl className="sheet-metrics num-tabular">
            <div>
              <dt>当前已点亮</dt>
              <dd>{state.unlockedTalents.length} 枚星印</dd>
            </div>
            <div>
              <dt>洗点消耗</dt>
              <dd>{respecCost === 0 ? '本世首次免费' : `${formatNumber(respecCost)} 神识（当前 ${formatNumber(state.spirit)}）`}</dd>
            </div>
          </dl>
          <div className="sheet-actions">
            <button
              type="button"
              className="ink-primary"
              disabled={!canRespec}
              onClick={handleRespec}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {canRespec ? '确认归元洗点' : `神识不足（需 ${formatNumber(respecCost)}）`}
            </button>
            <button type="button" className="ink-action" onClick={closeSheet}>暂且保留</button>
          </div>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
