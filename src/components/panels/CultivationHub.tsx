import { DewPreview, SceneResources } from '../shell/ResourceBook';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Activity, BookOpen, ChevronRight, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { grandCultivationBarView } from '../../data/grandTower';
import { immortalRankName, isGreaterPass, rankGateWave, realmStageDisplay } from '../../data/heartDemon';
import { getRealmByIndex, IMMORTAL_REALM_INDEX, REALMS } from '../../data/realms';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { availableAcupoints, cultivationGoal, pathRealm } from '../../engine/attentionEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { overflowQiAmount } from '../../engine/glossaryCounters';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { readFrontierRushView } from '../../engine/frontierRushEngine';
import { meditationGain, nextSecondQi, temperBody as previewTemper } from '../../engine/progressionEngine';
import { gateRoute, type QuestRoute } from '../../engine/questEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { formatNumber } from '../../utils/format';
import { emitJuiceFly } from '../gameUi/GameJuice';
import { useHoldRepeat } from '../gameUi/useHoldRepeat';
import { CloudSeat, MountainAir } from '../hub/CloudSeat';
import type { SceneSheet } from '../layout/sceneRouting';
import { SceneUiContext, useSceneUi } from '../layout/SceneUi';
import { BreakthroughBoltIcon, TemperFlameIcon } from '../visuals/GameIcons';
import { Action, JadeLedger, OneLine, SceneSeal, type SceneSealRoute } from '../system';
import '../../styles/scenes/cultivation.css';

const MeridianPanel = lazy(() => import('./MeridianPanel').then((m) => ({ default: m.MeridianPanel })));

export type CultivationSubTab = 'zen' | 'meridian';

interface FloatingNote {
  id: number;
  text: string;
  tone: 'qi' | 'gold';
  dx: number;
}

interface CultivationHubProps {
  initialTab?: CultivationSubTab;
  onBreakthrough: () => void;
  onGuide: (route: QuestRoute) => void;
  onOpenSheet: (sheet: SceneSheet) => void;
}

