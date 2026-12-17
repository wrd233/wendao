import { useState } from 'react'
import { goods, relics, schools } from '../../../data/marketDao/catalog'
import { marketTitles, type MarketAct, type MarketBook } from '../../../engine/marketDao/world'
import type { Difficulty, Pattern, School, Session } from '../../../engine/marketDao/types'
import { schoolOf, isHidden, maxShelf } from '../../../engine/marketDao/score'
import { AntiqueObject, AntiqueSeal } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'
import { valueOf } from './AppraisalTable'

const names = ['凡间小集', '九州鬼市', '仙界秘拍']
const ranks = ['初', '二', '三', '四', '五', '六', '七']
const acts: MarketAct[] = [1, 2, 3]
const style: Record<School, string> = {
  玉瓷清供: '玉瓷同席，越纯越贵。',
  浑水摸鱼: '不避假货，凑双翻身。',
  聚宝生息: '把银子留在手里，钱也能生钱。',
  孤品独绝: '熔去杂货，一件贴金打天下。',
  连环复判: '请首席再响，让邻席跟着响。',
  血契豪赌: '开匣取宝，煞印也能助你。',
}

export const phrases: Record<Pattern, string> = {
  浑水摸鱼: '两件以上赝品',
  五德镇堂: '五种器类齐全',
  四象同朝: '四件或更多同一来历',
  同窑三绝: '至少三件同类',
  三才清供: '玉、铜、瓷齐集',
  两两相映: '两种器类各成一双',
  成双成对: '任意两件同类',
  孤品单鉴: '其余都按单鉴算',
}

export function FieldGuide({ run, close }: { run: Session; close: () => void }) {
  return <AppraisalSheet title="掌柜的行话谱" close={close}>
    <section className="ad-folio">
      {run.watch === 3 && <h3>三更 · 鬼市大掌柜</h3>}
      {run.watch === 5 && <h3>五更 · 压轴名门夜拍</h3>}
      {run.opened > 0 && <p>今夜开过 {run.opened} 匣，留有 {run.curses} 道煞印。每道只添下一更暗规，印仍可助秘器。</p>}
      {run.rules.map(r => <p key={r.id}><strong>{r.name}</strong>　{r.text}</p>)}
      <p>这一更只要总价凑足 {valueOf(run.target)}。挑一到{maxShelf(run) === 3 ? '三' : '五'}件，落槌后架上换新，没挑的留在手边。槌用完还不够，便散场。</p>
      <p>货底乘眼力就是槌价。秘器从左往右响，试试让点睛笔先加，再让定音钟翻倍。</p>
      <h3>成套行话 · 撞上多套只认最前一套</h3>
      <dl>{(Object.keys(phrases) as Pattern[]).map(name =>
        <div key={name}><dt>{name}{run.levels[name] && ' · ' + run.levels[name] + ' 签'}</dt><dd>{phrases[name]}</dd></div>)}</dl>
      <h3>奇货品相</h3>
      <p>古：货底添三十。金：眼力乘一点五。赝：本身不值钱。契：眼力添二。没有小印的是素坯。</p>
      <div className="ad-details">
        {run.hand.map(g => isHidden(run, g) ? <p key={g.id}>蒙尘奇货 · 未见真容</p> :
          <p key={g.id}>{g.name} · {g.finish} · 本价 {g.finish === '裂纹赝品' ? 0 : g.value}</p>)}
      </div>
      {run.last && <><h3>上槌 · {run.last.pattern} · {valueOf(run.last.total)}</h3>
        <dl>{run.last.beats.map((b, i) => <div key={i}><dt>{b.label}</dt><dd>{valueOf(b.base)} × {b.eye}</dd></div>)}</dl></>}
    </section>
  </AppraisalSheet>
}

function Book({ book, close, tell }: {
  book: MarketBook; close: () => void; tell: (t: MarketAct) => void
}) {
  const [browse, flip] = useState(false)
  return <AppraisalSheet title="夜渡商册" close={close}>
    <div className="ad-folio">
      <p>商道历练{ranks[book.rank - 1]}阶 · {book.title}　商印 {book.marks}{book.next ? '／' + book.next : ' · 圆满'}</p>
      <p>过五更 {book.wins} 回 · 最佳一槌 {valueOf(book.best)}{book.school && ' · ' + book.school}</p>
      <div className="ad-ranks">{ranks.map((r, i) => <b key={r} data-set={i < book.rank}>{r}</b>)}</div>
      <p>同境同场，前三胜和头一件真奇珍有灵石相赠。商印满二十七，便算大成。</p>
      <h3>夜渡三约</h3>
      {acts.map(a => <button key={a} disabled={!book.acts.includes(a)} onClick={() => { close(); tell(a) }}>
        {marketTitles[a]}　{book.acts.includes(a) ? book.choices[a] ? '重温' : '赴约' : '胜过 ' + a + ' 夜再来'}
      </button>)}
      <h3>故人信物</h3>
      {book.legends.map(r => <p key={r.id}><strong>{r.name}</strong> · {r.open ? '已入夜市' : r.hint}
        {book.collected.includes(r.id) && ' · 曾同渡'}</p>)}
      <p>九州鬼市：筑基圆满、本世商道二阶或胜过一夜。仙界秘拍：化神圆满、本世商道四阶或胜过三夜。</p>
      <button onClick={() => flip(!browse)}>{browse ? '收起图鉴' : '看掌眼秘器图鉴'}</button>
      {browse && schools.map(s => <section key={s}><h3>{s}</h3>{relics.filter(t => t.school === s).map(t =>
        <div key={t.id} className="ad-index"><div><AntiqueSeal relic={t} /></div><p><b>{t.name}</b>　{t.text}</p></div>)}</section>)}
    </div>
  </AppraisalSheet>
}

