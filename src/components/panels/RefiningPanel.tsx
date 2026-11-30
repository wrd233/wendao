import { useState } from 'react';
import { Gem, Zap } from 'lucide-react';
import { REALMS } from '../../data/realms';
import { INSCRIPTIONS, INSCRIPTION_MAP, REFINING_TIERS, REFINING_TIER_MAP } from '../../data/refining';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { relicSpiritLevel } from '../../engine/progressionEngine';
import { canBeginRefining, refiningCosts } from '../../engine/refiningEngine';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';

export function RefiningPanel() {
  const state = useGameStore();
  const [selected, setSelected] = useState('');
  const [tierId, setTierId] = useState(REFINING_TIERS[0].id);
  const tier = REFINING_TIER_MAP[tierId];
  const relicId = state.ownedRelics.includes(selected) ? selected : state.equippedRelics[0] ?? state.ownedRelics[0] ?? '';
  const original = state.relicInscriptions[relicId];
  const spiritLevel = relicSpiritLevel(state.relicSpiritExp[relicId] ?? 0);

  return (
    <section className="space-y-4">
      <header className="ink-panel longlife-banner refining-banner">
        <div>
          <h2><Zap size={20} /> 引雷台</h2>
          <p>引九道天雷，为法宝刻铭。</p>
        </div>
        <dl className="longlife-stats">
          <div><dt>已淬铭</dt><dd>{Object.keys(state.relicInscriptions).length} 件</dd></div>
          <div><dt>可借业障</dt><dd>{formatNumber(state.heartDemon)}</dd></div>
        </dl>
      </header>
      <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr]">
        <section className="ink-panel longlife-card">
          <label className="grid gap-2 text-sm text-[#f1d49b]">承雷法宝
            <select className="ink-select" value={relicId} onChange={(action) => setSelected(action.target.value)}>
              {state.ownedRelics.map((id) => <option value={id} key={id}>{RELIC_MAP[id].name}</option>)}
            </select>
          </label>
          <p className="text-xs text-[#c1b69d]">器灵 Lv.{spiritLevel} · 温养可提高承雷气血与祭宝次数。</p>
          {original && <p className="text-xs text-[#d7b8f0]">当前词条 · {INSCRIPTION_MAP[original.id].name} · {REFINING_TIER_MAP[original.tierId].name}。淬炼成功后会替换。</p>}
          <fieldset className="grid gap-2 sm:grid-cols-3">
            <legend className="text-sm text-[#f1d49b] mb-2">雷劫强度</legend>
            {REFINING_TIERS.map((option) => (
              <label key={option.id} className="longlife-option block">
                <span className="flex gap-2 items-center text-sm text-[#f1d49b]">
                  <input name="refining-tier" type="radio" checked={tierId === option.id} onChange={() => setTierId(option.id)} />
                  {option.name}
                </span>
                <p>{REALMS[option.realmIndex].name} · 神识 {refiningCosts(state, option).minSpirit}</p>
                <p>词条增益 ×{option.strength}</p>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2" data-guide="refine-start">
            <button className="ink-primary" disabled={!canBeginRefining(state, relicId, tier, 'stones')}
              onClick={() => state.beginRefinement(relicId, tier.id, 'stones')}>以灵石引雷 · {formatNumber(refiningCosts(state, tier).stones)}</button>
            <button className="ink-action" disabled={!canBeginRefining(state, relicId, tier, 'karma')}
              onClick={() => state.beginRefinement(relicId, tier.id, 'karma')}>借业障引雷 · {refiningCosts(state, tier).karma}</button>
          </div>
          <p className="text-xs text-[#c1b69d]">借业障会提高每道雷的威力。离场后雷劫照常落下，已布下的护法仍会生效。</p>
        </section>
        <section className="ink-panel longlife-card self-start">
          <h3><Gem size={16} /> 天劫词条</h3>
          {INSCRIPTIONS.map((affix) => <div className="longlife-option" key={affix.id}>
            <div><p className="text-sm text-[#f1d49b]">{affix.name}</p><p>{affix.description}</p></div>
          </div>)}
          <p className="text-xs text-[#c1b69d]">装备法宝后生效。作为护道法宝传承时，器灵与词条一起保留。</p>
        </section>
      </div>
    </section>
  );
}
