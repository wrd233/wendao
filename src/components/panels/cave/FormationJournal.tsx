import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { CAVE_BUILDING_MAP } from '../../../data/buildings'
import { FORMATION_ACTS } from '../../../data/caveDao/story'
import { homeAdvice, RANKS, RANK_THRESHOLDS, SEALS, WAVES, type CaveBook, type FormationState, type Settlement } from '../../../engine/caveDao'
import { useWorldStore } from '../../../store/worldStore'
import { InkAvgTheatre } from '../../chronicle/InkAvgTheatre'
import { ELEMENT_NAMES, ORDINALS, nameAt } from './formationHands'

export type Layer = 'pause' | 'menu' | 'withdraw' | 'book' | 'advice' | 'result'

export function FormationStory({ id, close }: { id: number; close: () => void }) {
  const act = FORMATION_ACTS.find(a => a.id === id)
  if (!act) return null
  return <InkAvgTheatre key={id} volumeId={'cave-' + id} title={act.title}
    subtitle={'问阵三劫 · 第' + ORDINALS[id] + '折'} beats={act.beats} mood={act.mood}
    setting={id === 1 ? undefined : 'mountain'} onClose={close} onSkip={close} closeLabel="归阵" />
}

function Veil({ title, caption, children, back, name }: {
  title: string; caption: string; children: ReactNode; back?: () => void; name: Layer
}) {
  const leaf = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const node = leaf.current!
    node.scrollTop = 0
    node.focus({ preventScroll: true })
  }, [name])
  return <div className="wfl-veil" data-leaf={name}
    onClick={e => { if (e.target === e.currentTarget) back?.() }}>
    <section ref={leaf} tabIndex={-1} aria-label={title} data-local-scroll="" className="wfl-leaf">
      <p className="wfl-caption">{caption}</p>
      <h2>{title}</h2>
      {children}
    </section>
  </div>
}

function BestMap({ book }: { book: CaveBook }) {
  const n = book.bestSize
  return <div className="wfl-tracing" style={{ gridTemplate: `repeat(${n},1fr)/repeat(${n},1fr)` }}
    aria-label="阵谱中守得最久的一局">
    {Array.from({ length: n * n }, (_, i) => <i aria-hidden="true" key={i}
      style={{ gridRow: Math.floor(i / n) + 1, gridColumn: i % n + 1 }} />)}
    {book.best.map(piece => {
      const equivalent = CAVE_BUILDING_MAP[piece.home]
      const caption = nameAt(piece.cell, n) + ' · ' + piece.name + (equivalent ? '可参照' + equivalent.name : '')
      return <span key={piece.cell} title={caption} aria-label={caption} data-element={piece.element}
        style={{ gridRow: Math.floor(piece.cell / n) + 1 + ' / span ' + piece.size,
          gridColumn: piece.cell % n + 1 + ' / span ' + piece.size }}>
        {piece.role === 'core' ? '核' : piece.role === 'wonder' ? '奇' : ELEMENT_NAMES[piece.element]}
      </span>
    })}
  </div>
}

function Acts({ book, read }: { book: CaveBook; read: (id: number) => void }) {
  return <div className="wfl-acts" role="group" aria-label="问阵三劫">
    {FORMATION_ACTS.map(act =>
      <button type="button" key={act.id} data-act={act.id} disabled={!book.acts.includes(act.id)}
        onClick={() => read(act.id)}>
        <i>{ORDINALS[act.id]}</i><span>{act.title}</span>
        <small>{book.acts.includes(act.id) ? '展卷' : act.unlock}</small>
      </button>)}
  </div>
}

function Ledger({ book, read }: { book: CaveBook; read: (n: number) => void }) {
  return <>
    <p>阵印 {book.marks} 枚 · 演阵 {book.attempts} 局 · 平潮 {book.wins} 次</p>
    <ol className="wfl-ranks" aria-label="阵祖七阶">
      {RANKS.map((rank, i) => <li key={rank} data-lit={i < book.rank} aria-current={i === book.rank - 1 ? 'step' : undefined}>
        <i>{ORDINALS[i + 1]}</i>{rank}
      </li>)}
    </ol>
    <p className="wfl-order">{book.rank < RANKS.length
      ? '再得 ' + (RANK_THRESHOLDS[book.rank] - book.marks) + ' 枚阵印，晋入「' + RANKS[book.rank] + '」。'
      : '七阶已满，掌中山河自成一界。'}</p>
    <h3>问阵三劫</h3>
    <Acts book={book} read={read} />
    {book.error && <p role="alert">{book.error}</p>}
  </>
}

