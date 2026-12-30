import { useState } from 'react';
import { HERB_MAP } from '../../../data/herbs';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { actLives, readLives, type Farewell } from '../../../engine/chronicle/lives';
import type { FerryProjection } from '../../../engine/prestige/ferry';
import { useWorldStore } from '../../../store/worldStore';
import { StoryGifts } from '../../chronicle/StoryGifts';
import { FerryCount } from './FerryRitualBag';

const motifs = {
  bag: <>
    <path d="M18 12l8 2 6-5 6 5 8-2-5 10H23zM23 24C2 44 15 55 32 55s30-11 9-31M19 24h26M23 27h18" />
    <path d="M31 27c0 5-8 3-6 11m8-11c0 5 7 3 6 8M51 20c-5-3-7 2-10 5 7 5 9 1 10-5Z" />
    <circle cx="32" cy="39" r="4" fill="currentColor" opacity=".6" />
  </>,
  world: <>
    <path d="M5 40l11-15 6 6L34 9l16 24 3-3 7 11M21 40l11-9 12 9-11-4-12 4ZM25 39v9m14-9v9m-20 1h28m-23 3h18m-13 3h10" />
    <path d="M8 44c6 1 9 1 14-1M46 45l12-1M6 50h7m38 0h6M34 11l-2 9 5-3M24 29l-7 9" opacity=".7" />
    <circle cx="17" cy="14" r="5" fill="currentColor" opacity=".6" />
  </>,
  tree: <>
    <path d="M9 42C8 23 19 13 34 12c24-2 31 33 6 40M15 39C5 21 30 7 42 11" opacity=".55" />
    <path d="M7 48l12-2 12 1 8-1 15 2m-38 4 28-1m-18 5 10-1M28 44c1-12 7-15 9-23-9 1-14 4-14 12 7 1 10-6 10-6M31 35c4-8 13-9 16-8-3 8-9 10-16 8Z"/>
    <circle cx="38" cy="41" r="3.5" fill="currentColor" opacity=".85" />
  </>,
};

export type Destination = keyof typeof motifs;

function Seal({ of }: { of: Destination }) {
  return <svg aria-hidden="true" className="ferry-motif" viewBox="0 0 64 64" fill="none"
    stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">{motifs[of]}</svg>;
}

// A name is a single mark in the silk, even at the fold between columns.
export function NameLine({ names }: { names: string[] }) {
  return names.map((name, i) =>
    <span className="ferry-noun" key={name + i}>{name}{i + 1 < names.length && '、'}</span>);
}

export function RitualDestinations({ view, open }: { view: FerryProjection; open: (which: Destination) => void }) {
  const first = view.upgrades[0];
  return <div className="ferry-slips" data-ferry-destinations="" data-fruits={view.fruits}
    data-balance={view.balance} data-story="farewell">
    <section>
      <Seal of="bag" />
      <h3>随身带走</h3>
      <p className="ferry-ever"><b>永不丢失</b>　<NameLine names={view.permanent} /></p>
      <p>{view.carried.length ? <NameLine names={view.carried} /> : '行囊尚空'}</p>
      <button type="button" data-ferry-bag="" onClick={() => open('bag')}>理行囊
        <small>已带 <FerryCount value={view.carried.length} /> 件</small></button>
    </section>
    <section>
      <Seal of="world" />
      <h3>留于世间</h3>
      {view.world.length ? <ul>{view.world.map((text, i) => <li key={i}>{text}</li>)}</ul> :
        <p>山门尚无人照看。想收亲传，可先回仙山，去信灯下见一见来客。</p>}
      {view.hasHome && <button type="button" data-ferry-world="" onClick={() => open('world')}>安排托付</button>}
    </section>
    <section>
      <Seal of="tree" />
      <h3>归于天地</h3>
      <p>{view.lost.map((line, i) => <span className="ferry-noun" key={line}>{line}{i + 1 < view.lost.length ? '，' : '。'}</span>)}</p>
      <p className="ferry-crop"><b>+<FerryCount value={view.fruits} rise /> 道果</b>来世共 {view.balance} 枚</p>
      {first && <button type="button" data-ferry-tree="" onClick={() => open('tree')}>看道果树
        <small>{first.name} · {first.cost} 枚</small></button>}
    </section>
  </div>;
}

