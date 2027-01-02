import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Pause } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { useInkScene } from '../../audio/useInkScene';
import {
  WORLD_BOSS_MAP,
  type WorldBossBattleMode,
  type WorldBossBattleOutcome,
  type WorldBossId,
  type WorldBossLiveHud,
} from '../../data/playerLoopContract';
import { STAR_GUARDIAN_MAP } from '../../data/starGuardians';
import { guardianPortraitAsset, propSpriteAsset } from '../../data/towerEcology';
import { setBattleActive } from '../../engine/combat/battleActivity';
import { sealPlan } from '../../engine/progressionEconomy/seals';
import { readLifetime } from '../../engine/natalCraft/lifetime/core';
import { readArtifactAggregateBonuses } from '../../engine/reincarnationArtifactEngine';
import { makeWorldBossSetup } from '../../engine/towerFusion';
import { queueInput } from '../../engine/towerInk';
import type { ArenaInput } from '../../engine/towerInk/types';
import {
  createWorldBossArena,
  finalizeWorldBossOutcome,
  readWorldBossLiveHud,
  stepWorldBossArena,
  type WorldBossArena,
} from '../../engine/towerInk/worldBossArena';
import {
  worldBossItemOpen, ticketPeriodMs, raidCrystalRate,
  readWorldBossState,
  WORLD_BOSS_SHOP_ITEMS,
  worldBossTicketCap,
} from '../../engine/worldBossMetaEngine';
import { useWorldStore } from '../../store/worldStore';
import { formatDuration, formatNumber } from '../../utils/format';
import { getPowerMode, PaintCadence, subscribePower } from '../../utils/powerProfile';
import { SceneFrame } from '../layout/SceneUi';
import { Action, SilkScroll } from '../system';
import '../../styles/scenes/worldBoss.css';
import { press } from '../towerControls/ControlDeck';
import { ArenaClock } from '../towerInk/clock';
import { DuelControls } from '../towerInk/DuelControls';
import { bindHands } from '../towerInk/hands';
import { InkMotion } from '../towerInk/motion';
import { createPainter } from '../towerInk/paint';
import { readout, reflect } from '../towerInk/readout';
import { BattleScore } from '../towerInk/score';
import '../towerInk/duel.css';
import { WorldBossHall, type WorldBossShopItemView } from './WorldBossHall';
import { WorldBossHud } from './WorldBossHud';
import { WorldBossReport } from './WorldBossReport';
import './worldBoss.css';

interface ActiveBattle {
  id: number;
  bossId: WorldBossId;
  mode: WorldBossBattleMode;
  arena: WorldBossArena;
}

interface ReportReceipt {
  outcome: WorldBossBattleOutcome;
  previousBestBars: number;
  crystalsEarned: number;
  milestonesUnlocked: number[];
  firstKillSealLit: boolean;
  isSweep: boolean;
}

/**
 * 镇世碑 · 世界 BOSS 实战画卷（统一复用 towerInk 主战场渲染器、护道人小队、摇杆/神通控制坞与音效）
 */
