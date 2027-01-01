import {
  useLayoutEffect, useMemo, useReducer, useRef, useState,
  type KeyboardEvent, type PointerEvent, type RefObject,
} from 'react'
import { inkSynth } from '../../../audio/inkSynth'
import { useInkScene } from '../../../audio/useInkScene'
import { settleCampaign, type CampaignBook, type CampaignSettlement } from '../../../engine/caveDao/campaignBook'
import { issue, type Command, type Defense, type Point } from '../../../engine/caveDao/defense'
import { TICKS, specFor } from '../../../engine/caveDao/defenseField'
import { forecast, triggerLessonWolf } from '../../../engine/caveDao/defenseWaves'
import { CampaignStory } from './Campaign'
import { ValleyLesson, type Lesson } from './ValleyLesson'
import { ValleyLotus, ranks, bonds } from './ValleyLotus'
import { ValleyRest, type Leaf } from './ValleyRest'
import { Herald, Seals, ValleyHead } from './ValleySeals'
import { useValleyClock } from './useValleyClock'
import { dragMarks, extent, flagBox, gripLift, keyTarget, type Aim } from './valleyHands'
import { nearestRoad, padSize, project, valleyView } from './valleyView'

type Drag = { pointer: number; aim: Aim; start: Point; dragging: boolean; casting: boolean }
type Props = {
  game: Defense
  book?: CampaignBook
  suspended?: boolean
  resumed?: boolean
  onSuspend?: () => void
  cancel: RefObject<() => void>
  onAgain?: () => void
  onPractice?: () => void
  onCampaign: () => void
  onClose: () => void
}

