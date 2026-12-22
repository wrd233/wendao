import { useLayoutEffect, useRef, useState } from 'react'
import { inkSynth } from '../../../audio/inkSynth'
import { TALENTS } from '../../../data/caveDao/defenseData'
import { FORMATION_ACTS } from '../../../data/caveDao/story'
import { VALLEYS } from '../../../data/caveDao/valleys'
import { RANKS, RANK_THRESHOLDS, homeAdvice } from '../../../engine/caveDao/archive'
import { readCampaignBook, updateTalent, type CampaignBook } from '../../../engine/caveDao/campaignBook'
import { ENDLESS_REWARD_LIMIT, talentKeys } from '../../../engine/caveDao/campaignRecord'
import type { TalentKind } from '../../../engine/caveDao/defenseTypes'
import { useWorldStore } from '../../../store/worldStore'
import { InkAvgTheatre } from '../../chronicle/InkAvgTheatre'
import { JadePopover } from '../../gameUi'
import './Campaign.css'

const numeral = '〇一二三四五六七八九'
const branches = { camp: '剑营', sword: '剑台', cannon: '雷炮', rune: '玄符', seal: '法印' }
const places = [...VALLEYS.map(v => v.name), '九幽无尽潮']
const scenes = ['summit/cave', 'exploration/ferry', 'summit/gear', 'exploration/tomb', 'summit/combat', 'summit/meridian']
const tactics = [
  '大弯处让剑傀拦路，紧挨着架一座雷丹炮。',
  '南北两路妖狼踏雾而来，本尊可在桥头接应。',
  '厚甲交给玄符，飞鸦得靠剑台与玄符来打。',
  '三岔道上先斩招魂师，免得白骨死而复生。',
  '妖尊会封塔。两扇山门都要留人守。',
  '潮水一轮比一轮急，能多留一盏心火便多留一盏。',
]
const positions = {
  wide: [[10, 65], [26, 34], [42, 60], [58, 27], [75, 48], [90, 19]],
  tall: [[24, 84], [73, 69], [27, 54], [73, 39], [27, 24], [73, 10]],
}

/** Pin centres and the path behind them share a coordinate system. */
function Trail({ layout, cleared }: { layout: keyof typeof positions; cleared: number }) {
  const points = positions[layout]
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={'wd-map-' + layout} aria-hidden="true">
    {points.slice(1).map(([x, y], i) => {
      const [u, v] = points[i]
      const mid = (u + x) / 2
      const path = 'M' + u + ',' + v + ' C' + mid + ',' + (v - 17) + ' ' + mid + ',' + (y + 17) + ' ' + x + ',' + y
      return <g key={i} data-lit={i < cleared}>
        <path d={path} strokeWidth="4" stroke="#092022a1" vectorEffect="non-scaling-stroke" />
        <path d={path} strokeWidth="1.6" strokeDasharray="4 7" strokeLinecap="round"
          vectorEffect="non-scaling-stroke" stroke="currentColor" />
      </g>
    })}
  </svg>
}

function Landscape({ book, selected, select }: { book: CampaignBook; selected: number; select: (i: number) => void }) {
  const cleared = book.stars.filter(Boolean).length
  return <div className="wd-map-route" role="group" aria-label="山河五关">
    <Trail layout="wide" cleared={cleared} />
    <Trail layout="tall" cleared={cleared} />
    {places.map((name, i) => {
      const locked = i > cleared
      const stars = book.stars[i] ?? 0
      const score = i === 5 ? book.endlessBest ? '守过' + book.endlessBest + '潮' : '待迎潮'
        : stars ? '得' + stars + '星' : '尚未守成'
      const [x, y] = positions.wide[i], [u, v] = positions.tall[i]
      return <button key={name} className="wd-map-pin" type="button"
        style={{ '--x': x + '%', '--y': y + '%', '--u': u + '%', '--v': v + '%' } as React.CSSProperties}
        data-stage={i === 5 ? 'endless' : i + 1} data-locked={locked}
        aria-label={name + ' · ' + (locked ? '尚未开启' : score)} aria-pressed={selected === i}
        onClick={() => { select(i); inkSynth.playChime(i) }}>
        <img alt="" draggable={false} src={'/art/' + scenes[i] + '.webp'} />
        <span className="wd-map-place"><i>{i === 5 ? '幽' : numeral[i + 1]}</i>{name}</span>
        <span className="wd-map-score" aria-hidden="true">{!locked && (i === 5 ? score :
          [0, 1, 2].map(n => <svg viewBox="0 0 20 20" key={n} data-lit={n < stars}>
            <path d="M10 1Q11 9 19 10Q11 11 10 19Q9 11 1 10Q9 9 10 1Z" stroke="currentColor" strokeWidth="1.3" />
          </svg>))}</span>
      </button>
    })}
  </div>
}

