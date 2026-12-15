import { DaoGate } from '../layout/SingularityEntry';
import { POCKET_CORE_LIMIT, POCKET_MIN_QI_PER_SEC } from '../../data/balance';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { inspectPocketSeal, installedPocketIds } from '../../engine/pocketCosmosEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { PocketCore } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { ItemTile, SheetItem } from '../visuals/ItemTile';

const cosmosGlyph = { kind: 'cosmos', tone: 'violet' } as const;
const SEAL_PROMPTS = {
  realm: '炼虚初期可封装。',
  cycle: '先布成五行大周天。',
  output: `阵盘聚灵需达 ${POCKET_MIN_QI_PER_SEC}/秒。`,
  capacity: '三槽已满。嵌入一枚旧核，再封装升代。',
};

function CoreYield({ core }: { core: Pick<PocketCore, 'qiPerSec' | 'spiritPerSec' | 'relicExpPerSec'> }) {
  return (
    <dl className="sheet-metrics">
      <div><dt>聚灵 / 秒</dt><dd>{formatNumber(core.qiPerSec)}</dd></div>
      <div><dt>神识 / 秒</dt><dd>{formatNumber(core.spiritPerSec)}</dd></div>
      <div><dt>灵性 / 分</dt><dd>{formatNumber(core.relicExpPerSec * 60)}</dd></div>
    </dl>
  );
}

export function PocketCosmosSheet({ cave, onChooseCore }: { cave: CaveEvalSummary; onChooseCore: (id: number) => void }) {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const installed = installedPocketIds(state.caveGrid);

  if (sheet?.startsWith('cave:pocket-core:')) {
    const id = Number(sheet.slice('cave:pocket-core:'.length));
    const core = state.pocketCores.find((entry) => entry.id === id);
    if (!core) return null;
    const cell = state.caveGrid.flat().find((entry) => entry.pocketCoreId === id);
    return (
      <InkSheet id={sheet} title="掌中洞天核" eyebrow={`第 ${core.generation} 代 · ${cell ? '已嵌入' : '可落位'}`}>
        <SheetItem glyph={cosmosGlyph}><p>混元五行。与正交邻格的五行建筑互相引灵。</p></SheetItem>
        <CoreYield core={core} />
        <div className="sheet-actions">
          {cell ? <button className="ink-action" onClick={() => { if (state.stowPocket(cell.row, cell.col)) closeSheet(); }}>收回洞天核</button> :
            <button className="ink-primary" data-guide={`pocket-place-${id}`} onClick={() => onChooseCore(id)}>选核落位</button>}
          <button className="ink-action" onClick={() => openSheet('cave:pocket')}>洞天匣</button>
        </div>
      </InkSheet>
    );
  }

  const draft = inspectPocketSeal(state, cave);
  if (sheet === 'cave:pocket-confirm') {
    return (
      <InkSheet id={sheet} title="封装掌中洞天" eyebrow={`第 ${draft.yield.generation} 代`}>
        <CoreYield core={draft.yield} />
        <p>本阵的建筑和灵田将化入洞天核，阵盘留作重建。{draft.absorbed.length > 0 && `其中 ${draft.absorbed.length} 枚旧核一同升炼。`}</p>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={!!draft.reason} onClick={() => {
            if (state.sealPocket()) openSheet('cave:pocket');
          }}>封装并清空阵盘</button>
          <button className="ink-action" onClick={() => openSheet('cave:pocket')}>回洞天匣</button>
        </div>
      </InkSheet>
    );
  }

  return (
    <InkSheet id="cave:pocket" title="掌中洞天" eyebrow={`洞天匣 ${state.pocketCores.length}/${POCKET_CORE_LIMIT}`}>
      {!!state.pocketCores.length && <div className="tile-grid">
        {state.pocketCores.map((core) => <ItemTile key={core.id} glyph={cosmosGlyph} rank={core.generation > 1 ? 'mythic' : 'epic'}
          name={`第 ${core.id} 槽洞天核，第 ${core.generation} 代`} short={`洞天 ${core.id}`}
          badge={installed.has(core.id) ? '已嵌' : `${core.generation}代`}
          onClick={() => openSheet(`cave:pocket-core:${core.id}`)} />)}
      </div>}
      {draft.reason === 'dao' ? <DaoGate id="cave_world" tier={3} /> : <p><TermText text={draft.reason ? SEAL_PROMPTS[draft.reason] : `当前阵盘可炼为第 ${draft.yield.generation} 代掌中洞天核。`} /></p>}
      <div className="sheet-actions">
        <button className="ink-primary" data-guide="pocket-seal" disabled={!!draft.reason}
          onClick={() => openSheet('cave:pocket-confirm')}>预览封装</button>
        <button className="ink-action" data-guide="pocket-prepare" onClick={() => openSheet('cave:layout')}>查看大周天阵谱</button>
      </div>
    </InkSheet>
  );
}
