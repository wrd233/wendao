import { useEffect, useState, type CSSProperties } from 'react';
import { Check, Compass, Flame, Lock, RotateCcw, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { DEDUCTION_SPIRIT_COST } from '../../data/attributes';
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
  branchInvestment, deductionTalentCost,
  hasTalent,
  talentRespecCost,
  talentUnlockStatus,
} from '../../engine/talentEngine';
import { useGameStore } from '../../store/useGameStore';
import type { ArchetypeTag } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { InkSheet } from '../modals/InkSheet';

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

const branchOrder = Object.keys(TALENT_BRANCHES) as TalentBranch[];
const branches = Object.fromEntries(branchOrder.map((branch) => [branch, TALENT_NODES.filter((node) => node.branch === branch)])) as Record<TalentBranch, TalentNode[]>;

const WISH_OPTIONS: ReadonlyArray<{ value: ArchetypeTag | null; label: string }> = [
  { value: null, label: '随缘' },
  { value: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', label: ARCHETYPE_LABEL.universal },
];

export function TalentsPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [branch, setBranch] = useState<TalentBranch>('path');
  const [litPulseId, setLitPulseId] = useState<string | null>(null);
  const [enlightFlash, setEnlightFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!litPulseId) return;
    const timer = window.setTimeout(() => setLitPulseId(null), 950);
    return () => window.clearTimeout(timer);
  }, [litPulseId]);

  useEffect(() => {
    if (!enlightFlash) return;
    const timer = window.setTimeout(() => setEnlightFlash(null), 2200);
    return () => window.clearTimeout(timer);
  }, [enlightFlash]);

  const conversionCost = deductionTalentCost(state);
  const exchangesRemaining = state.deductionTalentExchanges < DEDUCTION_EXCHANGE_LIMIT && state.talentPointsEarned < TALENT_POINT_LIMIT;
  const canBurnSpirit = state.spirit >= DEDUCTION_SPIRIT_COST;
  const canConvertNow = state.realmIndex >= 1 && exchangesRemaining && state.deductionPoints >= conversionCost;
  const canEnlighten = canBurnSpirit || canConvertNow;

  const respecCost = talentRespecCost(state);
  const canRespec = state.unlockedTalents.length > 0 && state.spirit >= respecCost;
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;

  const activeNodeId = sheet?.startsWith('talents:node:') ? sheet.slice('talents:node:'.length) : null;
  const activeNode = activeNodeId ? TALENT_MAP[activeNodeId] : null;
  const activeNodeStatus = activeNode ? talentUnlockStatus(state, activeNode) : null;

  // Unified one-click 燃念悟道: burns Spirit into starlight deduction & immediately crystallizes a talent point when ready.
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
      fresh.talentPointsEarned < TALENT_POINT_LIMIT
    ) {
      gainedPoint = state.convertDeductionToTalentPoint();
    }

    if (!burned && !gainedPoint) return;

    if (gainedPoint) {
      inkSynth.playBreakthrough();
      setEnlightFlash('星光凝成 · 悟道点 +1');
    } else {
      inkSynth.playChime(4);
      const after = useGameStore.getState();
      const delta = after.deductionPoints - beforeDeduce;
      setEnlightFlash(`神识化星 +${delta.toFixed(1)} · 神识与气运精进`);
    }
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

  const nodes = branches[branch];
  const style = BRANCH_STYLE[branch];
  const common = nodes.filter((node) => !node.exclusiveGroup);
  const coords = Object.fromEntries(nodes.map((node) => {
    const index = common.indexOf(node);
    if (branch === 'hybrid') return [node.id, { x: 21 + index % 3 * 29, y: index < 3 ? 29 : 69 }];
    if (node.exclusiveGroup) {
      const first = nodes.find((entry) => entry.exclusiveGroup === node.exclusiveGroup) === node;
      return [node.id, { x: first ? 18 : 82, y: 43 }];
    }
    return [node.id, { x: index % 2 === 0 ? 43 : 57, y: 10 + index * (80 / (common.length - 1)) }];
  }));

  const constellation = (
    <div className="talent-canvas talent-v5-stars" style={{
      '--branch-pigment': style.pigment, '--branch-glow': `${style.pigment}55`,
    } as CSSProperties}>
      <svg className="talent-lines-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {nodes.map((node) => {
          const from = node.requires && coords[node.requires];
          const to = coords[node.id];
          if (!from) return null;
          const status = talentUnlockStatus(state, node);
          return <line key={node.id} x1={from.x} y1={from.y} x2={to.x} y2={to.y}
            className={`talent-edge ${status === 'unlocked' ? 'is-lit' : status === 'available' ? 'is-ready' : 'is-locked'}`}
            vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {nodes.map((node) => {
        const point = coords[node.id];
        const status = talentUnlockStatus(state, node);
        const sealed = status === 'sealed';
        return (
          <button key={node.id} type="button" data-status={status}
            className={`ink-action talent-star-node ${node.keystone ? 'is-keystone' : ''} ${litPulseId === node.id ? 'is-just-lit' : ''}`}
            style={{ left: `${point.x}%`, top: `${point.y}%` }}
            onClick={() => openSheet(`talents:node:${node.id}`)}
            aria-label={`${node.name}，${sealed ? '已封缄' : status === 'unlocked' ? '已点亮' : '查看星印'}`}>
            <span className="talent-star-ring" aria-hidden="true"><span className="talent-star-core">
              {status === 'unlocked' ? <Check size={15} /> : sealed || status === 'realm' || status === 'fusion'
                ? <Lock size={13} /> : <span className="talent-star-rune">{style.rune}</span>}
            </span></span>
            <span className="talent-star-label"><strong>{node.name}</strong>{sealed && <small>封缄</small>}</span>
          </button>
        );
      })}
    </div>
  );

  const statusBar = (
    <>
      <span className="ink-tag ink-tag-gold talent-points-pill num-tabular">
        <Sparkles size={13} aria-hidden="true" />
        悟道点 <strong>{state.talentPoints}</strong>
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

  return (
    <SceneFrame variant="talents" title="问道星盘" status={statusBar}>
      <div className="talent-stage">
        <div className="talent-control-bar">
          <div className="talent-control-actions">
            <button
              type="button"
              className={`ink-action talent-convert-btn ${canBurnSpirit ? 'glow-jade-action' : ''}`}
              disabled={!canEnlighten}
              onClick={handleEnlighten}
              title="将神识化作星光与悟道点，并提升神识与气运"
            >
              <Flame size={14} aria-hidden="true" />
              <span>燃念悟道</span>
              <small className="num-tabular">{enlightenSub}</small>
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
          </div>

          <div className="wish-strip talent-wish-strip" role="group" aria-label="道心牵引">
            <span className="wish-label">
              <Compass size={13} aria-hidden="true" />道心
            </span>
            <div className="wish-pills">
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
                    title={state.wishArchetype && !active ? `更换需 ${WISH_CHANGE_SPIRIT} 神识` : undefined}
                    onClick={() => handleWish(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {enlightFlash && <p className="sr-only" role="status">{enlightFlash}</p>}

        <div ref={horizontalWheelRef} className="talent-v5-tabs" role="group" aria-label="切换星域" data-local-scroll>
          {branchOrder.map((id) => (
            <button key={id} type="button" aria-pressed={branch === id} className="ink-action talent-branch-pill"
              style={{ '--branch-pigment': BRANCH_STYLE[id].pigment } as CSSProperties}
              onClick={() => { setBranch(id); inkSynth.playChime(1); }}>{BRANCH_STYLE[id].short}</button>
          ))}
        </div>
        {constellation}
      </div>

      {sheet && activeNode && activeNodeStatus && (
        <InkSheet
          id={sheet}
          title={activeNode.name}
          eyebrow={`${TALENT_BRANCHES[activeNode.branch].name} · ${getRealmByIndex(activeNode.minRealm).name}`}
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
                  {activeNode.keystone ? '质变星印' : `${activeNode.cost} 悟道点`}
                </span>
                {activeNodeStatus === 'unlocked' && <span className="ink-tag ink-tag-jade">已参悟</span>}
              </div>
              <p className="talent-sheet-desc">
                {activeNode.description}
              </p>
            </div>
          </div>

          <ul className="talent-req-list num-tabular">
            <li className={state.realmIndex >= activeNode.minRealm ? 'is-met' : 'is-short'}>
              <span>境界</span>
              <strong>{getRealmByIndex(activeNode.minRealm).name}</strong>
            </li>
            {activeNode.requires && (
              <li className={hasTalent(state, activeNode.requires) ? 'is-met' : 'is-short'}>
                <span>前置</span>
                <strong>{TALENT_MAP[activeNode.requires].name}</strong>
              </li>
            )}
            {activeNode.hybridBranches?.map((id) => (
              <li key={id}><span>{TALENT_BRANCHES[id].name}</span><strong>{branchInvestment(state.unlockedTalents, id)} / 3 星</strong></li>
            ))}
            {activeNodeStatus === 'sealed' && <li>另一星印已点亮，洗点后可重选。</li>}
            <li className={state.talentPoints >= activeNode.cost || activeNodeStatus === 'unlocked' ? 'is-met' : 'is-short'}>
              <span>悟道点</span>
              <strong>{activeNodeStatus === 'unlocked' ? '已入盘' : `${state.talentPoints} / ${activeNode.cost}`}</strong>
            </li>
          </ul>

          <div className="sheet-actions">
            {activeNodeStatus === 'unlocked' ? (
              <button type="button" className="ink-action" disabled>
                <Check size={15} aria-hidden="true" /> 已参悟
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
                  ? `参悟点亮 (${activeNode.cost}点)`
                  : activeNodeStatus === 'realm'
                    ? `需${getRealmByIndex(activeNode.minRealm).name}`
                    : activeNodeStatus === 'prerequisite'
                      ? `先悟${TALENT_MAP[activeNode.requires!].name}`
                      : activeNodeStatus === 'sealed' ? '已封缄' : activeNodeStatus === 'fusion' ? '两系各需三星' : '悟道点不足'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'talents:respec' && (
        <InkSheet id="talents:respec" title="归元洗点" eyebrow={`返还 ${state.talentPointsEarned} 悟道点`}>
          <p>清空本世星印并全额返还悟道点。</p>
          <dl className="sheet-metrics num-tabular">
            <div><dt>已点亮</dt><dd>{state.unlockedTalents.length} 枚</dd></div>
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
