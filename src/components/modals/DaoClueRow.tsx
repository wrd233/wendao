import { DAO_LADDER } from '../../data/daoLadder';
import { PILL_MAP } from '../../data/pills';
import { SINGULARITIES } from '../../data/singularities';
import { daoClueText, daoPity } from '../../engine/daoLadderEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { DaoClue } from '../../types/game';
import { cluePlainText, daoClueRoute } from '../layout/sceneRouting';
import { useSceneUi } from '../layout/SceneUi';
import { RichRuleText } from '../glossary/RichRuleText';

export function DaoClueRow({ clue, showPity = true }: { clue: DaoClue; showPity?: boolean }) {
  const state = useGameStore();
  const { followGuide } = useSceneUi();
  const text = daoClueText(clue);
  if (!text) return null;
  const route = daoClueRoute(state, clue);
  const choosingPalace = clue.dao === 'talent_sovereign' && state.carriedProofId === clue.dao && !clue.starCoreId;
  const rumor = choosingPalace ? '先选定一座星宫点亮星印，就能直接领取对应的本宫星核。'
    : clue.recipeId ? PILL_MAP[clue.recipeId].hidden?.hint ?? text[1] : text[1];
  const plain = cluePlainText(state, clue);

  const open = !clue.verified || (clue.dao === 'market_tycoon' && !clue.purchased);
  return (
    <li className="dao-scroll-row" style={{ border: 0, background: 'none' }}>
      <div>
        <strong className={`dao-tone-${DAO_LADDER[clue.dao].tone}`}>{DAO_LADDER[clue.dao].name} · {text[0]}</strong>
        {open && <p className="dao-clue-plain" style={{ color: '#e3ddcf', lineHeight: 1.7 }}>
          <RichRuleText text={choosingPalace ? '先选一座星宫点亮星印，随后自动领星核。' : plain || rumor} />
        </p>}
        <details className="practice-note">
          <summary style={{ minHeight: 44, color: '#a8bfb8', paddingBlock: '.75rem', fontSize: '.81rem' }}>
            {clue.purchased ? '已买下' : clue.verified ? '已完成验证' : '查看详情'}
            {showPity && open && ` · 寻踪保底 ${daoPity(state, clue.dao)}/3`}
          </summary>
          <p style={{ color: '#a8bfb8', fontFamily: 'var(--font-display)' }}>{rumor}</p>
          {!open && plain && <RichRuleText text={plain} />}
        </details>
      </div>
      {open && state.unlockedSystems.includes(route.system) && (
        <button type="button" className="ink-action" title={SINGULARITIES[clue.dao].systemName}
          style={{ minHeight: 44, padding: '.55rem', border: 0 }} onClick={() => followGuide(route)}>
          {clue.verified ? '回仙坊半价买' : choosingPalace ? '去选星宫' : '立刻去做'}
        </button>
      )}
    </li>
  );
}
