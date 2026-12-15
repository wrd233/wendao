import { useState } from 'react'
import { BookOpen, ScrollText } from 'lucide-react'
import { exhibitShelf, IDENTITY_CLUES, identityStory, jingheChronicle } from '../../../game/world'
import { Scene } from './Scene'
import { Sheet } from './Sheet'
import type { FolioProps } from './Expedition'

const dates = [
  { year: 5, month: 2, name: '五年春' },
  { year: 42, month: 12, name: '四十二年冬' },
  { year: 49, month: 8, name: '四十九年秋' },
]
const years = new Map([[5, '五'], [42, '四十二'], [49, '四十九']])
const months = '正二三四五六七八九十'
const date = ({ year, month }: { year: number; month: number }) =>
  '景和' + (years.get(year) ?? year) + '年' + (months[month - 1] ?? month) + '月'
const topics = ['此身生平', '人地', '大道作品', '万象', '未竟'] as const

export function Chronicle({ state, send, locked }: FolioProps) {
  const [asOf, setDate] = useState(2)
  const [topic, select] = useState<typeof topics[number]>('此身生平')
  const [dialog, setDialog] = useState<HTMLElement | null>(null)
  const { entries, columns } = jingheChronicle(dates[asOf])
  const visible = entries.filter(e => columns[topic].includes(e.id))
  const story = identityStory(state.clues)
  const stele = entries.some(e => e.id === 'stele')
  return <>
    <section className="wd-stage wd-scroll" aria-label="景和旧卷">
      <Scene stele={stele}/>
      <div className="wd-poem">
        <small>长生录 · 景和旧卷</small>
        <h2>{stele ? '潮退见碑' : '芦津赠剑'}</h2>
        <span>{stele ? '石缝里生着白苔。' : '我说，等船。'}</span>
      </div>
    </section>
    <section className="wd-paper" aria-label="双年月年表" data-local-scroll="">
      <div className="wd-eyebrow"><span><BookOpen size={17}/>读至景和</span><span>依发生年月排列</span></div>
      <div className="wd-row wd-dates">{dates.map((d, index) =>
        <button key={d.year} data-action={'year-' + d.year} aria-pressed={index === asOf}
          onClick={() => { setDate(index); select('此身生平') }}>{d.name}</button>)}</div>
      <div className="wd-index">
        <h2>长生录</h2>
        <label>篇目<select data-action="column" value={topic} onChange={e => select(e.target.value as typeof topic)}>
          {topics.map(name => <option key={name} value={name}>{name} · {columns[name].length}</option>)}</select></label>
      </div>
      <div className="wd-annals" data-value="entries">
        {visible.map(e => <article key={e.id} data-entry={e.id}>
          <div className="wd-date"><time>{date(e.occurred)}</time><span>{e.source}</span></div>
          <h3>{e.title}</h3>
          <p>{e.text}</p>
          <small>{e.learned.year !== e.occurred.year ? date(e.learned) + '才获知。仅证有此题款，未证三舟实过。'
            : '当时亲历，当时获知。'}</small>
        </article>)}
        {!visible.length && <p>这一栏尚无已知实事。水色如旧，留白不补。</p>}
      </div>
      {topic === '万象' && <div data-value="exhibit">
        <small>六格展架 · 图录留名，赠出的候潮不在手中。</small>
        <div className="wd-shelf">{exhibitShelf(['codex_relic_bamboo'], 5, []).slots.map((item, i) => <span key={i}>{item ?? '空'}</span>)}</div>
      </div>}
      <button className="wd-link" data-action="clues" aria-haspopup="dialog" onClick={e => setDialog(e.currentTarget)}>
        <ScrollText size={17}/>辨认缺页<span>身世线索 · {story.known.length} / 4</span></button>
    </section>
    {dialog && <Sheet title="缺页的另一面" opener={dialog} close={() => setDialog(null)}>
      <p>重看四处已留下的旧物，先查哪一处都可以。它们只够立说，不会替你改写身世。</p>
      <div className="wd-clues">{IDENTITY_CLUES.map((clue, i) => {
        const known = story.known.includes(clue)
        return <button key={clue} aria-disabled={locked || known} aria-pressed={known}
          data-action={'clue-' + i} onClick={() => { if (!known) send(['inspect', clue]) }}>
          {clue}<small>{known ? '已核' : '查阅'}</small></button>
      })}</div>
      <div className="wd-hint" data-value="hypotheses" aria-live="polite">
        {story.hypotheses.length ? story.hypotheses.map(title => <p key={title}>{title}</p>)
          : '已核 ' + story.known.length + ' 处。证据尚缺，暂不题字。'}
      </div>
      <small>就此放下也无妨，真灵仍受护持。</small>
    </Sheet>}
  </>
}
