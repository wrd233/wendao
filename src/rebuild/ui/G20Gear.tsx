import { useState } from 'react'
import {
  BOOKS, BOOK_COMBOS, GEAR_SETS, RELIC_TRAITS, RELIC_TYPES,
  type RelicSlot, type RelicTypeId,
} from '../../game/content'
import { forgeCatalog, forgePreview, type ForgePiece } from '../app/g20-forge'
import { personalPaused } from '../app/personal'
import { Action, Line } from './controls'
import { WorkshopPane } from './G20GearWorkshop'
import type { SceneProps } from './sceneTypes'
import './G20Gear.css'

const rooms = ['器谱', '套装', '功法', '洗练', '定作', '铭雷'] as const
type Room = typeof rooms[number]
const sigils = {
  兵: 'M18 67 32 53 28 49 52 14 66 9 62 24 37 56 44 62M23 44l20 18M32 53l24-32M17 62l6 7',
  衣: 'M29 12 9 23l4 18 11-5v26l13 5 14-5V36l12 5 4-18-21-11-9 9ZM29 13l14 19-13 29m16-48-9 10M24 42l27 4',
  器: 'M15 43Q12 19 38 13q25 5 23 30L49 58H27ZM23 58h30M18 29h40M28 29l9 20 10-20M33 9h10M22 64h32',
  饰: 'M37 8v14M21 38q0-15 16-16t16 16q0 16-16 16T21 38M30 38l7-9 8 9-8 9Zm7 16v15m0-13-6 9m6-9 6 9',
  法: 'M16 14h38v48H16ZM22 14v48M29 22h16M29 29h16M13 20h6m-6 11h6m-6 11h6m-6 11h6m17-9 6-6 6 6-6 6Z',
}

function Signature({ slot }: { slot: RelicSlot | '法' }) {
  return <svg className="g20-sign" aria-hidden="true" viewBox="0 0 76 76" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinejoin="round">
    <circle cx="38" cy="38" r="36" opacity=".25" strokeDasharray="1 3" />
    <circle cx="38" cy="38" r="32" opacity=".25" strokeDasharray="114 8" />
    <path d={sigils[slot]}/>
  </svg>
}

function heldText(piece: ForgePiece | undefined) {
  if (!piece) return '只见图样'
  return piece.seat ? '实佩 · ' + piece.seat : '在手未佩'
}

function Relics({ game, run, canWrite, inspect }: SceneProps & { inspect: (id: string) => void }) {
  const { pieces } = forgeCatalog(game)
  const [id, select] = useState<RelicTypeId>(pieces[0]?.type.id ?? RELIC_TYPES[0].id)
  const entry = RELIC_TYPES.find(x => x.id === id)!
  const set = GEAR_SETS.find(x => x.id === entry.setId)
  const piece = pieces.find(p => p.type.id === entry.id)
  const blocked = !canWrite || personalPaused(game) || !!game.forge?.job
  return <>
    <label className="g20-select">择器
      <select data-qa="gear-relics" value={id} onChange={e => select(RELIC_TYPES.find(t => t.id === e.target.value)!.id)}>
        {RELIC_TYPES.map(t => <option key={t.id} value={t.id}>
          {t.slot} · {t.name}{pieces.some(p => p.type.id === t.id) && '　实有'}</option>)}
      </select>
    </label>
    <div className="g20-emblem">
      <Signature slot={entry.slot} />
      <div><small>{entry.grade}品 · {entry.form} · {heldText(piece)}</small>
        <h2>{piece?.name === '候潮' ? '候潮 · ' : ''}{entry.name}</h2>
        <p>{entry.origin}</p></div>
    </div>
    <p className="g20-entry"><strong>{entry.nature}</strong>　{entry.trait ? RELIC_TRAITS[entry.trait] : entry.opening}</p>
    <Line label="名契" value={set?.name ?? '独行不系套装'} />
    {piece && <>
      <Line label={piece.item.trueStars + ' 星 · ' + piece.item.trueTemper + ' 淬'} value={piece.item.mark?.name ?? '未铭'} />
      <div className="g20-row">
        <Action name="gear-wear" disabled={blocked || !!piece.blocked || !piece.seat && !piece.mayWear}
          onClick={() => void run(forgePreview(game, piece.id, piece.seat
            ? { craft: '收起', seat: piece.seat } : { craft: '佩用', seat: piece.native }).action)}>
          {piece.seat ? '收起此器' : '佩用此器'}</Action>
        <Action name="gear-work" onClick={() => inspect(piece.id)}>拿去洗练</Action>
      </div>
      {!piece.seat && !piece.mayWear && <p className="lj-quiet">须先开启部位，兵器还要在塔中换至对应兵形。</p>}
      {piece.blocked && <p className="lj-quiet">{piece.blocked}</p>}
    </>}
    <p className="lj-quiet">实有 {pieces.length} 件。公架借用不作私藏，图样也不能当成真器。</p>
  </>
}