export function CultivationHub({
  initialTab = 'zen',
  onBreakthrough,
  onGuide,
  onOpenSheet,
}: CultivationHubProps) {
  const state = useGameStore();
  const sceneUi = useSceneUi();
  const [subTab, setSubTab] = useState<CultivationSubTab>(initialTab);
  const [breath, setBreath] = useState(0);
  const [floats, setFloats] = useState<FloatingNote[]>([]);
  const lastBreath = useRef(-Infinity);
  const floatSeq = useRef(0);
  const meditateRef = useRef<HTMLButtonElement>(null);

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const goal = cultivationGoal(state, stats.caveQiPerSec, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const nextRealm = state.realmIndex < REALMS.length - 1 ? getRealmByIndex(state.realmIndex + 1) : null;
  const realmDisplay = isGreaterPass(state.realmIndex)
    ? realmStageDisplay(realm.name, state.realmSubStage)
    : { name: state.realmIndex === IMMORTAL_REALM_INDEX ? immortalRankName(state.immortalRank) : realm.name };
  const meditateGainVal = meditationGain(state, stats.qiPerSec);
  const qiRate = nextSecondQi(state, stats.qiPerSec);
  const overflowQi = overflowQiAmount(state);
  const showTemper = state.qi >= realm.qiCap || state.bodyTemperExp > 0;
  const opensPaths = pathRealm(state.realmIndex);
  const overview = () => onOpenSheet(opensPaths ? 'shell:dao-paths' : 'shell:gates');
  const riteLabel = goal.minor
    ? '突破小境'
    : goal.requiresAscension
      ? '飞升上界'
      : goal.requiresLightning
        ? '渡劫破境'
        : '凝气破境';
  const acupoints = availableAcupoints(state);
  const rush = readFrontierRushView(state);
  const fill = state.grandTowerScale === 600 ? grandCultivationBarView(state).progress : state.qi / realm.qiCap;

  // Respect spotlight guide anchors cleanly
  useEffect(() => {
    const anchor = sceneUi.guide?.anchor;
    if (!anchor) return;
    if (anchor === 'dantian' || anchor === 'breakthrough') setSubTab('zen');
    else if (anchor.startsWith('meridian-')) setSubTab('meridian');
  }, [sceneUi.guide?.anchor]);

  function pushFloat(text: string, tone: 'qi' | 'gold') {
    const id = ++floatSeq.current;
    const dx = ((id % 5) - 2) * 14;
    setFloats((prev) => [...prev.slice(-2), { id, text, tone, dx }]);
    window.setTimeout(() => {
      setFloats((prev) => prev.filter((item) => item.id !== id));
    }, 1200);
  }

  function handleMeditate() {
    state.manualMeditate();
    const now = performance.now();
    if (now - lastBreath.current > 850) {
      lastBreath.current = now;
      setBreath((n) => n + 1);
    }
    const rect = meditateRef.current?.getBoundingClientRect();
    emitJuiceFly({
      kind: 'qi',
      x: rect ? rect.left + rect.width * 0.5 : undefined,
      y: rect ? rect.top + rect.height * 0.42 : undefined,
      count: 4,
    });
    pushFloat(`+${formatNumber(meditateGainVal)} 灵气`, 'qi');
  }

  const meditateHold = useHoldRepeat(handleMeditate, !!sceneUi.sheet);

  function handleTemper() {
    const next = previewTemper(state, 1);
    if (!next) return pushFloat('这回没能淬体，灵气还在。', 'gold');
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    inkSynth.playChime(4);
    emitJuiceFly({ kind: 'qi', count: 6 });
    const dq = after.qiPower.value - before.qiPower.value;
    pushFloat(
      dq >= 0.05
        ? `本次淬体 · 灵力 +${dq < 10 ? dq.toFixed(1) : formatNumber(dq)}`
        : '本次淬体 · 溢灵已化为淬体经验',
      'gold',
    );
  }

  const sealRoutes: SceneSealRoute[] = [
    { id: 'zen', label: '坐禅破境', subtitle: '吐纳聚气、溢灵淬体与破境', badge: goal.ready ? '可破境' : undefined },
    {
      id: 'meridian',
      label: '经脉脉道',
      subtitle: '打通周天穴位与导流',
      badge: acupoints.length > 0 ? `${acupoints.length} 穴可冲` : undefined,
    },
  ];

  // Determine the single clearest state for P04 OneLine (05 §5.1)
  const qiGate = goal.gates.find((g) => g.id === 'qi');
  const stoneGate = goal.gates.find((g) => g.id === 'stones');
  const nonQiGates = goal.gates.filter((g) => g.id !== 'qi');
  const unmetGates = goal.gates.filter((g) => g.current < g.required);
  const qiFull = qiGate ? qiGate.current >= qiGate.required : fill >= 1;
  const firstUnmetNonQi = nonQiGates.find((g) => g.current < g.required);
  const stonePrice = !goal.minor && stoneGate && stoneGate.required > 0 ? stoneGate.required : 0;

  const renderZenStatus = () => {
    if (nextRealm && goal.ready) {
      return (
        <OneLine
          kind="progress"
          value={`条件已齐 · 可发起${riteLabel}`}
          reason={stonePrice > 0 ? `需 ${formatNumber(stonePrice)} 灵石` : goal.minor ? '小境不耗灵石' : undefined}
          inspect={overview}
          inspectLabel="查看破境条件明细"
        />
      );
    }
    if (qiFull && firstUnmetNonQi) {
      const diff = Math.max(0, Math.ceil(firstUnmetNonQi.required - firstUnmetNonQi.current));
      const label = firstUnmetNonQi.binary
        ? `${firstUnmetNonQi.label}尚未达成`
        : `${firstUnmetNonQi.label}还差 ${formatNumber(diff)}`;
      return (
        <OneLine
          kind="blocker"
          value={label}
          reason={unmetGates.length > 1 ? `另有 ${unmetGates.length - 1} 项` : undefined}
          inspect={() => onGuide(gateRoute(state, firstUnmetNonQi))}
          inspectLabel={`前往处理：${label}`}
        />
      );
    }
    if (qiGate && qiGate.current < qiGate.required) {
      const diff = Math.max(1, Math.ceil(qiGate.required - qiGate.current));
      return (
        <OneLine
          kind="info"
          value={`距${goal.minor ? goal.title : nextRealm?.name ?? '下一境'}还差 ${formatNumber(diff)} 灵气`}
          reason={acupoints.length > 0 ? `${acupoints.length} 处穴位可冲` : undefined}
          inspect={overview}
          inspectLabel="查看破境总览"
        />
      );
    }
    return null;
  };

  return (
    <section
      className="wd-cultivation-scene"
      data-ui="v16"
      data-scene="meridian"
      aria-label="修行总台 · 坐禅破境与经脉脉道"
    >
      <SceneSeal
        title="修行"
        location={subTab === 'zen' ? '坐禅' : '经脉'}
        routes={sealRoutes}
        currentRouteId={subTab}
        onSelectRoute={(id) => setSubTab(id as CultivationSubTab)}
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
            {subTab === 'zen' ? (
              <Action
                tone="secondary"
                size="compact"
                icon={<Activity size={15} aria-hidden="true" />}
                verb={acupoints.length > 0 ? `脉道 · ${acupoints.length}` : '经脉脉道'}
                dataAttrs={{ 'data-cultivation-tab': 'meridian' }}
                onIntent={() => setSubTab('meridian')}
              />
            ) : (
              <Action
                tone="secondary"
                size="compact"
                icon={<Sparkles size={15} aria-hidden="true" />}
                verb="回坐禅"
                dataAttrs={{ 'data-cultivation-tab': 'zen' }}
                onIntent={() => setSubTab('zen')}
              />
            )}
            <Action
              tone="secondary"
              size="compact"
              icon={<BookOpen size={15} aria-hidden="true" />}
              verb="道体"
              ariaLabel="查看道体六维与战力来由"
              onIntent={() => onOpenSheet('shell:daobody')}
            />
          </div>
        }
      />

      {subTab === 'zen' ? (
        <div className="wd-scroll-layout">
          <div className="wd-zen-backdrop" aria-hidden="true">
            <MountainAir rank={state.realmIndex} stage={state.realmSubStage} />
            <div className="wd-zen-mist" />
          </div>

          {/* Desktop Left Rail (256px) */}
          <aside className="wd-scroll-left" aria-label="修行路径">
            <div className="wd-rail-card">
              <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>修行去处</span>
              <button
                type="button"
                className="wd-rail-btn"
                aria-current="page"
                data-cultivation-tab="zen"
                onClick={() => setSubTab('zen')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>坐禅破境</span>
                </span>
                {goal.ready && <span className="wd-t1" style={{ color: 'var(--wd-ochre)' }}>可破境</span>}
              </button>
              <button
                type="button"
                className="wd-rail-btn"
                data-cultivation-tab="meridian"
                onClick={() => setSubTab('meridian')}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-8)' }}>
                  <Activity size={16} aria-hidden="true" />
                  <span>经脉脉道</span>
                </span>
                {acupoints.length > 0 && <span className="wd-t1 wd-num">{acupoints.length} 穴</span>}
              </button>
            </div>

            <div className="wd-rail-card">
              <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>修身玉简</span>
              <button type="button" className="wd-rail-btn" onClick={() => onOpenSheet('shell:daobody')}>
                <span>道体与六维</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
              <button type="button" className="wd-rail-btn" onClick={overview}>
                <span>破境总览</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--wd-space-8)' }} data-ui="v15">
                <DewPreview compact />
                <SceneResources section="meridian" label="灵资明细" compact />
              </div>
            </div>
          </aside>

          {/* Center Morning Landscape & Seated Cultivator */}
          <div className="wd-scroll-center">
            <div className="wd-zen-core">
              <div className="wd-zen-realm-plate">
                <strong className="wd-zen-realm-name">
                  {realmDisplay.name}
                  {realmDisplay.badge ? ` · ${realmDisplay.badge}` : ''}
                </strong>
                <div className="wd-zen-rates wd-num">
                  <span>每次 +{formatNumber(meditateGainVal)}</span>
                  <span aria-hidden="true">·</span>
                  <span>每秒 +{formatNumber(qiRate)}</span>
                </div>
              </div>

              <div className="wd-zen-figure-zone">
                <CloudSeat
                  v16
                  ready={goal.ready}
                  state={state}
                  breath={breath}
                  fill={fill}
                  gain={meditateGainVal}
                  buttonRef={meditateRef}
                  hold={meditateHold}
                  onMeditate={handleMeditate}
                />
                <div className="wd-float-layer" aria-live="polite" aria-atomic="false">
                  {floats.map((note) => (
                    <span
                      key={note.id}
                      className="wd-float-note wd-num"
                      data-tone={note.tone}
                      style={{ '--float-dx': `${note.dx}px` } as CSSProperties}
                    >
                      {note.text}
                    </span>
                  ))}
                </div>
              </div>

              {nonQiGates.length > 0 && (
                <div className="wd-gate-clasps" aria-label="破境环外条件扣">
                  {nonQiGates.slice(0, 3).map((gate) => {
                    const met = gate.current >= gate.required;
                    const shape = gate.id === 'stones' ? 'stone' : 'tower';
                    return (
                      <button
                        key={gate.id}
                        type="button"
                        className="wd-clasp wd-num"
                        data-met={met ? 'true' : undefined}
                        data-shape={shape}
                        onClick={() => onGuide(gateRoute(state, gate))}
                      >
                        <span aria-hidden="true">{met ? '●' : shape === 'stone' ? '□' : '△'}</span>
                        <span>
                          {gate.label}
                          {!gate.binary && ` ${formatNumber(gate.current)}/${formatNumber(gate.required)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="wd-zen-status-slot">
                {renderZenStatus()}
              </div>
            </div>

            {/* Bottom 80px Action Band */}
            <div className="wd-cult-action-band">
              <Action
                tone="secondary"
                size="compact"
                verb="条件"
                onIntent={overview}
              />

              {nextRealm && goal.ready ? (
                <Action
                  tone="rite"
                  fullWidth
                  icon={<BreakthroughBoltIcon size={17} />}
                  verb={riteLabel}
                  price={
                    stonePrice > 0
                      ? `用 ${formatNumber(stonePrice)} 灵石`
                      : goal.minor && qiGate
                        ? `用 ${formatNumber(qiGate.required)} 灵气`
                        : undefined
                  }
                  dataAttrs={{ 'data-tutorial': 'breakthrough', 'data-guide': 'breakthrough' }}
                  onIntent={opensPaths && !goal.minor ? overview : onBreakthrough}
                />
              ) : state.realmIndex === IMMORTAL_REALM_INDEX ? (
                <Action
                  tone="rite"
                  fullWidth
                  verb="仙阶考校"
                  onIntent={() => {
                    if (state.immortalRank < 5 && state.abyssBestWave >= rankGateWave(state.immortalRank + 1)) {
                      onOpenSheet('shell:rank-duel');
                    } else {
                      onOpenSheet('shell:gates');
                    }
                  }}
                />
              ) : (
                <Action
                  tone="battle"
                  fullWidth
                  verb="吐纳"
                  price={`+${formatNumber(meditateGainVal)} 灵气`}
                  hold={meditateHold}
                  onIntent={handleMeditate}
                />
              )}

              {showTemper ? (
                <Action
                  tone="secondary"
                  size="compact"
                  icon={<TemperFlameIcon size={16} />}
                  verb="淬体"
                  state={overflowQi > 0 ? 'idle' : 'disabled'}
                  title={overflowQi > 0 ? `吸入 ${formatNumber(overflowQi)} 溢灵淬体` : '灵气满溢后可淬体'}
                  dataAttrs={{ 'data-tutorial': 'temper' }}
                  onIntent={handleTemper}
                />
              ) : (
                <Action
                  tone="secondary"
                  size="compact"
                  verb={acupoints.length > 0 ? `冲穴 ${acupoints.length}` : '脉道'}
                  onIntent={() => setSubTab('meridian')}
                />
              )}
            </div>
          </div>

          {/* Desktop Right Desk (320-384px): Breakthrough Gates Ledger */}
          <aside className="wd-scroll-right" aria-label="破境条件玉简">
            <JadeLedger
              mode="inline"
              subject={nextRealm ? `下一境 · ${goal.minor ? goal.title : nextRealm.name}` : '凡间圆满 · 上界仙途'}
              snapshot={`每次 +${formatNumber(meditateGainVal)} · 每秒 +${formatNumber(qiRate)}`}
              sections={[
                {
                  id: 'gates',
                  title: '破境门槛',
                  content: (
                    <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                      {goal.gates.map((gate) => {
                        const met = gate.current >= gate.required;
                        return (
                          <button
                            key={gate.id}
                            type="button"
                            className="wd-rail-btn wd-num"
                            style={{
                              borderColor: met ? 'var(--wd-jade)' : 'var(--wd-line-soft)',
                              background: 'var(--wd-silk)',
                            }}
                            onClick={() => onGuide(gateRoute(state, gate))}
                          >
                            <span>{met ? '✓ ' : '○ '}{gate.label}</span>
                            <span className="wd-t1" style={{ color: met ? 'var(--wd-jade)' : 'var(--wd-loss)' }}>
                              {gate.binary ? (met ? '已成' : '未成') : `${formatNumber(gate.current)}/${formatNumber(gate.required)}`}
                            </span>
                          </button>
                        );
                      })}
                      {rush.remaining > 0 && (
                        <p className="wd-t1 wd-num" data-v13="cultivation-rush-active" style={{ color: 'var(--wd-jade)' }}>
                          越境蓄势生效中 · 余 {rush.remaining} 关
                        </p>
                      )}
                    </div>
                  ),
                },
                ...(acupoints.length > 0
                  ? [{
                      id: 'acupoints',
                      title: '可冲穴位',
                      content: (
                        <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                          <p className="wd-t2">当下已有 {acupoints.length} 处穴位灵气已足。</p>
                          <Action
                            tone="secondary"
                            size="compact"
                            verb="去经脉脉道"
                            onIntent={() => setSubTab('meridian')}
                          />
                        </div>
                      ),
                    }]
                  : []),
              ]}
            />
          </aside>
        </div>
      ) : (
        <SceneUiContext.Provider value={{ ...sceneUi, embeddedInDomain: true }}>
          <Suspense
            fallback={
              <div style={{ flex: 1, display: 'grid', placeItems: 'center' }} role="status">
                <span className="wd-t2">舒展经脉图谱…</span>
              </div>
            }
          >
            <MeridianPanel onBreakthrough={onBreakthrough} onGuide={onGuide} />
          </Suspense>
        </SceneUiContext.Provider>
      )}
    </section>
  );
}
