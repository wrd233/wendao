import { Droplets, Sparkles, Sprout, Trash2 } from 'lucide-react';
import { CAVE_BUILDINGS, CAVE_BUILDING_MAP, ELEMENT_META } from '../../data/buildings';
import { HERB_MAP, PLANTABLE_HERBS } from '../../data/herbs';
import { evaluateCaveGrid } from '../../engine/caveGrid';
import { useGameStore } from '../../store/useGameStore';
import { formatDuration, formatNumber } from '../../utils/format';

export function CavePanel() {
  const state = useGameStore();
  const caveEval = evaluateCaveGrid(
    state.caveGrid,
    state.activeDestinyId === 'destiny_five_elements',
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 5×5 洞府五行棋盘 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c]">五方洞府 · 五行聚灵阵</h2>
            <p className="text-xs text-[#948e82]">
              相生链：水→木→火→土→金→水（相邻 +60%）；首尾相连成五格闭环触发全洞府 ×2.2！
            </p>
          </div>
          {caveEval.hasFiveElementCycle ? (
            <span className="px-2.5 py-1 rounded bg-[#e5b95c]/20 border border-[#e5b95c] text-[#f7de93] text-xs font-semibold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 五行大周天已成 (×2.2)
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded bg-white/5 border border-white/10 text-[#948e82] text-xs">
              未成五行闭环
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2">
          {state.caveGrid.map((row, r) =>
            row.map((cell, c) => {
              const b = cell.buildingId ? CAVE_BUILDING_MAP[cell.buildingId] : null;
              const ev = caveEval.cells[r][c];
              const elem = b ? ELEMENT_META[b.element] : null;
              const farmHerb = cell.farm?.herbId ? HERB_MAP[cell.farm.herbId] : null;
              const farmPct =
                farmHerb && cell.farm
                  ? Math.min(100, (cell.farm.progressSec / farmHerb.growthSec) * 100)
                  : 0;

              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => state.clickCaveCell(r, c)}
                  style={{
                    backgroundColor: elem ? elem.bg : 'rgba(12,14,19,0.75)',
                    borderColor: elem ? `${elem.color}55` : 'rgba(255,255,255,0.08)',
                  }}
                  className="relative min-h-[88px] rounded-lg border p-2 flex flex-col justify-between cursor-pointer hover:brightness-125 transition select-none"
                >
                  {b && elem ? (
                    <>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#eae3d2] truncate">{b.name}</span>
                        <span style={{ color: elem.color }} className="font-bold">
                          {elem.label}
                        </span>
                      </div>

                      {farmHerb ? (
                        <div className="space-y-1">
                          <div className="text-[10px] text-[#bbf7d0] truncate">{farmHerb.name}</div>
                          <div className="w-full h-1.5 bg-black/50 rounded overflow-hidden">
                            <div
                              className="h-full bg-[#4ade80] transition-all"
                              style={{ width: `${farmPct}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              state.infuseQiIntoFarm(r, c);
                            }}
                            title="以真元灵气强行催熟 35%"
                            className="w-full text-[10px] py-0.5 rounded bg-[#4fd1c5]/15 text-[#4fd1c5] hover:bg-[#4fd1c5]/30 cursor-pointer"
                          >
                            灵力催熟
                          </button>
                        </div>
                      ) : (
                        <div className="text-[10px] num-tabular text-[#c7c0b0]">
                          ×{ev.efficiencyMult.toFixed(2)} · +{formatNumber(ev.qiPerSec)}/s
                        </div>
                      )}

                      <div className="flex items-center gap-1 text-[9px]">
                        {ev.generatesBonusCount > 0 && (
                          <span className="px-1 rounded bg-[#4ade80]/20 text-[#86efac]">
                            生×{ev.generatesBonusCount}
                          </span>
                        )}
                        {ev.counteredCount > 0 && (
                          <span className="px-1 rounded bg-[#e5534b]/25 text-[#fca5a5]">
                            克×{ev.counteredCount}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="m-auto text-[11px] text-[#5e5a52]">空地脉</div>
                  )}
                </div>
              );
            }),
          )}
        </div>

        {/* 洞府总产出汇总 */}
        <div className="grid grid-cols-3 gap-2 text-xs pt-1">
          <div className="p-2.5 rounded bg-black/30 border border-white/5">
            <div className="text-[#948e82]">洞府总灵气</div>
            <div className="text-[#4fd1c5] font-semibold num-tabular">
              +{formatNumber(caveEval.totalQiPerSec)}/秒
            </div>
          </div>
          <div className="p-2.5 rounded bg-black/30 border border-white/5">
            <div className="text-[#948e82]">神识温养</div>
            <div className="text-[#e5b95c] font-semibold num-tabular">
              +{formatNumber(caveEval.totalSpiritPerSec)}/秒
            </div>
          </div>
          <div className="p-2.5 rounded bg-black/30 border border-white/5">
            <div className="text-[#948e82]">水克火废丹加成</div>
            <div className="text-[#c084fc] font-semibold num-tabular">
              +{Math.round(caveEval.wastePillToxicityBonus * 100)}%
            </div>
          </div>
        </div>
      </section>

      {/* 右侧：建筑建造面板 + 灵草播种面板 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-5 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Droplets className="w-4 h-4" /> 洞府建筑（选中后点空格建造）
            </h3>
            <button
              onClick={() => state.selectBuilding(null)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs border cursor-pointer ${
                state.selectedBuildingId === null
                  ? 'border-[#e5534b] bg-[#e5534b]/20 text-[#fca5a5]'
                  : 'border-white/10 text-[#948e82]'
              }`}
            >
              <Trash2 className="w-3 h-3" /> 拆除返还60%
            </button>
          </div>
          <div className="space-y-1.5">
            {CAVE_BUILDINGS.map((b) => {
              const elem = ELEMENT_META[b.element];
              const active = state.selectedBuildingId === b.id;
              return (
                <button
                  key={b.id}
                  onClick={() => state.selectBuilding(b.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                    active
                      ? 'border-[#e5b95c] bg-[#e5b95c]/12'
                      : 'border-white/10 bg-black/25 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#eae3d2]">
                      <span style={{ color: elem.color }}>[{elem.label}]</span> {b.name}
                    </span>
                    <span className="text-[#e5b95c] num-tabular">{b.costStones} 灵石</span>
                  </div>
                  <p className="text-[11px] text-[#948e82] mt-1">{b.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-white/10 pt-4">
          <h3 className="text-sm font-semibold text-[#4ade80] flex items-center gap-1.5">
            <Sprout className="w-4 h-4" /> 灵田播种（选中后点击青木灵田）
          </h3>
          <div className="grid grid-cols-1 gap-1.5">
            {PLANTABLE_HERBS.map((h) => {
              const active = state.selectedSeedId === h.id;
              return (
                <button
                  key={h.id}
                  onClick={() => state.selectSeed(h.id)}
                  className={`text-left p-2 rounded-lg border text-xs transition cursor-pointer ${
                    active
                      ? 'border-[#4ade80] bg-[#4ade80]/12'
                      : 'border-white/10 bg-black/25 hover:border-white/25'
                  }`}
                >
                  <div className="flex justify-between">
                    <span className="font-medium text-[#eae3d2]">
                      {h.name}{' '}
                      <span className="text-[10px] text-[#948e82]">
                        （库存 {state.herbs[h.id] ?? 0}）
                      </span>
                    </span>
                    <span className="num-tabular text-[#e5b95c]">
                      {h.seedCostStones} 灵石 · {formatDuration(h.growthSec)}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#948e82] mt-0.5">{h.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
