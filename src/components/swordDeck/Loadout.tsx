import type { SyntheticEvent } from 'react';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { CARDS } from '../../data/swordDeck/cards';
import { SCROLLS, SPIRITS } from '../../data/swordDeck/relics';
import { shortEffect } from '../../data/swordDeck/plainText';
import { COMBAT_FORMS, type CombatFormId } from '../../engine/combat/combatForm';
import { swordForms } from '../../engine/swordDeck/equipment';
import type { GameState } from '../../types/game';
import type { Phase } from './disclosure';
import { readEmbers } from './glory';
import { forms } from './journey';
import { KeywordText } from './KeywordTip';
import { SwordChoice } from './useSwordPress';
import { swordKit } from './world';

const cues = {
  flying_sword: '唤出飞剑，不花剑气也能连招。',
  heavy_melee: '先防住来招，再蓄力挥出重剑。',
  thunder_cast: '让对手感电，叠满五层就落雷。',
  venom_aura: '先下毒，等毒积多了再一并引爆。',
  orbit_array: '留牌等时机，积攒星力反击。',
};

function revealGear({ currentTarget }: SyntheticEvent<HTMLDetailsElement>) {
  if (currentTarget.open && currentTarget.getBoundingClientRect().bottom > window.innerHeight)
    currentTarget.scrollIntoView({ block: 'nearest' });
}

function Signature({ id }: { id: string }) {
  const card = CARDS[id];
  return <p data-sword-signature={id}>
    <b>金简</b>佩{card.signature}，牌库多一张 {card.cost} 费<em>【{card.name}】</em>
  </p>;
}

export function Loadout({ world, phase, tomb, form, secondary, scrolls, onSecond, onForm }: {
  world: GameState; phase: Phase; tomb: boolean; form: CombatFormId; secondary: CombatFormId; scrolls: CombatFormId[];
  onSecond: (id: CombatFormId) => void; onForm: (id: CombatFormId) => void;
}) {
  const access = swordForms(world);
  const kit = swordKit(world, form, secondary, scrolls);
  const learned = forms.filter(id => access[id].learned);
  const locked = forms.filter(id => !access[id].learned);
  const options = learned.filter(id => id !== form);
  const embers = tomb ? readEmbers(world) : 0;
  const main = world.equippedBySlot.weapon;
  const weapon = main && RELIC_MAP[main]?.name;
  const [first, ...others] = kit.signatures;

  return <section className="sd-set" aria-label="本局行装">
    <div className="sd-kit-title"><h3>行装</h3><span>主兵 · {weapon || '未佩兵器'}</span></div>
    {phase === 3 && learned.length > 1 && <div className="sd-forms" role="group" aria-label="主兵形">
      {learned.map(id => <SwordChoice key={id} data-sword-form={id} aria-pressed={form === id}
        aria-label={COMBAT_FORMS[id].name} onClick={() => onForm(id)}>
        {COMBAT_FORMS[id].name.slice(0, 2)}
      </SwordChoice>)}
    </div>}
    <p role="status" className="sd-form-line"><strong>{COMBAT_FORMS[form].name}</strong>　{cues[form]}</p>
    {(first || kit.powers.length > 0) && <div className="sd-impressions">
      {first && <Signature id={first} />}
      {kit.powers.map(id => <p key={id} data-sword-seal={id}>
        <b>套装印</b>{CARDS[id].seal} · {shortEffect(CARDS[id])}
      </p>)}
    </div>}
    {embers > 0 && <p className="sd-seed" data-sword-embers={embers}>
      引雷留下 {embers} 枚劫雷余烬，入冢后可温养成剑。</p>}
    {phase === 3 && kit.secondary && <label className="sd-swap">战中可换成
      <select aria-label="副兵形" value={kit.secondary} onChange={e => {
        const next = options.find(id => id === e.target.value);
        if (next) onSecond(next);
      }}>
        {options.map(id => <option key={id} value={id}>{COMBAT_FORMS[id].name}</option>)}
      </select>
    </label>}
    {phase === 3 && locked.length > 0 && <details name="sword-gear" onToggle={revealGear}>
      <summary>另有 {locked.length} 种招式，怎样学？</summary>
      <div className="sd-kit">{locked.map(id =>
        <p key={id} data-sword-locked={id}>{COMBAT_FORMS[id].name} · {access[id].hint}</p>)}</div>
    </details>}
    <details name="sword-gear" onToggle={revealGear}>
      <summary>{others.length ? '另有 ' + others.length + ' 张金简' : '行装详情'} · 气血 {kit.maxHp}　起手护盾 {kit.openingBlock}</summary>
      <div className="sd-kit">
        {others.length > 0 && <div className="sd-impressions">
          {others.map(id => <Signature key={id} id={id} />)}
        </div>}
        {[...kit.signatures, ...kit.powers].map(id =>
          <p key={id}>{CARDS[id].name} · <KeywordText text={CARDS[id].description} /></p>)}
        {phase > 1 && kit.soul && <p>可唤本命器魂助攻。{kit.inscription > 0 && '已附 ' + kit.inscription + ' 重雷铭。'}</p>}
        {kit.lockId && <p>锁定词条让「叩石」排在起手第一张。</p>}
        {kit.upgradeId && <p>洗练已强化「{CARDS[kit.upgradeId].name}」。</p>}
        {kit.spirits.map(id => <p key={id}>{SPIRITS[id].name} · <KeywordText text={SPIRITS[id].description} /></p>)}
        {kit.scrolls.map(id => <p key={id}>{SCROLLS[id].name} · <KeywordText text={SCROLLS[id].description} /></p>)}
        {kit.potions.length > 0 && <p>可用 {kit.potions.length} 味丹药，每战各用一次，不消耗真丹。</p>}
      </div>
    </details>
  </section>;
}