interface ReturnProps {
  book: MarketBook
  exit: () => void
  again: () => void
  tell: (t: MarketAct) => void
  blocked: boolean
}

export function AppraisalHall({ book, start, exit, again, tell, blocked }: ReturnProps & {
  start: (difficulty: Difficulty, school?: School) => void
}) {
  const [drawer, open] = useState<'route' | 'book' | null>(null)
  const [route, setRoute] = useState<School>()
  return <div className="ad-landing">
    <div className="ad-edge ad-landing-edge">
      <button onClick={() => open('book')}>商册 · {ranks[book.rank - 1]}阶{book.title}</button>
      <div className="ad-taps"><button onClick={again}>重温演练</button><button onClick={exit}>离开</button></div>
    </div>
    <section className="ad-inscription">
      <p>夜　渡　鬼　市</p>
      <h1>掌眼乘局</h1>
      <p>看得出一件的价，<wbr />可看得出一桌的缘？</p>
    </section>
    <div className="ad-curios" aria-hidden>
      <div><AntiqueSeal relic={relics[1]} /></div>
      <div><AntiqueObject good={goods[21]} /></div>
      <div><AntiqueSeal relic={relics[0]} /></div>
    </div>
    <div className="ad-start">
      <p>五更前凑足每更的压舱价，带灵石与商印回山。</p>
      <div className="ad-row">{book.levels.map(d => <button className={d === 1 ? 'ad-gilded' : ''} key={d}
        disabled={blocked || !!book.error} onClick={() => start(d, route)}>{names[d - 1]}</button>)}</div>
      <div className="ad-row">
        <button onClick={() => open('route')}>{route ?? '随缘'} · 挑门路</button>
        <button onClick={() => open('book')}>夜渡三约 · {book.acts.length}／3</button>
      </div>
    </div>
    {drawer === 'route' && <AppraisalSheet title="与暗摊打声招呼" close={() => open(null)}>
      <div className="ad-folio">
        <p>想走哪条路？每到暗摊，掌柜会先替你留意这一路的秘器。</p>
        <button onClick={() => { setRoute(undefined); open(null) }}>随缘 · 见什么挑什么</button>
        {schools.map(s => <button key={s} onClick={() => { setRoute(s); open(null) }}><strong>{s}</strong>　{style[s]}</button>)}
      </div>
    </AppraisalSheet>}
    {drawer === 'book' && <Book book={book} close={() => open(null)} tell={tell} />}
  </div>
}

export function LastFerry({ book, run, exit, tell, again, blocked, leave }: ReturnProps & { run: Session; leave: () => void }) {
  const next = book.acts.find(a => !book.choices[a])
  return <section className="ad-landing">
    <div className="ad-edge ad-landing-edge">
      <span>商道历练{ranks[book.rank - 1]}阶 · {book.title}</span>
      <div className="ad-taps"><button onClick={again}>重温演练</button><button onClick={exit}>离开</button></div>
    </div>
    <section className="ad-inscription">
      <p>{run.phase === 'won' ? '五更已渡 · 寅初散场' : '第' + run.watch + '更 · 差 ' + valueOf(run.target - run.score)}</p>
      <h1>{run.phase === 'won' ? '满载归舟' : '明夜再来'}</h1>
      <p>{schoolOf(run)}　最高一槌 {valueOf(run.best)}</p>
    </section>
    <div className="ad-curios">{run.relics.map(r => <div key={r.id}><AntiqueSeal relic={r} /></div>)}</div>
    <div className="ad-start">
      <p>{book.reward?.note || '这一夜未得山外之物，带着眼力回去。'}</p>
      {next && <button className="ad-gilded" onClick={() => tell(next)}>夜渡三约 · {marketTitles[next]}</button>}
      <button disabled={blocked} className={!next ? 'ad-gilded' : ''} onClick={leave}>回到渡口</button>
    </div>
  </section>
}
