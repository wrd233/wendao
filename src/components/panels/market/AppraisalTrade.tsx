import { useState } from 'react'
import { patterns } from '../../../data/marketDao/catalog'
import { priceCraft, priceRaise } from '../../../engine/marketDao/session'
import type { Action, Craft, Era, Relic, Session } from '../../../engine/marketDao/types'
import { AntiqueCoffer, AntiqueObject, AntiqueSeal } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'
import { phrases } from './AppraisalHall'
import { goodLabel, valueOf } from './AppraisalTable'
import { sound } from './inkSound'

interface TradeProps {
  run: Session
  blocked: boolean
  send: (action: Action) => void
  exit: () => void
  again: () => void
  reward?: string
}

const crafts: Craft[] = ['点翠贴金', '包浆做旧', '识伪化真', '熔毁去杂']
const eras: Era[] = ['前朝', '上古', '宗门', '蛮荒']
const tabs = ['掌眼秘器', '古玩手艺', '涨价签'] as const
const notes: Record<Craft, string> = {
  点翠贴金: '眼力乘一点五',
  包浆做旧: '改来历，添三十货底',
  识伪化真: '洗去赝印，复原本价',
  熔毁去杂: '取出此件，今夜不再见',
}

function TradeBand({ run, again, blocked, exit }: TradeProps) {
  return <header className="ad-edge ad-landing-edge">
    <strong>{['一', '二', '三', '四'][run.watch - 1]}更已过 · {valueOf(run.score)}</strong>
    <div className="ad-taps">
      <span>{run.silver} 两</span><button onClick={again} disabled={blocked}>重温演练</button>
      <button onClick={exit} disabled={blocked}>离开</button>
    </div>
  </header>
}

export function BloodChest(props: TradeProps) {
  const { run, send, blocked } = props
  return <div className="ad-landing ad-sin">
    <TradeBand {...props} />
    <section className="ad-inscription">
      <p>还余{run.hammers === 2 ? '两' : '一'}槌 · 船已压稳</p>
      <h1>血契暗匣</h1>
    </section>
    <div className="ad-coffer" aria-hidden>
      <AntiqueCoffer state="sealed" />
    </div>
    <div className="ad-start">
      <p>{run.relics.length < 5 ? '四成金器，二成真奇珍' : '五席已满，六成得真奇珍'}。<br/>四成染煞，下更添一条暗规，不会夺走这一更。<br/>此境此场，头一次开出真奇珍才赠灵石。</p>
      <div className="ad-row"><button disabled={blocked} onClick={() => send({ type: 'box', open: false })}>见好就收</button>
        <button className="ad-blood" disabled={blocked} onClick={() => send({ type: 'box', open: true })}>再押血契暗匣</button></div>
    </div>
  </div>
}

function Alter({ run, blocked, send }: TradeProps) {
  const [index, setIndex] = useState(0)
  const [choice, choose] = useState<'craft' | 'era' | 'smelt' | null>(null)
  const g = run.stock[Math.min(run.stock.length - 1, index)]
  const fake = g.finish === '裂纹赝品'
  function offer(craft: Craft, era?: Era) {
    choose(null)
    send({ type: 'craft', craft, id: g.id, era })
  }
  function alter(c: Craft) {
    if (c === '包浆做旧') choose('era')
    else if (c === '熔毁去杂') choose('smelt')
    else offer(c)
  }
  return <section className="ad-forge">
    <div className="ad-pick">
      <button aria-label="上一件" onClick={() => setIndex((index - 1 + run.stock.length) % run.stock.length)}>‹</button>
      <button className="ad-anvil" onClick={() => choose('craft')} aria-label={'挑货，' + goodLabel(g)}>
        <span><AntiqueObject good={g} /></span>
        <b>{g.name} · {g.era}{g.kind}</b><small>{g.finish}　换一件 〉</small>
      </button>
      <button aria-label="下一件" onClick={() => setIndex((index + 1) % run.stock.length)}>›</button>
    </div>
    <div className="ad-crafts">
      {crafts.map(c =>
        <button data-craft={c} key={c} disabled={blocked || priceCraft(c) > run.silver ||
          (c === '点翠贴金' && (fake || g.finish === c)) || (c === '包浆做旧' && fake) ||
          (c === '识伪化真' && !fake) || (c === '熔毁去杂' && run.stock.length <= 12)}
          onClick={() => alter(c)}>
          <b>{c} · {priceCraft(c)} 两</b>
          <small>{notes[c]}</small>
        </button>)}
    </div>
    <p>{fake ? '先识伪，再贴金或做旧。' : '新手艺盖过旧品相。'}最后改过的两件，下更先到手。</p>
    {choice === 'craft' && <AppraisalSheet title="挑件货做手艺" close={() => choose(null)}>
      <div className="ad-inventory">{run.stock.map((t, i) => <button key={t.id} aria-label={goodLabel(t)}
        onClick={() => { setIndex(i); choose(null) }}>
        <span><AntiqueObject good={t} compact /></span><b>{t.name}</b><small>{t.era} · {t.finish}</small>
      </button>)}</div>
    </AppraisalSheet>}
    {choice === 'era' && <AppraisalSheet title={g.name + ' · 添一道古意'} close={() => choose(null)}>
      <div className="ad-row">{eras.map(era => <button key={era} disabled={g.finish === '包浆古韵' && g.era === era}
        onClick={() => offer('包浆做旧', era)}>{era}</button>)}</div>
    </AppraisalSheet>}
    {choice === 'smelt' && <AppraisalSheet title={'熔去' + g.name + '？'} close={() => choose(null)}>
      <div className="ad-inspect"><p>只动今夜的货。熔后还余 {run.stock.length - 1} 件，不可找回。</p>
        <button onClick={() => offer('熔毁去杂')}>确认熔去</button></div>
    </AppraisalSheet>}
  </section>
}