function useValleyView() {
  const [view, setView] = useState(() => valleyView(window.innerWidth, window.innerHeight))
  useLayoutEffect(() => {
    const resize = () => setView(valleyView(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return view
}

const aimHint = {
  hero: '点路移动阵主', clone: '点山道，分身拦敌',
  meteor: '点路连砸3次', rally: '在圈内点山道移旗',
}
const shortAim = { hero: '点路飞身', clone: '点路拦敌', meteor: '点路落火', rally: '圈内移旗' }

export function ValleyBattle({ game: g, book, suspended, resumed, onSuspend, cancel, onAgain, onCampaign, onPractice, onClose }: Props) {
  const [speed, setSpeed] = useState<1 | 2>(1)
  const [lesson, teach] = useState<Lesson | undefined>(g.lesson ? { step: 1, until: 0 } : undefined)
  const [selected, select] = useState<number | null>(null)
  const [aim, setAim] = useState<Aim>()
  const [target, setTarget] = useState<Point | null>(null)
  const [leaf, open] = useState<Leaf | undefined>(resumed ? 'pause' : undefined)
  const [story, read] = useState<number>()
  const [receipt, note] = useState<CampaignSettlement>()
  const [notice, say] = useState('')
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const surface = useRef<HTMLCanvasElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const submitted = useRef(false)
  const message = useRef(0)
  const view = useValleyView()
  const stopped = g.status !== 'playing'
  const paused = !!(suspended || leaf || story || stopped)
  const waiting = !!lesson && g.tick < lesson.until
  const next = forecast(g)
  const path = next && g.early && (!lesson || lesson.step === 4 && lesson.reward === undefined)
    ? next.groups[0].path : undefined
  const flag = useMemo(() => path === undefined ? null : flagBox(view, g.map, path), [g.map, view, path])
  const marks = lesson ? [] : dragMarks(view, g, flag)
  const rally = aim?.type === 'rally' ? aim.pad : null
  const openWheel = selected !== null
  const stats = g.stats
  useInkScene(paused ? null : 'battle')
  useValleyClock(g, surface, { view, selected, target, rally, speed, until: lesson?.until }, paused, refresh)

  function clear() {
    select(null)
    setAim(undefined)
    setTarget(null)
    drag.current = null
  }
  function tell(text: string) {
    say(text)
    window.clearTimeout(message.current)
    message.current = window.setTimeout(() => say(''), 1900)
  }
  function rest(page: Leaf) { clear(); open(page) }
  function back() {
    if (suspended || story) return
    if (lesson) onCampaign()
    else if (leaf === 'result') { if (receipt) onCampaign() }
    else if (leaf) open(undefined)
    else if (aim || openWheel) clear()
    else rest('menu')
  }
  useLayoutEffect(() => {
    if (!suspended) cancel.current = back
  })
  useLayoutEffect(() => () => window.clearTimeout(message.current), [])
  useLayoutEffect(() => {
    if (!stopped || !book || submitted.current) return
    submitted.current = true
    rest('result')
    inkSynth.play({ kind: g.status === 'won' ? 'confluence' : 'seal' })
    void settleCampaign(book, g).then(result => {
      note(result)
      if (result.act) read(result.act)
    })
  }, [g, book, stopped])

  function send(command: Command) {
    if (paused || waiting || g.status !== 'playing') return
    if (lesson && !(
      (lesson.step === 1 && command.type === 'build' && command.pad === 0 && command.kind === 'camp') ||
      (lesson.step === 2 && command.type === 'build' && command.pad === 1 && command.kind === 'sword') ||
      (lesson.step === 3 && command.type === 'clone' && command.at === lesson.catchAt) ||
      (lesson.step === 4 && command.type === 'early' && lesson.reward === undefined)
    )) return
    const before = g.links.length
    const bonus = g.bounty
    if (!issue(g, command)) {
      if (command.type === 'rally') tell('请点绿圈内的山路')
      else tell('现在不能使用这个操作。')
      return
    }
    clear()
    say('')
    if (lesson) {
      switch (lesson.step) {
        case 1: teach({ step: 2, until: g.tick + TICKS }); break
        case 2: teach({ step: 3, until: g.tick + 3 * TICKS, catchAt: triggerLessonWolf(g) }); break
        case 3: teach({ step: 4, until: g.tick + 1.5 * TICKS }); break
        case 4: teach({ step: 4, until: g.tick + 4 * TICKS, reward: bonus }); break
      }
    } else if (command.type === 'early') tell('提前开波 · 灵气 +' + bonus)
    else if (command.type === 'build' && g.links.length > before) {
      const newLink = g.links.find(l => l.a === command.pad || l.b === command.pad)
      if (newLink) tell(bonds[newLink.kind])
    }
    inkSynth.play({ kind: g.links.length > before ? 'confluence'
      : command.type === 'meteor' ? 'thunder' : command.type === 'early' ? 'charge'
        : command.type === 'hero' ? 'swing' : command.type === 'upgrade' ? 'forge' : 'seal' })
    refresh()
  }

  function pointFor(e: PointerEvent) {
    const bounds = field.current!.getBoundingClientRect()
    return { x: e.clientX - bounds.left, y: e.clientY - bounds.top }
  }
  function targetFor(order: Aim, pos: Point) {
    if (order.type === 'rally') return g.towers.find(t => t.pad === order.pad)?.rally ?? g.hero
    return nearestRoad(view, g.map, pos)
  }
  function pick(order: Aim) {
    if (paused || waiting) return
    clear()
    say('')
    if (aim?.type === order.type) return
    setAim(order)
    setTarget(lesson?.catchAt ?? targetFor(order, project(view, g.hero)))
    field.current?.focus({ preventScroll: true })
    inkSynth.play({ kind: 'inspect' })
  }
  function begin(e: PointerEvent<HTMLElement>, order: Aim, casting: boolean) {
    if (paused || lesson || drag.current || !e.isPrimary || e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointer: e.pointerId, start: pointFor(e), aim: order, dragging: false, casting }
    if (casting) setTarget(nearestRoad(view, g.map, pointFor(e)))
  }
  function move(e: PointerEvent) {
    const hand = drag.current
    if (!hand || hand.pointer !== e.pointerId) return
    const to = pointFor(e)
    if (!hand.dragging && Math.hypot(to.x - hand.start.x, to.y - hand.start.y) > 7) {
      hand.dragging = true
      setAim(hand.aim)
    }
    if (hand.dragging || hand.casting) setTarget(nearestRoad(view, g.map, to))
  }
  function end(e: PointerEvent) {
    const hand = drag.current
    if (!hand || hand.pointer !== e.pointerId) return
    drag.current = null
    if (e.type === 'pointercancel' || e.type === 'lostpointercapture') { clear(); return }
    const pos = pointFor(e)
    if (!hand.casting && !hand.dragging && Math.hypot(pos.x - hand.start.x, pos.y - hand.start.y) <= 7) {
      pick(hand.aim)
    } else if (pos.x >= 0 && pos.x < view.width && pos.y >= 0 && pos.y < view.height) {
      send({ ...hand.aim, at: nearestRoad(view, g.map, pos) })
    } else clear()
  }
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (!aim || !target || lesson || e.target !== field.current) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!e.repeat) send({ ...aim, at: target })
    } else if (e.key.startsWith('Arrow')) { e.preventDefault(); setTarget(keyTarget(g.map, target, e.key)) }
  }
  if (suspended) return null
  return <div className="vyl-battle" data-formation="" data-mode={g.options.mode} data-role={g.options.hero} data-stage={g.stage} data-phase={g.status}
    data-wave={g.wave} data-tick={g.tick} data-speed={speed} data-paused={paused} data-hp={g.hearts} data-qi={g.qi}
    data-stars={g.stars} data-links={g.links.length} data-hero-x={g.hero.x} data-hero-y={g.hero.y}
    data-monsters={[...new Set(g.enemies.map(e => e.kind))].join(',')} data-lesson-step={lesson?.step ?? 0}
    data-hero-moves={stats.heroMoves} data-meteors={stats.meteors} data-clones={stats.clones} data-rallies={stats.rallies}
    data-early={stats.early} data-bonus={stats.bonus} data-seals={stats.seals} data-summons={stats.summons}
    data-sealed={g.towers.filter(t => t.sealed).length} data-kills={stats.kills} data-blocks={stats.blocks}
    data-clone-blocks={stats.cloneBlocks} data-cleared={g.cleared} data-aim={aim?.type ?? ''}>
    <div className="vyl-field" ref={field} tabIndex={-1} inert={paused}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={keyboard}>
      <canvas ref={surface} data-valley="" aria-label={g.map.name + ' · 护山大阵'}
        onPointerDown={e => { if (aim && !lesson) begin(e, aim, true) }} />
      <div className="vyl-controls" inert={openWheel}>
        {g.map.pads.map((p, i) => {
          const tower = g.towers.find(t => t.pad === i)
          const name = tower ? specFor(tower).name + ' · ' + ranks[tower.level] : '空阵基'
          const size = padSize(view)
          return <button key={i} className="vyl-pad" type="button"
            data-pad={i} data-kind={tower?.kind ?? ''} data-level={tower?.level ?? 0} data-evolved={tower?.branch ?? ''}
            style={extent({ ...project(view, p), w: size, h: size })} aria-label={'阵基 ' + (i + 1) + ' · ' + name}
            disabled={!!aim || !!lesson && (waiting || lesson.step !== i + 1 || lesson.step > 2)}
            onClick={() => { select(i); inkSynth.play({ kind: 'inspect' }) }} />
        })}
        {marks.map(({ pad, at, handle }) => {
          const order: Aim = pad === -1 ? { type: 'hero' } : { type: 'rally', pad }
          const shifted = Math.hypot(at.x - handle.x, at.y - gripLift(pad) - handle.y) > 4
          return <button type="button" className="vyl-mark" key={pad} data-hero={pad === -1 ? '' : undefined}
            data-flag={pad === -1 ? undefined : pad} data-x={at.x} data-y={at.y}
            style={extent(handle)} aria-label={pad === -1 ? '移动阵主' : '移动阵基 ' + (pad + 1) + ' 的集结旗'}
            disabled={!!aim} onPointerDown={e => begin(e, order, false)}
            onClick={e => { if (e.detail === 0) pick(order) }}>
            {shifted && <><svg width="44" height="44" aria-hidden="true">
              <line x1="22" y1="22" x2={22 + at.x - handle.x} y2={22 + at.y - handle.y}
                stroke="currentColor" strokeDasharray="3 2"/></svg><i>{pad < 0 ? '尊' : '旗'}</i></>}
          </button>
        })}
        {flag && next && <Herald game={g} wave={next} box={flag}
          blocked={waiting || !!aim} call={() => send({ type: 'early' })}/>}
        {g.map.terrain.kind === 'dragon' && <button type="button" className="vyl-thunder" data-action="thunder"
          disabled={g.qi < 80 || !!g.thunderCd || !!aim} onClick={() => send({ type: 'thunder' })}
          aria-label="星脉雷眼，花80灵气全图劈雷，解除所有封塔">
          劈雷解封<br/>{g.thunderCd ? Math.ceil(g.thunderCd / TICKS) + '秒' : '80灵气'}
        </button>}
        <Seals game={g} selected={aim?.type} teach={waiting ? -1 : lesson?.step} onAim={type => pick({ type })} />
      </div>
      <ValleyHead g={g} lesson={lesson?.step} speed={speed} locked={openWheel} pause={() => rest('pause')} open={() => rest('menu')}
        toggle={() => setSpeed(value => value === 1 ? 2 : 1)} skip={onCampaign} />
      {!lesson && (aim || notice) && <div className="vyl-notice" role="status">
        <span>{notice || (aim && (view.width <= 360 ? shortAim : aimHint)[aim.type])}</span>
        {aim && <button type="button" data-action="cancel" onClick={clear}>收起</button>}
      </div>}
      {openWheel && <ValleyLotus game={g} view={view} pad={selected} only={lesson && (lesson.step === 1 ? 'camp' : 'sword')}
        cancel={clear} rally={() => pick({ type: 'rally', pad: selected })} send={send} />}
      {lesson && <ValleyLesson lesson={lesson} view={view} waiting={waiting} open={openWheel} aiming={!!aim}
        summon={() => { if (lesson.catchAt) send({ type: 'clone', at: lesson.catchAt }) }} leave={onCampaign} />}
    </div>
    {leaf && <ValleyRest onSuspend={onSuspend} leaf={leaf} game={g} result={receipt} onCampaign={onCampaign} onAgain={onAgain ?? onCampaign}
      onBack={back} onPractice={onPractice ?? onCampaign} onWithdraw={() => rest('withdraw')} onClose={onClose} />}
    {story && <CampaignStory id={story} close={() => read(undefined)} />}
  </div>
}
