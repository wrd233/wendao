import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { CSSProperties, PointerEvent as ReactPointer } from 'react'
import { Pause, Sparkles, Wind, Shield, Swords } from 'lucide-react'
import { inkSynth } from '../../audio/inkSynth'
import { setBattleActive } from '../../engine/combat/battleActivity'
import { createArena, inkResult, queueInput, stepArena } from '../../engine/towerInk'
import type { InkResult, InkSetup } from '../../engine/towerFusion'
import { formatNumber } from '../../utils/format'
import { InkDialog } from '../modals/InkDialog'
import { ArenaClock } from './clock'
import { bindHands } from './hands'
import { createPainter } from './paint'
import { callout, readout, reflect, sound } from './readout'
import './duel.css'

interface InkDuelProps {
  setup: InkSetup
  onStart: () => boolean
  onFinish: (result: InkResult) => void
  onLeave: () => void
  suspended: boolean
}

const skills = [
  ['dash', '极闪', 'Shift', Wind], ['guard', '化解', 'E', Shield],
  ['q', '战技', 'Q', Swords], ['art', '老祖神通', 'R', Sparkles],
] as const

/** A pointer-down matters within a six-tick window. The synthesized click
 * must not spend another command; native keyboard activation has detail 0. */
function press(fn: () => void) {
  return {
    onPointerDown(event: ReactPointer<HTMLButtonElement>) {
      if (event.button === 0) fn()
    },
    onClick(event: { detail: number }) { if (event.detail === 0) fn() },
  }
}

function Vitality({ name, hp, max, shield, enemy }: {
  name: string; hp: number; max: number; shield?: number; enemy?: boolean
}) {
  return <div className="ti-vital" data-enemy={!!enemy}>
    <div><strong>{name}</strong><span>{formatNumber(Math.ceil(hp))}<small> / {formatNumber(max)}</small>
      {shield ? <em>护 {formatNumber(shield)}</em> : null}</span></div>
    <div className="ti-line" role="meter" aria-label={name + '气血'} aria-valuemin={0}
      aria-valuemax={max} aria-valuenow={Math.min(max, Math.ceil(hp))}>
      <i style={{ transform: 'scaleX(' + Math.min(1, hp / max) + ')' }} />
    </div>
  </div>
}