function Tools({ run, blocked, send }: TradeProps) {
  const [pending, choose] = useState<Relic | null>(null)
  const [owned, show] = useState(false)
  function buy(r: Relic) {
    if (run.relics.length === 5) choose(r)
    else send({ type: 'buy', id: r.id })
  }
  return <section className="ad-dealer">
    <div className="ad-offers">
      {!run.offers.length && <p>今夜的好器都随你去了。</p>}
      {run.offers.map(t => <button key={t.id} data-offer={t.id} onClick={() => buy(t)}
        data-rarity={t.rarity} disabled={blocked || t.price > run.silver}>
        <span><AntiqueSeal relic={t} /></span>
        <b>{t.name} · {t.price} 两</b><small>{t.text}</small>
      </button>)}
    </div>
    <button className="ad-owned" onClick={() => show(true)}>案头 {run.relics.length}／5 席 · 查看秘器</button>
    {pending && <AppraisalSheet title={pending.name + '换下哪一件？'} close={() => choose(null)}>
      <div className="ad-folio"><p>五席已满。换下的秘器便留在暗摊，不退银两。</p>
        {run.relics.map((r, replace) => <button key={r.id}
          onClick={() => { choose(null); send({ type: 'buy', id: pending.id, replace }) }}>{r.name} · {r.text}</button>)}
      </div>
    </AppraisalSheet>}
    {owned && <AppraisalSheet title="案头秘器 · 回案可换位" close={() => show(false)}>
      <div className="ad-folio">{run.relics.map(r => <p key={r.id}><b>{r.name}</b>　{r.text}</p>)}</div>
    </AppraisalSheet>}
  </section>
}

export function NightShop(props: TradeProps) {
  const { run, reward, send, blocked } = props
  const [tab, setTab] = useState<typeof tabs[number]>(tabs[0])
  const coffer = run.note?.startsWith('凶匣') ? 'lost' : run.note?.includes('匣') ? 'won' : null
  return <div className="ad-trade">
    <TradeBand {...props} />
    <div className="ad-shopword">
      <h2>{coffer && <span className="ad-seal-mark" aria-hidden><AntiqueCoffer state={coffer} /></span>}
        {coffer === 'lost' ? '煞印缠身' : coffer === 'won' ? '宝气冲霄' : '鬼市暗摊'}</h2>
      <p>{run.note}{reward && run.treasures > 0 ? '　' + reward : ''}</p>
    </div>
    <nav>{tabs.map(t => <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); sound('switch', 0) }}>{t}</button>)}</nav>
    {tab === tabs[0] ? <Tools {...props} /> : tab === tabs[1] ? <Alter {...props} /> :
      <section className="ad-raises">
        <p>买一签，今夜每回摆出这一套，货底添三十，眼力再加一。</p>
        <div>{patterns.map(p => <button key={p} disabled={blocked || priceRaise(run, p) > run.silver}
          onClick={() => send({ type: 'raise', pattern: p })}>
          <strong>{p} · {priceRaise(run, p)} 两</strong>
          <small>{phrases[p]} · {run.levels[p] ?? 0} 签</small>
        </button>)}</div>
      </section>}
    <footer><span>存五两得一两息，至多五两。</span>
      <button className="ad-gilded" disabled={blocked} onClick={() => send({ type: 'next' })}>下一更</button></footer>
  </div>
}
