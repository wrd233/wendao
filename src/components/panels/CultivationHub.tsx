import { DewPreview, SceneResources } from '../shell/ResourceBook';
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Activity, BookOpen, Sparkles } from 'lucide-react';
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
import { RedDotBadge } from '../gameUi';
import { useHoldRepeat } from '../gameUi/useHoldRepeat';
import { CloudSeat } from '../hub/CloudSeat';
import type { SceneSheet } from '../layout/sceneRouting';
import { SceneUiContext, useSceneUi } from '../layout/SceneUi';
import { BreakthroughBoltIcon, TemperFlameIcon } from '../visuals/GameIcons';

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
    if (!next) return pushFloat('这口灵气暂不能淬体，本次未扣', 'gold');
    const before = computeSixAttributes(state, cave);
    const after = computeSixAttributes({ ...state, ...next }, cave);
    if (!state.temperBody(1)) return;
    inkSynth.playChime(4);
    emitJuiceFly({ kind: 'qi', count: 6 });
    const dq = after.qiPower.value - before.qiPower.value;
    pushFloat(dq >= .05 ? `本次淬体 · 灵力 +${dq < 10 ? dq.toFixed(1) : formatNumber(dq)}`
      : '本次淬体 · 溢灵已化为淬体经验', 'gold');
  }

  return (
    <section className="fd-domain-hub" aria-label="修行总台 · 坐禅破境与经脉气海">
      <div className="fd-subnav">
        <div className="fd-subnav-tabs" data-local-scroll role="tablist" aria-label="修行切换">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'zen'}
            data-cultivation-tab="zen"
            className={`fd-subtab-btn${subTab === 'zen' ? ' is-active' : ''}`}
            onClick={() => setSubTab('zen')}
          >
            <Sparkles size={15} aria-hidden="true" />
            <span>坐禅破境</span>
            {goal.ready && <RedDotBadge show />}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'meridian'}
            data-cultivation-tab="meridian"
            className={`fd-subtab-btn${subTab === 'meridian' ? ' is-active' : ''}`}
            onClick={() => setSubTab('meridian')}
          >
            <Activity size={15} aria-hidden="true" />
            <span>经脉脉道</span>
            {acupoints.length > 0 && <RedDotBadge count={acupoints.length > 1 ? acupoints.length : undefined} show />}
          </button>
        </div>

        <button
          type="button"
          className="im-chip-btn"
          onClick={() => onOpenSheet('shell:daobody')}
          title="查看道体六维与战力来由"
        >
          <BookOpen size={14} aria-hidden="true" />
          <span>道体玉简</span>
        </button>
      </div>

      <div className="fd-domain-body">
        {subTab === 'zen' ? (
          <div className="fd-zen-stage" data-local-scroll>
            <div className="fd-zen-hero">
              <div style={{ textAlign: 'center' }}>
                <strong style={{ fontSize: '1.15rem', color: '#ffeaad' }}>
                  {realmDisplay.name}{realmDisplay.badge ? ` · ${realmDisplay.badge}` : ''}
                </strong>
                <div style={{ fontSize: '0.8rem', color: '#b8d7c5', marginTop: 3 }} className="num-tabular">
                  吐纳 +{formatNumber(meditateGainVal)}/次 · 自动 +{formatNumber(qiRate)}/秒
                </div>
              </div>

              <div className="hub-dantian-core" style={{ position: 'relative' }}>
                <CloudSeat
                  state={state}
                  breath={breath}
                  fill={state.grandTowerScale === 600 ? grandCultivationBarView(state).progress : state.qi / realm.qiCap}
                  gain={meditateGainVal}
                  buttonRef={meditateRef}
                  hold={meditateHold}
                  onMeditate={handleMeditate}
                />
                {showTemper && (
                  <button
                    type="button"
                    data-tutorial="temper" className="hub-temper-orb"
                    disabled={overflowQi <= 0}
                    onClick={handleTemper}
                    title={overflowQi > 0 ? `吸入 ${formatNumber(overflowQi)} 溢灵淬体` : '灵气满溢后可淬体'}
                  >
                    <TemperFlameIcon size={18} />
                    <span>淬体</span>
                  </button>
                )}
                <div className="hub-float-layer" aria-live="polite" aria-atomic="false">
                  {floats.map((note) => (
                    <span
                      key={note.id}
                      className={`hub-float-text is-${note.tone} num-tabular`}
                      style={{ '--float-dx': `${note.dx}px` } as CSSProperties}
                    >
                      {note.text}
                    </span>
                  ))}
                </div>
              </div>

              <div className="fd-zen-gate-card">
                <div className="fd-zen-gate-head">
                  <h3>{nextRealm ? `下一境 · ${goal.minor ? goal.title : nextRealm.name}` : '凡间圆满 · 上界仙途'}</h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {rush.remaining > 0 && (
                      <span className="fd-rush-active-tag" data-v13="cultivation-rush-active">
                        蓄势余 {rush.remaining} 关
                      </span>
                    )}
                    <button type="button" className="ink-action" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={overview}>
                      破境总览
                    </button>
                  </div>
                </div>

                {goal.gates.length > 0 && (
                  <div className="fd-zen-gate-list">
                    {goal.gates.map((gate) => {
                      const met = gate.current >= gate.required;
                      return (
                        <button
                          key={gate.id}
                          type="button"
                          className={`fd-zen-gate-chip num-tabular${met ? ' is-met' : ''}`}
                          onClick={() => onGuide(gateRoute(state, gate))}
                        >
                          {met ? '✓ ' : ''}
                          {gate.label}
                          {!gate.binary && ` ${formatNumber(gate.current)}/${formatNumber(gate.required)}`}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="fd-zen-actions">
                  <DewPreview />
                  <SceneResources section="meridian" label="修行明细" />
                  {nextRealm && goal.ready ? (
                    <button
                      type="button"
                      data-tutorial="breakthrough" data-guide="breakthrough"
                      className="ink-primary glow-gold-ready"
                      onClick={opensPaths && !goal.minor ? overview : onBreakthrough}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, width: '100%', justifyContent: 'center' }}
                    >
                      <BreakthroughBoltIcon size={17} />
                      <span>{riteLabel}</span>
                    </button>
                  ) : state.realmIndex === IMMORTAL_REALM_INDEX ? (
                    <button
                      type="button"
                      className="ink-primary"
                      onClick={() => {
                        if (state.immortalRank < 5 && state.abyssBestWave >= rankGateWave(state.immortalRank + 1)) {
                          onOpenSheet('shell:rank-duel');
                        } else {
                          onOpenSheet('shell:gates');
                        }
                      }}
                    >
                      上界仙阶考校
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ink-action"
                      onClick={() => setSubTab('meridian')}
                      style={{ width: '100%' }}
                    >
                      {acupoints.length > 0
                        ? `有 ${acupoints.length} 处穴位可冲 · 前往经脉`
                        : '查看经脉图谱与行气路线'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <SceneUiContext.Provider value={{ ...sceneUi, embeddedInDomain: true }}>
            <Suspense fallback={<p className="panel-loading" role="status">舒展经脉图谱…</p>}>
              <MeridianPanel onBreakthrough={onBreakthrough} onGuide={onGuide} />
            </Suspense>
          </SceneUiContext.Provider>
        )}
      </div>
    </section>
  );
}
