import { inkSynth, type InkNote } from '../../../audio/inkSynth'

// 宫、商、角、徵、羽。The eighth stroke acquires a stone attack and a longer
// jade tail. After three octaves narrow the intervals rather than wrapping.
const tones = [261.63, 293.66, 329.63, 392, 440]
export function chime(index: number): InkNote[] {
  const n = Math.max(0, Math.floor(index))
  const hz = n <= 15 ? tones[n % 5] * 2 ** Math.floor(n / 5)
    : 2093 + 1180 * (1 - Math.exp((15 - n) / 10))
  const metal = Math.min(1, Math.max(0, (n - 6) / 5))
  const notes: InkNote[] = [
    ['triangle', hz / 2, hz / 2, .074, .026],
    ['sine', hz, hz, .21 + .16 * metal, n > 12 ? .027 : .04, .008],
  ]
  if (metal) notes.push(['triangle', hz * .75, hz * .75, .31, .022 * metal, .03])
  return notes
}

type Cue = 'place' | 'beat' | 'gong' | 'gold' | 'switch' | 'buy'
export function sound(cue: Cue, index = 0) {
  // Keep all voices on the game's single gated effects bus.
  if (!inkSynth.enabled || typeof document === 'undefined' || document.hidden) return
  switch (cue) {
    case 'place': return inkSynth.playInk('连斩', .052, [['triangle', 260, tones[index % 5], .1, .037]])
    case 'beat': return inkSynth.playInk('点筹', .052, chime(index))
    case 'gong': return inkSynth.play({ kind: 'gavel' })
    case 'gold': return inkSynth.play({ kind: 'confluence' })
    case 'switch': return inkSynth.play({ kind: 'haggle' })
    case 'buy': return inkSynth.play({ kind: 'golden' })
  }
}
