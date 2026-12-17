import { useLayoutEffect, useRef, type RefObject } from 'react'
import { inkSynth } from '../../../audio/inkSynth'
import { advanceDefense, type Defense, type Point } from '../../../engine/caveDao/defense'
import { TICKS, towerRange } from '../../../engine/caveDao/defenseField'
import { PaintCadence, subscribePower } from '../../../utils/powerProfile'
import { paintValley } from './valleyCanvas'
import type { ValleyView } from './valleyView'

type Frame = {
  view: ValleyView
  selected: number | null
  rally: number | null
  target: Point | null
  until?: number
  speed: 1 | 2
}

/** The simulation bank is in integral microseconds. Only the presentation layer
 * samples the device's cadence. A hidden tab neither draws nor accrues time. */
export function useValleyClock(
  game: Defense, surface: RefObject<HTMLCanvasElement | null>, frame: Frame, paused: boolean, refresh: () => void,
) {
  const latest = useRef(frame)
  const clock = useRef({ us: 0 })
  const frozen = paused || game.status !== 'playing' || (game.lesson && game.tick >= (frame.until ?? 0))
  const redraw = useRef<() => void>(() => {})
  useLayoutEffect(() => { latest.current = frame; if (frozen) redraw.current() })
  useLayoutEffect(() => {
    const cadence = new PaintCadence()
    let last = 0, token = 0
    function paint(now: number) {
      if (document.hidden || !surface.current) return
      const { view, selected, rally, target } = latest.current
      const chosen = game.towers.find(t => t.pad === (rally ?? selected))
      paintValley(surface.current, view, game.map, game, {
        selected, rally, target, phase: frozen ? 1 : clock.current.us / (1e6 / TICKS), range: chosen ? towerRange(game, chosen) : undefined, now,
      })
    }
    function pulse(now: number) {
      if (document.hidden || !surface.current) return
      const { speed, until } = latest.current
      const micros = Math.round(now * 1000)
      const delta = Math.max(0, micros - last)
      last = micros
      const step = until === undefined ? delta : Math.min(delta, Math.max(0, (until - game.tick) * (1e6 / TICKS) - clock.current.us))
      const { tick, wave, hearts } = game
      const { slashes, chains } = game.stats
      advanceDefense(game, clock.current, step, speed)
      const stopped = game.status !== 'playing' || (until !== undefined && game.tick >= until)
      if (tick !== game.tick) {
        if (hearts > game.hearts) inkSynth.play({ kind: 'poise' })
        else if (wave !== game.wave) inkSynth.play({ kind: 'unroll' })
        else if (slashes !== game.stats.slashes) inkSynth.play({ kind: 'swing' })
        else if (chains !== game.stats.chains) inkSynth.play({ kind: 'thunder' })
        refresh()
      }
      if (cadence.due(now) || stopped) paint(now)
      if (!stopped) token = requestAnimationFrame(pulse)
    }
    function restart() {
      cancelAnimationFrame(token)
      if (document.hidden || !surface.current) return
      cadence.reset()
      const now = performance.now()
      last = Math.round(now * 1000)
      paint(now)
      if (!frozen) token = requestAnimationFrame(pulse)
    }
    redraw.current = () => paint(performance.now())
    const unsubscribe = subscribePower(restart)
    document.addEventListener('visibilitychange', restart)
    restart()
    return () => {
      cancelAnimationFrame(token)
      unsubscribe()
      document.removeEventListener('visibilitychange', restart)
      redraw.current = () => {}
    }
  }, [game, surface, frozen, refresh])
}