export function InkDuel(props: InkDuelProps) {
  const { setup } = props
  const callbacks = useRef(props)
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stick = useRef<HTMLButtonElement>(null)
  const [battle] = useState(() => createArena(setup))
  const [hud, show] = useState(() => readout(battle))
  const [paused, setPaused] = useState(false)
  const rest = useRef(false)
  useLayoutEffect(() => { callbacks.current = props; rest.current = paused })

  useLayoutEffect(() => {
    const stage = host.current!, field = canvas.current!, thumb = stick.current!
    const brush = createPainter(field)
    const timer = new ArenaClock()
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let hasBegun = false, finished = false, blurred = false
    let frame = 0, lastHud = -1, heard = 0, lastCue = ''
    function stopped() {
      return finished || rest.current || callbacks.current.suspended || document.hidden || blurred ||
        !!document.querySelector('dialog[open]')
    }
    function paint() {
      brush.draw(battle, motion.matches)
      reflect(stage, battle)
    }
    const hands = bindHands(field, thumb, {
      blocked: stopped, send: input => queueInput(battle, input), pause: () => setPaused(true),
    })
    function freeze() { hands.release(); timer.freeze() }
    function blur() { blurred = true; freeze() }
    function focus() { blurred = false; timer.freeze() }
    function tick(now: number) {
      if (finished) return
      if (stopped()) {
        freeze()
        frame = requestAnimationFrame(tick)
        return
      }
      if (!hasBegun) {
        // StrictMode can run the effect twice before the first real frame.
        if (!callbacks.current.onStart()) {
          finished = true
          callbacks.current.onLeave()
          return
        }
        hasBegun = true
        setBattleActive(battle, true)
      }
      const { ticks, draw } = timer.sample(now, 1)
      const before = battle.cursor
      if (ticks) stepArena(battle, ticks)
      while (heard < battle.log.length) sound(battle.log[heard++])
      const cue = callout(battle).message
      const changed = lastHud >= 0 && lastCue !== cue
      if (changed || draw || battle.status !== 'running') paint()
      // A warning that just appeared or resolved may not wait for the 15 Hz
      // meter refresh. Only cue edges flush, not pointer moves or cooldown ticks.
      if (changed || lastHud < 0 || battle.tick - lastHud >= 8 || battle.cursor !== before) {
        if (changed) flushSync(() => show(readout(battle)))
        else show(readout(battle))
        lastHud = battle.tick
        lastCue = cue
      }
      if (battle.status !== 'running') {
        finished = true
        setBattleActive(battle, false)
        if (battle.status === 'win') inkSynth.playBreakthrough()
        callbacks.current.onFinish(inkResult(battle))
        return
      }
      frame = requestAnimationFrame(tick)
    }
    const resize = () => { brush.resize(); paint() }
    const observer = new ResizeObserver(resize)
    observer.observe(field)
    resize()
    document.addEventListener('visibilitychange', freeze)
    window.addEventListener('blur', blur)
    window.addEventListener('focus', focus)
    frame = requestAnimationFrame(tick)
    return () => {
      finished = true
      cancelAnimationFrame(frame)
      hands.destroy()
      observer.disconnect()
      setBattleActive(battle, false)
      document.removeEventListener('visibilitychange', freeze)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
    }
  }, [battle])

  return <div ref={host} className="ti-stage" data-ink-duel="" data-paused={paused || props.suspended}
    data-enemy={setup.enemy.name} data-max-enemy-hp={setup.enemy.hp} data-form={setup.form} data-stance={setup.stance}>
    <canvas ref={canvas} data-ink="canvas" tabIndex={0}
      aria-label={'锁妖塔第' + setup.floor + '层，' + setup.enemy.name + '。点地移步，右键择敌。方向键身法，Shift 极闪，E 化解，Q 战技，R 老祖神通。'} />
    <div className="ti-health">
      <Vitality name="自身" hp={hud.hp} max={setup.player.hp} shield={hud.shield} />
      <button type="button" data-ink="pause" aria-label="暂停斗法" onClick={() => setPaused(true)}>
        <Pause size={18} fill="currentColor" strokeWidth={1.5} />
      </button>
      <Vitality enemy name={(hud.angry ? '怒 · ' : '') + setup.enemy.name} hp={hud.enemyHp} max={setup.enemy.hp} />
    </div>
    <div className="ti-cue" data-level={hud.beat.level}>{hud.beat.message}</div>
    <div className="ti-controls">
      <button type="button" data-ink="stick" className="ti-stick" ref={stick}
        aria-label="移步，拖动或用方向键" title="拖动移步，或用 WASD 与方向键">
        <span>移</span>
      </button>
      <span className="ti-keys">WASD / 方向键 <br /> 点地移步</span>
      <div className="ti-toggles">
        <button type="button" data-ink="mode" aria-pressed={hud.auto}
          onClick={() => queueInput(battle, { type: 'mode', mode: hud.auto ? 'manual' : 'auto' })}>
          <i />{hud.auto ? '神识托管' : '本人亲控'}
        </button>
        <button type="button" data-ink="hold" aria-pressed={hud.hold} aria-label="留住神通"
          onClick={() => queueInput(battle, { type: 'hold', hold: !hud.hold })}>
          <i />{hud.hold ? '已留神通' : '留住神通'}
        </button>
      </div>
      <div className="ti-skills">
        {skills.map(([kind, name, hotkey, Icon]) => {
          const left = hud.ready[kind]
          const charging = kind === 'art' && hud.charge < 100
          const progress = charging ? hud.charge : left > 0 ? 0 : 100
          return <button type="button" key={kind} data-ink={kind} aria-keyshortcuts={hotkey}
            className="ti-skill" aria-label={kind === 'q' ? name + ' · ' + hud.style : name}
            style={{ '--energy': progress + '%' } as CSSProperties}
            data-hot={hud.beat.hot === kind} data-ready={progress === 100} title={name + ' · ' + hotkey}
            {...press(() => queueInput(battle, { type: kind }))}>
            {charging || left > 0 ? <span>{charging ? hud.charge + '%' : left.toFixed(1)}</span>
              : <Icon size={20} strokeWidth={1.7} />}
            <strong>{kind === 'art' ? '神通' : kind === 'q' ? hud.style : name}</strong>
            <kbd>{hotkey}</kbd>
          </button>
        })}
      </div>
    </div>
    {paused && <InkDialog title="暂歇一息" eyebrow={setup.enemy.domain + ' · 第' + setup.floor + '层'}
      onClose={() => setPaused(false)}>
      <div className="ti-rest">
        <p>随手移步便可亲控。白尖临身时化解，红弧合拢前极闪。</p>
        <p>战技随兵形而变，神通既能断法，也能荡清妖弹。留住神通，便只等你亲自施放。</p>
        {setup.pills.length > 0 && <p>此战所用的{setup.pills.join('、')}，退走也不复还。</p>}
        <div>
          <button type="button" data-ink="leave" className="ink-action" onClick={props.onLeave}>退回塔前</button>
          <button type="button" data-ink="resume" className="ink-primary" onClick={() => setPaused(false)}>继续斗法</button>
        </div>
      </div>
    </InkDialog>}
  </div>
}
