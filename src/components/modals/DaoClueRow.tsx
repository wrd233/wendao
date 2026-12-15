import { DAO_LADDER } from '../../data/daoLadder';
import { PILL_MAP } from '../../data/pills';
import { SINGULARITIES } from '../../data/singularities';
import { STAR_CORE_MAP } from '../../data/starCores';
import { daoClueText, daoPity } from '../../engine/daoLadderEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { DaoClue } from '../../types/game';
import { cluePlainText, daoClueRoute } from '../layout/sceneRouting';
import { useSceneUi } from '../layout/SceneUi';
import { CueText } from '../visuals/CueText';

export function DaoClueRow({ clue, showPity = true }: { clue: DaoClue; showPity?: boolean }) {
  const state = useGameStore();
  const { followGuide } = useSceneUi();
  const text = daoClueText(clue);
  if (!text) return null;
  const route = daoClueRoute(state, clue);
  const choosingPalace = clue.dao === 'talent_sovereign' && state.carriedProofId === clue.dao && !clue.starCoreId;
  const rumor = choosingPalace ? '残光随本宫而动，择定星宫分岔后便可循光取核。'
    : clue.recipeId ? PILL_MAP[clue.recipeId].hidden?.hint ?? text[1] : text[1];
  const plain = cluePlainText(state, clue);

  return (
    <li className="dao-scroll-row">
      <div>
        <strong className={`dao-tone-${DAO_LADDER[clue.dao].tone}`}>{DAO_LADDER[clue.dao].name} · {text[0]}</strong>
        <p>
          <CueText text={rumor} />
          {clue.starCoreId && ` 星核所指 · ${STAR_CORE_MAP[clue.starCoreId].name}。`}
          {clue.anchor && ` 第 ${clue.anchor.row + 1} 行第 ${clue.anchor.col + 1} 列。`}
        </p>
        {plain && <p className="dao-clue-plain">解签：<CueText text={plain} /></p>}
        <small>{clue.purchased ? '已成交' : clue.verified ? '已印证' : '待印证'}{showPity && ` · 气机 ${daoPity(state, clue.dao)}/3`}</small>
      </div>
      {state.unlockedSystems.includes(route.system) && (!clue.verified || (clue.dao === 'market_tycoon' && !clue.purchased)) && (
        <button type="button" className="ink-action" title={SINGULARITIES[clue.dao].systemName} onClick={() => followGuide(route)}>
          {clue.verified ? '回坊成交' : choosingPalace ? '前往择宫' : '前往印证'}
        </button>
      )}
    </li>
  );
}
