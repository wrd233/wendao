import { DaoGate } from '../layout/SingularityEntry';
import { POCKET_CORE_LIMIT, POCKET_MIN_QI_PER_SEC } from '../../data/balance';
import type { CaveEvalSummary } from '../../engine/caveGrid';
import { inspectPocketSeal, installedPocketIds, preserveFormationCost } from '../../engine/pocketCosmosEngine';
import { pocketCoresUnlocked } from '../../engine/progressionUnlocks';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { PocketCore } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { ActionForgeButton, StoryDescCard, StoryRichText } from '../gameUi';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { CraftCueText } from './crafts/CraftCueText';

const cosmosGlyph = { kind: 'cosmos', tone: 'violet' } as const;
const SEAL_PROMPTS = {
  realm: '炼虚初期可封装。',
  cycle: '先布成五行大周天。',
  output: `阵盘聚灵需达 ${POCKET_MIN_QI_PER_SEC}/秒。`,
  capacity: '三槽已满。嵌入一枚旧核，再封装升代。',
};

function CoreYield({ core }: { core: Pick<PocketCore, 'qiPerSec' | 'spiritPerSec' | 'relicExpPerSec'> }) {
  return <div className="cave-ledger">
    <CraftCueText kind="benefit">聚灵 <CraftCueText kind="number">+{formatNumber(core.qiPerSec)}</CraftCueText>/秒</CraftCueText>
    <CraftCueText kind="benefit">神识 <CraftCueText kind="number">+{formatNumber(core.spiritPerSec)}</CraftCueText>/秒</CraftCueText>
    <CraftCueText kind="benefit">灵性 <CraftCueText kind="number">+{formatNumber(core.relicExpPerSec * 60)}</CraftCueText>/分</CraftCueText>
  </div>;
}

export function PocketCosmosSheet({ cave, onChooseCore }: { cave: CaveEvalSummary; onChooseCore: (id: number) => void }) {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const installed = installedPocketIds(state.caveGrid);
  const back = <button type="button" className="ink-action" onClick={() => openSheet('cave:pocket')}>回洞天匣</button>;

  if (sheet?.startsWith('cave:pocket-core:')) {
    const id = Number(sheet.slice('cave:pocket-core:'.length));
    const core = state.pocketCores.find(entry => entry.id === id);
    if (!core) return <InkSheet id={sheet} title="掌中洞天核"><p>此核已不在匣中。</p>{back}</InkSheet>;
    const cell = state.caveGrid.flat().find(entry => entry.pocketCoreId === id);
    return (
      <InkSheet id={sheet} title="掌中洞天核" eyebrow={`第 ${core.generation} 代 · ${cell ? '已嵌入' : '未嵌入'}`}>
        <SheetItem glyph={cosmosGlyph}><CraftCueText kind="benefit">与上下左右的五行建筑互相引灵。</CraftCueText></SheetItem>
        <CoreYield core={core} />
        {!cell && !pocketCoresUnlocked(state) && <p>炼虚初期可嵌入。</p>}
        <div className="sheet-actions">
          {cell ? <button className="ink-action" onClick={() => { if (state.stowPocket(cell.row, cell.col)) closeSheet(); }}>收回洞天核</button> :
            <button className="ink-primary" data-guide={`pocket-place-${id}`} disabled={!pocketCoresUnlocked(state)}
              onClick={() => onChooseCore(id)}>选核落位</button>}
          {back}
        </div>
      </InkSheet>
    );
  }

  const draft = inspectPocketSeal(state, cave);
  if (sheet === 'cave:pocket-confirm') {
    const cost = preserveFormationCost(state);
    const kept = state.caveGrid.some(row => row.some(cell => cell.farm?.keptSec !== undefined));
    return (
      <InkSheet id={sheet} title="封装掌中洞天" eyebrow={`第 ${draft.yield.generation} 代`}>
        <CoreYield core={draft.yield} />
        {!!draft.absorbed.length && <CraftCueText kind="risk">嵌入的 <CraftCueText kind="number">{draft.absorbed.length}</CraftCueText> 枚旧核会合炼，原处留空。</CraftCueText>}
        <div className="cave-age-scroll">
          <CraftCueText kind="benefit">护阵保留建筑、等级、灵田和珍株。</CraftCueText>
          {cost ? <CraftCueText kind="risk">护阵需 <CraftCueText kind="number">{formatNumber(cost)}</CraftCueText> 灵石{state.spiritStones < cost && '，灵石不足'}</CraftCueText>
            : <span>初次免费，以后按重建所需灵石收取。</span>}
        </div>
        <button type="button" className="ink-primary" data-v8-cave="gentle"
          disabled={!!draft.reason || state.spiritStones < cost}
          onClick={() => { if (state.sealPocket(undefined, true)) openSheet('cave:pocket'); }}>
          原阵升华{!cost && ' · 免费'}
        </button>
        <CraftCueText kind="risk">{kept ? '清阵前须解除留养，也可选原阵升华。' : '清阵会失去全部建筑和灵田，不返灵石。'}</CraftCueText>
        <div className="sheet-actions">
          <button type="button" className="ink-action" disabled={!!draft.reason || kept}
            onClick={() => { if (state.sealPocket()) openSheet('cave:pocket'); }}>封装并清空阵盘</button>
          {back}
        </div>
      </InkSheet>
    );
  }

  return (
    <InkSheet id="cave:pocket" title="掌中洞天" eyebrow={`洞天匣 ${state.pocketCores.length}/${POCKET_CORE_LIMIT}`}>
      {!!state.pocketCores.length && <div className="tile-grid">
        {state.pocketCores.map(core => <ItemTile key={core.id} glyph={cosmosGlyph} rank={core.generation > 1 ? 'mythic' : 'epic'}
          name={`第 ${core.id} 槽洞天核，第 ${core.generation} 代`} short={`洞天 ${core.id}`}
          badge={installed.has(core.id) ? '已嵌' : `${core.generation}代`}
          onClick={() => openSheet(`cave:pocket-core:${core.id}`)} />)}
      </div>}
      <StoryDescCard surface="parchment" title="掌中洞天说明" badge={`洞天匣 ${state.pocketCores.length}/${POCKET_CORE_LIMIT}`}>
        <p className="sb-desc-para">
          <StoryRichText
            text={
              draft.reason === 'dao'
                ? '将整座洞府封炼为一枚 **掌中洞天核**，装入单格即可持续产出原阵灵气并与四周五行相生。需先修成 [[阵道三阶]]。'
                : draft.reason
                  ? `将整座洞府封炼为 **掌中洞天核**，装入阵盘可实现 ++跨代叠灵++。当前尚未就绪：--${SEAL_PROMPTS[draft.reason]}--`
                  : `阵盘条件已齐，可立即封装 **第 ${draft.yield.generation} 代掌中洞天核**，封成后可作为单格奇观 ++持续产灵并与四邻五行相生++。`
            }
          />
        </p>
      </StoryDescCard>
      {draft.reason === 'dao' && <DaoGate id="cave_world" tier={3} />}
      <div className="sheet-actions">
        <ActionForgeButton tone="gem" data-guide="pocket-seal" disabled={!!draft.reason}
          onClick={() => openSheet('cave:pocket-confirm')}>预览封装</ActionForgeButton>
        <ActionForgeButton tone="jade" data-guide="pocket-prepare" onClick={() => openSheet('cave:layout')}>查看大周天阵谱</ActionForgeButton>
      </div>
    </InkSheet>
  );
}
