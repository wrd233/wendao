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
  onSuspend?: () => void
}

export function ValleyRest({ leaf, game: g, result, onCampaign, onAgain, onPractice, onBack, onWithdraw, onClose, onSuspend }: Props) {
  const sheet = useRef<HTMLElement>(null)
  useLayoutEffect(() => { sheet.current?.focus({ preventScroll: true }) }, [leaf])
  const done = leaf === 'result', leave = leaf === 'withdraw'
  return <div className="vyl-veil" onClick={e => { if (!done && e.target === e.currentTarget) onBack() }}>
    <section aria-label="战斗菜单" className="vyl-rest" tabIndex={-1} data-leaf={leaf} ref={sheet} data-local-scroll="">
      <p>{g.map.name} · 守过 {g.cleared} 波</p>
      <h2>{done ? (g.endless ? '无尽结束' : g.status === 'won' ? '守关成功' : '山门失守')
        : leave ? '退出战斗？' : leaf === 'pause' ? '已暂停' : '战斗菜单'}</h2>
      {!leave && <div className="vyl-tally">门血 {g.hearts}　斩妖 {g.stats.kills}　拦敌 {g.stats.blocks}</div>}
      {done ? <>
        {g.status === 'won' && g.options.mode !== 'normal' &&
          <p>{g.options.mode === 'heroic' ? '铁律金章' : '禁阵玉章'} · 已通关</p>}
        {g.status === 'won' && g.options.mode === 'normal' && <div className="vyl-stars" aria-label={g.stars + '星'}>
          {[1, 2, 3].map(n => <span key={n} data-lit={n <= g.stars}>✦</span>)}
        </div>}
        {!result ? <p role="status">正在保存战绩…</p> :
          <div data-result="" data-qi={result.qi} data-marks={result.marks}>
            {result.error ? <p role="alert">{result.error}</p>
              : result.qi || result.marks ? <p>灵气 +{result.qi}　阵印 +{result.marks}</p>
                : <p>{g.endless ? '最高守至第 ' + result.book.endlessWaves[g.map.chapter - 1] + ' 波。'
                  : g.status === 'lost' ? '试试在弯道集中建塔，留分身拦住漏掉的怪。' : '已保留最高战绩，重打不会重复发奖。'}</p>}
            {result.syncFailed && <p role="alert">本地战绩已保存，主档同步失败，下次结算重试。</p>}
            {!result.error && result.book.freeStars > 0 && <p>还有 {result.book.freeStars} 星，回地图可以学习天赋。</p>}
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
        <p>点剑营移旗，也能召唤分身拦住地面怪。<br/>用飞剑打飞怪，用玄符打重甲怪。</p>
        <p>{g.endless ? '打完一整波才计入纪录。' : g.options.mode === 'normal' ? '提前开波多拿灵气，剩18血可得三星。' : '只有1点门血，漏1只就会失败。'}</p>
        <div className="vyl-actions">
          <button type="button" data-action="lesson" onClick={onPractice}>重温演练</button>
          {onSuspend && <button type="button" data-action="suspend" onClick={onSuspend}>暂离 · 本页可续，刷新失效</button>}
          <button type="button" data-action="withdraw" onClick={onWithdraw}>退阵</button>
          <button type="button" data-action="resume" className="vyl-gold" onClick={onBack}>继续守关</button>
        </div>
      </>}
    </section>
  </div>
}
