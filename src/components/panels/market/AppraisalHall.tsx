import { useState } from 'react'
import { baseValues, patterns, schools } from '../../../data/marketDao/poker'
import { v3Relics } from '../../../data/marketDao/artifacts'
import { spells } from '../../../data/marketDao/magic'
import { marks } from './SpiritCard'
import { marketTitles, type MarketAct, type MarketBook } from '../../../engine/marketDao/pokerWorld'
import type { Pattern, School, Session } from '../../../engine/marketDao/pokerTypes'
import { schoolOf, maxShelf } from '../../../engine/marketDao/pokerScore'
import { AntiqueSpell, AntiqueSeal } from './AntiqueArt'
import { AppraisalSheet } from './AppraisalSheet'
import { valueOf } from './AppraisalTable'

import { decks, type DeckId } from '../../../data/marketDao/decks'
import { stakes, type Stake } from '../../../data/marketDao/stakes'
import { challenges } from '../../../data/marketDao/challenges'
import { vouchers } from '../../../data/marketDao/vouchers'
import { v3Rules } from '../../../data/marketDao/poker'
import { isV3, type V3Setup, type V3Session } from '../../../engine/marketDao/pokerV3Types'
import { baseSilver, forecast, markets, marketName, tagFor } from '../../../engine/marketDao/pokerV3Route'
import { stampId } from '../../../engine/marketDao/worldBridge'
import { ActionForgeButton } from '../../gameUi'
const acts: MarketAct[] = [1, 2, 3]
const style: Record<School, string> = {
  同花改色: '赤丹和鎏剑、青阵和幽符各算1色。',
  顺子跳空: '相邻点数差2也能凑顺子。',
  尊阶复判: '杰、凰、尊多响1次，留手倍率×1.4。',
  吞噬精简: '每市首手吞1张留手牌，加底分和2倍率。',
  玄铁留手: '手里还剩至少5张牌时，倍率×3。',
  血契豪赌: '打出的每张牌都计分。',
}

export const phrases: Record<Pattern, string> = {
  散牌: '取最大的一张', 对子: '两张同点', 两对: '两副对子', 三条: '三张同点',
  顺子: '五张连号', 同花: '五张同色', 葫芦: '三条带一对', 四条: '四张同点',
  同花顺: '同色五连', 五条: '五张同点', 同花葫芦: '同色葫芦',
}