export function RitualTree({ view }: { view: FerryProjection }) {
  return <div className="ferry-tree">
    <p className="ferry-crop">已有 {view.balance - view.fruits} 枚<b>+{view.fruits} 道果</b>来世共 {view.balance} 枚</p>
    <p>以下每一枝，单独点都够。换世后再选。</p>
    <ul>
      {view.upgrades.map(u => <li key={u.id}>
        <h3>{u.name}{u.level > 1 && ' · 第' + u.level + '重'} {u.newlyAffordable && <small>新可点</small>}</h3>
        <strong>{u.cost} 枚</strong><p>{u.description}</p>
      </li>)}
    </ul>
  </div>;
}

const decor = { pine: '松石', tea: '茶席', sword: '剑架' };

export function RitualWorld({ onGift }: { onGift: (pupil: string) => void }) {
  const s = useWorldStore();
  const { students, garden, recipes, plan, gifts } = readLives(s);
  const [notice, setNotice] = useState('');
  const planted = [...garden.herbs.map(h => HERB_MAP[h.id]?.name), ...garden.decor.map(id => decor[id])].join('、');
  const owner = students.find(p => p.id === plan.gift?.id);
  const promised = plan.gift && owner && RELIC_MAP[plan.gift.item].name + '留给' + owner.name;
  const arrange = (next: Farewell) => {
    const saved = s.chronicleAction(live => actLives(live, { type: 'plan', plan: next }));
    setNotice(saved ? '' : '未能改动托付。请先看看身边的物件还在不在。');
  };
  return <div className="ferry-world">
    <p>此刻只定心意，离岸时才交付。赠给门下的物件，来世不能收回。</p>
    {students.map(p => {
      const given = [p.gift?.name, p.recipe && '《' + p.recipe.name + '》'].filter(Boolean);
      return given.length ? <p key={p.id}>{p.name}已收下{given.join('和')}。</p> : null;
    })}
    {promised ? <button type="button" data-story="take-back" onClick={() => arrange({ ...plan, gift: undefined })}>
      {promised}<span>改主意</span></button> :
      students.filter(p => !p.gift).map(p => <button type="button" key={p.id} data-story="leave-gift" data-key={p.id}
        onClick={() => onGift(p.id)}>{p.name}<span>{gifts.length ? '留一件旧物' : '为何无物可赠'}</span></button>)}
    {s.sect.name && <button type="button" data-story="leave-sect" aria-pressed={!!plan.sect}
      onClick={() => arrange({ ...plan, sect: !plan.sect })}>{s.sect.name}<span>{plan.sect ? '已托守 · 收回' : '托守山门'}</span></button>}
    {planted && <button type="button" data-story="leave-cave" aria-pressed={!!plan.cave}
      onClick={() => arrange({ ...plan, cave: !plan.cave })}>{planted}<span>{plan.cave ? '已托看 · 收回' : '托看故园'}</span></button>}
    {recipes.length > 0 && <p>可另留一纸抄方，原方仍记在心。火候须再悟。</p>}
    {recipes.map(id => <button type="button" key={id} data-story="leave-recipe" data-key={id}
      aria-pressed={plan.recipe === id} onClick={() => arrange({ ...plan, recipe: plan.recipe === id ? undefined : id })}>
      《{s.alchemy.signatures?.[id]?.name}》<span>{plan.recipe === id ? '已留方 · 收回' : '留下抄方'}</span>
    </button>)}
    {notice && <p role="alert">{notice}</p>}
  </div>;
}

export function RitualGift({ target, back }: { target: string; back: () => void }) {
  const s = useWorldStore();
  const { students, gifts, plan } = readLives(s);
  const [notice, setNotice] = useState('');
  const pupil = students.find(p => p.id === target);
  if (!pupil) return <button type="button" className="ink-action" onClick={back}>故人已不在此处，返回托付</button>;
  return <>
    <StoryGifts state={s} student={pupil} kind="gift" items={gifts} plan onBack={back} onGive={item => {
      const next = { ...plan, gift: { id: target, item } };
      if (s.chronicleAction(live => actLives(live, { type: 'plan', plan: next }))) back();
      else setNotice('未能留下这件物品，请重新看一看。');
    }} />
    {notice && <p role="alert">{notice}</p>}
  </>;
}
