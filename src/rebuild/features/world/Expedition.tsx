import { useState } from 'react'
import { ArrowRight, Flag, Footprints, Mail, MapPin, Route, Wind } from 'lucide-react'
import {
  jadeBattle, messengerRoute, planJourney, PROVINCES, WORLD_PLACES, WORLD_ROADS, worldPlace,
  type JourneyPlan, type WorldProvince, type WorldSeason, type WorldSpeed,
} from '../../../game/world'
import type { Intent, TravelState } from './travel'
import { Scene } from './Scene'
import { Sheet } from './Sheet'

export type FolioProps = {
  state: TravelState
  locked: boolean
  send: (action: Intent) => void
}

const seconds = (ms: number) => (ms / 1000).toString() + ' 秒'
const byProvince = (id: string) => PROVINCES.find(p => p.id === worldPlace(id).province)!
const edgeName = { land: '陆路', path: '山径', water: '渡船', gate: '界门' }
const paces = new Map<WorldSpeed, string>([[1, '步行'], [2, '筑基'], [4, '元婴'], [8, '炼虚'], [12, '大乘']])
const captions = { 雍: '西山', 冀: '紫台', 幽: '幽井', 梁: '竹坞', 中: '仙山', 青: '东崖', 荆: '红原', 扬: '远汀', 越: '玉脊' }

function Atlas({ plan, select, season, state }: {
  plan: JourneyPlan
  season: WorldSeason
  select: (to: string) => void
  state: TravelState
}) {
  const chosen = byProvince(plan.to).id
  const actual = state.at && byProvince(state.at).id
  return <section className="wd-stage wd-atlas" aria-label="九州舆图">
    <Scene/>
    <div className="wd-map">
      <svg className="wd-roads" viewBox="0 0 600 480" preserveAspectRatio="none" aria-hidden="true">
        {WORLD_ROADS.map(edge => {
          const a = byProvince(edge.from)
          const b = byProvince(edge.to)
          if (a.id === b.id || (edge.season && edge.season !== season)) return null
          const used = plan.legs.some(s => (s.from === edge.from && s.to === edge.to) ||
            (s.to === edge.from && s.from === edge.to))
          return <line key={a.id + b.id} x1={a.col * 200 + 100} y1={a.row * 160 + 80}
            x2={b.col * 200 + 100} y2={b.row * 160 + 80} data-kind={edge.kind} data-used={used} />
        })}
      </svg>
      {PROVINCES.map(p => <button type="button" key={p.id} data-action={'province-' + p.id}
        aria-label={p.id + '州 · ' + p.hub} aria-pressed={p.id === chosen} data-resident={p.id === actual}
        disabled={!!state.trip} onClick={() => select(p.hub)}>
        <b>{p.id}</b><small>{p.id === actual ? '所在' : captions[p.id]}</small>
      </button>)}
    </div>
    <div className="wd-mapkey"><span>九州 · {WORLD_PLACES.length} 地</span><span>━ 陆路　┄ 渡船　⋯ 山径</span></div>
  </section>
}

function Jade({ state, send, locked }: FolioProps) {
  const general = state.trial?.general ?? false
  const { unitHp, steps } = jadeBattle(general)
  const remaining = steps.at(-1)!.remaining
  return <>
    <div className="wd-hint">脉防 300 · 敌兵 12 · 单兵 {unitHp}　/　试影不发真赏</div>
    <div className="wd-row wd-pair">
      {[false, true].map(value => <button key={Number(value)} data-action={value ? 'general' : 'alone'}
        aria-pressed={general === value} aria-disabled={locked} onClick={() => send(['trial', value])}>
        {value ? '有将 · 挡 300' : '无将 · 正面相遇'}
      </button>)}
    </div>
    <p data-value="remaining" className="wd-outcome">{remaining === 0 ? '守军已空' : '仍有 ' + remaining + ' 兵'}</p>
    <div className="wd-soldiers" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => <i key={i} data-present={i < remaining}/>)}
    </div>
    <div className="wd-matrix" data-value="trial">
      <div><span>来伤</span><span>将挡</span><span>折兵</span><span>余伤</span><span>余兵</span></div>
      {steps.map(s => <div key={s.damage}><b>{s.damage}</b><span>{s.absorbed}</span><span>{s.lost}</span>
        <span>{s.carry}</span><strong>{s.remaining}</strong></div>)}
    </div>
    <p>{general ? '首落先抵敌将，再以余伤折兵。两次交锋后仍有守军，不能立旗。'
      : '首落尚余三十，随下一击一起折算。守军已空，还须军队赶到或本人连续留驻三秒。'}</p>
    <small>仅记最近一次演练，不改地权。不计入《长生录》真胜。</small>
  </>
}

