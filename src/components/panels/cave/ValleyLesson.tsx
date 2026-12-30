import { useLayoutEffect, useRef } from 'react'
import type { Point } from '../../../engine/caveDao/defenseTypes'
import { extent } from './valleyHands'
import { project, type ValleyView } from './valleyView'

export type Lesson = {
  step: 1 | 2 | 3 | 4
  until: number
  catchAt?: Point
  reward?: number
}

type Props = {
  lesson: Lesson
  view: ValleyView
  waiting: boolean
  open: boolean
  aiming: boolean
  summon: () => void
  leave: () => void
}

function prompt({ open, lesson: { step, reward }, aiming, waiting }: Props): [string, string, string] {
  if (step === 1) return open
    ? ['建一座剑营', '点「剑营」。3名剑傀会拦住地面怪。', '[data-build="camp"]']
    : ['选择阵位', '点发亮的石台。山道转弯处，最适合让剑傀把守。', '[data-pad="0"]']
  if (step === 2 && waiting) return ['剑傀出战', '剑傀负责拦怪，再建一座飞剑台负责远攻。', '']
  if (step === 2) return open
    ? ['在旁边建剑台', '点「剑台」。剑傀留住妖兽，飞剑在后追击。', '[data-build="sword"]']
    : ['一远一近', '点旁边的石台。连上飞剑台能让剑傀伤害加25%。', '[data-pad="1"]']
  if (step === 3) {
    if (waiting) return ['连线成功', '剑傀伤害加25%。有只妖狼漏过去了！', '']
    return aiming ? ['落在狼前', '点亮圈，分身就能截住这头狼。分身可留12秒。', '[data-lesson-target]']
      : ['召唤分身', '点「急召分身」。每16秒可以用一次。', '[data-action="summon"]']
  }
  if (reward !== undefined) return ['灵气 +' + reward, '提前开波能多拿灵气，用来造塔或升级。', '']
  return waiting ? ['截住了', '分身挡住了妖狼，可以提前开始下一波。', '']
    : ['提前开波', '点击入口的红旗，越早开波，拿到的灵气越多。', '[data-action="early"]']
}

/** Measure the actual clickable node, including transforms and safe-area offsets.
 * The cutout itself never receives input: only the next valid action is live. */
export function ValleyLesson(props: Props) {
  const { lesson, view, leave } = props
  const [title, line, selector] = prompt(props)
  const light = useRef<HTMLDivElement>(null)
  const note = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const ring = light.current, tip = note.current
    if (!tip || !ring) return
    const action = selector ? ring.parentElement?.querySelector<HTMLElement>(selector) : null
    ring.hidden = !action
    const box = action?.getBoundingClientRect()
    const lower = !box || box.top + box.height / 2 < view.height * .5
    tip.dataset.lower = String(lower)
    if (!box) return
    const x = box.left + box.width / 2, y = box.top + box.height / 2
    const style = extent({ x, y, w: box.width + 10, h: box.height + 10 })
    ring.style.left = style.left + 'px'
    ring.style.top = style.top + 'px'
    ring.style.width = style.width + 'px'
    ring.style.height = style.height + 'px'
    ring.style.borderRadius = box.width > box.height * 1.7 ? '14px' : '46%'
    if (view.height < 500) tip.dataset.left = String(x > view.width / 2)
    else delete tip.dataset.left
  }, [view, selector])
  const catchAt = lesson.catchAt
  return <>
    {props.aiming && catchAt && <button aria-label="在此落下分身" type="button"
      data-lesson-target="" className="vyl-catch"
      style={extent({ ...project(view, catchAt), w: 52, h: 52 })} onClick={props.summon}>落</button>}
    <div className="vyl-spot" data-spotlight="" data-focus={selector} ref={light} aria-hidden="true" />
    <section className="vyl-lesson" ref={note} role="status">
      <div><h2><i>{'1234'[lesson.step - 1]}</i>{title}</h2><p>{line}</p></div>
      {lesson.reward !== undefined && <button type="button" data-action="finish-lesson" onClick={leave}>演练完成</button>}
    </section>
  </>
}
