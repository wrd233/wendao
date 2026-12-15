import { useState } from 'react'
import { Anchor, BookOpen, Landmark } from 'lucide-react'
import { brew } from '../../../game/cave'
import { consignPills, TOWNS, type Town } from '../../../game/economy'
import { forecastBrew, nextVoyage, towns, type Fire } from './actions'
import type { PanelProps } from './Board'
import { Furnace, Vessel } from './Art'

const fires = [['文', 'wen'], ['武', 'wu'], ['魔', 'mo']] as const
const names = { 南岸: 'south', 北岸: 'north', 西山: 'west' }

export function Kiln({ state, locked, commit }: PanelProps) {
  const { stock, lastBrew, training } = state
  const [fire, setFire] = useState<Fire>(lastBrew?.fire ?? '武')
  const [position, setPosition] = useState(lastBrew?.press ?? 80)
  const [apply, setApply] = useState(!lastBrew || lastBrew.press !== null)
  const press = apply ? position : null
  const proposal = forecastBrew(state, fire, press)
  const needed = stock.grass < proposal.grass ? '南岸缺草' : stock.focus < proposal.focus ? '神识不足' : ''
  const entered = lastBrew?.fire === fire && lastBrew.press === press
  return <>
    <section className="g13-stage g13-kiln">
      <Furnace grade={proposal.grade}/>
      <h2>{entered ? '上炉' : '预估'} · {proposal.output ? proposal.grade + '品聚气丹' : '焦丹'}</h2>
      <p>终热 <strong>{proposal.heat}</strong> / 方热 {proposal.target}　·　实耗时 {proposal.duration / 1000} 秒</p>
      {lastBrew && <small>南岸已存 {stock.local.南岸} 丹，焦丹 {stock.burnt} 枚</small>}
    </section>
    <section className="g13-panel g13-heat" aria-label="炼丹操作">
      <div className="g13-eyebrow"><BookOpen size={16}/>常方 · 聚气</div>
      <h2>三温掌火</h2>
      <p>{training.deviationSeen && training.overlapLearned ? '本局丹师已试过偏温，懂得护补重合。' : '尚未悟得护补重合。'}</p>
      <div className="g13-triple">
        {fires.map(([f, key]) => <button key={f} data-action={'fire-' + key}
          aria-pressed={fire === f} onClick={() => setFire(f)}>{f}火 {brew({ fire: f }).heat}</button>)}
      </div>
      <div className="g13-setting">
        <label htmlFor="g13-press">压火时机 <strong>{apply ? position + '%' : '不压'}</strong></label>
        <button onClick={() => setApply(!apply)} data-action="toggle-press">{apply ? '改为不压' : '启用压火'}</button>
      </div>
      <div className="g13-slider">
        <input type="range" id="g13-press" min="60" max="90" step="1" value={position}
          disabled={!apply} onChange={e => setPosition(Number(e.currentTarget.value))}/>
        <div><span>60%</span><span>75–85% · 减 2 热</span><span>90%</span></div>
      </div>
      <div className="g13-streams">
        <span>备草 <b>{proposal.grass}</b></span>
        <span>耗识 <b>{proposal.focus}</b></span>
        <span>工秒 <b>{proposal.workSeconds}</b></span>
      </div>
      <button data-action="press" className="g13-gold" disabled={locked || !!needed}
        onClick={() => commit({ kind: 'brew', fire, press })}>
        {needed || (apply ? `在 ${position}% 压火出炉` : '不压火，直接出炉')}
      </button>
    </section>
  </>
}

export function Market({ state, locked, commit }: PanelProps) {
  const { stock, markets, lastSale, shipment, shock } = state
  const [town, choose] = useState<Town>(lastSale?.town ?? '西山')
  const market = markets[town]
  const quote = consignPills(market, 1)
  const local = stock.local[town]
  const active = shipment && shipment.status !== '到岸'
  const voyage = active ? shipment.voyage : nextVoyage(state.now)
  const canBook = stock.local.南岸 > 0 && stock.stones >= voyage.fee
  return <>
    <section className="g13-stage g13-river">
      <div className="g13-eyebrow"><Anchor size={16}/>水运 · 南岸至北岸</div>
      <Vessel status={shipment?.status}/>
      <h2>{shipment?.status === '到岸' ? '上批已到岸' : shipment?.status ?? '过江船班'} <small>{voyage.weight} / 20 重</small></h2>
      <p>{active ? '' : '下一班 · '}{voyage.depart} 秒离岸 · {voyage.arrive} 秒到岸 · {active ? '已付' : ''}{voyage.fee} 石</p>
      {active ?
        <button data-action="advance-boat" disabled={locked} onClick={() => commit({ kind: 'advance-boat' })}>
          {shipment.status === '待发' ? '行至离岸' : '行至北岸，收货'}
        </button>
        : <button data-action="ship" disabled={locked || !canBook} onClick={() => commit({ kind: 'ship' })}>
          {canBook ? '托运南岸一丹过江' : stock.local.南岸 ? '船资不足' : '南岸暂无可运丹'}
        </button>}
      <div className="g13-shock" data-result={Boolean(shock)}>
        <h3>西山抢购 · 居民先约</h3>
        {shock ? <>
          <p>居民满足率 {shock.unprotected}% → <strong>{shock.protected}%</strong></p>
          <small>推演 {shock.hours} 时 · 一时常业可买 {shock.basketsPerHour} 篮</small>
        </> : <>
          <small>每时抢购 32 篮，不动钱货。</small>
          <button data-action="shock" disabled={locked} onClick={() => commit({ kind: 'shock' })}>推演保供</button>
        </>}
      </div>
    </section>

    <section className="g13-panel g13-sales" aria-label="三地挂单">
      <div className="g13-eyebrow"><Landmark size={16}/>交易 · 聚气丹</div>
      <h2>驿仓寄售</h2>
      <div className="g13-triple">
        {towns.map(t => <button key={t} data-action={names[t]} aria-pressed={town === t} onClick={() => choose(t)}>
          {t}<small>{stock.local[t]} 丹</small>
        </button>)}
      </div>
      <p>常用篮 {TOWNS[town].base} 石，每时需 {TOWNS[town].need} 篮。</p>
      <div className="g13-bids">
        {market.bids.map(bid => <div key={bid.id}><span>医馆收 {bid.quantity} 枚</span><strong>{bid.price} 石 / 枚</strong></div>)}
      </div>
      <p>{local ? quote.sold ? `代扣佣金 ${quote.commission} 石，本单可收 ${quote.net} 石。` : '无人接单，寄存驿仓仍归你。'
        : `${town}暂无可售丹，须当地有货。`}</p>
      <button className="g13-gold" data-action="sell" disabled={locked || !local}
        onClick={() => commit({ kind: 'sell', town })}>挂单 · {town}一枚</button>
      {lastSale && <small>上单 · {lastSale.town} 成交 {lastSale.sold} 枚，净入 {lastSale.net} 石。</small>}
    </section>
  </>
}