function WorldBossInkBattle({
  battle,
  visualRank,
  shakeEnabled,
  onSettle,
  onRetreat,
}: {
  battle: ActiveBattle;
  visualRank: number;
  shakeEnabled: boolean;
  onSettle: (outcome: WorldBossBattleOutcome) => void;
  onRetreat: () => void;
}) {
  useInkScene('battle');
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stickRef = useRef<HTMLButtonElement>(null);
  const pauseBtnRef = useRef<HTMLButtonElement>(null);
  const painterRef = useRef<ReturnType<typeof createPainter> | null>(null);
  const commandRef = useRef<(input: ArenaInput) => void>(() => {});
  const pauseRef = useRef<() => void>(() => {});
  const wakeRef = useRef<() => void>(() => {});
  const pausedRef = useRef(false);
  const callbacksRef = useRef({ visualRank, shakeEnabled, onSettle, onRetreat });
  useLayoutEffect(() => {
    callbacksRef.current = { visualRank, shakeEnabled, onSettle, onRetreat };
  });

  const [paused, setPaused] = useState(false);
  const [liveHud, setLiveHud] = useState<WorldBossLiveHud>(() => readWorldBossLiveHud(battle.arena));
  const [duelHud, setDuelHud] = useState(() => readout(battle.arena));
  useLayoutEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useLayoutEffect(() => {
    const stage = hostRef.current!;
    const field = canvasRef.current!;
    const thumb = stickRef.current!;
    const brush = (painterRef.current ??= createPainter(field));
    const arena = battle.arena;
    const ink = new InkMotion(arena);
    const timer = new ArenaClock();
    const cadence = new PaintCadence();
    const score = new BattleScore();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const token = {};
    setBattleActive(token, true);

    let finished = false;
    let blurred = !document.hasFocus();
    let frame: number | null = null;
    let alpha = 0;
    let lastHudTick = -1;
    let lastBarsBroken = arena.raid.barsBroken;
    let dialogObserver: MutationObserver | undefined;

    setPaused(false);
    setLiveHud(readWorldBossLiveHud(arena));
    setDuelHud(readout(arena));

    function blocked() {
      return finished || pausedRef.current || document.hidden || blurred || !!document.querySelector('dialog[open]');
    }

    function paint() {
      if (document.hidden) return;
      brush.draw(
        arena,
        motion.matches,
        ink,
        alpha,
        getPowerMode(),
        callbacksRef.current.visualRank,
        callbacksRef.current.shakeEnabled,
      );
      reflect(stage, arena);
    }

    function send(input: ArenaInput) {
      if (blocked() && !(input.type === 'move' && !input.x && !input.y)) return;
      if (input.type === 'mode') hands.release();
      if ((input.type === 'guard' || input.type === 'dash') && arena.mode === 'auto') {
        queueInput(arena, { type: 'mode', mode: 'manual' });
      }
      queueInput(arena, input);
    }

    function halt() {
      if (blocked()) return;
      pausedRef.current = true;
      freeze();
      setPaused(true);
    }

    const hands = bindHands(field, thumb, {
      blocked,
      send,
      pause: halt,
      getCamera: () => brush.getCamera(),
    });
    commandRef.current = send;
    pauseRef.current = halt;

    function freeze() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      hands.release();
      timer.freeze();
      cadence.reset();
    }

    function schedule(inspectModal = true) {
      if (frame !== null || document.hidden || blurred || finished || pausedRef.current) return;
      if (inspectModal) {
        const modal = document.querySelector('dialog[open]');
        dialogObserver?.disconnect();
        if (modal) {
          dialogObserver ??= new MutationObserver(() => schedule());
          dialogObserver.observe(modal, { attributes: true, attributeFilter: ['open'] });
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    }

    function onBlur() {
      blurred = true;
      freeze();
    }
    function onFocus() {
      blurred = false;
      timer.freeze();
      schedule();
    }
    function onVisibility() {
      freeze();
      if (!document.hidden) {
        resize();
        schedule();
      }
    }

    wakeRef.current = () => {
      if (blocked()) freeze();
      else schedule();
    };

    function tick(now: number) {
      frame = null;
      if (finished) return;
      if (blocked()) {
        freeze();
        schedule();
        return;
      }
      const sample = timer.sample(now, 1);
      alpha = sample.alpha;
      const prevMode = arena.mode;
      const prevHold = arena.hold;

      for (let i = 0; i < sample.ticks && arena.status === 'running'; i++) {
        stepWorldBossArena(arena);
        ink.observe(arena);
        score.listen(arena);
      }

      if (arena.raid.barsBroken > lastBarsBroken) {
        lastBarsBroken = arena.raid.barsBroken;
        inkSynth.playChime(Math.min(5, 2 + (lastBarsBroken % 4)));
      }

      const terminal = arena.status !== 'running';
      if (sample.draw || terminal) {
        if (terminal || cadence.due(now)) paint();
        const modeChanged = prevMode !== arena.mode || prevHold !== arena.hold;
        if (terminal || modeChanged || lastHudTick < 0 || arena.tick - lastHudTick >= 6) {
          const nextWbHud = readWorldBossLiveHud(arena);
          const nextDuelHud = readout(arena);
          if (terminal || modeChanged) {
            flushSync(() => {
              setLiveHud(nextWbHud);
              setDuelHud(nextDuelHud);
            });
          } else {
            setLiveHud(nextWbHud);
            setDuelHud(nextDuelHud);
          }
          lastHudTick = arena.tick;
        }
      }

      if (terminal) {
        finished = true;
        hands.release();
        if (arena.status === 'win') inkSynth.playBreakthrough();
        callbacksRef.current.onSettle(finalizeWorldBossOutcome(arena));
        return;
      }

      schedule(false);
    }

    function resize() {
      if (document.hidden) return;
      brush.resize();
      paint();
    }

    const observer = new ResizeObserver(resize);
    observer.observe(field);
    resize();
    const repaint = () => {
      cadence.reset();
      resize();
    };
    const unsubscribe = subscribePower(repaint);
    motion.addEventListener('change', repaint);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    schedule();

    return () => {
      finished = true;
      setBattleActive(token, false);
      if (frame !== null) cancelAnimationFrame(frame);
      wakeRef.current = () => {};
      unsubscribe();
      hands.destroy();
      dialogObserver?.disconnect();
      observer.disconnect();
      motion.removeEventListener('change', repaint);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [battle.id]);

  useLayoutEffect(() => wakeRef.current(), [paused]);

  const spec = WORLD_BOSS_MAP[battle.bossId];
  const controlMode: 'auto' | 'manual' = duelHud.auto ? 'auto' : 'manual';
  const hpPct = Math.max(0, Math.min(1, duelHud.hp / Math.max(1, battle.arena.setup.player.hp)));
  const bluePct = duelHud.blueShieldMax > 0 ? Math.max(0, Math.min(1, duelHud.blueShield / duelHud.blueShieldMax)) : 0;

  return (
    <div
      ref={hostRef}
      className="ti-stage wb-live-stage ink-enter"
      data-ink-duel=""
      data-world-boss-stage="true"
      data-paused={paused}
      data-stopped={false}
      data-enemy={spec.name}
      data-form={battle.arena.setup.form}
      data-stance={battle.arena.setup.stance}
    >
      <div className="ti-paper">
        <canvas
          ref={canvasRef}
          data-ink="canvas"
          tabIndex={0}
          aria-label={`镇世碑世界 BOSS 实战：${spec.name}。左下摇杆移步，右侧释放极闪、化解、战技与老祖神通。`}
        />

        {/* 顶部悬浮式紧凑世界 BOSS 战况 HUD + 自身气血条 */}
        <div className="wb-overlay-top">
          <WorldBossHud
            hud={liveHud}
            controlMode={controlMode}
            compactOverlay
            onToggleControlMode={() => commandRef.current({ type: 'mode', mode: duelHud.auto ? 'manual' : 'auto' })}
            onRetreat={() => {
              pauseBtnRef.current?.focus({ preventScroll: true });
              pauseRef.current();
            }}
          />

          <div className="wb-self-strip" aria-label="自身气血与暂停">
            <div className="wb-self-vital">
              <div className="wb-self-vital-head num-tabular">
                <strong>自身</strong>
                <span>
                  {formatNumber(Math.ceil(duelHud.hp))}
                  {duelHud.blueShieldMax > 0 && <em className="ti-blue-num"> 盾 {formatNumber(duelHud.blueShield)}</em>}
                </span>
              </div>
              <div className="wb-self-bars">
                <span className="wb-self-hp">
                  <i style={{ transform: `scaleX(${hpPct})` }} />
                </span>
                {duelHud.blueShieldMax > 0 && (
                  <span className="wb-self-shield">
                    <i style={{ transform: `scaleX(${bluePct})` }} />
                  </span>
                )}
              </div>
            </div>

            <button
              ref={pauseBtnRef}
              type="button"
              className="wb-pause-seal"
              data-ink="pause"
              aria-label="暂停讨伐"
              {...press(() => {
                pauseBtnRef.current?.focus({ preventScroll: true });
                pauseRef.current();
              })}
            >
              <Pause size={15} fill="currentColor" strokeWidth={1.6} />
            </button>
          </div>
        </div>

        {/* 右侧护道人小队实时气血/怒气条（复用锁妖塔主战 HUD） */}
        {duelHud.guardians.length > 0 && (
          <div className="ti-squad-bar wb-squad-bar" aria-label="护道人战阵状态">
            {duelHud.guardians.map((g) => (
              <span key={g.id} className={`ti-guardian-pill ${!g.alive ? 'is-down' : ''}`} style={{ borderColor: g.color }}>
                <img
                  src={g.alive ? guardianPortraitAsset(g.id, g.awakened) : propSpriteAsset('star_lantern')}
                  className="ti-gp-avatar"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                />
                <span className="ti-gp-meta">
                  <em>{g.name}{!g.alive ? ' · 灯' : ''}</em>
                  <span className="ti-gp-bars">
                    <i className="is-hp" style={{ transform: `scaleX(${Math.max(0, Math.min(1, g.hp / g.maxHp))})` }} />
                    <i className="is-en" style={{ transform: `scaleX(${Math.max(0, Math.min(1, g.energy / 100))})` }} />
                  </span>
                </span>
              </span>
            ))}
          </div>
        )}

        {/* 底部全套主战操控坞：触屏摇杆 + 极闪/化解/战技/神通 + 集火/星移/兵形切换 */}
        <DuelControls
          hud={duelHud}
          stick={stickRef}
          stopped={paused}
          send={(input) => commandRef.current(input)}
        />
      </div>

      {paused && (
        <SilkScroll
          title="暂歇讨伐"
          eyebrow={`${spec.name} · ${battle.mode === 'daily_raid' ? '日常割草讨伐' : '真身斩杀'}`}
          onClose={() => setPaused(false)}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="撤回总殿" onIntent={onRetreat} />
              <Action tone="battle" size="compact" verb="继续讨伐" onIntent={() => setPaused(false)} />
            </>
          }
        >
          <div data-ui="v16" data-scene="worldBoss" className="wd-t2">
            <p>左下摇杆可随时手操接管，右侧施放极闪、化解、战技与老祖神通，或保持「托管」自动追机制破盾。</p>
            <p>若现在撤出讨伐，本场未结算战果将不计入纪录。</p>
          </div>
        </SilkScroll>
      )}
    </div>
  );
}

/**
 * 镇世碑 · 世界 BOSS 完整可玩场景
 */
export function WorldBossStage({ onBack: _onBack }: { onBack?: () => void }) {
  const state = useWorldStore();
  const [selectedBossId, setSelectedBossId] = useState<WorldBossId | undefined>(undefined);
  const [battle, setBattle] = useState<ActiveBattle | null>(null);
  const [report, setReport] = useState<ReportReceipt | null>(null);
  const settledRef = useRef(false);
  const seqRef = useRef(1);

  const now = Date.now();
  const worldBoss = useMemo(() => readWorldBossState(state, now), [state, now]);
  const bonuses = useMemo(() => readArtifactAggregateBonuses(state), [state]);
  const ticketCap = worldBossTicketCap(state);

  const weaponStars = useMemo(() => {
    const bag = state.relicLifetime ? readLifetime(state) : null;
    const oid = bag?.slots.weapon;
    const item = oid ? bag?.items.find((o) => o.id === oid) : undefined;
    if (item) return item.stars;
    const sp = state.equippedBySlot.weapon;
    return sp ? (state.relicStars[sp] ?? 1) : 1;
  }, [state]);

  const nextTicketInSec = useMemo(() => {
    if (worldBoss.tickets >= ticketCap) return 0;
    const periodMs = ticketPeriodMs(bonuses.extraTicketsPerDay);
    const elapsed = Math.max(0, now - worldBoss.lastTicketAt);
    return Math.max(1, Math.ceil((periodMs - (elapsed % periodMs)) / 1000));
  }, [worldBoss.tickets, worldBoss.lastTicketAt, ticketCap, bonuses.extraTicketsPerDay, now]);

  useEffect(() => {
    state.syncWorldBossTickets();
  }, []);

  const shopItems = useMemo<readonly WorldBossShopItemView[]>(() => {
    const live = { ...state, worldBoss };
    const plan = sealPlan(live, now);
    return WORLD_BOSS_SHOP_ITEMS.filter((item) => {
      if (
        item.id === 'rebirth_seal' ||
        item.id === 'star_tokens' ||
        item.id === 'star_jade' ||
        item.id === 'gu_essence' ||
        item.id === 'aperture_mat'
      ) return true;
      return worldBossItemOpen(live, item);
    }).map((item) => {
      const bought = worldBoss.shopPurchases?.[item.id] ?? 0;
      const available = worldBossItemOpen(live, item);
      let desc = '镇世魂晶限量兑换，跨世保值。';
      let tag = '限量好货';
      let highlight = false;
      if (item.id === 'rebirth_seal') {
        tag = '天门必备';
        desc = !plan.missing ? '本世信物已齐。' : `还需 ${plan.missing} 枚，共需 ${plan.reserve} 魂晶。` +
          (!plan.shortfall ? '现在就能换齐。' : `还差 ${plan.shortfall} 晶。` +
            (plan.before ? `约需 ${plan.before.raids} 次扫荡。` : '先讨伐打出扫荡纪录。'));
        highlight = true;
      } else if (item.id === 'star_tokens') {
        tag = '护道补强';
        desc = '直领十连请星令，快速补齐护道小队并冲击高转质变。';
      } else if (item.id === 'star_jade') {
        tag = '尊者追梦';
        desc = '用于尊者占星台定向锁定星宿仙尊、红莲魔尊或幽魂魔尊。';
      } else if (item.id === 'gu_essence') {
        tag = '本命改命';
        desc = '强化护道人 L2 本命仙蛊，解锁 10/20/30 级核心机制拐点。';
      } else if (item.id === 'aperture_mat') {
        tag = '仙窍联动';
        desc = '点亮八转护道人 3/9 格仙窍联动，触发全队光环质变。';
      } else if (item.guardian) {
        const cfg = STAR_GUARDIAN_MAP[item.guardian];
        tag = `碎片 ${bought % 10}/10`;
        desc = `集满 10 片自动合成【${cfg.name}】本体，跨世保留进度不清零。`;
      }
      const trade = item.id !== 'rebirth_seal' && available ? plan.trade(item.cost) : null;
      if (trade?.additional) desc += ' 换后信物还差 ' + trade.gap + ' 晶' +
        (trade.delay ? '，等令约多 ' + formatDuration(trade.delay * 60) : '') + '。';
      return {
        id: item.id,
        name: item.name,
        tag,
        costCrystals: item.cost,
        desc,
        limitLabel: available
          ? (item.fragments ? `已集 ${bought % item.fragments}/${item.fragments}` : '本世可兑')
          : '当前阶段未开放',
        maxPurchases: available ? undefined : bought,
        purchasedCount: bought,
        highlight,
      };
    });
  }, [state, worldBoss, now]);

  const startBattle = useCallback((bossId: WorldBossId, mode: WorldBossBattleMode) => {
    const liveState = useWorldStore.getState();
    const setup = makeWorldBossSetup(liveState, bossId, mode);
    const weekSeed = Math.floor(Date.now() / (7 * 24 * 3600 * 1000)) + liveState.saveEpoch;
    const arena = createWorldBossArena(setup, weekSeed);
    settledRef.current = false;
    setReport(null);
    setBattle({ id: ++seqRef.current, bossId, mode, arena });
  }, []);

  const handleSettle = useCallback((outcome: WorldBossBattleOutcome) => {
    if (settledRef.current) return;
    settledRef.current = true;
    const receipt = useWorldStore.getState().settleWorldBossBattle(outcome);
    setBattle(null);
    setReport({
      outcome,
      previousBestBars:
        receipt?.previousBestBars ??
        (useWorldStore.getState().worldBoss?.records[outcome.bossId]?.bestBarsBroken ?? 0),
      crystalsEarned: receipt?.crystalsEarned ?? 0,
      milestonesUnlocked: receipt?.milestonesUnlocked ?? [],
      firstKillSealLit: receipt?.firstKillSealLit ?? false,
      isSweep: false,
    });
  }, []);

  const handleSweep = useCallback((bossId: WorldBossId) => {
    const receipt = useWorldStore.getState().sweepWorldBoss(bossId);
    if (!receipt) return;
    setReport({
      outcome: {
        bossId,
        mode: 'daily_raid',
        victory: true,
        barsBroken: receipt.barsBroken,
        totalDamage: 0,
        hordeKills: 0,
        shieldBreaks: 0,
        pillarsBroken: 0,
        starCoreBlasts: 0,
        durationSec: 0,
        usedManual: false,
      },
      previousBestBars: receipt.previousBestBars,
      crystalsEarned: receipt.crystalsEarned,
      milestonesUnlocked: [],
      firstKillSealLit: false,
      isSweep: true,
    });
  }, []);

  const activeBossTitle = battle
    ? `${WORLD_BOSS_MAP[battle.bossId].name} · ${battle.mode === 'daily_raid' ? '割草讨伐' : '真身斩杀'}`
    : '镇世碑 · 世界 BOSS';

  return (
    <SceneFrame
      variant="combat"
      title={activeBossTitle}
      status={
        <span className="ink-tag ink-tag-gold num-tabular">
          令 {worldBoss.tickets}/{ticketCap} · 晶 {worldBoss.crystals}
        </span>
      }
    >
      {battle ? (
        <div className="wb-battle-fullscreen">
          <WorldBossInkBattle
            battle={battle}
            visualRank={weaponStars}
            shakeEnabled={state.screenShakeEnabled}
            onSettle={handleSettle}
            onRetreat={() => {
              settledRef.current = true;
              setBattle(null);
            }}
          />
        </div>
      ) : (
        <div className="wb-stage-shell wb-stage-root" data-ui="v16" data-scene="worldBoss" data-local-scroll>
          <WorldBossHall
            worldBoss={worldBoss}
            bestTowerStage={state.bestTowerWave}
            selectedBossId={selectedBossId}
            onSelectBoss={setSelectedBossId}
            shopItems={shopItems}
            raidRate={raidCrystalRate(state)}
            ticketCapBonus={bonuses.ticketCapBonus}
            nextTicketInSec={nextTicketInSec}
            onStartRaid={(id) => startBattle(id, 'daily_raid')}
            onSweep={handleSweep}
            onStartTrueKill={(id) => startBattle(id, 'true_kill')}
            onBuyShopItem={(itemId) => state.buyWorldBossShopItem(itemId)}
          />
        </div>
      )}

      {report && (
        <WorldBossReport
          outcome={report.outcome}
          previousBestBars={report.previousBestBars}
          crystalsEarned={report.crystalsEarned}
          milestonesUnlocked={report.milestonesUnlocked}
          firstKillSealLit={report.firstKillSealLit}
          isSweep={report.isSweep}
          remainingTickets={worldBoss.tickets}
          onRetry={() => {
            const { bossId, mode } = report.outcome;
            setReport(null);
            startBattle(bossId, mode);
          }}
          onReturnHome={() => setReport(null)}
        />
      )}
    </SceneFrame>
  );
}
