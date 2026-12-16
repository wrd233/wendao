import { SwordChoice } from './useSwordPress';
import { useLayoutEffect, useRef, useState } from 'react';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { CAMP_CHOICES } from '../../data/swordDeck/routes';
import { campScene, examinerScene } from '../../data/swordDeck/stories';
import { campTomb, diagnose, rewardHeal, tombChoices, type Card, type TombRun } from '../../engine/swordDeck';
import { InkAvgTheatre } from '../chronicle/InkAvgTheatre';
import type { JourneyStep } from './journey';

export const numeral = (n: number) => ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
  '十一', '十二', '十三', '十四', '十五'][n] ?? String(n);
const names = { battle: '剑影', elite: '强敌', boss: '守关', camp: '营火', relic: '古器' };
export function Slips({ cards }: { cards: Card[] }) {
  return <div className="sd-slip-list">{cards.map(c =>
    <span key={c.uid} data-tier={CARDS[c.id].tier}>
      {c.seedEmber && c.id === 'ember' ? '引雷 · ' : CARDS[c.id].signature ? '铭 · ' : CARDS[c.id].kind === 'power' && '心 · '}{CARDS[c.id].name}{c.upgraded ? ' · 精' : ''}{c.id === 'ember' && c.warmth > 0 ? ' · ' + c.warmth : ''}</span>)}</div>;
}

export function TombMap({ run, act }: { run: TombRun; act: (step: JourneyStep) => void }) {
  const here = useRef<HTMLDivElement>(null);
  const options = tombChoices(run);
  useLayoutEffect(() => {
    here.current?.scrollIntoView({ block: 'center' });
  }, [run.floor]);
  const actNo = Math.floor(run.floor / 5);
  return <div className="sd-map">
    <div className="sd-map-tale" data-local-scroll>
      <span className="sd-kicker">{run.depth === 6 ? '沉潭试炼' : '第' + numeral(actNo + 1) + '幕 · ' + ['寻溪', '渡江', '归岸'][actNo]}</span>
      <h2>第{numeral(run.floor + 1)}关 · {options[0]?.name.split('·')[0]}</h2>
      <p>气血 {run.hp} / {run.maxHp}　剑匣 {run.deck.length} 简</p>
      <p>{(run.path.at(-1) ?? -1) < 0 ? '任选一径入潭。' : '循金线择路。'}遇火先歇，再战守剑人。</p>
      <details>
        <summary>看剑匣与古器</summary>
        <Slips cards={run.deck} />
        {run.options.powers?.map(id => <p key={id}>心印 · {CARDS[id].name}，{CARDS[id].description}</p>)}
        {run.relics.map(id => <p key={id}>{RELICS[id].tier} · {RELICS[id].name}，{RELICS[id].description}</p>)}
      </details>
    </div>
    <div className="sd-roll" data-local-scroll tabIndex={0} aria-label="古剑冢山路">
      {run.route.map((row, floor) => {
        const marked = floor === run.floor;
        const past = floor < run.floor;
        return <div key={floor} ref={marked ? here : undefined} className="sd-way" data-now={marked} data-past={past}>
          {run.depth === 15 && floor % 5 === 0 && <p className="sd-act">第{numeral(1 + floor / 5)}幕　·　{['寻溪','渡江','归岸'][floor / 5]}</p>}
          {floor > 0 && <svg viewBox="0 0 300 28" preserveAspectRatio="none" aria-hidden="true">
            {[0,1,2].flatMap(from => row.filter(n => Math.abs(n.lane - from) <= 1).map(n =>
              <path key={from + '-' + n.lane} data-active={run.path[floor - 1] === from &&
                (marked ? options.some(o => o.lane === n.lane) : run.path[floor] === n.lane)}
                d={`M${50 + 100 * from} 0 Q${50 + 100 * from} 14 ${50 + 100 * n.lane} 28`} />))}
          </svg>}
          <div className="sd-forks">{row.map(n => {
            const open = marked && options.some(o => o.lane === n.lane);
            const picked = run.path[floor] === n.lane;
            return <SwordChoice type="button" key={n.lane} disabled={!open} data-kind={n.kind}
              data-sword-node={open ? n.lane : undefined} data-taken={picked}
              aria-label={`第${numeral(floor + 1)}关 ${n.name} ${names[n.kind]} ${numeral(n.rank)}阶`}
              onClick={() => act({ type: 'lane', index: n.lane })}>
              <small>{picked ? '已过' : names[n.kind]} · {numeral(n.rank)}阶</small>
              <b>{n.name.split('·')[1]}</b>
            </SwordChoice>;
          })}</div>
        </div>;
      })}
    </div>
  </div>;
}

