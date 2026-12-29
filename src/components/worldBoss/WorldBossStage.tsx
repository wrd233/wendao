import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  WORLD_BOSS_DAILY_TICKETS,
  WORLD_BOSS_TICKET_REGEN_MS,
  type WorldBossBattleMode,
  type WorldBossBattleOutcome,
  type WorldBossId,
  type WorldBossLiveHud,
} from '../../data/playerLoopContract';
import { STAR_GUARDIAN_MAP } from '../../data/starGuardians';
import { WorldBossCanvasRenderer } from '../../engine/combat/worldBossRenderer';
import { readArtifactAggregateBonuses } from '../../engine/reincarnationArtifactEngine';
import { makeWorldBossSetup } from '../../engine/towerFusion';
import { BATTLE_HZ } from '../../engine/towerInk/moves';
import type { ArenaInput } from '../../engine/towerInk/types';
import {
  createWorldBossArena,
  finalizeWorldBossOutcome,
  readWorldBossLiveHud,
  readWorldBossRenderSnapshot,
  stepWorldBossArena,
  worldBossPoint,
  type WorldBossArena,
} from '../../engine/towerInk/worldBossArena';
import {
  canBuyWorldBossShopItem,
  readWorldBossState,
  WORLD_BOSS_SHOP_ITEMS,
  worldBossTicketCap,
} from '../../engine/worldBossMetaEngine';
import { useWorldStore } from '../../store/worldStore';
import { SceneFrame } from '../layout/SceneUi';
import { WorldBossHall, type WorldBossShopItemView } from './WorldBossHall';
import { WorldBossHud } from './WorldBossHud';
import { WorldBossReport } from './WorldBossReport';
import './worldBoss.css';

