import type { ArenaState } from '../../engine/towerInk'
import { inkSynth, type InkNote } from '../../audio/inkSynth'

// The metal stroke and the softer reply occupy different octaves. Pick a
// single leading colour from a cascade instead of voicing every target.
type Score = readonly InkNote[]
const timbres: Record<string, Score> = {
  分剑: [['brush', 3200, 960, .115, .023], ['sine', 940, 1450, .13, .017]],
  虚空剑: [['brush', 1800, 3650, .148, .024], ['triangle', 1174, 622, .19, .024]],
  链雷: [['brush', 3800, 820, .083, .046], ['triangle', 452, 82, .17, .042], ['brush', 2250, 440, .094, .027, .049]],
  毒雾: [['brush', 950, 250, .23, .037], ['sine', 370, 182, .21, .012]],
  毒爆: [['sine', 178, 48, .23, .068], ['brush', 680, 156, .16, .046]],
  巨刃: [['brush', 900, 120, .23, .054], ['triangle', 142, 46, .32, .068]],
  星阵: [['sine', 784, 778, .31, .023], ['sine', 1175, 1175, .27, .019, .048]],
  星环: [['sine', 988, 1174, .136, .016]],
  回元: [['sine', 329.63, 392, .28, .023], ['sine', 659, 783, .28, .014, .044]],
}
const weight: Record<string, number> = {
  巨刃: 9, 链雷: 8, 毒爆: 7, 虚空剑: 6, 星阵: 5, 毒雾: 4, 回元: 3, 分剑: 2, 星环: 1,
}
const ladder = [293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880]
const slashes: Score[] = ladder.map(f => [['triangle', f, f, .156, .033], ['sine', f * 2, f * 2, .108, .009]])
const streakAccent: Score = [['sine', 880, 1174.66, .22, .022], ['triangle', 587.33, 880, .16, .018, .032]]
const jade: Score[] = ladder.map(f => [['sine', f * 2.02, f * 2, .165, .021]])

const styles = { sword: 'sword', blade: 'body', thunder: 'thunder', gu: 'poison', star: 'formation' } as const
const strokes = { sword: 'sword', blade: 'heavy', thunder: 'thunder', gu: 'poison', star: 'star' } as const

// Read the completed attack, not its paint particles. One weapon stroke can
// touch many targets; only the strongest reaction answers it in that tick.
function soundAttack({ log, setup, flow, tick }: ArenaState, from: number) {
  let stroke = false, skill = false, guard = false, dodge = false, broken = false
  let divine = false, crit = false, clash = false
  for (let i = from; i < log.length; i++) {
    const hit = log[i]
    const { kind } = hit
    stroke ||= kind.length === 1 && '去回劈扫霆余蛊爆环束'.includes(kind)
    skill ||= kind === '起势'
    guard ||= kind === '化解'
    dodge ||= kind === '极闪'
    broken ||= hit.broken || kind === '暴走'
    divine ||= kind === '神'
    crit ||= !!hit.critical
    clash ||= kind === '来'
  }
  if (skill) inkSynth.playStyleSkill(styles[setup.form])
  if (stroke) inkSynth.play({ kind: 'stroke', form: strokes[setup.form] })
  if (guard && flow.bellAt === tick) inkSynth.playParry()
  else if (dodge) inkSynth.playPerfectDodge()
  else if (broken) inkSynth.playPoiseBreak()
  else if (divine) inkSynth.playThunder()
  else if (crit) inkSynth.playCrit()
  else if (guard || clash) inkSynth.playClash()
}

/** Observe exactly once per completed logic tick; no rAF-dependent scoring. */
export class BattleScore {
  private heard = 0
  private kills = 0
  private picked = 0
  private phrase = 0
  private next = 0

  listen(s: ArenaState) {
    const { flow, tick, effects } = s
    if (s.log.length > this.heard) {
      if (s.exam?.lastAnswerTick !== tick) soundAttack(s, this.heard)
      this.heard = s.log.length
    }
    let leading = ''
    if (tick >= this.next && s.exam?.lastAnswerTick !== tick) {
      for (let i = effects.length - 1; i >= 0; i--) {
        const fx = effects[i]
        if (fx.start !== tick || fx.windup || !weight[fx.kind]) continue
        if (!leading || weight[fx.kind] > weight[leading]) leading = fx.kind
      }
      if (leading) {
        inkSynth.playInk(leading, .14, timbres[leading])
        this.next = tick + 10
      }
    }
    if (flow.kills > this.kills) {
      this.kills = flow.kills
      const step = Math.min(ladder.length - 1, Math.max(0, flow.streak - 1))
      inkSynth.playInk('连斩', .084, slashes[step])
      if (flow.streak === 5 || flow.streak === 10 || flow.streak === 15) {
        inkSynth.playInk('连斩合鸣', .105, streakAccent)
      }
    }
    if (!flow.streak) this.phrase = 0
    if (flow.picked > this.picked) {
      this.phrase += flow.picked - this.picked
      this.picked = flow.picked
      inkSynth.playInk('拾珠', .073, jade[Math.min(ladder.length - 1, Math.floor(this.phrase / 3))])
    }
  }
}
