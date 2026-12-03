import { DAO_LADDER } from '../../data/daoLadder';
import { SINGULARITIES } from '../../data/singularities';
import { daoClueText, daoPity } from '../../engine/daoLadderEngine';
import { useGameStore } from '../../store/useGameStore';
import type { DaoClue } from '../../types/game';
import { useSceneUi } from '../layout/SceneUi';

export function DaoClueRow({ clue }: { clue: DaoClue }) {
  const state = useGameStore();
  const { navigateTo } = useSceneUi();
  const text = daoClueText(clue);
  if (!text) return null;
  const destination = clue.dao === 'alchemy_sage' ? 'alchemy'
    : clue.dao === 'market_tycoon' && clue.verified ? 'market' : clue.source;
  return (
    <li className="dao-scroll-row">
      <div>
        <strong className={`dao-tone-${DAO_LADDER[clue.dao].tone}`}>{DAO_LADDER[clue.dao].name} · {text[0]}</strong>
        <p>{text[1]}</p>
        <small>{clue.purchased ? '已成交' : clue.verified ? '已印证' : '待印证'} · 气机 {daoPity(state, clue.dao)}/3</small>
      </div>
      {state.unlockedSystems.includes(destination) && (!clue.verified || clue.dao === 'market_tycoon' && !clue.purchased) && (
        <button type="button" className="ink-action" title={SINGULARITIES[clue.dao].systemName} onClick={() => navigateTo(destination)}>
          {clue.verified ? '回坊成交' : '前往印证'}
        </button>
      )}
    </li>
  );
}
