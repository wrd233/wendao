import { PILL_MAP } from '../../data/pills';
import { STAR_CORE_MAP } from '../../data/starCores';
import { ODDITY_SLOT_INDEX } from '../../data/bazaar';
import { DAO_LADDER } from '../../data/daoLadder';
import { SINGULARITIES } from '../../data/singularities';
import { daoClueText, daoPity } from '../../engine/daoLadderEngine';
import { useGameStore } from '../../store/useGameStore';
import type { DaoClue } from '../../types/game';
import { useSceneUi } from '../layout/SceneUi';

export function DaoClueRow({ clue, showPity = true }: { clue: DaoClue; showPity?: boolean }) {
  const state = useGameStore();
  const { navigateTo, openSheet } = useSceneUi();
  const text = daoClueText(clue);
  if (!text) return null;
  const destination = clue.dao === 'alchemy_sage' ? 'alchemy'
    : clue.dao === 'talent_sovereign' ? 'talents'
    : clue.dao === 'market_tycoon' && clue.verified ? 'market' : clue.source;
  const choosingPalace = clue.dao === 'talent_sovereign' && state.carriedProofId === clue.dao && !clue.starCoreId;
  const rumor = choosingPalace ? '残光随本宫而动，择定星宫分岔后便可循光取核。'
    : clue.recipeId ? PILL_MAP[clue.recipeId].hidden?.hint : text[1];
  function followClue() {
    navigateTo(destination);
    if (destination === 'talents' && !choosingPalace) openSheet('talents:cores');
    if (destination === 'market') openSheet(`market:slot:${ODDITY_SLOT_INDEX}`);
    if (destination === 'clones') openSheet('clones:letters');
    if (clue.dao === 'alchemy_sage' && clue.source !== 'alchemy') openSheet('alchemy:clues');
  }
  return (
    <li className="dao-scroll-row">
      <div>
        <strong className={`dao-tone-${DAO_LADDER[clue.dao].tone}`}>{DAO_LADDER[clue.dao].name} · {text[0]}</strong>
        <p>{rumor}
          {clue.starCoreId && ` 星核所指 · ${STAR_CORE_MAP[clue.starCoreId].name}。`}
          {clue.anchor && ` 第 ${clue.anchor.row + 1} 行第 ${clue.anchor.col + 1} 列。`}
        </p>
        <small>{clue.purchased ? '已成交' : clue.verified ? '已印证' : '待印证'}{showPity && ` · 气机 ${daoPity(state, clue.dao)}/3`}</small>
      </div>
      {state.unlockedSystems.includes(destination) && (!clue.verified || clue.dao === 'market_tycoon' && !clue.purchased) && (
        <button type="button" className="ink-action" title={SINGULARITIES[clue.dao].systemName} onClick={followClue}>
          {clue.verified ? '回坊成交' : choosingPalace ? '前往择宫' : '前往印证'}
        </button>
      )}
    </li>
  );
}
