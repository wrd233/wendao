import { useState } from 'react'
import { crafts, patterns, sortCards } from '../../../data/marketDao/poker'
import { isV3, seatLimit, spellLimit, type Artifact, type V3Action } from '../../../engine/marketDao/pokerV3Types'
import { marketName } from '../../../engine/marketDao/pokerV3Route'
import { craftCost, interestCap, raiseCost, refreshCost, sale, tagsOf, voucherCost } from '../../../engine/marketDao/pokerV3Shop'
import { relicBadge } from '../../../engine/marketDao/pokerScore'
import type { Craft, Session, Spell } from '../../../engine/marketDao/pokerTypes'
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
  send: (action: V3Action) => void
  exit: () => void
  again: () => void
  reward?: string
}

const tabs = ['掌眼秘器', '奇术法宝', '灵牌手艺', '升级牌型'] as const
const notes: Record<Craft, string> = {
  包浆: '底分 +50', 点翠: '倍率 +8', 鎏金: '×1.5 · 可碎', 玄铁: '留手 ×1.5',
  灵石: '留手得三两', 万象: '任意花色', 血契红印: '再响一次', 青灯紫印: '弃牌得法宝', 熔毁去杂: '永久移除',
}

function TradeBand({ run, again, blocked, exit }: TradeProps) {
  return <header className="ad-edge ad-landing-edge">
    <strong>{isV3(run) ? marketName(run) : run.watch + '更已过'} · {valueOf(run.score)}</strong>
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
      <p>还剩 {run.hammers} 次出牌机会 · 已过关</p>
      <h1>血契暗匣</h1>
    </section>
    <div className="ad-coffer" aria-hidden><AntiqueCoffer state="sealed" /></div>
    <div className="ad-start">
      {isV3(run) ? <p>40% 下市多1条暗规。{run.challenge === 7 ? '60% 得8两。' : '40% 得3阶秘器，20% 得8两。'}<br/>满位的秘器可在商铺领取。</p> : <p>{run.relics.length < 5 ? '四成金器，二成真奇珍' : '五席已满，六成得真奇珍'}。<br/>四成染煞，下更添一条暗规，不会夺走这一更。<br/>此境此场，头一次开出真奇珍才赠灵石。</p>}
      <div className="ad-row"><button disabled={blocked} onClick={() => send({ type: 'box', open: false })}>见好就收</button>
        <button className="ad-blood" disabled={blocked} onClick={() => send({ type: 'box', open: true })}>打开暗匣</button></div>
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
        <button data-craft={c} key={c} disabled={blocked || craftCost(run, c) > run.silver ||
          card.finish === c || card.seal === c || (c === '熔毁去杂' && run.stock.length <= 12)}
          onClick={() => c === '熔毁去杂' ? choose('smelt') : offer(c)}>
          <b>{c} · {craftCost(run, c)}两</b><small>{notes[c]}</small>
        </button>)}
    </div>
    <p>每张牌保留1种镀层和1枚印。最后打理的两张，下市先到手。</p>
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
  const [pending, choose] = useState<Artifact | null>(null)
  const [owned, show] = useState(false)
  const full = run.relics.length >= seatLimit(run)
  return <section className="ad-dealer">
    <div className="ad-offers" data-local-scroll>
      {!run.offers.length && <p>{seatLimit(run) ? '本批秘器已售完' : '本关不能用秘器'}</p>}
      {run.offers.map(t => <button key={t.id} data-offer={t.id} onClick={() => choose(t)}
        data-rarity={t.rarity} disabled={blocked || t.price > run.silver}>
        <span><AntiqueSeal relic={t} /></span>
        <b>{t.name} · {t.price} 两</b><small>{tagsOf(t)} {t.text}</small>
      </button>)}
    </div>
    <button className="ad-owned" onClick={() => show(true)}>秘器 {run.relics.length}/{seatLimit(run)} · 查看{isV3(run) && `、出售、待领 ${run.gifts.length}`}</button>
    {pending && <AppraisalSheet title={pending.name + ' · ' + pending.price + '两'} close={() => choose(null)}>
      <div className="ad-folio"><p>{pending.text} {tagsOf(pending)}</p>
        {full ? <p>选1件替换，旧秘器不退钱。绑死的不能替换。</p> :
          <button disabled={blocked} onClick={() => { choose(null); send({ type: 'buy', id: pending.id }) }}>确认购买 · {pending.price}两</button>}
        {full && run.relics.map((r: Artifact, replace) => <button disabled={r.bound || blocked} key={replace} data-replace={replace}
          onClick={() => { choose(null); send({ type: 'buy', id: pending.id, replace }) }}>
          {r.name} {relicBadge(run, replace)} · {r.text}</button>)}
      </div>
    </AppraisalSheet>}
    {owned && <AppraisalSheet title="我的秘器" close={() => show(false)}>
      <div className="ad-folio">{run.relics.map((r: Artifact, i) => <div className="ad-index" key={i}>
        <div><AntiqueSeal relic={r} /></div>
        <p><b>{r.name} {relicBadge(run, i)}</b>　{r.text} {tagsOf(r)}
          {isV3(run) && <button disabled={blocked || r.bound} onClick={() => { show(false); send({ type: 'sell', slot: i }) }}>
            {r.bound ? '已绑死' : '卖出得' + sale(r) + '两'}</button>}</p>
      </div>)}
      {isV3(run) && run.gifts.map((r, slot) => <button key={slot} disabled={blocked || full}
        onClick={() => { show(false); send({ type: 'take', slot }) }}>领取 {r.name} · {full ? '先腾出1个位置' : r.text}</button>)}</div>
    </AppraisalSheet>}
  </section>
}