export function FieldGuide({ run, close }: { run: Session; close: () => void }) {
  return <AppraisalSheet title="牌型与本市规则" close={close}>
    <section className="ad-folio">
      {!isV3(run) && run.watch === 3 && <h3>三更 · 鬼市大掌柜</h3>}
      {!isV3(run) && run.watch === 5 && <h3>五更 · 压轴名门夜拍</h3>}
      {isV3(run) && <>
        <h3>{marketName(run)} · {stakes[run.stake - 1].name}</h3>
        <p>{run.challenge ? challenges[run.challenge - 1].text : decks.find(d => d.id === run.deck)?.text}</p>
        {stakes.slice(1, run.stake).map(t => <p key={t.id}>{t.name} · {t.text}</p>)}
        {vouchers.filter(v => run.vouchers[v.id] === v.tier).map(v => <p key={v.id}>{v.name} · {v.text}</p>)}
      </>}
      {isV3(run) && <p>每过1市，剩1次出牌就多拿1两。每存5两还可多拿1两利息。</p>}
      {run.rules.map(r => <p key={r.id}><strong>{r.name}</strong>　{r.text}</p>)}
      <p>选1到{maxShelf(run)}张出牌，本市累计达到 {valueOf(run.target)} 分就过关。</p>
      <p>先算计分牌和留手牌，再从左到右触发秘器，最后算暗规。底分 × 倍率，向下取整。</p>
      <p>点秘器可以换位。太初计14点，能接2到5或10到13。</p>
      <h3>牌型 · 底分 × 倍率</h3>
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
  return <AppraisalSheet title="夜渡商册" close={close}>
    <div className="ad-folio">
      <p>八坊胜场 {book.conquests.wins} · 最高单手 {valueOf(book.conquests.best)} · 九幽最高 {book.conquests.endless} 坊</p>
      <p>历代总胜场 {book.wins} · 商印 {book.marks}/27 · {book.title}</p>
      <p>打通自由局刻下牌匣和注码印章。特试单独计数，首通奖励同步到主存档。</p>
      <h3>夜渡三约</h3>
      {acts.map(a => <button key={a} disabled={!book.acts.includes(a)} onClick={() => { close(); tell(a) }}>
        {marketTitles[a]}　{book.acts.includes(a) ? book.choices[a] ? '重温' : '赴约' : '胜过 ' + a + ' 夜再来'}
      </button>)}
      <h3>故人信物</h3>
      {book.legends.map(r => <p key={r.id}><strong>{r.name}</strong> · {r.open ? '已入夜市' : r.hint}
        {book.collected.includes(r.id) && ' · 曾同渡'}</p>)}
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

const tabs = ['自由开局', '奇局特试', '秘器与契券图鉴']
function Catalogue() {
  const [group, set] = useState<string>(schools[0])
  return <>
    <div className="v3-filters">{[...schools, '行会契券', '法宝', '暗规'].map(g =>
      <button key={g} aria-pressed={group === g} onClick={() => set(g)}>{g}</button>)}</div>
    <div className="v3-list">
      {v3Relics.filter(r => r.school === group).map(r => <article key={r.id}>
        <div className="v3-icon"><AntiqueSeal relic={r} /></div><div><b>{r.name} · {r.legendary ? '传奇' : r.rarity + '阶'}</b><p>{r.text}</p></div>
      </article>)}
      {group === '法宝' && spells.map(r => <article key={r.id}>
        <div className="v3-icon"><AntiqueSpell spell={r} /></div><div><b>{r.name}</b><p>{r.text}</p></div>
      </article>)}
      {group === '行会契券' && vouchers.map(v => <article key={v.name}><div><b>{v.name} · 10两</b><p>{v.text}</p></div></article>)}
      {group === '暗规' && v3Rules.map((r, i) => <article key={r.id}><div><b>{i >= 20 && '第8坊 · '}{r.name}</b><p>{r.text}</p></div></article>)}
    </div>
  </>
}

export function AppraisalHall({ book, start, exit, again, tell, blocked }: ReturnProps & { start: (setup: V3Setup) => void }) {
  const [drawer, open] = useState<'route' | 'book' | 'stamps' | null>(null)
  const [school, setRoute] = useState<School>(schools[0])
  const [tab, set] = useState(0)
  const [deck, pick] = useState<DeckId>('lantern')
  const [stake, bet] = useState<Stake>(1)
  const [challenge, choose] = useState(1)
  const selected = decks.find(d => d.id === deck)!
  const { stamps, trials } = book.conquests
  const stamped = (d: DeckId, n: Stake) => stamps.includes(stampId(d, n))
  const locked = !book.decks.includes(deck)
  return <section className="v3-hall">
    <header><h1>掌眼乘局</h1><div className="ad-taps">
      <button onClick={() => open('book')}>商册 · 三约</button><button onClick={again}>演练</button><button onClick={exit}>离开</button>
    </div></header>
    <nav>{tabs.map((name, i) => <button key={name} aria-pressed={tab === i} onClick={() => set(i)}>{name}</button>)}</nav>
    <div data-local-scroll className="v3-paper" key={tab}>
      <p>离席后可续上已保存的牌局。不来，也不误山中收益。</p>
      {tab === 0 ? <>
        <h2>初始灵牌匣 <button onClick={() => open('stamps')}>征服印章 {stamps.length}/64 〉</button></h2>
        <div className="v3-grid">{decks.map((d, i) =>
          <button key={d.id} aria-pressed={d.id === deck} onClick={() => pick(d.id)}>
            <span className="v3-icon"><AntiqueSeal relic={v3Relics[i * 5]} /></span>
            <b>{d.name}</b><small>{book.decks.includes(d.id) ? stakes.filter(t => stamped(d.id, t.id)).length + '/8 印' : '未解锁'}</small>
          </button>)}</div>
        <p className="v3-caption">{locked && <strong>{selected.hint}解锁 · </strong>}{selected.text}</p>
        <h2>险局注码 <small>逐档叠加 · 目标分 ×{stakes[stake - 1].rate / 100}</small></h2>
        <div className="v3-grid v3-bets">{stakes.map(t => <button key={t.id} aria-pressed={t.id === stake} onClick={() => bet(t.id)}>
          {stamped(deck, t.id) && '印 · '}{t.name}</button>)}</div>
        <p className="v3-caption">{stakes[stake - 1].text}</p>
        {stake > 2 && <p>同时生效 · {stakes.slice(1, stake - 1).map(t => t.text.split('，')[0]).join('、')}</p>}
      </> : tab === 1 ? <>
        <h2>掌眼特试 <small>已破 {trials.length}/20 · 固定8坊，独立刻碑</small></h2>
        <div className="v3-list">{challenges.map(c => <button key={c.id} aria-pressed={c.id === challenge} onClick={() => choose(c.id)}>
          <b>{c.id}　{c.name}{trials.includes(c.id) && ' · 已破'}</b><p>{c.text}</p>
        </button>)}</div>
      </> : <Catalogue />}
    </div>
    {tab !== 2 && <footer>
      <button onClick={() => open('route')}>{school} · 换流派 〉</button>
      <ActionForgeButton className="ad-gilded" disabled={blocked || !!book.error || (!tab && locked)}
        onClick={() => start(tab ? { deck: 'lantern', stake: challenge === 20 ? 8 : 1, challenge, school } : { deck, stake, school })}>
        {tab ? '挑战 · ' + challenges[challenge - 1].name : locked ? '牌匣未解锁' : stakes[stake - 1].name + ' · 开局'}
      </ActionForgeButton>
    </footer>}
    {drawer === 'route' && <AppraisalSheet title="选择起手秘器和商铺偏好" close={() => open(null)}>
      <div className="ad-folio">{schools.map(s => <button key={s} onClick={() => { setRoute(s); open(null) }}><strong>{s}</strong>　{style[s]}</button>)}</div>
    </AppraisalSheet>}
    {drawer === 'book' && <Book book={book} close={() => open(null)} tell={tell} />}
    {drawer === 'stamps' && <AppraisalSheet title="征服印章 · 从白注到天道注" close={() => open(null)}>
      <div className="ad-folio">{decks.map(d => <section key={d.id}><b>{d.name}</b>
        <div className="v3-stamps">{stakes.map(t => <span key={t.id} data-won={stamped(d.id, t.id)}>{t.name}<br/>{stamped(d.id, t.id) ? '已破' : '未破'}</span>)}</div>
      </section>)}</div>
    </AppraisalSheet>}
  </section>
}

export function MarketMap({ run, blocked, send, exit, info }: {
  run: V3Session; blocked: boolean; send: (a: { type: 'skip' | 'enter' }) => void; exit: () => void; info: () => void
}) {
  const tag = tagFor(run)
  return <section className="v3-hall v3-map">
    <header><h1>{marketName(run)}</h1><div className="ad-taps">
      <button onClick={info}>{stakes[run.stake - 1].name} · 规则</button><button onClick={exit}>离开</button>
    </div></header>
    <p>{run.challenge ? challenges[run.challenge - 1].name : decks.find(d => d.id === run.deck)?.name}　{run.silver} 两　{run.stock.length} 张牌</p>
    <div className="v3-road" data-local-scroll>
      {markets.map((name, i) => {
        const m = i as V3Session['market']
        const { target, rules } = forecast(run, m)
        const skip = tagFor(run, m)
        return <article key={name} data-current={i === run.market} data-past={i < run.market}>
          <div className="v3-icon"><AntiqueSeal relic={v3Relics[[0, 8, 33][i]]} /></div>
          <div><h2>{name} · {i < run.market ? '已过' : i === run.market ? '当前' : '待开'}</h2>
            <strong>{valueOf(target)} 分</strong>　底银 {baseSilver(run, m)} 两
            {i < 2 && <p><b>{skip.name}</b>　{skip.text}</p>}
            {i === 2 && !rules.length && <p>暗规已解除</p>}
            {rules.map(r => <p key={r.id}><b>{r.name}</b>　{r.text}</p>)}
          </div>
        </article>
      })}
    </div>
    <p role="status">{run.note ?? (run.market === 2 ? '鬼王不能跳过，打赢才能过坊。' : '跳过不领底银，也不进商铺。')}</p>
    <footer>{run.market !== 2 && <button disabled={blocked} onClick={() => send({ type: 'skip' })}>跳市 · {tag.name}</button>}
      <ActionForgeButton className="ad-gilded" disabled={blocked} onClick={() => send({ type: 'enter' })}>进入{markets[run.market]}</ActionForgeButton>
    </footer>
  </section>
}

export function LastFerry({ book, run, exit, tell, again, blocked, leave, endless }: ReturnProps & {
  run: Session; leave: () => void; endless: () => void
}) {
  const next = book.acts.find(a => !book.choices[a])
  const won = run.phase === 'won'
  return <section className="ad-landing">
    <div className="ad-edge ad-landing-edge">
      <span>{isV3(run) ? marketName(run) : '第' + run.watch + '更'}</span>
      <div className="ad-taps"><button onClick={again}>演练</button><button onClick={exit}>离开</button></div>
    </div>
    <section className="ad-inscription">
      <p>{won ? isV3(run) ? run.challenge ? '特试通关 · ' + challenges[run.challenge - 1].name : '八坊通关 · ' + stakes[run.stake - 1].name : '五更已过' : '还差 ' + valueOf(Math.max(0, run.target - run.score)) + ' 分'}</p>
      <h1>{won ? '胜利碑刻' : isV3(run) && run.ante > 8 ? '九幽战绩' : '再战一局'}</h1>
      <p>{schoolOf(run)}　最高单手 {valueOf(run.best)}</p>
    </section>
    <div className="ad-curios">{run.relics.map((r, i) => <div key={i}><AntiqueSeal relic={r} /></div>)}</div>
    <div className="ad-start">
      <p>{isV3(run) ? '累计 ' + book.conquests.wins + ' 胜 · ' + book.conquests.stamps.length + ' 枚印章 · 特试 ' + book.conquests.trials.length + '/20' : book.reward?.note}</p>
      {next && <button onClick={() => tell(next)}>夜渡三约 · {marketTitles[next]}</button>}
      <div className="ad-row"><button disabled={blocked} className="ad-gilded" onClick={leave}>{won ? '收手落袋' : '回大厅'}</button>
        {won && isV3(run) && !run.challenge && <button disabled={blocked} onClick={endless}>再探九幽 · 无尽</button>}</div>
    </div>
  </section>
}
