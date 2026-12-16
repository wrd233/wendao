import { SwordChoice } from './useSwordPress';
import { useState } from 'react';
import { CARDS } from '../../data/swordDeck/cards';
import { SCROLLS, SPIRITS } from '../../data/swordDeck/relics';
import { COMBAT_FORMS, type CombatFormId } from '../../engine/combat/combatForm';
import { swordForms } from '../../engine/swordDeck/equipment';
import { inkForms } from '../../engine/towerFusion';
import type { GameState } from '../../types/game';
import { readEmbers } from './glory';
import { forms } from './journey';
import { swordKit } from './world';

const mottos = {
  flying_sword: '一式生双燕，连剑入空门。', heavy_melee: '抱山蓄势，一刃开岳。',
  thunder_cast: '引电五重，再叩云鼓。', venom_aura: '借毒护身，伺机破茧。', orbit_array: '留招悬星，照影回锋。',
};

function Impressions({ ids, powers }: { ids: string[]; powers: string[] }) {
  if (!ids.length && !powers.length) return null;
  return <div className="sd-impressions">
    {ids.map(id => <p key={id} data-sword-signature={id}>
      <b>铭</b>佩{CARDS[id].signature}，携金简<em>【{CARDS[id].name}】</em>入局
    </p>)}
    {powers.map(id => <p key={id} data-sword-seal={id}>
      <b>印</b>{CARDS[id].seal}成套，起手即有<em>【{CARDS[id].name}】</em>
    </p>)}
  </div>;
}

export function Loadout({ world, tomb, form, secondary, scrolls, onSecond, onForm }: {
  world: GameState; tomb: boolean; form: CombatFormId; secondary: CombatFormId; scrolls: CombatFormId[];
  onSecond: (id: CombatFormId) => void; onForm: (id: CombatFormId) => void;
}) {
  const [hint, setHint] = useState<string>();
  const access = swordForms(world);
  const kit = swordKit(world, form, secondary, scrolls);
  const options = forms.filter(id => id !== form && access[id].learned);
  const paths = [...new Set(Object.values(CARDS).filter(c => c.form === form && c.path).map(c => c.path))];
  const embers = tomb ? readEmbers(world) : 0;
  const stance = inkForms[world.towerInk.form] === form && world.towerInk.stance === 'B' ? '乙' : '甲';
  return <section className="sd-set">
    <div className="sd-forms" role="group" aria-label="主兵形">
      {forms.map(id => {
        const entry = access[id];
        return <SwordChoice key={id} data-sword-form={id} aria-pressed={form === id}
          aria-disabled={!entry.learned} aria-label={COMBAT_FORMS[id].name + (entry.learned ? '' : '，' + entry.hint)}
          onClick={() => {
            setHint(entry.learned ? undefined : entry.hint);
            if (entry.learned) onForm(id);
          }}>{COMBAT_FORMS[id].name.slice(0, 2)}{!entry.learned && <small>未悟</small>}</SwordChoice>;
      })}
    </div>
    <p role="status" className="sd-form-line">{hint ?? <>{COMBAT_FORMS[form].name} · {mottos[form]}</>}</p>
    <p className="sd-stance">{hint ? '仍执' + COMBAT_FORMS[form].name + '，未悟之式暂不可用。' : access[form].second
      ? inkForms[world.towerInk.form] === form ? '塔中甲乙皆通 · 现执' + stance + '式' : '塔中甲乙皆通'
      : '塔中甲式 · ' + access[form].secondHint}</p>
    {!hint && <p className="sd-roads">简中两脉　{paths.join(' · ')}</p>}
    {kit.playerRank >= 5 && options.length > 0 && <label>易兵时换作　<select aria-label="副兵形" value={secondary}
      onChange={e => onSecond(options.find(id => id === e.target.value) ?? secondary)}>
      {options.map(id => <option key={id} value={id}>{COMBAT_FORMS[id].name}</option>)}
    </select></label>}
    <Impressions ids={kit.signatures} powers={kit.powers} />
    {embers > 0 && <p className="sd-seed" data-sword-embers={embers}>引雷入匣 · 劫雷余烬 {embers} 枚。温养成剑，便可消尽。</p>}
    <details><summary>看行装 · 气血 {kit.maxHp}，起手护身 {kit.openingBlock}</summary>
      <div className="sd-kit">
        <p>甲乙定式用在锁妖塔。入冢看简择路，{paths.join('、')}两脉可兼习。</p>
        <p>{kit.soul && '本命器魂可助剑。'}{kit.inscription > 0 && '雷铭 ' + kit.inscription + ' 重。'}
          {kit.lockId && '锁魂先取叩石。'}{kit.upgradeId && '洗练' + CARDS[kit.upgradeId].name + '。'}</p>
        {[...kit.signatures, ...kit.powers].map(id => <p key={id}>{CARDS[id].name} · {CARDS[id].description}</p>)}
        {kit.spirits.map(id => <p key={id}>{SPIRITS[id].name} · {SPIRITS[id].description}</p>)}
        {kit.scrolls.map(id => <p key={id}>{SCROLLS[id].name} · {SCROLLS[id].description}</p>)}
        <p>映入战备丹 {kit.potions.length} 味。只借丹影，不耗真丹，每战各一服。</p>
      </div>
    </details>
  </section>;
}
