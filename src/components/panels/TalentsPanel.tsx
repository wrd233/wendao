import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { TALENT_BRANCHES, TALENT_NODES, DEDUCTION_EXCHANGE_LIMIT, TALENT_POINT_LIMIT, WISH_CHANGE_SPIRIT } from '../../data/talents';
import { CURATED_OPTION_MAP } from '../../engine/curatedPickEngine';
import { deductionTalentCost, talentRespecCost, talentUnlockStatus } from '../../engine/talentEngine';
import type { ArchetypeTag } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { SceneFrame } from '../layout/SceneUi';

export function TalentsPanel() {
  const state = useGameStore();
  const available = TALENT_NODES.filter((node) => talentUnlockStatus(state, node) === 'available');
  const conversionCost = deductionTalentCost(state);
  const respecCost = talentRespecCost(state);
  return (
    <SceneFrame variant="talents" title="问道天赋星盘" status={`悟道点 ${state.talentPoints}`}>
      <div className="ink-panel p-4" data-local-scroll style={{ overflowY: 'auto' }}>
        <button className="ink-action" disabled={state.deductionPoints < conversionCost ||
          state.deductionTalentExchanges >= DEDUCTION_EXCHANGE_LIMIT || state.talentPointsEarned >= TALENT_POINT_LIMIT}
          onClick={state.convertDeductionToTalentPoint}>兑换悟道点（{conversionCost} 推演点）</button>
        <button className="ink-action" disabled={!state.unlockedTalents.length || state.spirit < respecCost}
          onClick={state.respecTalents}>洗点（{respecCost ? `${respecCost} 神识` : '免费'}）</button>
        <label>道心牵引
          <select value={state.wishArchetype ?? ''} disabled={!!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
            onChange={(event) => state.setWishArchetype((event.target.value || null) as ArchetypeTag | null)}>
            <option value="">不指定</option>
            {Object.entries(ARCHETYPE_LABEL).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select>
          {state.wishArchetype && <small> 更换需 {WISH_CHANGE_SPIRIT} 神识</small>}
        </label>
        <p>已点亮 {state.unlockedTalents.length} / {TALENT_NODES.length}</p>
        {available.map((node) => (
          <p key={node.id}><button className="ink-action" onClick={() => state.unlockTalent(node.id)}>
            {TALENT_BRANCHES[node.branch].name} · {node.name}（{node.cost} 点）
          </button> {node.description}</p>
        ))}
        {state.pendingCuratedPick && (
          <section aria-label="定向择宝">
            <h3>定向择宝</h3>
            {state.pendingCuratedPick.optionIds.map((id) => (
              <button className="ink-action" key={id} onClick={() => state.resolveCuratedPick(id)}>{CURATED_OPTION_MAP[id].name}</button>
            ))}
          </section>
        )}
      </div>
    </SceneFrame>
  );
}
