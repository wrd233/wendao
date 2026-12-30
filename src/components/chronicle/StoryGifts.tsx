import { useState } from 'react';
import { yearLabel } from '../../engine/chronicle/chronology';
import { INSCRIPTION_MAP } from '../../data/refining';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import type { Keepsake, Student } from '../../engine/chronicle/livesTypes';
import type { GameState } from '../../types/game';
import { Armament } from '../visuals/Armament';
import { InkGlyph, relicGlyph } from '../visuals/InkGlyph';
import { StoryPage } from './StoryRite';

export type Offering = 'gift' | 'recipe' | 'teach';
export const label = { gift: '赠剑传宝', recipe: '赐丹方', teach: '传道' };
const hint = {
  gift: '没有可赠的法宝。已选入行囊的须先取出，尚在锤炼的且等它出炉。',
  recipe: '去丹房，为亲手炼熟的一炉丹留个名字。',
  teach: '等自己习得一部功法，再来教人。',
};
const promise = {
  recipe: '亲抄一纸，原方仍在。此生只为这位弟子题一方。',
  teach: '传这门功夫的真意，自己仍可修习。此生只为这位弟子开一门。',
};

function etching(stars: number, refinement: number, mark?: string) {
  return [stars + ' 星', refinement ? refinement + ' 淬' : '', mark && INSCRIPTION_MAP[mark]?.name]
    .filter(Boolean).join(' · ');
}

export function RelicPicture({ id }: { id: string }) {
  const r = RELIC_MAP[id];
  if (!r) return null;
  return <span className="st-blade" aria-hidden="true">
    {r.slot === 'weapon' ? <Armament item={r} /> : <InkGlyph {...relicGlyph(r)} />}
  </span>;
}

export function KeepsakeLine({ gift, name }: { gift: Keepsake; name: string }) {
  return <div className="st-gift-line">
    <RelicPicture id={gift.id} />
    <div><b>{gift.name}</b><span>{yearLabel(gift.year)}{gift.onDeparture && '临行'}赠予{name}</span>
      <small>{etching(gift.stars, gift.refinement, gift.inscription?.id)}</small>
    </div>
  </div>;
}

export function offeringName(s: GameState, kind: Offering, id: string) {
  return (kind === 'gift' ? RELIC_MAP[id]?.name : kind === 'teach' ?
    TECHNIQUE_MAP[id]?.name : s.alchemy.signatures?.[id]?.name) ?? '旧物';
}

export function StoryGifts({ state, student, kind, items, plan, onGive, onBack }: {
  state: GameState;
  student: Student;
  kind: Offering;
  items: string[];
  plan?: boolean;
  onGive: (item: string) => void;
  onBack: () => void;
}) {
  const [pick, setPick] = useState<string>();
  const gear = kind === 'gift';
  const equipped = (id: string) => state.equippedRelics.includes(id);
  const describe = (id: string) => {
    if (gear) return etching(state.relicStars[id] ?? 1, state.relicRefineLevels[id] ?? 0,
      state.relicInscriptions[id]?.id) + (equipped(id) ? ' · 佩于身' : '');
    if (kind === 'recipe') return state.alchemy.signatures?.[id]?.note === 'clear' ? '清润一味' : '温养一味';
    return '指点起手式';
  };
  const picture = (id: string) => gear ? <RelicPicture id={id} /> :
    <InkGlyph kind={kind === 'recipe' ? 'hearth' : 'scroll'} tone={kind === 'recipe' ? 'gold' : 'jade'} />;
  const name = (id: string) => offeringName(state, kind, id);
  const target = student.name;
  const planned = state.lives?.plan.gift;
  function part(id: string) {
    const thing = /剑/.test(RELIC_MAP[id].name) && RELIC_MAP[id].slot === 'weapon' ? '剑' : '法宝';
    const give = equipped(id) ? '解下身上的' + thing : thing === '剑' ? '从匣中取剑' : '取出法宝';
    return give + '，连同星淬、铭纹交给' + target + '。从此不能取回。';
  }
  return <StoryPage mark={pick ?? kind}>
    <button data-story="back" type="button" className="st-quiet"
      onClick={() => pick ? setPick(undefined) : onBack()}>‹ {pick ? '重选' : plan ? '回到临行前' : '回到' + target + '身边'}</button>
    {pick ? <div className="st-hand">
      {picture(pick)}
      <h3>{name(pick)}</h3>
      <small>{describe(pick)}</small>
      <p>{plan ? '此刻仍由你保管。临行时才交到' + target + '手里，不能带往来世。' : kind === 'gift' ? part(pick) : promise[kind]}</p>
      {!plan && gear && state.natalWeaponId === pick && <p>这是你的本命器，赠出便解了契。</p>}
      {!plan && gear && planned && (planned.id === student.id || planned.item === pick) &&
        <p>临行时原有一份赠礼。此刻交付，原先的打算便作罢。</p>}
      <button type="button" className="ink-primary" data-story="give" disabled={!items.includes(pick)}
        onClick={() => onGive(pick)}>{plan ? '留给' : gear ? '赠予' : '亲授'}{target}</button>
    </div> : <>
      <h3>{plan ? '临行留给' + target : label[kind] + ' · ' + target}</h3>
      {items.length === 0 && <p className="st-muted">{hint[kind]}</p>}
      {items.map(id => <button key={id} type="button" data-story="pick" data-key={id}
        className="st-entry" onClick={() => setPick(id)}>
        {picture(id)}<span><b>{name(id)}</b><small>{describe(id)}</small></span><em>细看</em>
      </button>)}
    </>}
  </StoryPage>;
}