export function Expedition(props: FolioProps) {
  const { state, send, locked } = props
  const { at, trip, nowMs, letter } = state
  const [destination, select] = useState(trip?.to ?? (at === '芦津' ? '北岸' : '芦津'))
  const [speed, setSpeed] = useState<WorldSpeed>(trip?.speed ?? 1)
  const [season, setSeason] = useState<WorldSeason>(trip?.season ?? '春')
  const [sheet, setSheet] = useState<{ type: 'path' | 'battle'; opener: HTMLElement } | null>(null)
  const plan = planJourney(trip ?? { from: at!, to: destination, startMs: nowMs, speed, season })
  const province: WorldProvince = byProvince(plan.to).id
  const points = WORLD_PLACES.filter(p => p.province === province)
  const mail = messengerRoute(plan.from, plan.to, plan.startMs)
  const wait = plan.legs.reduce((n, leg) => n + leg.waitMs, 0)
  const pending = !!letter && nowMs < letter.arrivalMs
  const labels = plan.legs.map(s => s.to)
  return <>
    <Atlas plan={plan} select={select} season={trip?.season ?? season} state={state}/>
    <section className="wd-paper" data-local-scroll="" aria-label="行军手记">
      <div className="wd-eyebrow"><span><MapPin size={16}/>{trip ? at ? '候船' : '在途' : '所在'} · {plan.from}</span>
        <span>行时 {seconds(nowMs)}</span></div>
      <h2 data-value="route">{labels.length ? <>{plan.from}<ArrowRight size={21}/>{plan.to}</>
        : (letter?.to === plan.to ? '已抵 · ' : '所在 · ') + plan.to}</h2>
      <div className="wd-selects">
        <label>{province}州目的地<select data-action="place" value={plan.to} disabled={!!trip}
          onChange={e => select(e.target.value)}>
          {points.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select></label>
        <label>身法<select data-action="pace" disabled={!!trip} value={trip?.speed ?? speed}
          onChange={e => setSpeed(Number(e.target.value) as WorldSpeed)}>
          {[...paces].map(([n, name]) => <option key={n} value={n}>{name} ×{n}</option>)}
        </select></label>
        <label>时节<select data-action="season" disabled={!!trip} value={trip?.season ?? season}
          onChange={e => setSeason(e.target.value as WorldSeason)}>
          {['春', '夏', '秋', '冬'].map(s => <option key={s}>{s}</option>)}
        </select></label>
      </div>
      {!!labels.length && <dl className="wd-timing">
        <div><dt>{speed === 1 ? <Footprints size={16}/> : <Wind size={16}/>}本人</dt>
          <dd data-value="duration">{seconds(plan.durationMs)}</dd></div>
        <div><dt><Mail size={16}/>同行驿讯</dt>
          <dd data-value="mail">{seconds(mail.durationMs)}</dd></div>
      </dl>}
      <p data-value="itinerary">{labels.length ? '经 ' + labels.join(' → ') : '已在此处。可点其他州，或选州内另一处。'}
        {wait > 0 && '，含候船 ' + seconds(wait)}{plan.legs.some(s => s.kind === 'path') && ' · 取当季山径'}</p>
      {!!labels.length && <div className="wd-row">
        <button data-action="path" aria-haspopup="dialog" onClick={e => setSheet({ type: 'path', opener: e.currentTarget })}>
          <Route size={16}/>沿途</button>
        <button className="wd-primary" data-action={trip ? 'arrive' : 'depart'} aria-disabled={locked}
          onClick={() => send(trip ? ['arrive'] : ['depart', plan.to, speed, season])}>
          {trip ? '走完此程 · ' + seconds(trip.arrivalMs - nowMs) : '启程并寄信'}</button>
      </div>}
      {letter && <div className="wd-letter">
        <span data-value="notice">{letter.to}驿 · {pending ? '尚差 ' + seconds(letter.arrivalMs - nowMs) : letter.mark + ' · 已送达'}</span>
        {pending && !trip && <button data-action="wait" className={labels.length ? undefined : 'wd-primary'} aria-disabled={locked} onClick={() => send(['wait'])}>等信到</button>}
      </div>}
      <button className="wd-link" data-action="battle" aria-haspopup="dialog"
        onClick={e => setSheet({ type: 'battle', opener: e.currentTarget })}>
        <Flag size={17}/>玉壶沙盘
        <span>{state.trial ? '上次试影 · 余 ' + state.trial.remaining + ' 兵' : '有将与无将'}</span><ArrowRight size={16}/>
      </button>
    </section>
    {sheet && <Sheet title={sheet.type === 'path' ? '沿途驿路' : '玉壶沙盘 · 宗战试影'}
      opener={sheet.opener} close={() => setSheet(null)}>
      {sheet.type === 'battle' ? <Jade {...props}/> : <>
        <small>逐边计时 · 每段按毫秒向上取整</small>
        {!plan.legs.length && <p>你已经到了此地。</p>}
        {plan.legs.map(s => <div className="wd-stop" key={s.from}>
          <strong>{s.from} → {s.to}</strong><span>{edgeName[s.kind]} · {seconds(s.edgeMs)}</span>
          {!!s.waitMs && <small>先候下一班船 {seconds(s.waitMs)}，御器不载船货。</small>}
        </div>)}
        <p>人行 {seconds(plan.durationMs)}，驿传 {seconds(mail.durationMs)}。消息由出发处送往目的地，收信人只在信到后获知。</p>
      </>}
    </Sheet>}
  </>
}
