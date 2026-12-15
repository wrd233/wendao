import type { QuestRoute } from '../../engine/questEngine';
import { DaoGate } from '../layout/SingularityEntry';
import { extraordinaryMeridiansUnlocked, regularMeridiansUnlocked } from '../../engine/progressionUnlocks';
import { hasGreaterMeridianRoute } from '../../engine/meridianEngine';
import { singularityActive } from '../../data/singularities';
import { useEffect, useRef, useState } from 'react';
import { Droplets, Sparkles, Swords, Wind } from 'lucide-react';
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
import { getRealmByIndex, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryEngine';
import { canUnlockMeridian, meridianOverclockAttributes, meridianOverclockCost } from '../../engine/meridianEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { meditationGain, nextSecondQi, temperBody as previewTemper } from '../../engine/progressionEngine';
import { DaoPathSheet } from '../modals/DaoBodySheet';
import { cultivationGoal, pathRealm } from '../../engine/attentionEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { StatId, StatModifier } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { CombatLedger } from '../layout/CombatLedger';
import { SceneFrame, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { immortalTalentRank } from '../../data/ascension';
import { BuildChanges } from './BuildChanges';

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

export function MeridianPanel({
  onBreakthrough,
  onGuide,
}: {
  onBreakthrough: () => void;
  onGuide: (route: QuestRoute) => void;
}) {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const income = nextSecondQi(state, stats.qiPerSec);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const goal = cultivationGoal(state, stats.caveQiPerSec, cave);
  const overview = () => openSheet(pathRealm(state.realmIndex) ? 'shell:dao-paths' : 'shell:gates');
  const canBreakthrough = goal.ready;
  const overflowQi = overflowQiAmount(state);
  const showTemper = state.qi >= realm.qiCap || state.bodyTemperExp > 0;

  const [layer, setLayer] = useViewSelection<MeridianLayer>('pulse-layer', 'small');
  const [lastOpening, setLastOpening] = useState('');
  const [opening, setOpening] = useState('');
  const [breath, inhale] = useState(0);
  const [gained, setGained] = useState(0);
  useEffect(() => {
    if (!breath) return;
    const timer = window.setTimeout(() => inhale(0), 850);
    return () => window.clearTimeout(timer);
  }, [breath]);
  const automatic = state.daoUpgrades.dao_auto_meridian > 0 || immortalTalentRank(state, 'primordial_memory') > 0;
  useEffect(() => {
    if (!lastOpening) return;
    const timer = window.setTimeout(() => setLastOpening(''), 2400);
    return () => window.clearTimeout(timer);
  }, [lastOpening]);
  const [focused, setFocused] = useViewSelection<string | null>('pulse-point', null);
  const [temperNote, setTemperNote] = useState<string | null>(null);
  const temperNoteTimeout = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(temperNoteTimeout.current), []);
  const meditate = useRef<HTMLButtonElement>(null);

  const showRegularTab = regularMeridiansUnlocked(state);
  const showExtraTab = extraordinaryMeridiansUnlocked(state);

  useEffect(() => {
    if (guide?.anchor === 'meridian-map') {
      setLayer('small');
      setFocused(null);
    } else if (
      (guide?.anchor === 'meridian-regular' && !showRegularTab) ||
      (guide?.anchor === 'meridian-extraordinary' && !showExtraTab)
    )
      openSheet('meridian:map');
    else if (guide?.anchor === 'meridian-regular' && showRegularTab) setLayer('regular');
    else if ((guide?.anchor === 'meridian-extraordinary' || guide?.anchor === 'meridian-great_cycle') && showExtraTab)
      setLayer('extraordinary');
  }, [guide, showRegularTab, showExtraTab]);
  useEffect(() => {
    const target = ALL_MERIDIANS.find((n) => 'meridian-' + n.id === guide?.anchor);
    if (target) {
      setLayer(target.group ?? 'small');
      setFocused(target.id);
    }
  }, [guide]);
  const activeLayer =
    (layer === 'regular' && !showRegularTab) || (layer === 'extraordinary' && !showExtraTab) ? 'small' : layer;
  const visibleNodes =
    activeLayer === 'regular'
      ? REGULAR_MERIDIANS
      : activeLayer === 'extraordinary'
        ? EXTRAORDINARY_MERIDIANS
        : MERIDIAN_NODES;
  const unlocked = new Set(state.unlockedMeridians);
  const inspected =
    visibleNodes.find((n) => n.id === focused) ??
    visibleNodes.find((n) => canUnlockMeridian(state, n)) ??
    visibleNodes.find((n) => !unlocked.has(n.id) && n.parents.every((id) => unlocked.has(id))) ??
    visibleNodes.find((n) => !unlocked.has(n.id)) ??
    visibleNodes[visibleNodes.length - 1];
  const firstMissing = inspected.parents.find((id) => !unlocked.has(id));
  let firstBlock = ALL_MERIDIANS.find((n) => n.id === firstMissing);
  while (firstBlock) {
    const parent = firstBlock.parents.find((id) => !unlocked.has(id));
    if (!parent) break;
    firstBlock = ALL_MERIDIANS.find((n) => n.id === parent)!;
  }
  const blocker = firstBlock;
  const cycleOpen = unlocked.has('small_cycle');
  const greatCycleOpen = unlocked.has('great_cycle');
  const canPrepareRoute = showExtraTab && state.carriedProofId === 'meridian_innate';
  const showRoutes = state.realmIndex >= 5;

  const overclockUnlocked = showExtraTab;
  const overclockLevel = state.meridianOverclockLevel;
  const overclockCost = meridianOverclockCost(overclockLevel, state);
  const currOverclock = meridianOverclockAttributes(state);
  const nextOverclock = meridianOverclockAttributes({ ...state, meridianOverclockLevel: overclockLevel + 1 });
  const canOverclock =
    overclockUnlocked && cycleOpen && state.qi >= overclockCost.qi && state.spirit >= overclockCost.spirit;
  const focusAttrKey =
    state.meridianFlowFocus === 'qi' ? 'qiPower' : state.meridianFlowFocus === 'sword' ? 'swordDao' : 'spiritSense';
  const focusAttrLabel = ATTRIBUTE_LABELS[focusAttrKey];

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
    const dq = after.qiPower.value - before.qiPower.value;
    const dp = after.physique.value - before.physique.value;
    setTemperNote(
      `灵力 +${dq < 10 ? dq.toFixed(1) : formatNumber(dq)} · 根骨 +${dp < 10 ? dp.toFixed(1) : formatNumber(dp)}`,
    );
    window.clearTimeout(temperNoteTimeout.current);
    temperNoteTimeout.current = window.setTimeout(() => setTemperNote(null), 1600);
  }

  function handleSelectRoute(routeId: GreaterMeridianRoute) {
    if (!showExtraTab) return;
    if (!greatCycleOpen && !canPrepareRoute) {
      setLayer('extraordinary');
      closeSheet();
      return;
    }
    const next = (state.greaterMeridianRoute ?? state.daoEvidence.selectedMeridianRoute) === routeId ? null : routeId;
    if (state.setGreaterMeridianRoute(next)) inkSynth.playChime(3);
  }

  const projected =
    inspected && canUnlockMeridian(state, inspected)
      ? { ...state, qi: state.qi - inspected.qiCost, unlockedMeridians: [...state.unlockedMeridians, inspected.id] }
      : null;
  const preview =
    projected && sheet === 'meridian:map'
      ? nextSecondQi(projected, computeDerivedStats(projected, cave).qiPerSec)
      : null;
  function openPoint() {
    if (!projected) return;
    state.unlockMeridian(inspected.id);
    setFocused(null);
    setOpening(inspected.id);
    setLastOpening(inspected.name + '已通 · −' + inspected.qiCost + ' 灵气');
    if (inspected.id.endsWith('_cycle')) inkSynth.playBreakthrough();
  }

  const points = {
    small: [
      [50, 74],
      [22, 62],
      [34, 35],
      [50, 52],
      [50, 29],
      [78, 62],
      [66, 35],
      [50, 10],
      [79, 18],
    ],
    regular: [
      [19, 61],
      [32, 38],
      [81, 61],
      [68, 38],
      [50, 29],
      [50, 10],
    ],
    extraordinary: [
      [50, 56],
      [30, 38],
      [70, 38],
      [50, 10],
    ],
  }[activeLayer];
  const closed =
    activeLayer === 'small' ? cycleOpen : activeLayer === 'regular' ? unlocked.has('jueyin') : greatCycleOpen;
  const gain = meditationGain(state, stats.qiPerSec);
  const map = (
    <div className="pulse-space" data-guide={activeLayer === 'small' ? 'meridian-map' : 'meridian-' + activeLayer}>
      <div
        className="body-art"
        data-flow={state.meridianFlowFocus}
        data-closed={closed}
        data-rank={state.realmIndex >= 8 ? 'heaven' : state.realmIndex >= 4 ? 'core' : 'earth'}
      >
        <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
          {closed && <path className="return-qi" d="M50 10C15 5 -4 83 50 74C104 83 85 5 50 10" />}
          {visibleNodes.map((n, i) =>
            n.parents.map((id) => {
              const [x, y] = points[i];
              const [u, v] = points[visibleNodes.findIndex((p) => p.id === id)] ?? [50, 74];
              const lit = unlocked.has(n.id);
              const d = `M${u} ${v} Q${(x + u) / 2 + (x < 50 ? -5 : 5)} ${(y + v) / 2 + 4} ${x} ${y}`;
              return (
                <g
                  key={id + n.id}
                  className="vessel-line"
                  data-lit={lit}
                  data-main={n.branch === state.meridianFlowFocus}
                  data-fresh={opening === n.id && !!lastOpening}
                >
                  <path d={d} />
                  {lit && <path pathLength="1" d={d} />}
                </g>
              );
            }),
          )}
          {breath > 0 && (
            <path key={breath} className="inhale" pathLength="1" d="M-5 39Q-4 87 50 74M105 39Q104 87 50 74" />
          )}
        </svg>
        {state.realmIndex >= 4 && (
          <div className="inner-lotus" aria-hidden="true">
            {Array.from({ length: state.realmIndex >= 8 ? 9 : 5 }, (_, i) => (
              <i key={i} style={{ transform: `rotate(${(i - (state.realmIndex >= 8 ? 4 : 2)) * 23}deg)` }} />
            ))}
          </div>
        )}
        {breath > 0 && (
          <output className="qi-wisp" key={'gain' + breath}>
            +{formatNumber(gained)} 灵气
          </output>
        )}
        <button
          ref={meditate}
          className="sea-core"
          data-guide="dantian"
          aria-label={`吐纳引气，增加 ${formatNumber(gain)} 灵气`}
          onClick={() => {
            state.manualMeditate();
            setGained(useGameStore.getState().qi - state.qi);
            inhale((n) => n + 1);
          }}
        >
          吐纳{' '}
          <small>
            {state.qi > 0 && state.qi < realm.qiCap * 0.01 ? '<1' : Math.floor((state.qi / realm.qiCap) * 100)}%
          </small>
        </button>
        {visibleNodes.map((node, i) =>
          node.id === 'dantian' ? null : (
            <button
              key={node.id}
              className="acupoint"
              data-fresh={opening === node.id && !!lastOpening}
              data-guide={'meridian-' + node.id}
              style={{ left: points[i][0] + '%', top: points[i][1] + '%' }}
              aria-pressed={node === inspected}
              data-open={unlocked.has(node.id)}
              data-ready={canUnlockMeridian(state, node)}
              aria-label={node.name + (unlocked.has(node.id) ? ' 已通' : ` 需 ${node.qiCost} 灵气`)}
              onClick={() => (node === inspected && projected ? openPoint() : setFocused(node.id))}
            >
              <i />
              {(node === inspected || canUnlockMeridian(state, node)) && <span>{node.name}</span>}
            </button>
          ),
        )}
      </div>
    </div>
  );
  return (
    <SceneFrame
      variant="meridian"
      title="经脉气海"
      status={
        <>
          <span className="ink-tag num-tabular">
            <Droplets size={13} aria-hidden="true" />
            {formatNumber(state.qi)}
          </span>
          <span className="ink-tag num-tabular">+{formatNumber(income)}/秒</span>
        </>
      }
      tools={
        <div className="flow-controls" role="group" aria-label="周天导流">
          {(
            [
              { id: 'qi', label: '灵气', bonus: '+35%', icon: Wind },
              { id: 'sword', label: '剑伤', bonus: '+40%', icon: Swords },
              { id: 'spirit', label: '神识', bonus: '+50%', icon: Sparkles },
            ] as const
          ).map(({ id, label, bonus, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-guide={`meridian-${id}`}
              className="flow-button"
              onClick={() => state.setMeridianFlowFocus(id)}
              aria-pressed={state.meridianFlowFocus === id}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
              <b>{bonus}</b>
            </button>
          ))}
        </div>
      }
    >
      <div className="inner-sea">
        <div className="pulse-choices">
          <button onClick={() => openSheet('shell:daobody')}>道体</button>
          <button onClick={() => openSheet('meridian:map')}>
            {activeLayer === 'regular' ? '十二正经' : activeLayer === 'extraordinary' ? '奇经八脉' : '经脉 · 行气'}
          </button>
          {overclockUnlocked && <button onClick={() => openSheet('meridian:overclock')}>灵纹 {overclockLevel}</button>}
          {showTemper && (
            <button data-guide="meridian-temper" disabled={!overflowQi} onClick={handleDirectTemper}>
              淬体
            </button>
          )}
          {nextRealm && (
            <button
              data-guide="breakthrough"
              title={goal.title}
              aria-pressed={canBreakthrough}
              onClick={canBreakthrough && !goal.paths ? onBreakthrough : overview}
            >
              {canBreakthrough && goal.minor ? '冲关' : '破境'}
            </button>
          )}
        </div>
        {map}
        <div className="pulse-read">
          {automatic && !cycleOpen && <small>前世道忆 · 自动冲穴中</small>}
          <span role="status">
            {temperNote ??
              (lastOpening || inspected.modifiers.map(describeModifier).join(' · ') || inspected.description)}
          </span>
          <div className="pulse-choices">
            {blocker ? (
              <button
                onClick={() => {
                  setLayer(blocker.group ?? 'small');
                  setFocused(blocker.id);
                }}
              >
                先通 {blocker.name}
              </button>
            ) : (
              <button aria-pressed={!!projected} disabled={!projected} onClick={openPoint}>
                {unlocked.has(inspected.id)
                  ? inspected.name + '已通'
                  : projected
                    ? `冲开${inspected.name} · ${inspected.qiCost} 灵气`
                    : `${inspected.name} · 差 ${Math.ceil(inspected.qiCost - state.qi)} 灵气`}
              </button>
            )}
            <button onClick={() => openSheet('meridian:map')}>细看</button>
            {state.realmIndex === 0 && state.bestTowerWave < 2 && unlocked.has('qi_1') && (
              <button onClick={() => onGuide({ system: 'combat', anchor: 'tower-enter', hint: '闯过第 2 层' })}>
                闯塔
              </button>
            )}
          </div>
        </div>
      </div>
      {sheet === 'shell:dao-paths' && <DaoPathSheet goal={goal} onGuide={onGuide} onBreakthrough={onBreakthrough} />}
      {sheet === 'meridian:map' && (
        <InkSheet
          id="meridian:map"
          title="经脉周天图"
          eyebrow={greatCycleOpen ? '大周天已成' : cycleOpen ? '小周天已通' : '三脉汇百会'}
        >
          {state.realmIndex >= 1 && (
            <div className="pulse-choices" role="group" aria-label="切换经脉图谱">
              <button
                type="button"
                className="ink-action"
                aria-pressed={activeLayer === 'small'}
                onClick={() => {
                  closeSheet();
                  setFocused(null);
                  setLayer('small');
                }}
              >
                小周天
              </button>
              {showRegularTab && (
                <button
                  type="button"
                  className="ink-action"
                  aria-pressed={activeLayer === 'regular'}
                  onClick={() => {
                    closeSheet();
                    setFocused(null);
                    setLayer('regular');
                  }}
                >
                  十二正经
                </button>
              )}
              {showExtraTab && (
                <button
                  type="button"
                  className="ink-action"
                  aria-pressed={activeLayer === 'extraordinary'}
                  onClick={() => {
                    closeSheet();
                    setFocused(null);
                    setLayer('extraordinary');
                  }}
                >
                  奇经八脉
                </button>
              )}
              {!showRegularTab ? (
                <span data-guide="meridian-regular">
                  <DaoGate id="meridian_innate" tier={1} />
                </span>
              ) : !showExtraTab && state.realmIndex >= 2 ? (
                <span data-guide="meridian-extraordinary">
                  <DaoGate id="meridian_innate" tier={2} />
                </span>
              ) : null}
            </div>
          )}
          <p>
            聚气 {income.toFixed(2)}/秒 · 吐纳 +{formatNumber(gain)} · 气海 {Math.floor(state.qi).toLocaleString()} /{' '}
            {realm.qiCap.toLocaleString()}
          </p>
          {projected && <BuildChanges state={state} patch={projected} />}
          {automatic && <p>自动冲基础穴位至小周天，命门与进阶经脉须亲自打通。</p>}
          {showRoutes && !showExtraTab && (
            <p data-guide="meridian-routes">脉道二阶开启奇经八脉，贯通任督后可择行气路线。</p>
          )}
          {showRoutes && showExtraTab && !greatCycleOpen && (
            <p>{canPrepareRoute ? '可预选路线，大周天贯通后生效。' : '先贯通奇经八脉的任督大周天，再择行气。'}</p>
          )}
          <div className="sheet-actions">
            <button className="ink-action" onClick={() => openSheet('meridian:ledger')}>
              战力明细
            </button>
            <button className="ink-action" onClick={overview}>
              破境条件
            </button>
          </div>
          {showRoutes && showExtraTab && (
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
                    title={
                      greatCycleOpen
                        ? info.description
                        : canPrepareRoute
                          ? '开通大周天后自动行气'
                          : '需先贯通奇经八脉「任督·大周天」'
                    }
                    onClick={() => handleSelectRoute(id)}
                  >
                    {info.name}
                    {prepared ? ' · 已预选' : proven ? ' ✓' : ''}
                  </button>
                );
              })}
              {canPrepareRoute &&
                state.daoEvidence.previousMeridianRoute &&
                !singularityActive(state, 'meridian_innate') && (
                  <button
                    type="button"
                    className="ink-action"
                    onClick={() => handleSelectRoute(state.daoEvidence.previousMeridianRoute!)}
                  >
                    换回上一路
                  </button>
                )}
            </div>
          )}

          <p className="realm-verse">
            {temperNote ??
              (state.greaterMeridianRoute
                ? GREATER_MERIDIAN_ROUTES[state.greaterMeridianRoute].description
                : REALM_VERSES[state.realmIndex])}
          </p>
          <div id="meridian-detail" className="meridian-reading">
            {preview !== null && preview.toFixed(1) !== income.toFixed(1) && (
              <span>
                聚气 {income.toFixed(1)} → {preview.toFixed(1)}/秒
              </span>
            )}
            {inspected && !unlocked.has(inspected.id) && inspected.qiCost > state.qi && (
              <span>
                还差 {formatNumber(Math.ceil(inspected.qiCost - state.qi))} 灵气 · 每秒聚气 {formatNumber(income)}
              </span>
            )}
            {inspected ? (
              <>
                <strong>{inspected.name}</strong>
                <span>
                  {inspected.modifiers.length > 0
                    ? inspected.modifiers.map(describeModifier).join('、')
                    : inspected.description}
                </span>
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
            {(
              [
                { key: 'qiPower', focus: 'qi', label: ATTRIBUTE_LABELS.qiPower },
                { key: 'swordDao', focus: 'sword', label: ATTRIBUTE_LABELS.swordDao },
                { key: 'spiritSense', focus: 'spirit', label: ATTRIBUTE_LABELS.spiritSense },
              ] as const
            ).map(({ key, focus, label }) => {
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
              <button
                type="button"
                className="ink-primary"
                data-guide="meridian-overclock"
                disabled={!canOverclock}
                onClick={handleOverclock}
              >
                注能至 Lv.{overclockLevel + 1}（{formatNumber(overclockCost.qi)}气 / {overclockCost.spirit}神）
              </button>
            ) : (
              <button
                type="button"
                className="ink-primary"
                onClick={() => {
                  setLayer('small');
                  closeSheet();
                }}
              >
                先贯小周天
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'meridian:ledger' && (
        <InkSheet id="meridian:ledger" title="战力明细">
          <CombatLedger stats={stats} />
        </InkSheet>
      )}
    </SceneFrame>
  );
}
