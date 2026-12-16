import { useLayoutEffect, useRef, useState } from 'react';
import { CARDS } from '../../data/swordDeck/cards';
import { RELICS } from '../../data/swordDeck/relics';
import { CAMP_CHOICES } from '../../data/swordDeck/routes';
import { campScene, examinerScene } from '../../data/swordDeck/stories';
import { campTomb, diagnose, rewardTomb, tombChoices, type Card, type TombRun } from '../../engine/swordDeck';
import { InkAvgTheatre } from '../chronicle/InkAvgTheatre';
import type { JourneyStep } from './journey';

export const numeral = (n: number) => ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十',
  '十一', '十二', '十三', '十四', '十五'][n] ?? String(n);
const names = { battle: '剑影', elite: '强敌', boss: '守关', camp: '营火', relic: '古器' };
export function Slips({ cards }: { cards: Card[] }) {
  return <div className="sd-slip-list">{cards.map(c =>
    <span key={c.uid}>{CARDS[c.id].name}{c.upgraded ? ' · 精' : ''}{c.id === 'ember' && c.warmth > 0 ? ' · ' + c.warmth : ''}</span>)}</div>;
}

export function TombMap({ run, act }: { run: TombRun; act: (step: JourneyStep) => void }) {
  const here = useRef<HTMLDivElement>(null);
  const options = tombChoices(run);
  useLayoutEffect(() => {
    here.current?.scrollIntoView({ block: 'center' });
  }, [run.floor]);
  const actNo = Math.floor(run.floor / 5);
  return <div className="sd-map">
    <div className="sd-map-tale">
      <span className="sd-kicker">{run.depth === 6 ? '沉潭试炼' : '第' + numeral(actNo + 1) + '幕 · ' + ['寻溪', '渡江', '归岸'][actNo]}</span>
      <h2>第{numeral(run.floor + 1)}关 · {options[0]?.name.split('·')[0]}</h2>
      <p>气血 {run.hp} / {run.maxHp}　剑匣 {run.deck.length} 简</p>
      <p>{(run.path.at(-1) ?? -1) < 0 ? '任选一径入潭。' : '循金线择路。'}遇火先歇，再战守剑人。</p>
      <details>
        <summary>看剑匣与古器</summary>
        <Slips cards={run.deck} />
        {run.relics.map(id => <p key={id}>{RELICS[id].name} · {RELICS[id].description}</p>)}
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
            return <button type="button" key={n.lane} disabled={!open} data-kind={n.kind}
              data-sword-node={open ? n.lane : undefined} data-taken={picked}
              aria-label={`第${numeral(floor + 1)}关 ${n.name} ${names[n.kind]} ${numeral(n.rank)}阶`}
              onClick={() => act({ type: 'lane', index: n.lane })}>
              <small>{picked ? '已过' : names[n.kind]} · {numeral(n.rank)}阶</small>
              <b>{n.name.split('·')[1]}</b>
            </button>;
          })}</div>
        </div>;
      })}
    </div>
  </div>;
}

export function Draft({ run, act }: { run: TombRun; act: (step: JourneyStep) => void }) {
  const node = run.route[run.floor - 1][run.path[run.floor - 1]];
  const loot = node.kind === 'boss' || node.kind === 'elite' || node.kind === 'relic' ? run.log.at(-1) : '';
  const take = rewardTomb(run, 0).hp - run.hp;
  const rest = rewardTomb(run, -1).hp - run.hp;
  return <section className="sd-leaf sd-loot">
    <span className="sd-kicker">第{numeral(run.floor)}关已过 · 气血 {run.hp}</span>
    <h2>留一式在匣中</h2>
    {run.battle && <p>{loot}{diagnose(run.battle)[0]}</p>}
    {take > 0 && <p className="sd-recover">取一简，回 {take} 气血。空手歇息，回 {rest} 气血。</p>}
    <div className="sd-picks">
      {run.rewards.map((id, index) => {
        const c = CARDS[id];
        return <button key={index} data-sword-reward={index} onClick={() => act({ type: 'reward', index })}>
          <b>{c.name}</b><small>{[c.cost + ' 气', c.poise && '削定 ' + c.poise, c.damage && '伤 ' + c.damage,
            c.block && '护 ' + c.block].filter(Boolean).join('　')}</small>
          <span>{c.description}</span>
        </button>;
      })}
    </div>
    <button className="sd-quiet" data-sword-reward="-1" onClick={() => act({ type: 'reward', index: -1 })}>{rest ? '不取，歇一刻' : '剑匣已足，不取'}</button>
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
        {valid(pick).map(c => <button key={c.uid} data-sword-slip={c.uid} aria-pressed={uid === c.uid}
          onClick={() => setUid(c.uid)}>{CARDS[c.id].name}{c.upgraded && ' · 精'}</button>)}
      </div>}
      {next && <p>{CARDS[next.id].name} · {CARDS[next.id].description}</p>}
      {event.kind === 'heal' && <p>歇过一刻，气血 {run.hp} → {projected.hp}</p>}
      {event.kind === 'relic' && projected.relics.filter(r => !run.relics.includes(r)).map(r =>
        <p key={r}>{RELICS[r].name} · {RELICS[r].description}</p>)}
      <p className="sd-verse">{event.after}</p>
      <div className="sd-actions">
        <button className="sd-quiet" onClick={() => { setPick(undefined); setUid(undefined); }}>再想一想</button>
        <button className="sd-call" data-sword="continue" disabled={projected === run}
          onClick={() => act({ type: 'camp', index: pick, uid })}>应下 · 赴战</button>
      </div>
    </section>;
  }
  return <InkAvgTheatre {...campScene(id)} onClose={exit} closeLabel="暂离"
    choices={choices.map((c, i) => {
      const allowed = targets(i) ? valid(i).length > 0 : campTomb(run, c.kind) !== run;
      return <button key={c.kind} disabled={!allowed} data-sword-choice={i} onClick={() => choose(i)}>
        <b>{c.name}</b><span>{c.description}</span>{!allowed && <small>{c.kind === 'warm' ? '匣中未有余烬' : '此刻不宜'}</small>}
      </button>;
    })} />;
}

export function Hanshan({ rank, comment, proceed, exit }: {
  rank: number; comment?: string; proceed: () => void; exit: () => void;
}) {
  const won = !!comment;
  return <InkAvgTheatre {...examinerScene(rank, won ? 'after' : 'before', comment)} closeLabel={won ? '看剑评' : '暂离'}
    onClose={won ? proceed : exit} choices={<button data-sword={won ? 'review' : 'accept'} onClick={proceed}>
      <b>{won ? '听罢剑评' : '拱手 · 递剑'}</b>
      <span>{won ? '回看这一场的得失。' : '自此一招一式，由你亲自来。'}</span>
    </button>} />;
}