function Spells(props: TradeProps) {
  const { run, blocked, send } = props
  const [pending, choose] = useState<Spell>()
  const full = run.spells.length >= spellLimit(run)
  return <section className="ad-dealer ad-charms">
    <div className="ad-offers" data-local-scroll>
      {!run.spellOffers.length && <p>本市法宝已售尽。</p>}
      {run.spellOffers.map(t => <button key={t.id} data-spell-offer={t.id} onClick={() => choose(t)}
        disabled={blocked || t.price > run.silver}>
        <span><AntiqueSpell spell={t} /></span><b>{t.name} · {t.price} 两</b><small>{t.text}</small>
      </button>)}
    </div>
    <p>点法宝改造牌库。{isV3(run) && run.extras.length > 0 && '暂存' + run.extras.length + '件，空位自动补齐。'}</p>
    <div className="ad-pocket"><MagicSeats {...props} /></div>
    {pending && <AppraisalSheet title={pending.name + ' · ' + pending.price + '两'} close={() => choose(undefined)}>
      <div className="ad-folio"><p>{pending.text}</p>
        {full ? <p>选1件替换，旧法宝不退钱。</p> : <button disabled={blocked} onClick={() => {
          choose(undefined); send({ type: 'buySpell', id: pending.id })
        }}>确认购买 · {pending.price}两</button>}
        {full && run.spells.map((t, replace) => <button key={replace} data-replace={replace}
          onClick={() => { choose(undefined); send({ type: 'buySpell', id: pending.id, replace }) }}>
          {t.name} · {t.text}</button>)}
      </div>
    </AppraisalSheet>}
  </section>
}

export function NightShop(props: TradeProps) {
  const { run, reward, send, blocked } = props
  const [tab, setTab] = useState<typeof tabs[number]>(tabs[0])
  const [voucher, show] = useState(false)
  const coffer = run.note?.startsWith('凶匣') ? 'lost' : run.note?.includes('匣') ? 'won' : null
  return <div className="ad-trade" data-v3={isV3(run)}>
    <TradeBand {...props} />
    <div className="ad-shopword">
      <h2>{coffer && <span className="ad-seal-mark" aria-hidden><AntiqueCoffer state={coffer} /></span>}
        {coffer === 'lost' ? '煞印缠身' : coffer === 'won' ? '宝气冲霄' : '鬼市暗摊'}</h2>
      <p>{run.note}{reward && run.treasures > 0 ? '　' + reward : ''}</p>
    </div>
    {isV3(run) && <div className="v3-contract">
      <button disabled={blocked || !run.voucher} onClick={() => show(true)}>行会契券 · {run.voucher ? run.voucher.name + ' ' + voucherCost(run) + '两' : '本坊已售完'}</button>
      <button disabled={blocked || run.silver < refreshCost(run)} onClick={() => send({ type: 'refresh' })}>换货 {refreshCost(run)}两</button>
      {voucher && run.voucher && <AppraisalSheet title={run.voucher.name + ' · 行会契券'} close={() => show(false)}>
        <div className="ad-inspect"><p>{run.voucher.text}</p><p>每坊只上架1张，换货不会换券。</p>
          <button disabled={blocked || run.silver < voucherCost(run)} onClick={() => {
            show(false); send({ type: 'voucher', id: run.voucher!.id })
          }}>买下 · {voucherCost(run)}两</button></div>
      </AppraisalSheet>}
    </div>}
    <nav>{tabs.map(t => <button key={t} aria-pressed={tab === t} onClick={() => { setTab(t); sound('switch', 0) }}>{t}</button>)}</nav>
    {tab === tabs[0] ? <Tools {...props} /> : tab === tabs[1] ? <Spells {...props} /> : tab === tabs[2] ? <Alter {...props} /> :
      <section className="ad-raises">
        <p>每升1级，这种牌型底分 +25，倍率 +2。</p>
        <div data-local-scroll>{patterns.map(p => <button key={p} data-raise={p}
          disabled={blocked || raiseCost(run, p) > run.silver}
          onClick={() => send({ type: 'raise', pattern: p })}>
          <strong>{p} · {raiseCost(run, p)} 两</strong>
          <small>{phrases[p]} · {run.levels[p] ?? 0} 级</small>
        </button>)}</div>
      </section>}
    <footer><span>存5两得1两息，最多{isV3(run) ? interestCap(run) : 5}两。</span>
      <button className="ad-gilded" disabled={blocked} onClick={() => send({ type: 'next' })}>{isV3(run) ? '下一市' : '下一更'}</button></footer>
  </div>
}
