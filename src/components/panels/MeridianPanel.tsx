import type { QuestRoute } from '../../engine/questEngine';
import { DaoGate } from '../layout/SingularityEntry';
import { extraordinaryMeridiansUnlocked, regularMeridiansUnlocked } from '../../engine/progressionUnlocks';
import { hasGreaterMeridianRoute } from '../../engine/meridianEngine';
import { singularityActive } from '../../data/singularities';
import { useEffect, useRef, useState } from 'react';
import { Activity, Droplets, Flame, Hexagon, Sparkles, Swords, Wind, Zap } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { REALM_VERSES } from '../../data/lore';
import {
  ALL_MERIDIANS,
  EXTRAORDINARY_MERIDIANS,
  GREATER_MERIDIAN_ROUTES,
  MERIDIAN_NODES,
  REGULAR_MERIDIANS,
  type GreaterMeridianRoute,
} from '../../data/meridians';
import { getRealmByIndex, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryEngine';
import { canUnlockMeridian, meridianOverclockAttributes, meridianOverclockCost } from '../../engine/meridianEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { meditationGain, nextSecondQi, temperBody as previewTemper } from '../../engine/progressionEngine';
import { cultivationGoal } from '../../engine/attentionEngine';
import { useGameStore } from '../../store/useGameStore';
import type { StatId, StatModifier } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { CombatLedger } from '../layout/CombatLedger';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { DantianVessel } from '../visuals/DantianVessel';

type MeridianLayer = 'small' | 'regular' | 'extraordinary';

const STAT_LABELS: Partial<Record<StatId, string>> = {
  qiPerSec: '吐纳灵气',
  swordDamage: '飞剑伤害',
  swordCount: '飞剑数量',
  swordAttackSpeed: '飞剑攻速',
  critChance: '暴击率',
  spiritPerSec: '神识恢复',
  spiritMax: '神识底蕴',
  alchemyQualityBonus: '成丹率',
  thunderDamageMultiplier: '落雷伤害',
  dropRateMultiplier: '寻珍掉率',
};

const ROUTE_ORDER: readonly GreaterMeridianRoute[] = ['sword', 'gathering', 'body', 'thunder'];

function describeModifier({ stat, bucket, value }: StatModifier): string {
  const percentage = bucket === 'additive' || stat === 'critChance' || stat === 'alchemyQualityBonus';
  const perSecond = bucket === 'flat' && (stat === 'spiritPerSec' || stat === 'qiPerSec');
  const amount = percentage ? `+${Math.round(value * 100)}%` : bucket === 'more' ? `×${value}` : `+${value}`;
  return `${STAT_LABELS[stat] ?? '修为'} ${amount}${perSecond ? '/秒' : ''}`;
}

export function MeridianPanel({ onBreakthrough, onGuide }: { onBreakthrough: () => void; onGuide: (route: QuestRoute) => void }) {
  const state = useGameStore();
  const { sheet, guide, openSheet } = useSceneUi();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const income = nextSecondQi(state, stats.qiPerSec);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const goal = cultivationGoal(state, stats.caveQiPerSec);
  const canBreakthrough = goal.ready;
  const overflowQi = overflowQiAmount(state);
  const showTemper = state.qi >= realm.qiCap || state.bodyTemperExp > 0;

  const [layer, setLayer] = useState<MeridianLayer>('small');
  const [lastOpening, setLastOpening] = useState('');
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [temperNote, setTemperNote] = useState<string | null>(null);
  const temperNoteTimeout = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(temperNoteTimeout.current), []);
  const meditate = useRef<HTMLButtonElement>(null);

  const showRegularTab = regularMeridiansUnlocked(state);
  const showExtraTab = extraordinaryMeridiansUnlocked(state);

  useEffect(() => {
    if (guide?.anchor === 'meridian-regular' && showRegularTab) setLayer('regular');
    else if ((guide?.anchor === 'meridian-extraordinary' || guide?.anchor === 'meridian-great_cycle') && showExtraTab) setLayer('extraordinary');
  }, [guide, showRegularTab, showExtraTab]);
  const activeLayer: MeridianLayer =
    guide?.anchor?.startsWith('meridian-') && MERIDIAN_NODES.some((n) => `meridian-${n.id}` === guide.anchor)
      ? 'small'
      : layer === 'regular' && !showRegularTab || layer === 'extraordinary' && !showExtraTab ? 'small' : layer;
  const visibleNodes =
    activeLayer === 'regular'
      ? REGULAR_MERIDIANS
      : activeLayer === 'extraordinary'
        ? EXTRAORDINARY_MERIDIANS
        : MERIDIAN_NODES;
  const visibleNodeMap = new Map(visibleNodes.map((n) => [n.id, n]));

  const inspected = ALL_MERIDIANS.find((node) => node.id === (hovered ?? focused));
  const unlocked = new Set(state.unlockedMeridians);
  const cycleOpen = unlocked.has('small_cycle');
  const greatCycleOpen = unlocked.has('great_cycle');
  const canPrepareRoute = showExtraTab && state.carriedProofId === 'meridian_innate';
  const showRoutes = state.realmIndex >= 5;

  const overclockUnlocked = showExtraTab;
  const overclockLevel = state.meridianOverclockLevel;
  const overclockCost = meridianOverclockCost(overclockLevel, state);
  const currOverclock = meridianOverclockAttributes(state);
  const nextOverclock = meridianOverclockAttributes({ ...state, meridianOverclockLevel: overclockLevel + 1 });
  const canOverclock = overclockUnlocked && cycleOpen && state.qi >= overclockCost.qi && state.spirit >= overclockCost.spirit;
  const focusAttrKey = state.meridianFlowFocus === 'qi' ? 'qiPower' : state.meridianFlowFocus === 'sword' ? 'swordDao' : 'spiritSense';
  const focusAttrLabel = ATTRIBUTE_LABELS[focusAttrKey];
  const focusDelta = nextOverclock[focusAttrKey] - currOverclock[focusAttrKey];

  function handleOverclock() {
    if (state.overclockMeridian()) inkSynth.playChime(4);
  }

  function handleDirectTemper() {
    const next = previewTemper(state, 1);
    if (!next) return;
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    inkSynth.playChime(4);
    const dq = Math.max(0.1, after.qiPower.value - before.qiPower.value);
    const dp = Math.max(0.1, after.physique.value - before.physique.value);
    setTemperNote(`灵力 +${dq < 10 ? dq.toFixed(1) : formatNumber(dq)} · 根骨 +${dp < 10 ? dp.toFixed(1) : formatNumber(dp)}`);
    window.clearTimeout(temperNoteTimeout.current);
    temperNoteTimeout.current = window.setTimeout(() => setTemperNote(null), 1600);
  }

  function handleSelectRoute(routeId: GreaterMeridianRoute) {
    if (!greatCycleOpen && !canPrepareRoute) {
      setLayer('extraordinary');
      openSheet('meridian:map');
      return;
    }
    const next = (state.greaterMeridianRoute ?? state.daoEvidence.selectedMeridianRoute) === routeId ? null : routeId;
    if (state.setGreaterMeridianRoute(next)) inkSynth.playChime(3);
  }

  const projected = inspected && canUnlockMeridian(state, inspected)
    ? { ...state, qi: state.qi - inspected.qiCost, unlockedMeridians: [...state.unlockedMeridians, inspected.id] } : null;
  const preview = projected && nextSecondQi(projected, computeDerivedStats(projected, cave).qiPerSec);
  const map = (
    <div className="meridian-map" data-guide={activeLayer === 'regular' ? 'meridian-regular' : activeLayer === 'extraordinary' ? 'meridian-extraordinary' : 'meridian-map'}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full" aria-hidden="true">
        <ellipse cx="50" cy="52" rx="32" ry="42" className="meridian-aura" />
        <ellipse cx="50" cy="52" rx="43" ry="45" className="meridian-aura" />
        {visibleNodes.flatMap((node) =>
          node.parents.map((id, index) => {
            const parent = visibleNodeMap.get(id);
            if (!parent) return null;
            const lit = unlocked.has(node.id) && unlocked.has(id);
            const d = `M${parent.x} ${parent.y} Q${node.x} ${parent.y - 9} ${node.x} ${node.y}`;
            return (
              <g key={`${id}-${node.id}`} className={lit ? 'meridian-channel lit' : 'meridian-channel'}>
                <path d={d} />
                {lit && (
                  <circle r="0.77" className="meridian-flow">
                    <animateMotion path={d} dur={`${1.8 + index * 0.22}s`} repeatCount="indefinite" />
                  </circle>
                )}
              </g>
            );
          }),
        )}
      </svg>

      {visibleNodes.map((node) => {
        const open = unlocked.has(node.id);
        const ready = canUnlockMeridian(state, node);
        return (
          <button
            key={node.id}
            type="button"
            onClick={() => {
              setFocused(node.id);
              if (!ready) return;
              state.unlockMeridian(node.id);
              const after = computeDerivedStats(useGameStore.getState(), cave);
              setLastOpening(`${node.name}已通 · 灵气 −${formatNumber(node.qiCost)} · 聚气 ${income.toFixed(1)} → ${nextSecondQi(useGameStore.getState(), after.qiPerSec).toFixed(1)}/秒`);
            }}
            onPointerEnter={() => setHovered(node.id)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setFocused(node.id)}
            aria-disabled={open || !ready}
            aria-describedby={inspected?.id === node.id ? 'meridian-detail' : undefined}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
            data-guide={`meridian-${node.id}`}
            className={`meridian-node ${open ? 'open' : ready ? 'ready glow-jade-action' : ''}`}
          >
            {node.name}
            {!open && <span className="num-tabular">{formatNumber(node.qiCost)} 灵气</span>}
          </button>
        );
      })}
    </div>
  );

  return (
    <SceneFrame
      variant="meridian"
      title="经脉气海"
      status={
        <>
          <span className="ink-tag num-tabular"><Droplets size={13} aria-hidden="true" />{formatNumber(state.qi)}</span>
          <span className="ink-tag num-tabular">+{formatNumber(income)}/秒</span>
        </>
      }
      tools={
        <div className="flow-controls" role="group" aria-label="周天导流">
          {([
            { id: 'qi', label: '灵气', bonus: '+35%', icon: Wind },
            { id: 'sword', label: '剑伤', bonus: '+40%', icon: Swords },
            { id: 'spirit', label: '神识', bonus: '+50%', icon: Sparkles },
          ] as const).map(({ id, label, bonus, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-guide={`meridian-${id}`}
              className="flow-button"
              onClick={() => state.setMeridianFlowFocus(id)}
              aria-pressed={state.meridianFlowFocus === id}
            >
              <Icon size={15} aria-hidden="true" />{label}<b>{bonus}</b>
            </button>
          ))}
        </div>
      }
    >
      <div className="meditation-space">
        {showRoutes && (
          <div className="meridian-route-bar" data-guide="meridian-routes" role="group" aria-label="大周天行气路线">
            {ROUTE_ORDER.map((id) => {
              const info = GREATER_MERIDIAN_ROUTES[id];
              const active = hasGreaterMeridianRoute(state, id);
              const prepared = !greatCycleOpen && canPrepareRoute && state.daoEvidence.selectedMeridianRoute === id;
              const proven = state.daoEvidence.usedMeridianRoutes?.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active || prepared}
                  disabled={singularityActive(state, 'meridian_innate')}
                  className={`ink-action meridian-route-pill ${active || prepared ? 'is-active' : ''} ${!greatCycleOpen && !canPrepareRoute ? 'is-locked' : ''}`}
                  title={greatCycleOpen ? info.description : canPrepareRoute ? '开通大周天后自动行气' : '需先贯通奇经八脉「任督·大周天」'}
                  onClick={() => handleSelectRoute(id)}
                >
                  {info.name}{prepared ? ' · 已预选' : proven ? ' ✓' : ''}
                </button>
              );
            })}
            {canPrepareRoute && state.daoEvidence.previousMeridianRoute && !singularityActive(state, 'meridian_innate') &&
              <button type="button" className="ink-action" onClick={() => handleSelectRoute(state.daoEvidence.previousMeridianRoute!)}>
                换回上一路
              </button>}
          </div>
        )}

        <p className="realm-verse">{temperNote ?? (state.greaterMeridianRoute ? GREATER_MERIDIAN_ROUTES[state.greaterMeridianRoute].description : REALM_VERSES[state.realmIndex])}</p>
        <DantianVessel
          fill={state.qi / realm.qiCap}
          gain={meditationGain(state, stats.qiPerSec)}
          ready={canBreakthrough}
          buttonRef={meditate}
          onMeditate={state.manualMeditate}
        />
        {goal.minor && <button type="button" className="ink-action" onClick={() => openSheet('shell:gates')}>
          {goal.title} · 查看终关
        </button>}
        <div className="meditation-seals" role="group" aria-label="修行法门">
          <button type="button" className="scene-seal" onClick={() => openSheet('shell:daobody')} aria-label="道体玉简">
            <span><Hexagon size={20} aria-hidden="true" /></span>道体
          </button>
          <button type="button" className="scene-seal" onClick={() => openSheet('meridian:map')} aria-label="经脉周天图">
            <span><Activity size={20} aria-hidden="true" /></span>经脉
          </button>
          {showTemper && (
            <button
              type="button"
              className="scene-seal"
              data-guide="meridian-temper"
              data-ready={overflowQi > 0}
              disabled={overflowQi <= 0}
              onClick={handleDirectTemper}
              aria-label={overflowQi > 0 ? `灵力淬体，吸入 ${formatNumber(overflowQi)} 溢灵` : '灵力淬体，等待溢灵'}
            >
              <span><Flame size={20} aria-hidden="true" /></span>淬体
            </button>
          )}
          {nextRealm && (
            <button
              type="button"
              className="scene-seal"
              data-guide="breakthrough"
              data-ready={canBreakthrough}
              aria-label={
                canBreakthrough
                  ? goal.minor ? goal.title : `${nextRealm.index === IMMORTAL_REALM_INDEX ? '飞升上界' : nextRealm.tribulation ? '引雷破境' : '凝气破境'} · 晋升 ${nextRealm.name}`
                  : '查看破境条件'
              }
              onClick={() => (canBreakthrough ? onBreakthrough() : openSheet('shell:gates'))}
            >
              <span><Zap size={20} aria-hidden="true" /></span>破境
            </button>
          )}
        </div>

        {overclockUnlocked && (
          <div className={`meridian-overclock-bar ${canOverclock ? 'is-ready' : ''}`}>
            <button type="button" className="meridian-overclock-info" onClick={() => openSheet('meridian:overclock')}>
              <strong>
                <Sparkles size={13} aria-hidden="true" />
                经脉灵纹 <em>Lv.{overclockLevel}</em>
              </strong>
              <span>
                {focusAttrLabel} <b>+{Math.round(currOverclock[focusAttrKey])}</b>
                <i className="overclock-delta"> (+{Math.round(focusDelta)})</i>
              </span>
            </button>
            {cycleOpen ? (
              <button
                type="button"
                className={`ink-action meridian-overclock-btn ${canOverclock ? 'is-ready' : ''}`}
                disabled={!canOverclock}
                onClick={handleOverclock}
              >
                注能 · {formatNumber(overclockCost.qi)}气 / {overclockCost.spirit}神
              </button>
            ) : (
              <button type="button" className="ink-action meridian-overclock-btn" onClick={() => openSheet('meridian:map')}>
                先贯小周天
              </button>
            )}
          </div>
        )}
      </div>

      {sheet === 'meridian:map' && (
        <InkSheet
          id="meridian:map"
          title="经脉周天图"
          eyebrow={greatCycleOpen ? '大周天已成' : cycleOpen ? '小周天已通' : '三脉汇百会'}
        >
          {state.realmIndex >= 1 && (
            <div className="meridian-layer-tabs" role="group" aria-label="切换经脉图谱">
              <button type="button" className="ink-action" aria-pressed={activeLayer === 'small'} onClick={() => setLayer('small')}>
                小周天
              </button>
              {showRegularTab && (
                <button type="button" className="ink-action" aria-pressed={activeLayer === 'regular'} onClick={() => setLayer('regular')}>
                  十二正经
                </button>
              )}
              {showExtraTab && (
                <button type="button" className="ink-action" aria-pressed={activeLayer === 'extraordinary'} onClick={() => setLayer('extraordinary')}>
                  奇经八脉
                </button>
              )}
              {!showRegularTab ? <span data-guide="meridian-regular"><DaoGate id="meridian_innate" tier={1} /></span>
                : !showExtraTab && state.realmIndex >= 2 ? <span data-guide="meridian-extraordinary"><DaoGate id="meridian_innate" tier={2} /></span> : null}
            </div>
          )}
          {map}
          <div id="meridian-detail" className="meridian-reading">
            {lastOpening && <strong role="status">{lastOpening}</strong>}
            {lastOpening && state.bestTowerWave < 2 && <button className="ink-primary" onClick={() => onGuide({
              system: 'combat', anchor: 'tower-enter', hint: '闯过第 2 层 · 首层通关即开启离塔挂机',
            })}>下一步 · 闯锁妖塔</button>}
            {preview !== null && preview.toFixed(1) !== income.toFixed(1) && <span>聚气 {income.toFixed(1)} → {preview.toFixed(1)}/秒</span>}
            {inspected && !unlocked.has(inspected.id) && inspected.qiCost > state.qi &&
              <span>还差 {formatNumber(Math.ceil(inspected.qiCost - state.qi))} 灵气 · 每秒聚气 {formatNumber(income)}</span>}
            {inspected ? (
              <>
                <strong>{inspected.name}</strong>
                <span>{inspected.modifiers.length > 0 ? inspected.modifiers.map(describeModifier).join('、') : inspected.description}</span>
                <span>
                  {unlocked.has(inspected.id) ? '已贯通' : `需 ${formatNumber(inspected.qiCost)} 灵气`}
                  {inspected.parents.length > 0 &&
                    ` · 前置 ${inspected.parents
                      .map((id) => {
                        const parent = ALL_MERIDIANS.find((node) => node.id === id);
                        return `${parent?.name ?? id}${unlocked.has(id) ? ' ✓' : ''}`;
                      })
                      .join('、')}`}
                </span>
              </>
            ) : (
              <span>
                {activeLayer === 'small'
                  ? '点亮穴位；小周天吐纳 ×1.6。'
                  : activeLayer === 'regular'
                    ? '筑基起贯通十二正经，壮大六维与经脉流转。'
                    : '金丹起冲开奇经八脉，成「任督·大周天」后于元婴开启行气路线。'}
              </span>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:overclock' && overclockUnlocked && (
        <InkSheet id="meridian:overclock" title="经脉灵纹" eyebrow={`Lv.${overclockLevel} · 主脉【${focusAttrLabel}】`}>
          <p>注能灵气与神识入纹，主脉满额增益、两辅脉共振。</p>
          <div className="overclock-attr-grid">
            {([
              { key: 'qiPower', focus: 'qi', label: ATTRIBUTE_LABELS.qiPower },
              { key: 'swordDao', focus: 'sword', label: ATTRIBUTE_LABELS.swordDao },
              { key: 'spiritSense', focus: 'spirit', label: ATTRIBUTE_LABELS.spiritSense },
            ] as const).map(({ key, focus, label }) => {
              const activeFocus = state.meridianFlowFocus === focus;
              const curr = currOverclock[key];
              const delta = nextOverclock[key] - curr;
              return (
                <div key={key} className={`overclock-attr-card ${activeFocus ? 'is-focus' : ''}`}>
                  <header>
                    <strong>{label}</strong>
                    <span>{activeFocus ? '主脉' : '辅脉'}</span>
                  </header>
                  <div className="overclock-attr-val">
                    <b>+{Math.round(curr)}</b>
                    <em>+{Math.round(delta)}</em>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="sheet-actions">
            {cycleOpen ? (
              <button type="button" className="ink-primary" data-guide="meridian-overclock" disabled={!canOverclock} onClick={handleOverclock}>
                注能至 Lv.{overclockLevel + 1}（{formatNumber(overclockCost.qi)}气 / {overclockCost.spirit}神）
              </button>
            ) : (
              <button type="button" className="ink-primary" onClick={() => openSheet('meridian:map')}>
                先贯小周天
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:ledger' && (
        <InkSheet id="meridian:ledger" title="战力明细"><CombatLedger stats={stats} /></InkSheet>
      )}
    </SceneFrame>
  );
}