export function CampaignStory({ id, close }: { id: number; close: () => void }) {
  const act = FORMATION_ACTS.find(a => a.id === id)
  if (!act) return null
  return <InkAvgTheatre key={id} volumeId={'cave-' + id} title={act.title}
    subtitle={'问阵三劫 · 第' + numeral[id] + '折'} beats={act.beats} mood={act.mood}
    setting={id === 1 ? undefined : 'mountain'} onClose={close} onSkip={close} closeLabel="归阵" />
}

function Scroll({ book, read }: { book: CampaignBook; read: (id: number) => void }) {
  return <div className="wd-map-scroll">
    <p>{RANKS[book.rank - 1]} · 阵印 {book.marks} 枚 · 守成 {book.wins} 次</p>
    {FORMATION_ACTS.map(act => {
      const open = book.acts.includes(act.id)
      return <button key={act.id} type="button" data-act={act.id} disabled={!open} onClick={() => read(act.id)}>
        <span>第{numeral[act.id]}折</span>{act.title}<small>{open ? '重温' : act.unlock}</small>
      </button>
    })}
    <p>{book.rank < RANKS.length
      ? '再得' + (RANK_THRESHOLDS[book.rank] - book.marks) + '枚阵印，便可晋入「' + RANKS[book.rank] + '」。'
      : '七阶已满，掌中山河自成一界。'}</p>
    <p>初次守成得五印，首次三星再得三印。<br />
      无尽潮每多守一潮添一印，至第{ENDLESS_REWARD_LIMIT}潮为止。<br />随印可得灵气，气海已满便不再添。</p>
    {(book.blueprints > 0 || book.cores > 0) && <p>奇观图纸 {book.blueprints} 种，洞天核 {book.cores} 枚。
      {book.cores ? '陨火已凝成洞天陨星。' : '入阵时灵气更足。'}</p>}
    {book.best.length > 0 && <div className="wd-map-best-wrap">
      <JadePopover
        title={`旧阵拓本 · ${book.bestSize} 方盘守至第${numeral[book.bestWave]}潮`}
        trigger={`ⓘ 旧阵拓本 · ${book.bestSize} 方盘守至第${numeral[book.bestWave]}潮`}
      >
        {homeAdvice(useWorldStore.getState(), book).map(t => <p key={t}>{t}</p>)}
      </JadePopover>
    </div>}
  </div>
}

function StarTree({ book, busy, learn }: {
  book: CampaignBook; busy: boolean; learn: (key: TalentKind | 'reset') => void
}) {
  const [[k, n], inspect] = useState<[TalentKind, number]>(['camp', Math.min(2, book.talents.camp)])
  const skill = TALENTS[k][n]
  const used = talentKeys.some(key => book.talents[key] > 0)
  return <>
    <p aria-live="polite">可用星数 <strong>{book.freeStars}</strong> · 轻点星名看功用，留十八点心火得三星</p>
    <div className="wd-map-tree">
      {talentKeys.map(key => {
        const tier = book.talents[key]
        return <div key={key}>
          <h3>{branches[key]}</h3>
          {TALENTS[key].map(({ name, desc }, i) =>
            <button key={name} className="wd-map-bud" data-lit={i < tier} data-next={i === tier} type="button"
              onClick={() => inspect([key, i])} aria-pressed={key === k && n === i}
              aria-label={name + (i < tier ? '，已点亮。' : '。') + desc}><span>{name}</span></button>)}
          <button type="button" data-talent={key} className="wd-map-grow"
            aria-label={tier === 3 ? branches[key] + '已满' : '点亮' + branches[key] + '的' + TALENTS[key][tier].name}
            disabled={busy || !book.freeStars || tier === 3 || !!book.error}
            onClick={() => { inspect([key, tier]); learn(key) }}>{tier === 3 ? '已满' : '添星'}</button>
        </div>
      })}
    </div>
    <p className="wd-map-hint" aria-live="polite">{skill.name} · {skill.desc}</p>
    <button data-action="reset-talents" className="wd-map-btn" type="button" disabled={busy || !used}
      onClick={() => { learn('reset'); inspect(['camp', 0]) }}>免费重置</button>
  </>
}