function Sets({ game }: SceneProps) {
  const { pieces, sets } = forgeCatalog(game)
  const [id, select] = useState(GEAR_SETS[0].id)
  const set = GEAR_SETS.find(s => s.id === id)!
  const live = sets.sets.find(s => s.id === id)
  const originals = set.pieces.filter(t => pieces.some(p => p.type.id === t))
  return <>
    <label className="g20-select">名契
      <select data-qa="gear-sets" value={id} onChange={e => select(e.target.value)}>
        {GEAR_SETS.map(s => <option key={s.id} value={s.id}>{s.name} · {s.origin}</option>)}
      </select>
    </label>
    <div className="g20-emblem"><Signature slot="饰" />
      <div><small>实有 {originals.length} 件　·　实佩 {live?.realCount ?? 0} / 4</small>
        <h2>{set.name}</h2><p>{live?.via ? live.via + '成契' : '由第 ' + set.firstFloor + ' 层追溯'}</p>
      </div>
    </div>
    <div className="g20-members" data-qa="gear-members">
      {set.pieces.map(t => <div key={t}><strong>{RELIC_TYPES.find(r => r.id === t)!.name}</strong>
        <small>{heldText(pieces.find(p => p.type.id === t))}</small></div>)}
    </div>
    <p className="g20-entry"><strong>两件 · {live?.two ? '已合' : '未合'}</strong>　{set.two}</p>
    <p className="g20-entry"><strong>四件 · {live?.four ? '已合' : '未合'}</strong>　{set.four}</p>
    <p className="lj-quiet">已有成四件资格时，万象铭或元婴前的孤剑勋可凭三件真品借位。两者不叠，缺的那件不会凭空生出器性。</p>
  </>
}

function Manuals({ game }: SceneProps) {
  const [id, select] = useState<string>(BOOKS[0].id)
  const [combo, link] = useState(BOOK_COMBOS[0].id)
  const book = BOOKS.find(b => b.id === id)!
  const pair = BOOK_COMBOS.find(c => c.id === combo)!
  const known = game.migration?.books.known.includes(id)
  const { books } = forgeCatalog(game)
  const running = books?.books.find(b => b.id === id)
  const matched = books?.pairs.some(p => p.id === pair.id)
  return <>
    <label className="g20-select">翻卷
      <select data-qa="gear-books" value={id} onChange={e => select(e.target.value)}>
        {BOOKS.map(b => <option key={b.id} value={b.id}>{b.name} · {b.grade}</option>)}
      </select>
    </label>
    <div className="g20-emblem"><Signature slot="法" />
      <div><small>{book.origin} · {running ? '在运 ' + running.level + ' 重' : known ? '已习未运' : '只读拓本'}</small>
        <h2>{book.name}</h2><p>{book.opening}</p></div>
    </div>
    {[book.alpha, book.beta, book.peak].map((move, i) => <p className="g20-entry" key={i}>
      <strong>{['甲', '乙', '登峰'][i]} · {move.name}</strong>　{move.effect}</p>)}
    <label className="g20-select">合击
      <select data-qa="gear-combos" value={combo} onChange={e => link(e.target.value)}>
        {BOOK_COMBOS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
    <p className="g20-entry"><strong>{[pair.lead, pair.follow].map(k => BOOKS.find(b => b.id === k)!.name).join(' ＋ ')}</strong>　{pair.effect}</p>
    <p className="lj-quiet">{matched ? '双方已至三重，仍须真接。' : '双方在运且有效三重、同式真接方可合击。'}</p>
  </>
}

export function G20Gear(props: SceneProps) {
  const { game } = props
  const pending = forgeCatalog(game).pieces.find(p => p.item.pending)
  const job = game.forge?.job
  const [room, choose] = useState<Room>(() => job?.kind === '备料'
    ? job.plan.material === '业砂' ? '铭雷' : job.plan.count === 18 ? '定作' : '洗练'
    : job?.kind ?? pending?.item.pending?.kind ?? '器谱')
  const [focus, inspect] = useState(pending?.id ?? game.forge?.job?.id ?? '')
  return <section className="g20-handbook" aria-label="千器物篇">
    <div className="g20-tabs">{rooms.map(key => <Action key={key} name={'gear-' + key} aria-pressed={room === key}
      onClick={() => choose(key)}>{key}</Action>)}</div>
    {room === '器谱' ? <Relics {...props} inspect={id => { inspect(id); choose('洗练') }} /> :
      room === '套装' ? <Sets {...props} /> : room === '功法' ? <Manuals {...props} /> :
        <WorkshopPane key={room} {...props} room={room} focus={focus} inspect={inspect} />}
  </section>
}