export function Draft({ run, act }: { run: TombRun; act: (step: JourneyStep) => void }) {
  // Only the final decision advances the journey. A player can compare
  // what each two-edged relic gives up before taking either a slip or a rest.
  const [relicIndex, setRelic] = useState<number | undefined>(run.relicChoices.length ? undefined : -1);
  if (relicIndex === undefined) return <section className="sd-leaf sd-loot">
    <span className="sd-kicker">守关人 · 镇冢奇器</span>
    <h2>有所取，必有所舍</h2>
    <p>只携一件过此关。看过剑简，仍可回头重选。</p>
    <div className="sd-picks">
      {run.relicChoices.map((id, i) => <SwordChoice type="button" key={id} onClick={() => setRelic(i)}
        data-tier="秘" data-sword-relic-choice={i}>
        <b>{RELICS[id].name}</b><small>镇冢 · 双刃</small>
        <span>{RELICS[id].description}</span>
      </SwordChoice>)}
    </div>
    <SwordChoice type="button" className="sd-quiet" data-sword-relic-choice="-1" onClick={() => setRelic(-1)}>只取剑简</SwordChoice>
  </section>;
  const take = rewardHeal(run, 0, relicIndex);
  const rest = rewardHeal(run, -1, relicIndex);
  const acquired = run.relics.filter(id => !run.battle?.relics.includes(id));
  const submit = (index: number) => act({ type: 'reward', index, relicIndex });
  return <section className="sd-leaf sd-loot">
    <span className="sd-kicker">第{numeral(run.floor)}关已过 · 气血 {run.hp}</span>
    <h2>留一式在匣中</h2>
    {run.battle && <p>{diagnose(run.battle)[0]}</p>}
    {acquired.map(id => <p className="sd-earned" data-sword-earned={id} key={id}>
      <strong>得古器 · {RELICS[id].name}</strong>　{RELICS[id].description}
    </p>)}
    {run.relicChoices.length > 0 && <SwordChoice className="sd-rethink" data-sword="rethink" onClick={() => setRelic(undefined)}>
      {relicIndex < 0 ? '未取奇器' : '携' + RELICS[run.relicChoices[relicIndex]].name} · 重选</SwordChoice>}
    {(take > 0 || rest > 0) && <p className="sd-recover">取一简，回 {take} 气血。空手歇息，回 {rest} 气血。</p>}
    <div className="sd-picks">
      {run.rewards.map((id, index) => {
        const c = CARDS[id];
        const allied = c.path && run.deck.filter(other => CARDS[other.id].path === c.path).length;
        return <SwordChoice key={index} data-sword-reward={index} data-card-id={id} data-kind={c.kind}
          data-tier={c.tier} onClick={() => submit(index)}>
          <b><i>{c.tier}</i>{c.name}</b>
          <small>{[c.cost + '气', c.poise && '削定' + c.poise, c.damage && '伤' + c.damage,
            c.block && '护' + c.block].filter(Boolean).join('　')}</small>
          <span>{c.kind === 'power' && <em>心法 · </em>}{c.description}</span>
          {c.path && <span className="sd-path">{c.path}{allied ? ' · 匣中同脉 ' + allied + ' 简' : ' · 初得此脉'}</span>}
        </SwordChoice>;
      })}
    </div>
    <SwordChoice className="sd-quiet" data-sword-reward="-1" onClick={() => submit(-1)}>{rest ? '不取，回 ' + rest + ' 气血' : '不取，轻装前行'}</SwordChoice>
  </section>;
}

