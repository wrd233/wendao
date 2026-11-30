import { useEffect, useRef, useState } from 'react';
import { Bot, MousePointer2, Play, Shield, Sparkles, Square, Stamp, Zap } from 'lucide-react';
import { getTowerSegment } from '../../data/roguelike';
import { ARENA_HEIGHT, ARENA_WIDTH, CombatEngine } from '../../engine/combat/CombatEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useGameStore } from '../../store/useGameStore';
import type { CombatHudSnapshot } from '../../types/combat';
import { formatNumber } from '../../utils/format';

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
  runLoot: { spiritStones: 0, herbs: {}, newCodexIds: [] },
};

export function CombatPanel() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);
  const [hud, setHud] = useState<CombatHudSnapshot>(INITIAL_HUD);
  const bestTowerWave = useGameStore((s) => s.bestTowerWave);
  const imprintedSweepWave = useGameStore((s) => s.imprintedSweepWave);
  const imprintBestWave = useGameStore((s) => s.imprintBestWave);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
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
      screenShakeEnabled: () => useGameStore.getState().screenShakeEnabled,
      getToxicity: () => useGameStore.getState().pillToxicity,
      onWaveClear: (wave, loot) => {
        // 实时增量记录最高波次（确保突破门槛及时响应）
        const st = useGameStore.getState();
        if (wave > st.bestTowerWave) {
          st.recordCombatProgress(wave, { spiritStones: 0, herbs: {} });
        }
        void loot;
      },
      onHudUpdate: (snap) => setHud(snap),
      onRunEnd: (maxWave, loot) => {
        useGameStore.getState().recordCombatProgress(maxWave, {
          spiritStones: loot.spiritStones,
          herbs: loot.herbs,
        });
      },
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
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !engineRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ARENA_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * ARENA_HEIGHT;
    engineRef.current.setCursorTarget({ x, y });
  };

  const segment = getTowerSegment(hud.wave);

  return (
    <div className="space-y-4">
      {/* 顶栏操作条 */}
      <div className="ink-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-[#e5b95c]">秘境试剑 · 锁妖塔肉鸽</h2>
            <span className="px-2 py-0.5 rounded bg-white/10 text-xs text-[#4fd1c5]">
              当前域：{segment.title}
            </span>
          </div>
          <p className="text-xs text-[#948e82] mt-0.5">{segment.description}</p>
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

          {!hud.running ? (
            <button
              onClick={() => engineRef.current?.startRun(1)}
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
            disabled={bestTowerWave <= imprintedSweepWave}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#e5b95c]/40 bg-[#e5b95c]/10 text-[#f5d57e] disabled:opacity-40 cursor-pointer"
            title="将最高通关层数拓印为离线自动扫荡基准"
          >
            <Stamp className="w-3.5 h-3.5" /> 拓印战绩（已拓 {imprintedSweepWave} / 最高 {bestTowerWave} 层）
          </button>
        </div>
      </div>

      {/* 主战斗画布 + 右侧状态 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="ink-panel rounded-xl p-3 lg:col-span-9 relative overflow-hidden">
          <canvas
            ref={canvasRef}
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            aria-label="锁妖塔战斗画布"
            onPointerDown={handlePointerMove}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => engineRef.current?.setCursorTarget(null)}
            className="w-full h-auto rounded-lg border border-white/10 cursor-crosshair block bg-[#0b0d12] touch-none"
          />

          {/* 战斗未开始提示 */}
          {!hud.running && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-blur-[2px] gap-3">
              <div className="text-xl font-bold text-[#e5b95c] tracking-widest">水墨剑阵 · 蓄势待发</div>
              <p className="text-xs text-[#c7c0b0] max-w-md text-center">
                移动指针御风。躲开扇斩、地雷与扩散妖环可回复气血并充盈神通。
              </p>
              <button
                onClick={() => engineRef.current?.startRun(1)}
                className="px-6 py-2.5 rounded-lg bg-[#e5b95c] text-[#111318] font-semibold tracking-wider hover:brightness-110 cursor-pointer"
              >
                御剑入塔
              </button>
            </div>
          )}

          {/* 3 选 1 肉鸽机缘签弹窗 */}
          {hud.pausedForBoon && hud.pendingBoonChoices.length > 0 && (
            <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 gap-4">
              <div className="text-center">
                <div className="text-lg font-bold text-[#e5b95c] flex items-center gap-2 justify-center">
                  <Sparkles className="w-5 h-5" /> 第 {hud.wave} 层破关 · 秘境机缘三选一
                </div>
                <p className="text-xs text-[#948e82] mt-1">
                  挑选一枚临时神通符箓，叠加你的局外流派打出指数级爆伤！
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl">
                {hud.pendingBoonChoices.map((boon) => (
                  <button
                    key={boon.id}
                    onClick={() => engineRef.current?.pickBoon(boon.id)}
                    className="ink-panel rounded-xl p-4 text-left hover:border-[#e5b95c] hover:-translate-y-0.5 transition flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-[#4fd1c5]">
                        {boon.archetype} · {boon.rarity}
                      </div>
                      <div className="text-base font-bold text-[#f7de93] mt-1">{boon.name}</div>
                    </div>
                    <p className="text-xs text-[#c7c0b0] leading-relaxed">{boon.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 右侧：实时战斗 HUD & 老祖大招 */}
        <div className="ink-panel rounded-xl p-4 lg:col-span-3 flex flex-col justify-between gap-4 text-xs">
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-[#948e82]">当前层数</span>
              <span className="text-lg font-bold text-[#e5b95c] num-tabular">第 {hud.wave} 层</span>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-[#948e82] flex items-center gap-1">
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
                <div className="text-[#948e82]">实时 DPS</div>
                <div className="text-[#4fd1c5] font-semibold">{formatNumber(hud.dpsEstimate)}</div>
              </div>
              <div className="p-2 rounded bg-black/30">
                <div className="text-[#948e82]">剑意层数</div>
                <div className="text-[#e5b95c] font-semibold">{hud.swordIntentStacks} / 8</div>
              </div>
              <div className="p-2 rounded bg-black/30">
                <div className="text-[#948e82]">本局斩妖</div>
                <div className="font-semibold">{hud.kills}</div>
              </div>
              <div className="p-2 rounded bg-black/30">
                <div className="text-[#948e82]">待结算灵石</div>
                <div className="text-[#e5b95c] font-semibold">{formatNumber(hud.runLoot.spiritStones)}</div>
              </div>
            </div>

            {/* 本局已拿肉鸽词条 */}
            <div className="border-t border-white/10 pt-2">
              <div className="text-[#948e82] mb-1.5">本局机缘（{hud.activeBoons.length}）</div>
              <div className="flex flex-wrap gap-1">
                {hud.activeBoons.length === 0 ? (
                  <span className="text-[11px] text-[#6a655c]">每破 2 层抽取 1 枚机缘签</span>
                ) : (
                  hud.activeBoons.map((b, idx) => (
                    <span
                      key={`${b.id}_${idx}`}
                      className="px-2 py-0.5 rounded bg-[#e5b95c]/15 border border-[#e5b95c]/35 text-[#f7de93] text-[11px]"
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
                : 'bg-white/5 border border-white/10 text-[#948e82] cursor-not-allowed'
            }`}
          >
            <Zap className="w-4 h-4" />
            老祖神通 [Space] ({hud.ultimateCharge}%)
          </button>
        </div>
      </div>
    </div>
  );
}
