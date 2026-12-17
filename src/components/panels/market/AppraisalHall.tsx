import { useState } from 'react'
import { baseValues, cards, patterns, schools } from '../../../data/marketDao/poker'
import { relics } from '../../../data/marketDao/artifacts'
import { spells } from '../../../data/marketDao/magic'
import { marks, SpiritCard } from './SpiritCard'
import { marketTitles, type MarketAct, type MarketBook } from '../../../engine/marketDao/pokerWorld'
import type { Difficulty, Pattern, School, Session } from '../../../engine/marketDao/pokerTypes'
import { schoolOf, maxShelf } from '../../../engine/marketDao/pokerScore'
import { AntiqueSpell, AntiqueSeal } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'
import { valueOf } from './AppraisalTable'

const names = ['凡间小集', '九州鬼市', '仙界秘拍']
const ranks = ['初', '二', '三', '四', '五', '六', '七']
const acts: MarketAct[] = [1, 2, 3]
const style: Record<School, string> = {
  同花改色: '并蒂璧将四色并作两色。',
  顺子跳空: '藏星骰许你跳过一点成顺。',
  尊阶复判: '玄鸟罐请杰、凰、尊再响。',
  吞噬精简: '吞月琮吞牌养器，越养越贵。',
  玄铁留手: '不夜珠让留在手里的牌也值钱。',
  血契豪赌: '鬼市黑灯让陪衬的牌也计价。',
}

export const phrases: Record<Pattern, string> = {
  散牌: '取最大的一张', 对子: '两张同点', 两对: '两副对子', 三条: '三张同点',
  顺子: '五张连号', 同花: '五张同色', 葫芦: '三条带一对', 四条: '四张同点',
  同花顺: '同色五连', 五条: '五张同点', 同花葫芦: '同色葫芦',
}

export function FieldGuide({ run, close }: { run: Session; close: () => void }) {
  return <AppraisalSheet title="掌柜的行话谱" close={close}>
    <section className="ad-folio">
      {run.watch === 3 && <h3>三更 · 鬼市大掌柜</h3>}
      {run.watch === 5 && <h3>五更 · 压轴名门夜拍</h3>}
      {run.opened > 0 && <p>今夜开过 {run.opened} 匣，留有 {run.curses} 道煞印。每道只添下一更暗规，印仍可助秘器。</p>}
      {run.rules.map(r => <p key={r.id}><strong>{r.name}</strong>　{r.text}</p>)}
      <p>这一更，凑足 {valueOf(run.target)} 便能过关。点一到{maxShelf(run) === 4 ? '四' : '五'}张灵牌上架，亮牌计价，暗牌陪衬。再点便能撤下。</p>
      <p>案中先列牌面货底与眼力。右边估总价，已算上留手、秘器与暗规。</p>
      <p>落槌后按上架顺序计价，接着算留手，再让秘器从左往右响。最后货底乘眼力就是槌价。按住秘器拖动换位，长按灵牌细看。</p>
      <p>太初按十四点计价，既能接二至五，也能接十至十三。杰、凰、尊合称尊阶。</p>
      <h3>牌型 · 今夜货底与眼力</h3>
      <dl>{patterns.map(name => {
        const level = run.levels[name] ?? 0
        const [base, eye] = baseValues[name]
        return <div key={name}><dt>{name}{!!level && ' · ' + level + '签'}</dt>
          <dd>{phrases[name]}　{base + level * 25} × {eye + level * 2}</dd></div>
      })}</dl>
      <h3>镀层与印记</h3>
      {Object.entries(marks).map(([name, text]) => <p key={name}><strong>{name}</strong>　{text}</p>)}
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
      {browse && <section><h3>奇术法宝</h3>{spells.map(spell =>
        <div key={spell.id} className="ad-index"><div><AntiqueSpell spell={spell} /></div>
          <p><b>{spell.name}</b>　{spell.text}</p></div>)}</section>}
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
      <p>四色灵牌藏天机，一镜借来两重价。</p>
    </section>
    <div className="ad-curios" aria-hidden>
      <div><AntiqueSeal relic={relics[1]} /></div>
      <div className="ad-fan">
        {[7, 20, 33, 46].map(i => <div key={i}><SpiritCard card={cards[i]} /></div>)}
      </div>
      <div><AntiqueSeal relic={relics.find(r => r.id === 'mirror')!} /></div>
    </div>
    <div className="ad-start">
      <p>连过五更，凑足压舱价，带灵石与商印回山。</p>
      <div className="ad-row">{book.levels.map(d => <button className={d === 1 ? 'ad-gilded' : ''} key={d}
        disabled={blocked || !!book.error} onClick={() => start(d, route)}>{names[d - 1]}</button>)}</div>
      <div className="ad-row">
        <button onClick={() => open('route')}>{route ?? '同花改色'} · 挑门路</button>
        <button onClick={() => open('book')}>夜渡三约 · {book.acts.length}／3</button>
      </div>
    </div>
    {drawer === 'route' && <AppraisalSheet title="与暗摊打声招呼" close={() => open(null)}>
      <div className="ad-folio">
        <p>挑件秘器开局，另赠一面照妖铜镜。每到暗摊，掌柜会先替你留意这一路的秘器。</p>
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
