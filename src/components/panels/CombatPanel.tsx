import { useEffect, useRef, useState } from 'react';
import { Bot, MousePointer2, Play, Shield, Square, Stamp, Zap } from 'lucide-react';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL, getTowerSegment } from '../../data/roguelike';
import { ARENA_HEIGHT, ARENA_WIDTH, CombatEngine } from '../../engine/combat/CombatEngine';
import { encounterLock } from '../../engine/combat/runRules';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { relicSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { InkDialog } from '../modals/InkDialog';
import type { GameState } from '../../types/game';
import type { CombatHudSnapshot, CombatProfile, BoonRarity } from '../../types/combat';
import { formatNumber } from '../../utils/format';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';

const RARITY_LABEL: Record<BoonRarity, string> = { common: '凡品', rare: '灵品', epic: '玄品', mythic: '天品' };

function combatProfile(state: GameState): CombatProfile {
  return {
    realmIndex: state.realmIndex,
    spirit: state.spirit,
    spiritStones: state.spiritStones,
    archetypes: [
      ...state.equippedTechniques.map((id) => TECHNIQUE_MAP[id]?.archetype),
      ...state.equippedRelics.map((id) => RELIC_MAP[id]?.archetype),
    ].filter((tag) => tag !== undefined),
  };
}

const INITIAL_HUD: CombatHudSnapshot = {
  running: false,
  pausedForBoon: false,
  realmId: 'tower',
  wave: 1,
  maxWaveReachedInRun: 0,
  playerHp: 140,
  playerMaxHp: 140,
  ultimateCharge: 0,
  swordIntentStacks: 0,
  kills: 0,
  dpsEstimate: 0,
  controlMode: 'manual_kite',
  activeBoons: [],
  pendingBoonChoices: [],
  encounter: null,
  encounterOutcome: null,
  autoChoiceTimeLeft: null,
  runLoot: { spiritStones: 0, herbs: {}, newCodexIds: [] },
};

export function CombatPanel({ suspended }: { suspended: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const [checkpoint, setCheckpoint] = useState(1);
  const bestTowerWave = useGameStore((s) => s.bestTowerWave);
  const imprintedSweepWave = useGameStore((s) => s.imprintedSweepWave);
  const imprintBestWave = useGameStore((s) => s.imprintBestWave);
  const canImprint = bestTowerWave > imprintedSweepWave;
  const imprintFlash = useMilestoneFlash(canImprint ? bestTowerWave : null);
  const ownedRelics = useGameStore((s) => s.ownedRelics);
  const relicLimit = useGameStore(relicSlots);
  const equippedRelics = useGameStore((s) => s.equippedRelics);
  const profile = combatProfile(useGameStore());
  const encounter = hud.encounter;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const epoch = useGameStore.getState().saveEpoch;
    const settle: ConstructorParameters<typeof CombatEngine>[1]['onWaveClear'] = (wave, loot) => {
      const state = useGameStore.getState();
      if (state.saveEpoch === epoch) state.recordCombatProgress(wave, loot);
    };
    let stats = computeDerivedStats(useGameStore.getState());
    let sampledAt = -Infinity;
    const engine = new CombatEngine(canvas, {
      getStats: () => {
        const now = performance.now();
        if (now - sampledAt >= 150) {
          stats = computeDerivedStats(useGameStore.getState());
          sampledAt = now;
        }
        return stats;
      },
      screenShakeEnabled: () => useGameStore.getState().screenShakeEnabled && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      getToxicity: () => useGameStore.getState().pillToxicity,
      getProfile: () => combatProfile(useGameStore.getState()),
      spendEncounterStones: (cost) => useGameStore.getState().spendEncounterStones(cost),
      onWaveClear: settle,
      onHudUpdate: (snap) => setHud(snap),
      onRunEnd: settle,
    });
    engineRef.current = engine;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && engine.isFighting() &&
        !(e.target instanceof HTMLElement && e.target.closest('button, input, select, textarea, dialog, [contenteditable]'))) {
        e.preventDefault();
        engine.castUltimate();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      engine.stopRun(false);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setSuspended(suspended);
  }, [suspended]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !engineRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    engineRef.current.setCursorTarget({ x, y });
  };

  const availableEntries = Array.from({ length: Math.floor(bestTowerWave / 5) + 1 }, (_, index) => index * 5 + 1);
  const entry = availableEntries.includes(checkpoint) ? checkpoint : 1;
  const segment = getTowerSegment(hud.running ? hud.wave : entry);

  return (
    <div className="space-y-4">
      {/* 顶栏操作条 */}
      <div className="ink-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-[#e5b95c]">秘境试剑 · 锁妖塔肉鸽</h2>
            <span className="px-2 py-0.5 rounded bg-white/10 text-xs text-[#4fd1c5]">
              当前域：{segment.title}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">{segment.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() =>
              engineRef.current?.setControlMode(
                hud.controlMode === 'manual_kite' ? 'auto_pilot' : 'manual_kite',
              )
            }
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border cursor-pointer ${
              hud.controlMode === 'manual_kite'
                ? 'border-[#4fd1c5] bg-[#4fd1c5]/15 text-[#ccfbf1]'
                : 'border-[#e5b95c] bg-[#e5b95c]/15 text-[#f7de93]'
            }`}
          >
            {hud.controlMode === 'manual_kite' ? (
              <>
                <MousePointer2 className="w-3.5 h-3.5" /> 鼠标轻走位
              </>
            ) : (
              <>
                <Bot className="w-3.5 h-3.5" /> 全自动托管
              </>
            )}
          </button>

          {!hud.running && availableEntries.length > 1 && (
            <select aria-label="入塔起始层" value={entry} onChange={(event) => setCheckpoint(Number(event.target.value))}
              className="p-2 rounded border border-white/15 bg-[#141820] text-[#eee2c6]">
              {availableEntries.map((wave) => <option key={wave} value={wave}>从第 {wave} 层入塔</option>)}
            </select>
          )}
          {!hud.running ? (
            <button
              onClick={() => engineRef.current?.startRun(entry)}
              data-guide="tower-enter"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e5b95c] text-[#111318] font-semibold hover:brightness-110 cursor-pointer"
            >
              <Play className="w-4 h-4" /> 进入锁妖塔
            </button>
          ) : (
            <button
              onClick={() => engineRef.current?.stopRun()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e5534b]/25 border border-[#e5534b] text-[#fecaca] hover:bg-[#e5534b]/35 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" /> 撤退结算战利品
            </button>
          )}

          <button
            onClick={() => imprintBestWave()}
            disabled={!canImprint}
            data-guide="tower-imprint"
            className={`ink-action ${canImprint ? 'glow-jade-action' : ''} ${imprintFlash}`}
            title="将最高通关层数拓印为离线自动扫荡基准"
          >
            <Stamp size={15} aria-hidden="true" /> 拓印战绩 <span className="num-tabular">{imprintedSweepWave} / {bestTowerWave} 层</span>
          </button>
        </div>
      </div>

      {/* 主战斗画布 + 右侧状态 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="ink-panel rounded-xl p-3 lg:col-span-9 self-start relative overflow-hidden">
          <canvas
            ref={canvasRef}
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            aria-label="锁妖塔战斗画布，空格释放老祖神通"
            tabIndex={0}
            onPointerDown={handlePointerMove}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => engineRef.current?.setCursorTarget(null)}
            className="w-full h-auto rounded-lg border border-white/10 cursor-crosshair block bg-[#0b0d12] touch-none"
          />

          {/* 战斗未开始提示 */}
          {!hud.running && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-blur-[2px] gap-3">
              <div className="text-xl font-bold text-[#e5b95c] tracking-widest">第 {entry} 层 · 御剑待发</div>
              <p className="text-xs text-[#c7c0b0] max-w-md text-center">
                移动指针御风。躲开扇斩、落雷与扩散妖环可回复气血并充盈神通。
              </p>
            </div>
          )}

        </div>

        {hud.pausedForBoon && (
          <InkDialog eyebrow={`锁妖塔第 ${hud.wave} 层`} title={encounter?.name ?? '神通机缘三选一'}>
            <div className="ink-dialog-body space-y-4">
              {encounter && <p className="text-sm text-[#cfc6b4]">{encounter.description}</p>}
              {hud.autoChoiceTimeLeft !== null && (
                <p className="text-xs text-[#c4aa78] num-tabular">托管将在 {Math.ceil(hud.autoChoiceTimeLeft)} 秒后选择第一项。</p>
              )}
              <div className="run-choices">
                {encounter ? encounter.choices.map((choice) => {
                  const locked = encounterLock(choice, profile);
                  return (
                    <button key={choice.id} className="run-choice" disabled={!!locked} onClick={() => engineRef.current?.pickEncounter(choice.id)}>
                      <strong>{choice.name}</strong>
                      <span>{choice.description}</span>
                      {locked && <small>{locked}</small>}
                    </button>
                  );
                }) : hud.pendingBoonChoices.map((boon) => (
                  <button key={boon.id} className={`run-choice rarity-${boon.rarity}`} onClick={() => engineRef.current?.pickBoon(boon.id)}>
                    <small>{ARCHETYPE_LABEL[boon.archetype]} · {RARITY_LABEL[boon.rarity]}</small>
                    <strong>{boon.name}</strong>
                    <span>{boon.description}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {hud.controlMode === 'auto_pilot' && <button className="ink-action" onClick={() => engineRef.current?.setControlMode('manual_kite')}>暂停托管，自己选</button>}
                <button className="ink-action" onClick={() => engineRef.current?.stopRun()}>撤退</button>
              </div>
            </div>
          </InkDialog>
        )}

        {/* 右侧：实时战斗 HUD & 老祖大招 */}
        <div className="ink-panel rounded-xl p-4 lg:col-span-3 flex flex-col justify-between gap-4 text-xs">
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[var(--ink-muted)]">当前层数</span>
              <span className="text-lg font-bold text-[#e5b95c] num-tabular">第 {hud.wave} 层</span>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[var(--ink-muted)] flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5 text-[#4ade80]" /> 护体气血
                </span>
                <span className="num-tabular">
                  {hud.playerHp} / {hud.playerMaxHp}
                </span>
              </div>
              <div className="w-full h-2 rounded bg-black/50 overflow-hidden">
                <div
                  className="h-full bg-[#4ade80] transition-all"
                  style={{ width: `${(hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 num-tabular">
              <div className="p-2 rounded bg-black/30">
                <div className="text-[var(--ink-muted)]">实时 DPS</div>
                <div className="text-[#4fd1c5] font-semibold">{formatNumber(hud.dpsEstimate)}</div>
              </div>
              <div className="p-2 rounded bg-black/30">
                <div className="text-[var(--ink-muted)]">剑意层数</div>
                <div className="text-[#e5b95c] font-semibold">{hud.swordIntentStacks} / 8</div>
              </div>
              <div className="p-2 rounded bg-black/30">
                <div className="text-[var(--ink-muted)]">本局斩妖</div>
                <div className="font-semibold">{hud.kills}</div>
              </div>
              <div className="p-2 rounded bg-black/30">
                <div className="text-[var(--ink-muted)]">待结算灵石</div>
                <div className="text-[#e5b95c] font-semibold">{formatNumber(hud.runLoot.spiritStones)}</div>
              </div>
            </div>

            {hud.encounterOutcome && <p role="status" className="text-[#c5e6ce]">{hud.encounterOutcome}</p>}
            {/* 本局已拿肉鸽词条 */}
            <div className="border-t border-white/10 pt-2">
              <div className="text-[var(--ink-muted)] mb-1.5">本局机缘（{hud.activeBoons.length}）</div>
              <div className="flex flex-wrap gap-1">
                {hud.activeBoons.length === 0 ? (
                  <span className="ink-caption text-[var(--ink-muted)]">每破 2 层抽取 1 枚机缘签</span>
                ) : (
                  hud.activeBoons.map((b, idx) => (
                    <span
                      key={`${b.id}_${idx}`}
                      className="px-2 py-0.5 rounded bg-[#e5b95c]/15 border border-[#e5b95c]/35 text-[#f7de93] ink-caption"
                    >
                      {b.name}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => engineRef.current?.castUltimate()}
            disabled={!hud.running || hud.pausedForBoon || hud.ultimateCharge < 100}
            className={`w-full py-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition ${
              hud.running && hud.ultimateCharge >= 100
                ? 'bg-gradient-to-r from-[#b8892d] to-[#e5b95c] text-[#111318] shadow-[0_0_18px_rgba(229,185,92,0.45)] cursor-pointer'
                : 'bg-white/5 border border-white/10 text-[var(--ink-muted)] cursor-not-allowed'
            }`}
          >
            <Zap className="w-4 h-4" />
            老祖神通 [Space] ({hud.ultimateCharge}%)
          </button>
        </div>
      </div>
      {!hud.running && ownedRelics.length > 1 && (
        <section className="ink-panel rounded-xl p-4 space-y-3">
          <h3 className="text-[#f5d992] text-sm">入塔法宝 <span className="num-tabular text-xs text-[#b5ad9d]">{equippedRelics.length} / {relicLimit}</span></h3>
          <div className="flex flex-wrap gap-2">
            {ownedRelics.map((id) => {
              const relic = RELIC_MAP[id];
              const equipped = equippedRelics.includes(id);
              return <button key={id} title={relic.description} aria-pressed={equipped}
                disabled={!equipped && equippedRelics.length >= relicLimit} className="ink-action"
                onClick={() => useGameStore.getState().toggleEquipRelic(id)}>{equipped ? '✓ ' : ''}{relic.name}</button>;
            })}
          </div>
        </section>
      )}
    </div>
  );
}