type Page = 'talents' | 'acts'
type MenuProps = { onStart: (level: number, endless: boolean) => void; onLesson: () => void; onClose: () => void }

export function Campaign({ onStart, onLesson, onClose }: MenuProps) {
  const [book, setBook] = useState(() => readCampaignBook(useWorldStore.getState()))
  const [selected, select] = useState(book.unlocked - 1)
  const [page, turn] = useState<Page>()
  const [story, read] = useState<number>()
  const [busy, setBusy] = useState(false)
  const [error, report] = useState('')
  const leaf = useRef<HTMLElement>(null)
  const previous = useRef<HTMLButtonElement>(null)
  const open = selected < book.unlocked || (selected === 5 && book.endless)
  const info = selected === 5 ? book.endlessBest ? '曾守' + book.endlessBest + '潮' : '无尽'
    : numeral[VALLEYS[selected].waves.length] + '潮'
  useLayoutEffect(() => {
    if (page) leaf.current?.focus({ preventScroll: true })
    else previous.current?.focus({ preventScroll: true })
  }, [page])
  function openPage(p: Page, btn: HTMLButtonElement) {
    previous.current = btn
    turn(p)
  }
  async function learn(key: TalentKind | 'reset') {
    setBusy(true)
    const result = await updateTalent(book, key)
    report(result.error)
    if (!result.error) {
      setBook(result.book)
      inkSynth.playChime(key === 'reset' ? 0 : result.book.talents[key])
    }
    setBusy(false)
  }
  return <section data-campaign="" className="wd-map" aria-label="护山大阵">
    <div className="wd-map-main" inert={!!page}>
      <header>
        <h2>护山大阵</h2>
        <button data-action="lesson" className="wd-map-btn" type="button" onClick={onLesson}>演练</button>
        <button data-action="close-campaign" className="wd-map-btn" type="button" onClick={onClose}>回洞府</button>
      </header>
      <Landscape book={book} selected={selected} select={select} />
      <footer>
        <div className="wd-map-description" aria-live="polite">
          <h3>{places[selected]}<small>{info}</small></h3>
          <p>{error || book.error || (open ? tactics[selected] : '先守住' + places[selected - 1] + '。')}</p>
        </div>
        <div className="wd-map-library">
          <button className="wd-map-btn" type="button" data-action="talents"
            onClick={e => openPage('talents', e.currentTarget)}>五脉星图{book.freeStars > 0 && <strong> ✦{book.freeStars}</strong>}</button>
          <button className="wd-map-btn" type="button" data-action="acts"
            onClick={e => openPage('acts', e.currentTarget)}>问阵三劫</button>
        </div>
        <button data-action="start-stage" className="wd-map-start" type="button" disabled={!open || !!book.error || !!error || busy}
          onClick={() => onStart(Math.min(selected + 1, 5), selected === 5)}>{open ? '入阵守山' : '山门未开'}</button>
      </footer>
    </div>
    {page && <div className="wd-map-veil" onClick={e => {
      if (!busy && e.target === e.currentTarget) turn(undefined)
    }}>
      <section data-leaf={page} ref={leaf} data-local-scroll="" tabIndex={-1} className="wd-map-leaf"
        aria-label={page === 'talents' ? '五脉星图' : '问阵三劫'} onKeyDown={e => {
          if (e.key === 'Escape' && !story) {
            e.preventDefault()
            e.stopPropagation()
            if (!busy) turn(undefined)
          }
        }}>
        <h2>{page === 'talents' ? '五脉星图' : '问阵三劫'}</h2>
        <button data-action="close-leaf" type="button" disabled={busy} onClick={() => turn(undefined)}>合卷</button>
        {page === 'talents' ? <StarTree book={book} busy={busy} learn={learn} /> : <Scroll book={book} read={read} />}
        {(error || book.error) && <p role="alert">{error || book.error}</p>}
      </section>
    </div>}
    {story && <CampaignStory id={story} close={() => read(undefined)} />}
  </section>
}
