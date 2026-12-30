import { useCallback, useEffect, useRef, useState } from 'react'
import type { Beat } from '../../../engine/marketDao/pokerTypes'
import type { PowerMode } from '../../../utils/powerProfile'
import { sound } from './inkSound'

interface Recital {
  beats: readonly Beat[]
  finish: () => void
  heard: number
}

export function dwell(beat: Beat, i: number, fast: boolean, mode: PowerMode) {
  if (beat.kind === 'total') return fast ? 440 : 760
  const ms = beat.kind === 'pattern' ? 240 : beat.kind === 'rule' ? 355
    : Math.max(158, 294 - i * 9) + (beat.label.includes('×') ? 36 : 0)
  return Math.max(mode === 'still' ? 145 : 96, fast ? ms / 2 : ms)
}

/** One lock per hammer. Only the presented beat schedules its successor, so a
 * stalled frame never coalesces the cascade into the final number.
 * Hidden tabs hold their place without sound or a second claim. */
export function useInkReplay(power: PowerMode, fast: boolean) {
  const current = useRef<Recital | null>(null)
  const [frame, setFrame] = useState<{ take: Recital; sequence: number } | null>(null)
  const locked = useCallback(() => current.current !== null, [])
  const cancel = useCallback(() => {
    current.current = null
    setFrame(null)
  }, [])
  const play = useCallback((score: Pick<Recital, 'beats'>, finish: () => void) => {
    if (current.current || score.beats.at(-1)?.kind !== 'total') return false
    const take = { beats: score.beats, finish, heard: -1 }
    current.current = take
    setFrame({ take, sequence: 0 })
    return true
  }, [])

  useEffect(() => {
    if (!frame) return
    const { take, sequence } = frame
    const beat = take.beats[sequence]
    let timer: number | undefined
    function advance() {
      if (document.hidden || current.current !== take) return
      if (sequence + 1 === take.beats.length) {
        cancel()
        take.finish()
      } else setFrame({ take, sequence: sequence + 1 })
    }
    function resume() {
      window.clearTimeout(timer)
      if (document.hidden || current.current !== take) return
      if (take.heard !== sequence) {
        take.heard = sequence
        if (beat.kind === 'pattern' || beat.kind === 'total') sound('gong')
        else sound('beat', sequence - 1)
      }
      timer = window.setTimeout(advance, dwell(beat, sequence, fast, power))
    }
    resume()
    document.addEventListener('visibilitychange', resume)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [frame, power, fast, cancel])

  return { play, cancel, locked, active: !!frame, sequence: frame?.sequence ?? 0,
    beat: frame?.take.beats[frame.sequence] }
}