interface ActiveBattle {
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
 * 镇世碑 · 世界 BOSS 完整可玩场景（Round 2 合拢连线）
 * - 串联 Codex A 局外经济/3日蓄积/商店、Codex B 120Hz 实时割草战斗引擎与 Antigravity 水墨 UI/Canvas 渲染器。
 */
export function WorldBossStage({ onBack }: { onBack?: () => void }) {
  const state = useWorldStore();
  const [selectedBossId, setSelectedBossId] = useState<WorldBossId | undefined>(undefined);
  const [battle, setBattle] = useState<ActiveBattle | null>(null);
  const [liveHud, setLiveHud] = useState<WorldBossLiveHud | null>(null);
  const [controlMode, setControlMode] = useState<'auto' | 'manual'>('auto');
  const [report, setReport] = useState<ReportReceipt | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldBossCanvasRenderer | null>(null);
  const arenaRef = useRef<WorldBossArena | null>(null);
  const inputQueueRef = useRef<ArenaInput[]>([]);
  const keysRef = useRef<Set<string>>(new Set());
  const settledRef = useRef(false);

  const now = Date.now();
  const worldBoss = useMemo(() => readWorldBossState(state, now), [state, now]);
  const bonuses = useMemo(() => readArtifactAggregateBonuses(state), [state]);
  const ticketCap = worldBossTicketCap(state);

  const nextTicketInSec = useMemo(() => {
    if (worldBoss.tickets >= ticketCap) return 0;
    const daily = WORLD_BOSS_DAILY_TICKETS + bonuses.extraTicketsPerDay;
    const periodMs = (WORLD_BOSS_TICKET_REGEN_MS * WORLD_BOSS_DAILY_TICKETS) / daily;
    const elapsed = Math.max(0, now - worldBoss.lastTicketAt);
    return Math.max(1, Math.ceil((periodMs - (elapsed % periodMs)) / 1000));
  }, [worldBoss.tickets, worldBoss.lastTicketAt, ticketCap, bonuses.extraTicketsPerDay, now]);

  useEffect(() => {
    state.syncWorldBossTickets();
  }, []);

  // 将 Codex A 真实商品表映射到 WorldBossHall 商店视图（保持 ID 与 canBuyWorldBossShopItem 100% 同步）
  const shopItems = useMemo<readonly WorldBossShopItemView[]>(() => {
    return WORLD_BOSS_SHOP_ITEMS.filter((item) => {
      if (item.id === 'rebirth_seal' || item.id === 'star_tokens' || item.id === 'star_jade' ||
        item.id === 'gu_essence' || item.id === 'aperture_mat') return true;
      // 碎片项仅展示已解锁对应池且未满转的大能，防止列表过长
      return canBuyWorldBossShopItem({ ...state, worldBoss: { ...worldBoss, crystals: 9999 } }, item);
    }).map((item) => {
      const bought = worldBoss.shopPurchases?.[item.id] ?? 0;
      const available = canBuyWorldBossShopItem({ ...state, worldBoss: { ...worldBoss, crystals: 9999 } }, item);
      let desc = '镇世魂晶限量兑换，跨世保值。';
      let tag = '限量好货';
      let highlight = false;
      if (item.id === 'rebirth_seal') {
        tag = '天门必备';
        desc = '点亮本世轮回天门「天命印」的唯一信物，凑齐后可开启太古神器三选一。';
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
      return {
        id: item.id,
        name: item.name,
        tag,
        costCrystals: item.cost,
        desc,
        limitLabel: available ? (item.fragments ? `已集 ${bought % item.fragments}/${item.fragments}` : '本世可兑') : '当前阶段未开放',
        maxPurchases: available ? undefined : bought,
        purchasedCount: bought,
        highlight,
      };
    });
  }, [state, worldBoss]);

  const startBattle = useCallback((bossId: WorldBossId, mode: WorldBossBattleMode) => {
    const liveState = useWorldStore.getState();
    const setup = makeWorldBossSetup(liveState, bossId, mode);
    const weekSeed = Math.floor(Date.now() / (7 * 24 * 3600 * 1000)) + liveState.saveEpoch;
    const arena = createWorldBossArena(setup, weekSeed);
    arenaRef.current = arena;
    settledRef.current = false;
    inputQueueRef.current = [];
    keysRef.current.clear();
    setControlMode('auto');
    setReport(null);
    setLiveHud(readWorldBossLiveHud(arena));
    setBattle({ bossId, mode, arena });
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

  const toggleControlMode = useCallback(() => {
    setControlMode((prev) => {
      const next = prev === 'auto' ? 'manual' : 'auto';
      inputQueueRef.current.push({ type: 'mode', mode: next });
      return next;
    });
  }, []);

  // 键盘手操接入（WASD / 方向键移动、Space 闪避、E 大招）
  useEffect(() => {
    if (!battle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
        setControlMode('manual');
      } else if (k === ' ') {
        e.preventDefault();
        inputQueueRef.current.push({ type: 'dash' });
        setControlMode('manual');
      } else if (k === 'e') {
        e.preventDefault();
        inputQueueRef.current.push({ type: 'art' });
        setControlMode('manual');
      } else if (k === 'q') {
        e.preventDefault();
        inputQueueRef.current.push({ type: 'q' });
        setControlMode('manual');
      } else if (k === 'r') {
        e.preventDefault();
        inputQueueRef.current.push({ type: 'starShift' });
        setControlMode('manual');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (keysRef.current.delete(k) && keysRef.current.size === 0) {
        inputQueueRef.current.push({ type: 'move', x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [battle]);

  // 120Hz 实时战斗推进 + 60 FPS 水墨 Canvas 渲染循环
  useEffect(() => {
    if (!battle) return;
    const arena = battle.arena;
    if (!rendererRef.current) rendererRef.current = new WorldBossCanvasRenderer();
    rendererRef.current.reset();

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastMs = performance.now();
    let accSec = 0;
    let hudTick = 0;
    const stepSec = 1 / BATTLE_HZ;

    const frameLoop = (nowMs: number) => {
      const dtSec = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      accSec += dtSec;

      // 连续按键转平滑位移目标
      const keys = keysRef.current;
      let mx = 0;
      let my = 0;
      if (keys.has('w') || keys.has('arrowup')) my -= 1;
      if (keys.has('s') || keys.has('arrowdown')) my += 1;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my) || 1;
        inputQueueRef.current.push({
          type: 'move',
          x: mx / len,
          y: my / len,
        });
      }

      let steps = 0;
      while (accSec >= stepSec && steps < 6 && arena.status === 'running') {
        const batch = inputQueueRef.current.length > 0 ? inputQueueRef.current.splice(0) : undefined;
        stepWorldBossArena(arena, batch);
        accSec -= stepSec;
        steps++;
      }

      const snap = readWorldBossRenderSnapshot(arena);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const camX = (snap.player.x * 0.62 + snap.boss.x * 0.38);
          const camY = (snap.player.y * 0.62 + snap.boss.y * 0.38);
          rendererRef.current?.render(ctx, canvas.width, canvas.height, {
            worldWidth: snap.worldWidth,
            worldHeight: snap.worldHeight,
            camera: { x: camX, y: camY, zoom: 0.56 },
            nowSec: snap.nowSec,
            reducedMotion,
            mode: snap.mode,
            mechanic: snap.mechanic,
            boss: {
              id: snap.boss.id,
              x: snap.boss.x,
              y: snap.boss.y,
              radius: snap.boss.radius,
              hpRatio: snap.boss.hpRatio,
              phase: snap.boss.phase,
              hitFlash: snap.boss.hitFlash,
              shieldActive: snap.boss.shieldActive,
              shieldRatio: snap.boss.shieldRatio,
              vulnerableSec: snap.boss.vulnerableSec,
              nirvanaCastRatio: snap.boss.nirvanaCastRatio,
              enraged: snap.boss.enraged,
            },
            player: {
              x: snap.player.x,
              y: snap.player.y,
              radius: Math.max(12, snap.player.radius),
              frenzyStacks: snap.player.frenzyStacks,
              frenzyMax: snap.player.frenzyMax,
            },
            mobs: snap.mobs,
            guardians: snap.guardians,
            tethers: snap.tethers,
            pillars: snap.pillars,
            curseFlames: snap.curseFlames,
            orbs: snap.orbs,
            starCore: snap.starCore ?? null,
            dangerZones: snap.dangerZones,
            enemyBullets: snap.enemyBullets,
            pulses: snap.pulses,
          });
        }
      }

      hudTick++;
      if (hudTick % 4 === 0 || arena.status !== 'running') {
        setLiveHud(snap.hud);
      }

      if (arena.status !== 'running') {
        if (!settledRef.current) {
          settledRef.current = true;
          const outcome = finalizeWorldBossOutcome(arena);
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
        }
        return;
      }

      rafId = window.requestAnimationFrame(frameLoop);
    };

    rafId = window.requestAnimationFrame(frameLoop);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [battle]);

  function handleCanvasPointer(e: React.PointerEvent<HTMLCanvasElement>) {
    const arena = arenaRef.current;
    const canvas = canvasRef.current;
    if (!arena || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const snap = readWorldBossRenderSnapshot(arena);
    const camX = snap.player.x * 0.62 + snap.boss.x * 0.38;
    const camY = snap.player.y * 0.62 + snap.boss.y * 0.38;
    const worldPxX = camX + (nx * canvas.width - canvas.width * 0.5) / 0.56;
    const worldPxY = camY + (ny * canvas.height - canvas.height * 0.5) / 0.56;
    setControlMode('manual');
    const pt = worldBossPoint(worldPxX, worldPxY);
    inputQueueRef.current.push({ type: 'point', x: pt.x, y: pt.y });
  }

  return (
    <SceneFrame variant="combat" title="镇世碑 · 世界 BOSS" status={
      <span className="ink-tag ink-tag-gold num-tabular">
        令 {worldBoss.tickets}/{ticketCap} · 晶 {worldBoss.crystals}
      </span>
    }>
      <div className="wb-stage-shell" data-local-scroll style={{ padding: '8px 12px 24px', overflowY: 'auto', flex: 1 }}>
        {battle && liveHud ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 960, margin: '0 auto' }}>
            <WorldBossHud
              hud={liveHud}
              controlMode={controlMode}
              onToggleControlMode={toggleControlMode}
              onRetreat={() => {
                settledRef.current = true;
                arenaRef.current = null;
                setBattle(null);
                setLiveHud(null);
              }}
            />
            <canvas
              ref={canvasRef}
              width={800}
              height={480}
              onPointerDown={handleCanvasPointer}
              style={{
                width: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: 12,
                border: '1.5px solid rgba(240, 190, 82, 0.45)',
                background: '#120d0a',
                touchAction: 'none',
                cursor: 'crosshair',
              }}
              aria-label="世界 BOSS 实时水墨战场"
            />
            <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: '#d6c5a8' }}>
              全托管自动清怪破机制；随时按 WASD / 点击地面接管走位，Space 闪避，E 放大招。
            </p>
          </div>
        ) : (
          <WorldBossHall
            worldBoss={worldBoss}
            bestTowerStage={state.bestTowerWave}
            selectedBossId={selectedBossId}
            onSelectBoss={setSelectedBossId}
            shopItems={shopItems}
            ticketCapBonus={bonuses.ticketCapBonus}
            nextTicketInSec={nextTicketInSec}
            onStartRaid={(id) => startBattle(id, 'daily_raid')}
            onSweep={handleSweep}
            onStartTrueKill={(id) => startBattle(id, 'true_kill')}
            onBuyShopItem={(itemId) => state.buyWorldBossShopItem(itemId)}
            onClose={onBack}
          />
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
      </div>
    </SceneFrame>
  );
}
