import { useLayoutEffect, useRef, useState } from 'react'
import type { Lesson } from '../../../engine/marketDao/lesson'
import { appraise } from '../../../engine/marketDao/score'
import { valueOf } from './AppraisalTable'
import { AntiqueObject } from './AntiqueArt'

const targets = ['[data-good="jade-1"],[data-good="jade-2"]', '[data-hammer]', '[data-relic]', '.ad-practice']
const lessons = ['同源成双', '落槌听价', '先加后乘', '给玉点翠']
interface Hole { left: number; top: number; width: number; height: number; below: boolean }

export function AppraisalLesson({ lesson, count, next, done, gild, active }: {
  lesson: Lesson; count: number; next: () => void; done: () => void; gild: () => void; active: boolean
}) {
  const { step, improved, gilded, table, before, pair } = lesson
  const shade = useRef<HTMLDivElement>(null)
  const [hole, setHole] = useState<Hole>()
  useLayoutEffect(() => {
    const root = shade.current?.closest('[data-appraisal]')
    if (!root || active) return
    function measure() {
      const rects = Array.from(root!.querySelectorAll(targets[step - 1]), n => n.getBoundingClientRect())
      if (!rects.length) return
      const left = Math.max(4, Math.min(...rects.map(r => r.left)) - 5)
      const right = Math.min(innerWidth - 4, Math.max(...rects.map(r => r.right)) + 5)
      const top = Math.max(4, Math.min(...rects.map(r => r.top)) - 5)
      const bottom = Math.min(innerHeight - 4, Math.max(...rects.map(r => r.bottom)) + 5)
      setHole({ left, top, width: right - left, height: bottom - top, below: (top + bottom) < innerHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    root.querySelectorAll(targets[step - 1]).forEach(n => observer.observe(n))
    return () => observer.disconnect()
  }, [step, count, improved, gilded, active])
  const bill = appraise(table, pair)
  const detail = [
    count ? '再挑另一件玉器，摆在同一架。' : '请并蒂璧与双鱼佩上架，两玉成双。',
    '成双成对。货底 152，眼力 2。落槌后，听听案头两件秘器怎样抬价。',
    improved ? '笔先添四，钟再翻倍。同一对玉器，换个座次就多了一半。' :
      '定音钟翻倍，点睛笔加四。按住左边的钟，拖到笔的右边。也能轻点移位。',
    gilded ? '金玉先让眼力长一半。暗摊最后打理的两件，下更先上桌。' :
      '压舱价够了，就能去暗摊。花四两给并蒂璧点翠，看看这对玉能卖多少。',
  ]
  return <>
    {!active && step === 4 && <div className="ad-practice">
      <div><AntiqueObject good={table.stock.find(g => g.id === pair[0])!} /></div>
      <button className="ad-gilded" onClick={gilded ? done : gild}>{gilded ? '演练收笔' : '点翠贴金'}</button>
    </div>}
    <div className="ad-coach" ref={shade}>
      {!active && hole && <>
        <div className="ad-halo" data-spotlight style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height }} />
        <section className="ad-whisper" role="status" style={hole.below ? { top: hole.top + hole.height + 17 } :
          { bottom: innerHeight - hole.top + 17 }}>
          <strong>演练 {step}／4　{lessons[step - 1]}</strong>
          <p>{detail[step - 1]}</p>
          {step >= 3 && <b>{valueOf(before)}{improved && ' → ' + valueOf(bill.total)}</b>}
          {step === 3 && improved && <button onClick={next}>下一步</button>}
        </section>
      </>}
      {/* Never dismiss an overlay on touch-up. The browser's following click
          could otherwise land on the exit control uncovered beneath it. */}
      <button className="ad-skip" onClick={done}>跳过演练</button>
    </div>
  </>
}
