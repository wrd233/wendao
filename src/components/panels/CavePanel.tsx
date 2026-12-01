import { useRef, useState } from 'react';
import { Droplets, Grid2X2, Orbit, Plus, Sprout, Trash2 } from 'lucide-react';
import { canBuildCaveBuilding, CAVE_BUILDINGS, CAVE_BUILDING_MAP, ELEMENT_META } from '../../data/buildings';
import { HERB_MAP, HERBS } from '../../data/herbs';
import { VOID_REALM_INDEX } from '../../data/realms';
import { canUseCaveBlueprint, captureCaveBlueprint, planCaveRestoration } from '../../engine/caveBlueprint';
import { caveRules, elementGenerationBonus, evaluateCaveGrid, generationOrder, type GridPosition } from '../../engine/caveGrid';
import { canPlantHerb, herbSeedPrice } from '../../engine/farmEngine';
import { caveInfusionRate } from '../../engine/mathCurves';
import { placePocketCore } from '../../engine/pocketCosmosEngine';
import { useGameStore } from '../../store/useGameStore';
import type { CaveCellState } from '../../types/game';
import { formatDuration, formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { FarmSprout } from '../visuals/FarmSprout';
import { buildingGlyph, herbGlyph, InkGlyph } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { PocketCosmosSheet } from './PocketCosmosSheet';

const BUILDING_NAMES = { qi: '灵泉', farm: '灵田', furnace: '丹台', spirit: '蒲团', pool: '剑池', pocket: '洞天核' };

export function CavePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [hovered, setHovered] = useState<GridPosition | null>(null);
  const [selected, setSelected] = useState<GridPosition | null>(null);
  const [planting, setPlanting] = useState(false);
  const [pocketPlacement, setPocketPlacement] = useState<number | null>(null);
  const lastBuilding = useRef(state.selectedBuildingId ?? 'spirit_spring');
  const rules = caveRules(state);
  const cave = evaluateCaveGrid(state.caveGrid, rules);
  const order = generationOrder(rules.reversed);
  const blueprint = [order[0], order[1], order[2], order[3], order[4], 'none', 'none', order[4], order[3], order[2], order[1], order[0]] as const;
  const active = hovered ?? selected;
  const atActive = (position: GridPosition) => active?.row === position.row && active?.col === position.col;
  const activeCell = active && state.caveGrid[active.row][active.col];
  const corePreview = active && pocketPlacement !== null ? placePocketCore(state, pocketPlacement, active.row, active.col) : null;
  const preview = corePreview ? evaluateCaveGrid(corePreview, rules) : active && !activeCell?.buildingId && state.selectedBuildingId && !planting && pocketPlacement === null
    ? evaluateCaveGrid(state.caveGrid.map((row, r) => row.map((cell, c) =>
      r === active.row && c === active.col ? { ...cell, buildingId: state.selectedBuildingId } : cell,
    )), rules) : cave;
  const relations = preview.relations.filter(({ from, to }) => atActive(from) || atActive(to));
  const cycle = cave.cycle.map(({ row, col }) => `${col + .5},${row + .5}`).join(' ');
  const removing = state.selectedBuildingId === null;
  const canSeePocket = state.realmIndex >= VOID_REALM_INDEX || state.pocketCores.length > 0;
  const seed = HERB_MAP[state.selectedSeedId];
  const selectedCell = selected && state.caveGrid[selected.row][selected.col];
  const cellBuilding = CAVE_BUILDING_MAP[selectedCell?.buildingId ?? ''];
  const cellHerb = HERB_MAP[selectedCell?.farm?.herbId ?? ''];
  const buildingDetail = sheet?.startsWith('cave:building:') ? CAVE_BUILDING_MAP[sheet.slice('cave:building:'.length)] : undefined;
  const seedDetail = sheet?.startsWith('cave:seed:') ? HERB_MAP[sheet.slice('cave:seed:'.length)] : undefined;
  const restoration = sheet === 'cave:blueprint' ? planCaveRestoration(state) : null;

  function chooseBuilding(id: string) {
    lastBuilding.current = id;
    setPlanting(false);
    setPocketPlacement(null);
    state.selectBuilding(id);
    closeSheet();
  }

  function chooseSeed(id: string) {
    if (removing) state.selectBuilding(lastBuilding.current);
    state.selectSeed(id);
    setPlanting(true);
    setPocketPlacement(null);
    closeSheet();
  }

  function canSow(cell: CaveCellState) {
    return !removing && cell.buildingId === 'herb_plot' && canPlantHerb(seed, state) &&
      cell.farm?.herbId !== seed.id && state.spiritStones >= herbSeedPrice(seed, state);
  }

  function actOnTile(cell: CaveCellState) {
    const { row, col } = cell;
    setSelected(cell);
    const guided = guide?.anchor === `cave-cell-${row}-${col}`;
    if (pocketPlacement !== null && !cell.buildingId) {
      if (state.installPocket(pocketPlacement, row, col)) setPocketPlacement(null);
      return;
    }
    if (cell.pocketCoreId !== undefined && !removing) {
      openSheet(`cave:pocket-core:${cell.pocketCoreId}`);
      return;
    }
    if (removing || (!cell.buildingId && (!planting || guided)) || ((planting || guided) && canSow(cell))) {
      state.clickCaveCell(row, col);
    } else {
      openSheet('cave:cell');
    }
  }

  return (
    <SceneFrame variant="cave" title="五方洞府" status={<>
      <span className="ink-tag"><Droplets size={14} aria-hidden="true" />+{formatNumber(cave.totalQiPerSec)}/秒</span>
      {cave.hasFiveElementCycle && <span className="ink-tag ink-tag-gold">周天 ×{cave.cycleMultiplier.toFixed(1)}</span>}
    </>} tools={
      <div className="cave-toolset">
        <div className="cave-tools-primary" aria-label="洞府建筑">
          {CAVE_BUILDINGS.filter(({ id }) => canBuildCaveBuilding(state, id)).map((building) => (
            <ItemTile key={building.id} glyph={buildingGlyph(building)} name={building.name} short={BUILDING_NAMES[building.role]}
              badge={building.costStones} marked={!planting && pocketPlacement === null && state.selectedBuildingId === building.id ? 'active' : undefined}
              onClick={() => openSheet(`cave:building:${building.id}`)} />
          ))}
        </div>
        <div className="scene-tool-row">
          <button className="ink-action" aria-pressed={planting} onClick={() => openSheet('cave:seeds')}><Sprout size={15} aria-hidden="true" />种子</button>
          <button className="ink-action" data-guide="cave-remove" aria-pressed={removing} title="拆除返还 60% 灵石" onClick={() => {
            setPlanting(false);
            setPocketPlacement(null);
            state.selectBuilding(removing ? lastBuilding.current : null);
          }}><Trash2 size={15} aria-hidden="true" />拆除</button>
          <button className="ink-action" onClick={() => openSheet('cave:layout')}><Grid2X2 size={15} aria-hidden="true" />阵谱</button>
          {canUseCaveBlueprint(state) && <button className="ink-action" onClick={() => openSheet('cave:blueprint')}>阵图</button>}
          {canSeePocket && <button className="ink-action" aria-label="掌中洞天" aria-pressed={pocketPlacement !== null}
            onClick={() => openSheet('cave:pocket')}><Orbit size={15} aria-hidden="true" />洞天核</button>}
        </div>
      </div>
    }>
      <div className="cave-stage">
        <span className="cave-mode">{pocketPlacement !== null ? '点空格嵌入洞天核' : removing ? '点建筑拆除' : planting ? `待播 · ${seed.name}` : `待建 · ${CAVE_BUILDING_MAP[state.selectedBuildingId!].name}`}</span>
        <div className="cave-board" data-guide="cave-grid" tabIndex={-1} aria-label="五行阵盘">
          <div className="cave-grid">
            {state.caveGrid.flat().map((cell) => {
              const { row, col } = cell;
              const building = CAVE_BUILDING_MAP[cell.buildingId ?? ''];
              const core = cell.pocketCoreId === undefined ? null : state.pocketCores.find((entry) => entry.id === cell.pocketCoreId);
              const element = building && !core ? ELEMENT_META[building.element] : null;
              const farm = HERB_MAP[cell.farm?.herbId ?? ''];
              const progress = farm && cell.farm ? Math.min(1, cell.farm.progressSec / farm.growthSec) : 0;
              const inCycle = cave.cycle.some((member) => member.row === row && member.col === col);
              const relation = relations.find(({ from, to }) => !atActive(cell) &&
                ((from.row === row && from.col === col) || (to.row === row && to.col === col)));
              return (
                <div key={`${row}-${col}`} className={`cave-tile ${atActive(cell) ? 'is-active' : ''} ${relation?.kind ?? ''} ${inCycle ? 'in-cycle' : ''} ${core ? 'pocket-cell' : ''} ${pocketPlacement !== null && !building ? 'pocket-target' : ''}`}
                  style={{ backgroundColor: element?.bg }} onPointerEnter={() => setHovered(cell)} onPointerLeave={() => setHovered(null)}>
                  <button type="button" onFocus={() => setSelected(cell)} onClick={() => actOnTile(cell)}
                    aria-label={`第 ${row + 1} 行第 ${col + 1} 列，${building?.name ?? '空地'}${farm ? `，${farm.name}生长 ${Math.floor(progress * 100)}%` : ''}${inCycle ? '，大周天阵位' : ''}`}
                    data-guide={`cave-cell-${row}-${col}`} className="cave-tile-action">
                    {farm && cell.farm ? <>
                      <FarmSprout key={farm.id} fraction={progress} herb={farm.name} plantedAt={cell.farm.plantedAt} />
                      <span className="ink-meter cave-farm-meter" aria-hidden="true"><span style={{ width: `${progress * 100}%` }} /></span>
                    </> : building ? <InkGlyph {...buildingGlyph(building)} /> : <Plus size={17} className="cave-empty-mark" aria-hidden="true" />}
                    {element && <span className="cave-element" style={{ color: element.color }}>{element.label}</span>}
                    {core && <span className="cave-element pocket-generation">{core.generation}代</span>}
                  </button>
                </div>
              );
            })}
          </div>
          <svg viewBox="0 0 5 5" preserveAspectRatio="none" className="cave-links" aria-hidden="true">
            {cycle && <><polygon points={cycle} className="cave-cycle-base" /><polygon points={cycle} className="cave-cycle-flow" /></>}
            {relations.map(({ from, to, kind }) => {
              const dx = to.col - from.col;
              const dy = to.row - from.row;
              const x = from.col + .5;
              const y = from.row + .5;
              const tipX = x + dx * .67;
              const tipY = y + dy * .67;
              const tailX = tipX - dx * .07;
              const tailY = tipY - dy * .07;
              return <path key={`${from.row}-${from.col}-${to.row}-${to.col}-${kind}`} className={kind}
                d={`M${x + dx * .31} ${y + dy * .31} L${tipX} ${tipY} M${tailX + dy * .04} ${tailY + dx * .04} L${tipX} ${tipY} L${tailX - dy * .04} ${tailY - dx * .04}`} />;
            })}
          </svg>
        </div>
      </div>
      {sheet && buildingDetail && <InkSheet id={sheet} title={buildingDetail.name} eyebrow={`${ELEMENT_META[buildingDetail.element].label}行建筑`}>
        <SheetItem glyph={buildingGlyph(buildingDetail)}><p><TermText text={buildingDetail.description} /></p></SheetItem>
        <dl className="sheet-metrics"><div><dt>造价</dt><dd>{buildingDetail.costStones} 灵石</dd></div>
          <div><dt>聚灵</dt><dd>+{buildingDetail.baseQiPerSec}/秒</dd></div><div><dt>温养神识</dt><dd>+{buildingDetail.baseSpiritPerSec}/秒</dd></div></dl>
        <div className="sheet-actions"><button className="ink-primary" data-guide={`cave-building-${buildingDetail.id}`}
          onClick={() => chooseBuilding(buildingDetail.id)}>选此建筑</button></div>
      </InkSheet>}
      {sheet === 'cave:seeds' && <InkSheet id="cave:seeds" title="灵田种子">
        <div className="tile-grid">
          {HERBS.filter((herb) => canPlantHerb(herb, state)).map((herb) => (
            <ItemTile key={herb.id} name={herb.name} glyph={herbGlyph(herb)} rank={herb.rarity}
              badge={state.herbs[herb.id] ?? 0} marked={state.selectedSeedId === herb.id ? 'active' : undefined}
              onClick={() => openSheet(`cave:seed:${herb.id}`)} />
          ))}
        </div>
      </InkSheet>}
      {sheet && seedDetail && <InkSheet id={sheet} title={seedDetail.name} eyebrow="灵田种子">
        <SheetItem glyph={herbGlyph(seedDetail)}><p><TermText text={seedDetail.description} /></p></SheetItem>
        <dl className="sheet-metrics"><div><dt>播种费用</dt><dd>{state.bazaar.seeds[seedDetail.id] > 0 ? '1 枚库存种子' : `${seedDetail.seedCostStones} 灵石`}</dd></div>
          <div><dt>成熟</dt><dd>{formatDuration(seedDetail.growthSec)}</dd></div><div><dt>灵草库存</dt><dd>{state.herbs[seedDetail.id] ?? 0}</dd></div></dl>
        <div className="sheet-actions"><button className="ink-primary" data-guide={`cave-seed-${seedDetail.id}`}
          disabled={!canPlantHerb(seedDetail, state)} onClick={() => chooseSeed(seedDetail.id)}>选择种子</button>
          <button className="ink-action" onClick={() => openSheet('cave:seeds')}>种子列表</button></div>
      </InkSheet>}
      {sheet === 'cave:cell' && selectedCell && <InkSheet id="cave:cell" title={cellHerb?.name ?? cellBuilding?.name ?? '空地'} eyebrow={`第 ${selectedCell.row + 1} 行 · 第 ${selectedCell.col + 1} 列`}>
        {cellBuilding && <SheetItem glyph={cellHerb ? herbGlyph(cellHerb) : buildingGlyph(cellBuilding)}>
          <p><TermText text={cellHerb ? cellHerb.description : cellBuilding.description} /></p>
        </SheetItem>}
        <dl className="sheet-metrics">
          <div><dt>阵位效率</dt><dd>×{cave.cells[selectedCell.row][selectedCell.col].efficiencyMult.toFixed(2)}</dd></div>
          {!!cellHerb && <div><dt>生长 · 自动采收</dt><dd>{Math.min(100, Math.floor((selectedCell.farm?.progressSec ?? 0) / cellHerb.growthSec * 100))}%</dd></div>}
        </dl>
        <ul className="sheet-list" aria-label="相邻生克">
          {cave.relations.filter(({ from, to }) => (from.row === selectedCell.row && from.col === selectedCell.col) ||
            (to.row === selectedCell.row && to.col === selectedCell.col)).map(({ from, to, kind, delta }) => (
            <li key={`${from.row}-${from.col}-${to.row}-${to.col}-${kind}`}>{from.row + 1},{from.col + 1} → {to.row + 1},{to.col + 1} · {kind === 'generate' ? '相生 +' : kind === 'resonate' ? '共鸣 +' : '相克 −'}{Math.round(Math.abs(delta) * 100)}%</li>
          ))}
        </ul>
        {selectedCell.buildingId === 'herb_plot' && <div className="sheet-actions">
          {cellHerb && <button className="ink-action" disabled={state.qi < 80} onClick={() => state.infuseQiIntoFarm(selectedCell.row, selectedCell.col)}>灌注催熟</button>}
          <button className="ink-primary" disabled={!canSow(selectedCell)} onClick={() => {
            state.clickCaveCell(selectedCell.row, selectedCell.col);
            closeSheet();
          }}>播种 · {seed.name}</button>
          <button className="ink-action" onClick={() => openSheet('cave:seeds')}>换种子</button>
        </div>}
      </InkSheet>}
      {sheet === 'cave:layout' && <InkSheet id="cave:layout" title="五行阵谱">
        <div className="array-diagram" aria-label="四列三行大周天布局">
          {blueprint.map((element, index) => {
            const meta = ELEMENT_META[element];
            return <span key={index} style={{ color: meta.color, background: meta.bg }}>{element === 'none' ? '·' : meta.label}</span>;
          })}
        </div>
        <p><TermText text={`沿 4×3 外圈顺时针摆放，${order.map((element) => ELEMENT_META[element].label).join('、')}循环两轮，首尾五行相生结成五行大周天，全洞府 ×${cave.cycleMultiplier.toFixed(1)}。`} /></p>
        <dl className="sheet-metrics">
          <div><dt>相生</dt><dd>+{Math.round(elementGenerationBonus(rules.boosted) * 100)}%</dd></div>
          <div><dt>相克</dt><dd>{rules.counterResonance ? `共鸣 +${Math.round(rules.counterResonance * 100)}%` : '−35%'}</dd></div>
          <div><dt>阵法聚灵</dt><dd>{formatNumber(cave.totalQiPerSec)}/秒</dd></div>
          <div><dt>纳入吐纳</dt><dd>{formatNumber(caveInfusionRate(cave.totalQiPerSec))}/秒</dd></div>
          <div><dt>神识温养</dt><dd>+{formatNumber(cave.totalSpiritPerSec)}/秒</dd></div>
          <div><dt>相克废丹</dt><dd>+{Math.round(cave.wastePillToxicityBonus * 100)}%</dd></div>
        </dl>
        {rules.reversed && <p>本世逆行五行试炼生效。</p>}
        <p>选建筑后点空地落位。破境与星轨按阵法原始聚灵计算。</p>
      </InkSheet>}
      {restoration && <InkSheet id="cave:blueprint" title="阵图铭心">
        <p>阵图跨世保留。复原按原价落于空地，已有建筑和灵草照常生长。</p>
        {state.caveBlueprint && <p>待建 {restoration.missing} 格 · 共 {restoration.totalCost} 灵石
          {restoration.conflicts > 0 && ` · ${restoration.conflicts} 格已占`}</p>}
        <div className="sheet-actions">
          <button className="ink-action" disabled={!captureCaveBlueprint(state)}
            onClick={state.saveCaveBlueprint}>{state.caveBlueprint ? '更新阵图' : '保存当前阵图'}</button>
          <button className="ink-primary" disabled={!restoration.placements.length} onClick={state.rebuildCaveBlueprint}>
            一键复原{restoration.placements.length > 0 && ` ${restoration.placements.length} 格 · ${restoration.cost} 灵石`}
          </button>
        </div>
      </InkSheet>}
      {sheet?.startsWith('cave:pocket') && <PocketCosmosSheet cave={cave} onChooseCore={(id) => {
        if (removing) state.selectBuilding(lastBuilding.current);
        setPlanting(false);
        setPocketPlacement(id);
        closeSheet();
      }} />}
    </SceneFrame>
  );
}
