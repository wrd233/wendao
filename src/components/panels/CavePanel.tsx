import { useState } from 'react';
import { planCaveRestoration } from '../../engine/caveBlueprint';
import { caveInfusionRate } from '../../engine/mathCurves';
import { Droplets, Sparkles, Sprout, Trash2 } from 'lucide-react';
import { CAVE_BUILDINGS, CAVE_BUILDING_MAP, ELEMENT_META } from '../../data/buildings';
import { HERB_MAP, PLANTABLE_HERBS } from '../../data/herbs';
import { caveRules, elementGenerationBonus, evaluateCaveGrid, generationOrder } from '../../engine/caveGrid';
import type { GridPosition } from '../../engine/caveGrid';
import { canPlantHerb } from '../../engine/farmEngine';
import { useGameStore } from '../../store/useGameStore';
import { formatDuration, formatNumber } from '../../utils/format';
import { FarmSprout } from '../visuals/FarmSprout';
import { useMilestoneFlash } from '../layout/useMilestoneFlash';

const BUILDING_TAGS = { qi: '聚灵', farm: '播种', furnace: '炼丹', spirit: '神识', pool: '温养器灵' };

export function CavePanel() {
  const state = useGameStore();
  const [hovered, setHovered] = useState<GridPosition | null>(null);
  const [selected, setSelected] = useState<GridPosition | null>(null);
  const active = hovered ?? selected;
  const rules = caveRules(state);
  const caveEval = evaluateCaveGrid(state.caveGrid, rules);
  const order = generationOrder(rules.reversed);
  const blueprint = [order[0], order[1], order[2], order[3], order[4], 'none', 'none', order[4], order[3], order[2], order[1], order[0]] as const;
  const atActive = (position: GridPosition) => active?.row === position.row && active?.col === position.col;
  const buildingId = active ? state.caveGrid[active.row][active.col].buildingId : null;
  const previewEval = active && !buildingId && state.selectedBuildingId
    ? evaluateCaveGrid(state.caveGrid.map((row, r) => row.map((cell, c) =>
      r === active.row && c === active.col ? { ...cell, buildingId: state.selectedBuildingId } : cell,
    )), rules)
    : caveEval;
  const relations = previewEval.relations.filter(({ from, to }) => atActive(from) || atActive(to));
  const cycle = caveEval.cycle.map(({ row, col }) => `${col + 0.5},${row + 0.5}`).join(' ');
  const restoration = planCaveRestoration(state);
  const cycleFlash = useMilestoneFlash(caveEval.hasFiveElementCycle);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* 5×5 洞府五行棋盘 */}
      <section className="ink-panel rounded-xl p-5 lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#e5b95c]">五方洞府 · 五行聚灵阵</h2>
            <p className="ink-intent">选建筑，点空地布阵。</p>
          </div>
          <div className="ink-tags">
            <span className="ink-tag">相生 +{Math.round(elementGenerationBonus(rules.boosted) * 100)}%</span>
            <span className="ink-tag ink-tag-red">相克 −35%</span>
            {rules.reversed && <span className="ink-tag">逆行五行</span>}
            {caveEval.hasFiveElementCycle && <span className={`ink-tag ink-tag-gold ${cycleFlash}`}>
              <Sparkles size={14} aria-hidden="true" /> 大周天 ×{caveEval.cycleMultiplier.toFixed(1)}
            </span>}
          </div>
        </div>

        <div className="cave-board" data-guide="cave-grid" tabIndex={-1}>
          <div className="cave-grid">
            {state.caveGrid.flat().map((cell) => {
              const { row, col } = cell;
              const b = CAVE_BUILDING_MAP[cell.buildingId ?? ''];
              const ev = caveEval.cells[row][col];
              const elem = b ? ELEMENT_META[b.element] : null;
              const farmHerb = HERB_MAP[cell.farm?.herbId ?? ''];
              const farmPct = farmHerb && cell.farm ? Math.min(100, cell.farm.progressSec / farmHerb.growthSec * 100) : 0;
              const inCycle = caveEval.cycle.some((member) => member.row === row && member.col === col);
              const relation = relations.find(({ from, to }) => !atActive(cell) &&
                ((from.row === row && from.col === col) || (to.row === row && to.col === col)));
              return (
                <div
                  key={`${row}-${col}`}
                  className={`cave-tile ${atActive(cell) ? 'is-active' : ''} ${relation?.kind ?? ''} ${inCycle ? 'in-cycle' : ''}`}
                  style={{ backgroundColor: elem?.bg }}
                  onPointerEnter={() => setHovered(cell)}
                  onPointerLeave={() => setHovered(null)}
                >
                  <button
                    type="button"
                    onFocus={() => setSelected(cell)}
                    onClick={() => {
                      setSelected(cell);
                      state.clickCaveCell(row, col);
                    }}
                    aria-label={`第 ${row + 1} 行第 ${col + 1} 列，${b?.name ?? '空地脉'}${farmHerb ? `，${farmHerb.name}生长 ${Math.floor(farmPct)}%` : ''}${inCycle ? '，大周天阵位' : ''}`}
                    data-guide={`cave-cell-${row}-${col}`}
                    className="cave-tile-action"
                  >
                    <span className="cave-tile-title">
                      {farmHerb && cell.farm ? (
                        <FarmSprout key={farmHerb.id} fraction={farmPct / 100} herb={farmHerb.name} plantedAt={cell.farm.plantedAt} />
                      ) : b ? <><b style={{ color: elem?.color }}>{elem?.label}</b><span>{b.name}</span></> : <><span className="cave-empty-mark" aria-hidden="true">+</span><span>空地</span></>}
                    </span>
                    {b && !farmHerb && ev.efficiencyMult !== 1 && (
                      <span className="num-tabular cave-tile-rate">×{ev.efficiencyMult.toFixed(1)}</span>
                    )}
                  </button>
                  {farmHerb && (
                    <div className="px-1 pb-1.5">
                      <div className="ink-meter cave-farm-meter" role="progressbar" aria-label={`${farmHerb.name}生长进度`} aria-valuenow={Math.floor(farmPct)}>
                        <div style={{ width: `${farmPct}%` }} />
                      </div>
                      <button type="button" onClick={() => state.infuseQiIntoFarm(row, col)} className="cave-infuse">催熟</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <svg viewBox="0 0 5 5" preserveAspectRatio="none" className="cave-links" aria-hidden="true">
            {cycle && <>
              <polygon points={cycle} className="cave-cycle-base" />
              <polygon points={cycle} className="cave-cycle-flow" />
            </>}
            {relations.map(({ from, to, kind }) => {
              const dx = to.col - from.col;
              const dy = to.row - from.row;
              const x = from.col + 0.5;
              const y = from.row + 0.5;
              const tipX = x + dx * 0.67;
              const tipY = y + dy * 0.67;
              const tailX = tipX - dx * 0.07;
              const tailY = tipY - dy * 0.07;
              return <path key={`${from.row}-${from.col}-${to.row}-${to.col}`} className={kind}
                d={`M${x + dx * 0.31} ${y + dy * 0.31} L${tipX} ${tipY} M${tailX + dy * 0.04} ${tailY + dx * 0.04} L${tipX} ${tipY} L${tailX - dy * 0.04} ${tailY - dx * 0.04}`}
              />;
            })}
          </svg>
        </div>

        <div className="cave-reading" aria-label="当前格五行关系">
          {active ? (
            <>
              <span className="text-[#eae3d2]">
                {active.row + 1} 行 {active.col + 1} 列
                {buildingId ? ` · 效率 ×${caveEval.cells[active.row][active.col].efficiencyMult.toFixed(2)}` :
                  state.selectedBuildingId ? ` · 预览 ${CAVE_BUILDING_MAP[state.selectedBuildingId]?.name}` : ''}
              </span>
              {state.caveGrid[active.row][active.col].farm?.herbId && <span>{HERB_MAP[state.caveGrid[active.row][active.col].farm!.herbId!].name} · 成熟自动采收</span>}
              {relations.length === 0 && <span>周围暂无生克。</span>}
              {relations.map(({ from, to, kind, delta }) => (
                <span key={`${from.row}-${from.col}-${to.row}-${to.col}`} className={kind}>
                  {from.row + 1},{from.col + 1} → {to.row + 1},{to.col + 1} {kind === 'generate' ? '生 +' : '克 −'}{Math.round(Math.abs(delta) * 100)}%
                </span>
              ))}
            </>
          ) : '悬停、聚焦或点选格子查看五行。'}
        </div>
        <details className="cave-blueprint">
          <summary>查看大周天布局</summary>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="grid grid-cols-4 gap-1 text-center num-tabular" aria-label="四列三行大周天布局">
              {blueprint.map((element, index) => {
                const meta = ELEMENT_META[element as keyof typeof ELEMENT_META];
                return <span className="p-1.5 rounded" key={index} style={{ color: meta.color, background: meta.bg }}>{meta.label}</span>;
              })}
            </div>
            <p>沿 4×3 外圈顺时针摆放。<br />{order.map((element) => ELEMENT_META[element].label).join('')}循环两轮，首尾相生，全洞府 ×{caveEval.cycleMultiplier.toFixed(1)}。</p>
          </div>
        </details>

        {/* 洞府总产出汇总 */}
        <div className="grid grid-cols-3 gap-2 text-xs pt-1">
          <div className="p-2.5 rounded bg-black/30 border border-white/5">
            <div className="text-[var(--ink-muted)]">洞府总灵气</div>
            <div className="text-[#4fd1c5] font-semibold num-tabular">
              +{formatNumber(caveEval.totalQiPerSec)}/秒
            </div>
          </div>
          <div className="p-2.5 rounded bg-black/30 border border-white/5">
            <div className="text-[var(--ink-muted)]">神识温养</div>
            <div className="text-[#e5b95c] font-semibold num-tabular">
              +{formatNumber(caveEval.totalSpiritPerSec)}/秒
            </div>
          </div>
          <div className="p-2.5 rounded bg-black/30 border border-white/5">
            <div className="text-[var(--ink-muted)]">丹台相克废丹</div>
            <div className="text-[#c084fc] font-semibold num-tabular">
              +{Math.round(caveEval.wastePillToxicityBonus * 100)}%
            </div>
          </div>
        </div>
      </section>

      {/* 右侧：建筑建造面板 + 灵草播种面板 */}
      <aside className="panel-rail lg:col-span-5 space-y-4 self-start" aria-label="营造与播种">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#e5b95c] flex items-center gap-1.5">
              <Droplets className="w-4 h-4" /> 洞府建筑
            </h3>
            <button
              onClick={() => state.selectBuilding(null)}
              data-guide="cave-remove"
              aria-pressed={state.selectedBuildingId === null}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs border cursor-pointer ${
                state.selectedBuildingId === null
                  ? 'border-[#e5534b] bg-[#e5534b]/20 text-[#fca5a5]'
                  : 'border-white/10 text-[var(--ink-muted)]'
              }`}
            >
              <Trash2 className="w-3 h-3" /> 拆除 · 返还 60%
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
                  data-guide={`cave-building-${b.id}`}
                  aria-pressed={active}
                  className={`w-full text-left p-2.5 rounded-lg border transition cursor-pointer ${
                    active
                      ? 'border-[#e5b95c] bg-[#e5b95c]/12'
                      : 'border-white/10 bg-black/25 hover:border-white/25'
                  }`}
                >
                  <div className="flex flex-wrap gap-1 items-center justify-between text-xs">
                    <span className="font-semibold text-[#eae3d2]">
                      <span style={{ color: elem.color }}>[{elem.label}]</span> {b.name}
                    </span>
                    <span className="text-[#e5b95c] num-tabular">{b.costStones} 灵石</span>
                  </div>
                  <span className="ink-caption text-[#d4ccc0]">{BUILDING_TAGS[b.role]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <details className="folded-detail">
          <summary>营造说明</summary>
          <p>选中建筑后，点击棋盘空地落位。</p>
          <p>聚灵 {formatNumber(caveEval.totalQiPerSec)}/秒，可纳入吐纳基础 {formatNumber(caveInfusionRate(caveEval.totalQiPerSec))}/秒。破境与星轨按阵法原始聚灵计算。</p>
          {state.selectedBuildingId && <p>{CAVE_BUILDING_MAP[state.selectedBuildingId].description}</p>}
        </details>
        {state.daoUpgrades.dao_cave_blueprint > 0 && (
          <details className="folded-detail">
            <summary>阵图铭心 · {state.caveBlueprint ? '已存跨世阵图' : '待记阵'}</summary>
            <p>阵图保留建筑排布。复原按原价落于空地，已有建筑和灵草照常生长。</p>
            {state.caveBlueprint && (
              <p className="num-tabular">空地待建 {restoration.missing} 格 · 全部需 {restoration.totalCost} 灵石
                {restoration.conflicts > 0 && ` · ${restoration.conflicts} 格已有其他建筑`}
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-2">
              <button className="ink-action" disabled={!state.caveGrid.some((row) => row.some((cell) => cell.buildingId))}
                onClick={state.saveCaveBlueprint}>{state.caveBlueprint ? '更新阵图' : '保存当前阵图'}</button>
              <button className="ink-action" disabled={!restoration.placements.length} onClick={state.rebuildCaveBlueprint}>
                一键复原{restoration.placements.length > 0 && ` ${restoration.placements.length} 格 · ${restoration.cost} 灵石`}
              </button>
            </div>
          </details>
        )}
        <details className="folded-detail">
          <summary><Sprout size={15} aria-hidden="true" /> 灵田播种</summary>
          <p className="mb-2">选种子，点灵田播种。</p>
          <div className="grid grid-cols-1 gap-1.5">
            {PLANTABLE_HERBS.filter((herb) => canPlantHerb(herb, state.discoveredCodex)).map((h) => {
              const active = state.selectedSeedId === h.id;
              return (
                <button
                  key={h.id}
                  onClick={() => state.selectSeed(h.id)}
                  data-guide={`cave-seed-${h.id}`}
                  title={h.description}
                  aria-pressed={active}
                  className={`text-left p-2 rounded-lg border text-xs transition cursor-pointer ${
                    active
                      ? 'border-[#4ade80] bg-[#4ade80]/12'
                      : 'border-white/10 bg-black/25 hover:border-white/25'
                  }`}
                >
                  <div className="flex flex-wrap gap-1 justify-between">
                    <span className="font-medium text-[#eae3d2]">
                      {h.name}{' '}
                      <span className="ink-caption text-[var(--ink-muted)]">
                        （库存 {state.herbs[h.id] ?? 0}）
                      </span>
                    </span>
                    <span className="num-tabular text-[#e5b95c]">
                      {h.seedCostStones} 灵石 · {formatDuration(h.growthSec)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </details>
      </aside>
    </div>
  );
}
