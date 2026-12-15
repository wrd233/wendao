import { inkSynth } from '../../audio/inkSynth'
import { type ArenaHit, type ArenaState } from '../../engine/towerInk'
import { signal, urgent } from './signal'
import { ARTS } from '../panels/tower/approach'

const emphases: Record<string, string> = {
  化解: '化解 · 借锋回击', 极闪: '极闪 · 擦锋反击', 暴走: '妖王暴走', 闪避: '闪避',
  还生: '丹气还生', 护命: '玄都护命', 太阴: '太阴凝霜', 血潮: '血潮 · 神通可清',
  护弧: '凝神架势', 闪: '踏影疾行', 神: '老祖神通', 殉爆: '蛊毒殉爆',
}

export function callout(s: ArenaState) {
  const h = urgent(s)
  if (h) {
    const { cue, hot } = signal(s, h)
    return { message: h.name + ' · ' + cue, hot, level: h.white ? 'white' : 'red' }
  }
  for (let i = s.log.length - 1; i >= 0; i--) {
    const hit = s.log[i]
    if (s.tick - hit.tick > 82) break
    const text = hit.kind === '断法' ? hit.description : emphases[hit.kind]
    if (text) return { message: text, level: hit.kind === '暴走' ? 'red' : 'gold' }
    if (hit.broken) return { message: '破定 · 空门大开', level: 'gold' }
  }
  if (s.shots.length) return { message: '散开环刃 · 神通可清', level: 'red' }
  if (s.forecast.next) return { message: s.setup.enemy.phase + ' · 将' + s.forecast.next, level: 'gold' }
  if (s.forecast.now !== '常') return { message: s.setup.enemy.domain + ' · ' + s.forecast.now, level: 'gold' }
  return { message: s.mode === 'auto' ? '' : '白尖临身可化解', level: 'still' }
}

const voices = { sword: 'sword', blade: 'body', thunder: 'thunder', gu: 'poison', star: 'formation' } as const
export function sound(hit: ArenaHit, form: ArenaState['setup']['form']) {
  if (hit.kind === '起势') return inkSynth.playStyleSkill(voices[form])
  if (hit.kind === '化解') inkSynth.playParry()
  else if (hit.kind === '极闪' || hit.kind === '闪避') inkSynth.playPerfectDodge()
  else if (hit.broken || hit.kind === '暴走') inkSynth.playPoiseBreak()
  else if (hit.kind === '神' || hit.kind === '霆' || hit.kind === '爆') inkSynth.playThunder()
  else if (hit.critical) inkSynth.playCrit()
  else if (hit.kind === '来') inkSynth.playClash()
  else if (hit.kind === '去' || hit.kind === '回' || hit.kind === '劈') inkSynth.playSwordSwing()
}

export function enemyHp(s: ArenaState) {
  return s.enemies.reduce((n, e) => n + e.hp, 0)
}

export function readout(s: ArenaState) {
  const { player, setup, tick } = s
  const remaining = (at: number) => Math.max(0, Math.ceil((at - tick) / 12) / 10)
  const ready = { dash: remaining(player.ready.dash), guard: remaining(player.ready.guard),
    q: remaining(player.ready.q), art: remaining(player.ready.art) }
  return {
    hp: player.hp, shield: player.shield, enemyHp: enemyHp(s), auto: s.mode === 'auto', hold: s.hold,
    angry: s.tally.enraged, charge: Math.floor(player.charge), ready, beat: callout(s),
    style: ARTS[setup.form].skill,
  }
}

/** Instrument only the live projection. No writable shortcut back to the simulation. */
export function reflect(host: HTMLElement, s: ArenaState) {
  const h = urgent(s)
  const flags = {
    tick: s.tick, control: s.mode, status: s.status, warning: h ? h.white ? 'white' : 'red' : '',
    tell: h?.barrage ? 'barrage' : h?.shape ?? '', until: h ? h.end - s.tick : 0,
    enraged: s.tally.enraged, casts: s.tally.casts, guards: s.tally.guards, counters: s.tally.counters,
    dashes: s.tally.dashes, interrupts: s.tally.interrupts, q: s.tally.q, shots: s.shots.length,
    hp: s.player.hp, enemyHp: enemyHp(s), charge: Math.floor(s.player.charge), hold: s.hold,
  }
  for (const [key, value] of Object.entries(flags)) {
    if (host.dataset[key] !== String(value)) host.dataset[key] = String(value)
  }
}
