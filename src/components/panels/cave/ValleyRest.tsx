import { useLayoutEffect, useRef } from 'react'
import type { CampaignSettlement } from '../../../engine/caveDao/campaignBook'
import type { Defense } from '../../../engine/caveDao/defenseTypes'

export type Leaf = 'pause' | 'menu' | 'result' | 'withdraw'
interface Props {
  leaf: Leaf
  game: Defense
  result?: CampaignSettlement
  onCampaign: () => void
  onAgain: () => void
  onPractice: () => void
  onBack: () => void
  onWithdraw: () => void
  onClose: () => void
}

export function ValleyRest({ leaf, game: g, result, onCampaign, onAgain, onPractice, onBack, onWithdraw, onClose }: Props) {
  const sheet = useRef<HTMLElement>(null)
  useLayoutEffect(() => { sheet.current?.focus({ preventScroll: true }) }, [leaf])
  const done = leaf === 'result', leave = leaf === 'withdraw'
  return <div className="vyl-veil" onClick={e => { if (!done && e.target === e.currentTarget) onBack() }}>
    <section aria-label="护山阵令" className="vyl-rest" tabIndex={-1} data-leaf={leaf} ref={sheet} data-local-scroll="">
      <p>{g.endless ? '九幽无尽潮' : g.map.name} · 守过 {g.cleared} 潮</p>
      <h2>{done ? (g.endless ? '山河犹在' : g.status === 'won' ? '潮尽山宁' : '重整旗鼓')
        : leave ? '收阵归去？' : leaf === 'pause' ? '风歇山静' : '护山阵令'}</h2>
      {!leave && <div className="vyl-tally">心火 {g.hearts}　斩妖 {g.stats.kills}　拦敌 {g.stats.blocks}</div>}
      {done ? <>
        {g.status === 'won' && <div className="vyl-stars" aria-label={g.stars + '星'}>
          {[1, 2, 3].map(n => <span key={n} data-lit={n <= g.stars}>✦</span>)}
        </div>}
        {!result ? <p role="status">山门记功中…</p> :
          <div data-result="" data-qi={result.qi} data-marks={result.marks}>
            {result.error ? <p role="alert">{result.error}</p>
              : result.qi || result.marks ? <p>归山灵气 +{result.qi}　阵印 +{result.marks}</p>
                : <p>{g.endless ? '最高守至第 ' + result.book.endlessBest + ' 潮。'
                  : g.status === 'lost' ? '不妨在弯道立剑营，后方再设一座雷炮。' : '山图已记下你守得最好的那一回。'}</p>}
            {!result.error && result.book.freeStars > 0 && <p>还有 {result.book.freeStars} 星，可在山图点亮五脉。</p>}
            <div className="vyl-actions">
              <button type="button" data-action="again" onClick={onAgain}>再守一阵</button>
              <button type="button" data-action="campaign" className="vyl-gold" onClick={onCampaign}>回到山图</button>
            </div>
          </div>}
      </> : leave ? <>
        <p>这次守关还未结束，中途退阵不会留下战果。</p>
        <div className="vyl-actions">
          <button type="button" data-action="exit" onClick={onClose}>撤回洞府</button>
          <button type="button" data-action="campaign" onClick={onCampaign}>回到山图</button>
          <button type="button" data-action="resume" className="vyl-gold" onClick={onBack}>继续守关</button>
        </div>
      </> : <>
        <p>点剑营移旗，本尊与分身皆可拦住地面来敌。<br/>飞妖交给剑台和玄符，重甲交给玄符。</p>
        <p>早迎妖潮可得灵气，留下十八点心火可得三星。</p>
        <div className="vyl-actions">
          <button type="button" data-action="lesson" onClick={onPractice}>重温演练</button>
          <button type="button" data-action="withdraw" onClick={onWithdraw}>退阵</button>
          <button type="button" data-action="resume" className="vyl-gold" onClick={onBack}>继续守关</button>
        </div>
      </>}
    </section>
  </div>
}