type CampProps = { run: TombRun; act: (step: JourneyStep) => boolean; exit: () => void };
export function Camp({ run, act, exit }: CampProps) {
  const [pick, setPick] = useState<number>();
  const [uid, setUid] = useState<number>();
  const id = run.campId ?? 0;
  const choices = CAMP_CHOICES[id];
  const event = pick === undefined ? null : choices[pick];
  const valid = (i: number) => run.deck.filter(c => campTomb(run, choices[i].kind, c.uid) !== run);
  const targets = (i: number) => ['upgrade', 'remove', 'warm'].includes(choices[i].kind);
  function choose(i: number) {
    setPick(i);
    if (targets(i)) setUid(valid(i)[0]?.uid);
  }
  if (event && pick !== undefined) {
    const projected = campTomb(run, event.kind, uid);
    const next = run.deck.find(c => c.uid === uid);
    return <section className="sd-leaf">
      <span className="sd-kicker">营火 · {event.name}</span>
      <h2>{event.description}</h2>
      {targets(pick) && <div className="sd-slip-list sd-select" data-local-scroll role="group" aria-label="选择剑招">
        {valid(pick).map(c => <SwordChoice key={c.uid} data-sword-slip={c.uid} aria-pressed={uid === c.uid}
          data-tier={CARDS[c.id].tier} onClick={() => setUid(c.uid)}>
            {c.seedEmber && c.id === 'ember' && '引雷 · '}{CARDS[c.id].name}{c.upgraded && ' · 精'}
            {c.id === 'ember' && ' · ' + c.warmth}
          </SwordChoice>)}
      </div>}
      {next && <p>{CARDS[next.id].name} · {CARDS[next.id].description}</p>}
      {event.kind === 'learn' && event.gift && <p className="sd-earned">{CARDS[event.gift].name} · {CARDS[event.gift].description}</p>}
      {event.kind === 'warm' && projected.seedTempered > run.seedTempered && <p className="sd-earned">引雷之烬将尽，得百炼破劫斩。</p>}
      {event.kind === 'heal' && <p>歇过一刻，气血 {run.hp} → {projected.hp}</p>}
      {event.kind === 'relic' && projected.relics.filter(r => !run.relics.includes(r)).map(r =>
        <p key={r}>{RELICS[r].name} · {RELICS[r].description}</p>)}
      <p className="sd-verse">{event.after}</p>
      <div className="sd-actions">
        <SwordChoice className="sd-quiet" onClick={() => { setPick(undefined); setUid(undefined); }}>再想一想</SwordChoice>
        <SwordChoice className="sd-call" data-sword="continue" disabled={projected === run}
          onClick={() => act({ type: 'camp', index: pick, uid })}>应下 · 赴战</SwordChoice>
      </div>
    </section>;
  }
  return <InkAvgTheatre {...campScene(id)} onClose={exit} closeLabel="暂离"
    choices={choices.map((c, i) => {
      const allowed = targets(i) ? valid(i).length > 0 : campTomb(run, c.kind) !== run;
      return <SwordChoice key={c.kind} disabled={!allowed} data-sword-choice={i} onClick={() => choose(i)}>
        <b>{c.name}</b><span>{c.description}</span>{!allowed && <small>{c.kind === 'warm' ? '匣中未有余烬' : '此刻不宜'}</small>}
      </SwordChoice>;
    })} />;
}

export function Hanshan({ rank, comment, proceed, exit }: {
  rank: number; comment?: string; proceed: () => void; exit: () => void;
}) {
  const won = !!comment;
  return <InkAvgTheatre {...examinerScene(rank, won ? 'after' : 'before', comment)} closeLabel={won ? '看剑评' : '暂离'}
    onClose={won ? proceed : exit} choices={<SwordChoice data-sword={won ? 'review' : 'accept'} onClick={proceed}>
      <b>{won ? '听罢剑评' : '拱手 · 递剑'}</b>
      <span>{won ? '回看这一场的得失。' : '自此一招一式，由你亲自来。'}</span>
    </SwordChoice>} />;
}
