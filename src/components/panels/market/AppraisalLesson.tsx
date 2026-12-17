import { useLayoutEffect, useRef, useState } from 'react'
import type { Lesson } from '../../../engine/marketDao/pokerLesson'
import type { Score } from '../../../engine/marketDao/pokerTypes'
import { valueOf } from './AppraisalTable'
import { cardName } from './SpiritCard'

const targets = ['.ad-hand', '[data-hammer]', '[data-relic]', '[data-spell-id="recolor"]']
const lessons = ['五张同色', '落槌听价', '铜镜借光', '一诏成顺']
interface Hole { left: number; top: number; width: number; height: number; below: boolean }

export function AppraisalLesson({ lesson, count, next, done, preview, active }: {
  lesson: Lesson; count: number; next: () => void; done: () => void; preview: Score; active: boolean
}) {
  const { step, improved, gilded, table, before, suit } = lesson
  const shade = useRef<HTMLDivElement>(null)
  const [hole, setHole] = useState<Hole>()
  const target = gilded ? '.ad-shelf,.ad-abacus' : targets[step - 1]
  useLayoutEffect(() => {
    const root = shade.current?.closest('[data-appraisal]')
    if (!root || active) return
    function measure() {
      const rects = Array.from(root!.querySelectorAll(target), n => n.getBoundingClientRect())
      if (!rects.length) return
      const left = Math.max(4, Math.min(...rects.map(r => r.left)) - 5)
      const right = Math.min(innerWidth - 4, Math.max(...rects.map(r => r.right)) + 5)
      const top = Math.max(4, Math.min(...rects.map(r => r.top)) - (step === 1 ? 12 : 5))
      const bottom = Math.min(innerHeight - 4, Math.max(...rects.map(r => r.bottom)) + 5)
      setHole({ left, top, width: right - left, height: bottom - top, below: (top + bottom) < innerHeight })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    root.querySelectorAll(target).forEach(n => observer.observe(n))
    return () => observer.disconnect()
  }, [target, active, step])
  const odd = table.hand.find(c => c.id === lesson.odd)
  const detail = [
    <>挑齐五张{suit}，认准丹珠印。<br/>不必连号。已选 {count}／5。</>,
    <>同花成了！请落槌听价。<br/>灵牌先响，秘器再从左到右接力。</>,
    improved ? <>同一手牌，铜镜照出右边的望舒环。<br/>眼力乘三，再乘三。</> :
      <>按住照妖铜镜，拖到望舒环左边。<br/>借三倍眼力，也可轻点铜镜移位。</>,
    gilded ? <>五张连号，一色贯通。<br/>下次只差一色时，就请法宝出手。</> :
      <>这手顺子只差一色。<br/>点赦魂诏，把{odd ? cardName(odd) : '异色牌'}改成{suit}。</>,
  ]
  return <div className="ad-coach" ref={shade}>
    {!active && hole && <>
      <div className="ad-halo" data-spotlight style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height }} />
      <section className="ad-whisper" role="status" style={hole.below ? { top: hole.top + hole.height + 15 } :
        { bottom: innerHeight - hole.top + 15 }}>
        <strong>演练 {step}／4　{lessons[step - 1]}</strong>
        <p>{detail[step - 1]}</p>
        {step < 3 && count > 0 && <b>{preview.pattern}　货底 {preview.base} × 眼力 {preview.eye}</b>}
        {step === 3 && <b>{valueOf(before)}{improved && ' → ' + valueOf(preview.total)}</b>}
        {step === 4 && <b>{preview.pattern}　{valueOf(preview.total)}</b>}
        {step === 3 && improved && <button data-next-step onClick={next}>下一步</button>}
        {gilded && <button data-finish-step onClick={done}>演练收笔</button>}
      </section>
    </>}
    {/* A native click, never a touch-end that could fall through to the scene. */}
    <button className="ad-skip" onClick={done}>跳过演练</button>
  </div>
}
