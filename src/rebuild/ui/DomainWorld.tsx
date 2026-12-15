import { useState } from 'react'
import {
  messengerRoute, planJourney, PROVINCES, WORLD_PLACES, worldPlace, worldSpeed, type ChronicleDate,
} from '../../game/world'
import { edition } from '../app/voyage'
import { Action, Acts, Heading, Line } from './controls'
import type { SceneProps } from './sceneTypes'

const duration = (ms: number) => ms / 1000 + ' 秒'
const date = ({ year, month, day, millisOfDay }: ChronicleDate) =>
  '景和' + year + '年' + month + '月' + day + '日 · ' + Math.floor((millisOfDay ?? 0) / 1000) + '息'
const names = { 雍: '西山', 冀: '紫台', 幽: '幽井', 梁: '竹坞', 中: '芦津', 青: '东崖', 荆: '红原', 扬: '远汀', 越: '玉脊' }

function Chronicle({ game, go }: SceneProps) {
  const { entries, missingLives, trials, columns } = edition(game)
  type Column = keyof typeof columns
  const [page, select] = useState<Column>('此身生平')
  const rows = entries.filter(row => columns[page].includes(row.id)).reverse()
  return <>
    <Heading mark={'万物有来历 · 亲历 ' + entries.length + ' 笔'} title="长生录" />
    <p className="lj-quiet">先记何时发生，再记何时获知。试影另置，不冒充战功。</p>
    <Acts>{(Object.keys(columns) as Column[]).map(c =>
      <Action key={c} name={'chronicle-' + c} onClick={() => select(c)} aria-pressed={page === c}>{c}</Action>)}</Acts>
    {missingLives.length > 0 && <p className="lj-quiet">早年缺页 {missingLives.length} 世，旧卷未载的事不补写。</p>}
    {rows.length === 0 && <p className="lj-lead">这一页等你亲笔写下。</p>}
    <ol className="lj-journal">{rows.map(row => <li key={row.id}>
      <b>第 {row.life} 世 · {row.title}</b>
      <p>{row.text}</p>
      <small>发生 · {date(row.occurred)}</small>
      <small>获知 · {date(row.learned)} · {row.source}</small>
    </li>)}</ol>
    <Line label="试影另册" value={trials.length + ' 笔 · 不作实胜'} />
    <Acts><Action name="walk-atlas" onClick={() => go('world')}>翻看舆图</Action></Acts>
  </>
}

function Atlas({ game, canWrite, run, go }: SceneProps) {
  const { voyage } = game
  const { body, exercise, letters } = voyage
  const { trip, at, nowMs } = body
  const [choice, choose] = useState(trip?.to ?? (at === '芦津' ? '仙山' : '芦津'))
  const destination = trip?.to ?? choice
  const province = worldPlace(destination).province
  const pace = worldSpeed(game.personal.self.growth.r)
  const plan = trip ?? planJourney({ from: at!, to: destination, startMs: nowMs, speed: pace })
  const letter = letters.at(-1)
  const journey = trip ? trip.arrivalMs - nowMs : plan.durationMs
  const oldMail = letter && Math.max(0, letter.arrivalMs - nowMs)
  const stamps = edition(game).received.length
  return <>
    <Heading mark={'九州 · 身法 ' + pace + ' 倍 · ' + (trip ? '身在途中' : '身在' + at)} title="九州舆图" />
    <div aria-label="九州方位" style={{ display: 'grid', gap: 5, gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
      {PROVINCES.map(p => <Action key={p.id} name={'province-' + p.id} aria-pressed={province === p.id}
        disabled={!!trip} onClick={() => choose(p.hub)}>{p.id} · {names[p.id]}</Action>)}
    </div>
    {!trip && <Acts>{WORLD_PLACES.filter(place => place.province === province).map(place =>
      <Action key={place.id} name={'visit-' + place.id} aria-pressed={destination === place.id}
        onClick={() => choose(place.id)}>{place.name}</Action>)}</Acts>}
    <p className="lj-lead">{plan.from}{plan.legs.map(step => ' → ' + step.to).join('')}</p>
    <Line label={trip ? '路余' : '行路'} value={duration(journey)} />
    <Line label="驿路" value={duration(messengerRoute(plan.from, plan.to, plan.startMs).durationMs)} />
    <Acts>{trip ? <Action primary name="atlas-arrive" disabled={!canWrite} onClick={() => void run({ kind: 'advance', ms: journey })}>
      受控推进至抵达</Action> : <Action primary name="atlas-depart" disabled={!canWrite || !journey}
        onClick={() => void run({ kind: 'voyage', to: destination })}>启程并寄信</Action>}
      <Action name="atlas-chronicle" onClick={() => go('chronicle')}>长生录</Action></Acts>
    <p className="lj-quiet">已收 {stamps} 封。{letter ? letter.from + ' → ' + letter.to +
      (oldMail ? ' · 信还需 ' + duration(oldMail) : ' · 驿讯已达') : '启程后，本人与驿讯各走一程。'}</p>
    {!!oldMail && <Acts><Action name="atlas-letter" disabled={!canWrite}
      onClick={() => void run({ kind: 'advance', ms: oldMail })}>受控推进至信达</Action></Acts>}
    <h2>玉壶宗 · 演阵</h2>
    <p className="lj-quiet">来伤四百八十、四百二十。试有将挡伤与无将之别，不占地，不发赏。</p>
    <Acts>{[false, true].map(general => <Action key={String(general)} name={general ? 'atlas-general' : 'atlas-alone'}
      disabled={!canWrite} onClick={() => void run({ kind: 'exercise', general })}>{general ? '有将' : '无将'}</Action>)}</Acts>
    {exercise && exercise.steps.map(row => <Line key={row.damage} label={row.damage + ' 伤 · 挡 ' + row.absorbed}
      value={'余兵 ' + row.remaining + ' · 余伤 ' + row.carry} />)}
  </>
}

export function DomainWorld({ page, ...props }: SceneProps & { page: 'world' | 'chronicle' }) {
  return page === 'world' ? <Atlas {...props} /> : <Chronicle {...props} />
}
