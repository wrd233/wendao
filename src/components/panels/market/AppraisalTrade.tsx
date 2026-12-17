import { useState } from 'react'
import { crafts, patterns, sortCards } from '../../../data/marketDao/poker'
import { priceCraft, priceRaise } from '../../../engine/marketDao/pokerSession'
import { relicBadge } from '../../../engine/marketDao/pokerScore'
import type { Action, Craft, Relic, Session, Spell } from '../../../engine/marketDao/pokerTypes'
import { AntiqueCoffer, AntiqueSeal, AntiqueSpell } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'
import { phrases } from './AppraisalHall'
import { valueOf } from './AppraisalTable'
import { MagicSeats } from './MagicSeats'
import { cardLabel, cardName, SpiritCard } from './SpiritCard'
import { sound } from './inkSound'

interface TradeProps {
  run: Session
  blocked: boolean
  send: (action: Action) => void
  exit: () => void
  again: () => void
  reward?: string
}

const tabs = ['掌眼秘器', '奇术法宝', '灵牌手艺', '涨价签'] as const
const notes: Record<Craft, string> = {
  包浆: '货底 +50', 点翠: '眼力 +8', 鎏金: '×1.5 · 可碎', 玄铁: '留手 ×1.5',
  灵石: '留手得三两', 万象: '任意花色', 血契红印: '再响一次', 青灯紫印: '弃牌得法宝', 熔毁去杂: '今夜不再见',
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
      <p>还余 {run.hammers} 槌 · 船已压稳</p>
      <h1>血契暗匣</h1>
    </section>
    <div className="ad-coffer" aria-hidden><AntiqueCoffer state="sealed" /></div>
    <div className="ad-start">
      <p>{run.relics.length < 5 ? '四成金器，二成真奇珍' : '五席已满，六成得真奇珍'}。<br/>四成染煞，下更添一条暗规，不会夺走这一更。<br/>此境此场，头一次开出真奇珍才赠灵石。</p>
      <div className="ad-row"><button disabled={blocked} onClick={() => send({ type: 'box', open: false })}>见好就收</button>
        <button className="ad-blood" disabled={blocked} onClick={() => send({ type: 'box', open: true })}>再押血契暗匣</button></div>
    </div>
  </div>
}

function Alter({ run, blocked, send }: TradeProps) {
  const [index, setIndex] = useState(0)
  const [choice, choose] = useState<'craft' | 'smelt' | null>(null)
  const card = run.stock[Math.min(run.stock.length - 1, index)]
  function offer(craft: Craft) {
    choose(null)
    send({ type: 'craft', craft, id: card.id })
  }
  return <section className="ad-forge">
    <div className="ad-pick">
      <button aria-label="上一张" onClick={() => setIndex((index - 1 + run.stock.length) % run.stock.length)}>‹</button>
      <button data-anvil={card.id} className="ad-anvil" onClick={() => choose('craft')} aria-label={'挑牌，' + cardLabel(card)}>
        <span className="ad-forge-face"><SpiritCard card={card} /></span>
        <b>{cardName(card)}</b><small>从牌库挑牌 〉</small>
      </button>
      <button aria-label="下一张" onClick={() => setIndex((index + 1) % run.stock.length)}>›</button>
    </div>
    <div className="ad-crafts">
      {crafts.map(c =>
        <button data-craft={c} key={c} disabled={blocked || priceCraft(c) > run.silver ||
          card.finish === c || card.seal === c || (c === '熔毁去杂' && run.stock.length <= 12)}
          onClick={() => c === '熔毁去杂' ? choose('smelt') : offer(c)}>
          <b>{c} · {priceCraft(c)}两</b><small>{notes[c]}</small>
        </button>)}
    </div>
    <p>一层镀色，一枚印。最后打理的两张，下更先到手。</p>
    {choice === 'craft' && <AppraisalSheet title={'从牌库挑牌 · ' + run.stock.length + ' 张'} close={() => choose(null)}>
      <div className="ad-targets" data-full="true" data-local-scroll>
        {sortCards(run.stock, 'suit').map(t => <button key={t.id} data-stock={t.id}
          aria-label={cardLabel(t)} aria-pressed={t.id === card.id}
          onClick={() => { setIndex(run.stock.indexOf(t)); choose(null) }}>
          <SpiritCard card={t} />
        </button>)}
      </div>
    </AppraisalSheet>}
    {choice === 'smelt' && <AppraisalSheet title={'熔去' + cardName(card) + '？'} close={() => choose(null)}>
      <div className="ad-inspect"><p>只动今夜的牌。熔后还余 {run.stock.length - 1} 张，不可找回。</p>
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
    <div className="ad-offers" data-local-scroll>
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
        {run.relics.map((r, replace) => <button key={r.id} data-replace={replace}
          onClick={() => { choose(null); send({ type: 'buy', id: pending.id, replace }) }}>
          {r.name} {relicBadge(run, replace)} · {r.text}</button>)}
      </div>
    </AppraisalSheet>}
    {owned && <AppraisalSheet title="案头秘器 · 回案可换位" close={() => show(false)}>
      <div className="ad-folio">{run.relics.map((r, i) => <div className="ad-index" key={r.id}>
        <div><AntiqueSeal relic={r} /></div>
        <p><b>{r.name} {relicBadge(run, i)}</b>　{r.text}</p>
      </div>)}</div>
    </AppraisalSheet>}
  </section>
}

function Spells(props: TradeProps) {
  const { run, blocked, send } = props
  const [pending, choose] = useState<Spell>()
  function buy(spell: Spell) {
    if (run.spells.length === 2) choose(spell)
    else send({ type: 'buySpell', id: spell.id })
  }
  return <section className="ad-dealer ad-charms">
    <div className="ad-offers" data-local-scroll>
      {!run.spellOffers.length && <p>本更法宝已售尽。</p>}
      {run.spellOffers.map(t => <button key={t.id} data-spell-offer={t.id} onClick={() => buy(t)}
        disabled={blocked || t.price > run.silver}>
        <span><AntiqueSpell spell={t} /></span><b>{t.name} · {t.price} 两</b><small>{t.text}</small>
      </button>)}
    </div>
    <p>点席上法宝，可趁此改造牌库。</p>
    <div className="ad-pocket"><MagicSeats {...props} /></div>
    {pending && <AppraisalSheet title={pending.name + '替下哪一件？'} close={() => choose(undefined)}>
      <div className="ad-folio"><p>两席已满。被换下的法宝留在暗摊，不退银两。</p>
        {run.spells.map((t, replace) => <button key={replace} data-replace={replace}
          onClick={() => { choose(undefined); send({ type: 'buySpell', id: pending.id, replace }) }}>
          {t.name} · {t.text}</button>)}
      </div>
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
    {tab === tabs[0] ? <Tools {...props} /> : tab === tabs[1] ? <Spells {...props} /> : tab === tabs[2] ? <Alter {...props} /> :
      <section className="ad-raises">
        <p>每签让这副牌型的货底添二十五，眼力加二。</p>
        <div data-local-scroll>{patterns.map(p => <button key={p} data-raise={p}
          disabled={blocked || priceRaise(run, p) > run.silver}
          onClick={() => send({ type: 'raise', pattern: p })}>
          <strong>{p} · {priceRaise(run, p)} 两</strong>
          <small>{phrases[p]} · {run.levels[p] ?? 0} 签</small>
        </button>)}</div>
      </section>}
    <footer><span>存五两得一两息，至多五两。</span>
      <button className="ad-gilded" disabled={blocked} onClick={() => send({ type: 'next' })}>下一更</button></footer>
  </div>
}