function Review({ game }: { game: FormationState }) {
  const b = game.bonus
  return <>
    <p>{WAVES[game.wave - 1].description}</p>
    <div className="wfl-brief">
      <p>阵眼 {game.hp} / {game.maxHp}　斩妖 {game.stats.kills}　漏敌 {game.stats.leaks}</p>
      <p>九天青雷 {game.stats.thunder}　奇观与洞天齐射 {game.stats.beams}</p>
      {game.seals.length > 0 && <p>所持灵印 · {game.seals.map(k => SEALS.find(s => s.key === k)?.name).join('、')}</p>}
    </div>
    <p className="wfl-loan">借来{b.size}×{b.size}阵盘{b.tier > 0 ? ' · 阵道' + ORDINALS[b.tier] + '阶' : ''}
      {(b.wonders.length > 0 || b.cores > 0) && <br />}
      {b.wonders.length > 0 && '奇观图纸 ' + b.wonders.length}
      {b.cores > 0 && (b.wonders.length > 0 ? ' · ' : '') + '洞天核 ' + b.cores +
        (b.secondCores ? '（二代 ' + b.secondCores + '）' : '')}</p>
  </>
}

function Result({ game, receipt }: { game: FormationState; receipt: Settlement }) {
  return <div data-result="" data-qi={receipt.qi} data-marks={receipt.marks}>
    {receipt.error ? <p role="alert">{receipt.error}</p>
      : receipt.qi || receipt.marks ? <p className="wfl-reward">灵气 +{receipt.qi.toLocaleString('zh-CN')}　阵印 +{receipt.marks}</p>
      : <p>{game.cleared < 3 ? '守过第三潮，灵气与阵印便能带回洞府。' : '此番阵势已收进阵谱。'}</p>}
    <p>斩妖 {game.stats.kills} · 青雷 {game.stats.thunder} · 洞天齐射 {game.stats.coreBeams}</p>
    <div className="wfl-recount">
      {[
        ['毒藤', game.stats.vines], ['焚林', game.stats.blazes], ['地裂', game.stats.rifts],
        ['穿甲', game.stats.pierces], ['回潮', game.stats.tides],
      ].map(([title, count]) => <span key={title}>{title}<b>{count}</b></span>)}
    </div>
    {!receipt.error && <p>阵谱 · {RANKS[receipt.book.rank - 1]}　共得阵印 {receipt.book.marks}</p>}
  </div>
}

interface JournalProps {
  layer: Layer
  game: FormationState
  book: CaveBook
  result?: Settlement
  go: (page: Layer) => void
  read: (id: number) => void
  back: () => void
  again: () => void
  replay: () => void
  close: () => void
}

export function FormationJournal({ layer, game, book, result, go, read, back, again, replay, close }: JournalProps) {
  const current = '第' + ORDINALS[game.wave] + '潮 · ' + WAVES[game.wave - 1].name
  const advice = !!book.best.length && <button type="button" data-action="advice" onClick={() => go('advice')}>复刻建议</button>
  const open = <button type="button" data-action="book" onClick={() => go('book')}>阵道册籍</button>
  const returnLeaf = <button type="button" data-action="back" className="wfl-primary" onClick={back}>合卷</button>
  if (layer === 'withdraw') return <Veil name={layer} title="收阵归去？" caption={current} back={back}>
    <p>中途撤离不带走本局所得。洞府原有的造物不会变动。</p>
    <div className="wfl-actions">
      <button type="button" data-action="exit" onClick={close}>撤回洞府</button>
      <button type="button" data-action="cancel-exit" className="wfl-primary" onClick={back}>继续守阵</button>
    </div>
  </Veil>
  if (layer === 'book') return <Veil name={layer} title={RANKS[book.rank - 1]} caption="五方活阵 · 阵道册籍" back={back}>
    <Ledger book={book} read={read} />
    <div className="wfl-actions">{advice}{returnLeaf}</div>
  </Veil>
  if (layer === 'advice') return <Veil name={layer} title="一纸归山图" caption={'最佳阵势 · 守过' + ORDINALS[book.bestWave] + '潮'} back={back}>
    <div className="wfl-advice">
      <BestMap book={book} />
      <ol>{homeAdvice(useWorldStore.getState(), book).map((tip, i) => <li key={i}>{tip}</li>)}</ol>
    </div>
    <p>择其相生处借鉴，不会替你改动日常洞府。</p>
    <div className="wfl-actions">{returnLeaf}</div>
  </Veil>
  if (layer === 'result' && result) return <Veil name={layer}
    title={game.phase === 'won' ? '六潮尽，山河静' : '余火未熄'} caption={'守过' + ORDINALS[game.cleared] + '潮 · 五方活阵'}>
    <Result game={game} receipt={result} />
    <div className="wfl-actions">
      <button type="button" data-action="return" onClick={close}>返回洞府</button>
      {open}{advice}
      <button type="button" data-action="again" className="wfl-primary" onClick={again}>再演一局</button>
    </div>
  </Veil>
  return <Veil name={layer} title={layer === 'pause' ? '暂歇观阵' : '五方阵令'} caption={current} back={back}>
    <Review game={game} />
    <p className="wfl-order">水生木，木生火，火生土，土生金，金生水。<br />沿直邻绕满两轮，合为大周天。</p>
    <div className="wfl-actions">
      {open}
      <button type="button" data-action="lesson" onClick={replay}>重温演练</button>
      <button type="button" data-action="withdraw" onClick={() => go('withdraw')}>撤离</button>
      <button type="button" data-action="resume" className="wfl-primary" onClick={back}>继续守阵</button>
    </div>
  </Veil>
}
