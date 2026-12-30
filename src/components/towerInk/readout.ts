import type { ArenaState } from '../../engine/towerInk'
import { signal, urgent } from './signal'
import { ARTS } from '../panels/tower/approach'

const emphases: Record<string, string> = {
  化解: '化解 · 借锋回击', 极闪: '极闪 · 擦锋反击', 擦弹: '极限擦弹 · 怒气大涨', 破盾: '蓝盾碎裂 · 短暂无敌',
  暴走: '妖王暴走', 闪避: '闪避', 星移: '斗转星移 · 全队齐发', 星灯: '护道人化灯 · 走近救援',
  复苏: '护道人重归战阵', 打断: '紫山真君 · 强行打断', 星念: '拾取星念 · 怒气回满',
  还生: '丹气还生', 护命: '绝境护命', 太阴: '太阴凝霜', 血潮: '血潮 · 神通可清',
  护弧: '凝神架势', 闪: '踏影疾行', 神: '老祖神通', 殉爆: '蛊毒殉爆',
}

// One quiet line, only while the corresponding marks are really on paper.
// A dangerous footprint or a broken guard always outranks a build flourish.
function signature(s: ArenaState) {
  if (!s.setup.mechanisms) return ''
  if (s.flow.bladeUntil > s.tick) return '金钟震响 · 重刃待发'
  let split = false, storm = false, venom = false, blast = false, stars = false, jade = false
  for (const fx of s.effects) {
    if (fx.start > s.tick || fx.end <= s.tick) continue
    if (fx.kind === '分剑' || fx.kind === '虚空剑') split = true
    else if (fx.kind === '链雷') storm = true
    else if (fx.kind === '毒雾') venom = true
    else if (fx.kind === '毒爆') blast = true
    else if (fx.kind === '星阵') stars = true
    else if (fx.kind === '回元') jade = true
  }
  if (storm && blast) return '雷落 · 毒爆'
  if (storm && split) return '分锋 · 链雷'
  if (venom && blast) return '落瘴 · 毒爆'
  if (stars && storm) return '星落 · 链雷'
  if (jade && venom) return '踏瘴 · 回元'
  if (s.setup.enemy.boss && s.flow.opening && s.tick < 114) return '挟势破王'
  return ''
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
  const echo = signature(s)
  if (echo) return { message: echo, level: 'gold' }
  return { message: s.mode === 'auto' ? '' : '白尖临身可化解', level: 'still' }
}

export function enemyHp(s: ArenaState) {
  return s.enemies.reduce((n, e) => n + e.hp, 0)
}

export function readout(s: ArenaState) {
  const { player, setup, tick } = s
  const remaining = (at: number) => Math.max(0, Math.ceil((at - tick) / 12) / 10)
  const ready = { dash: remaining(player.ready.dash), guard: remaining(player.ready.guard),
    q: remaining(player.ready.q), art: remaining(player.ready.art),
    starShift: remaining(s.starShiftReady ?? 0) }
  const guardians = (s.guardians ?? []).map(g => ({
    id: g.id, name: g.name, sigil: g.sigil, color: g.color,
    hp: Math.ceil(g.hp), maxHp: g.maxHp, energy: Math.floor(g.energy), alive: g.alive,
    awakened: g.rank >= 4 || g.guLevel > 0,
  }))
  const formKeyMap: Record<ArenaState['config']['form'], 'sword' | 'blade' | 'thunder' | 'gu' | 'star'> = {
    御剑: 'sword', 斩岳: 'blade', 引雷: 'thunder', 千蛊: 'gu', 周天: 'star',
  }
  return {
    hp: player.hp, shield: player.shield, blueShield: Math.ceil(s.blueShield ?? 0), blueShieldMax: s.blueShieldMax ?? 0,
    dashCharges: s.dashCharges ?? 2,
    enemyHp: enemyHp(s), auto: s.mode === 'auto', hold: s.hold,
    angry: s.tally.enraged, charge: Math.floor(player.charge), ready, beat: callout(s),
    style: ARTS[setup.form].skill,
    activeFormLabel: s.config.form,
    activeFormKey: formKeyMap[s.config.form] ?? setup.form,
    hasAltForm: !!setup.altForm,
    starShiftUnlocked: !!setup.starSquad?.starShiftUnlocked,
    guardianOrder: s.guardianOrder ?? 'focus',
    guardians,
    momentum: s.flow.momentum, streak: s.flow.streak, wave: s.flow.wave, waves: s.flow.waves,
  }
}

/** Instrument only the live projection. No writable shortcut back to the simulation. */
export function reflect(host: HTMLElement, s: ArenaState) {
  const h = urgent(s)
  const { flow } = s
  let enemies = 0
  for (const e of s.enemies) if (e.hp > 0 && e.spawnTick <= s.tick) enemies++
  const flags = {
    momentum: flow.momentum, streak: flow.streak, bestStreak: flow.bestStreak, kills: flow.kills,
    picked: flow.picked, beads: flow.beads.length, wave: flow.wave, waves: flow.waves, enemies,
    tick: s.tick, control: s.mode, status: s.status, warning: h ? h.white ? 'white' : 'red' : '',
    tell: h?.barrage ? 'barrage' : h?.shape ?? '', until: h ? h.end - s.tick : 0,
    enraged: s.tally.enraged, casts: s.tally.casts, guards: s.tally.guards, counters: s.tally.counters,
    dashes: s.tally.dashes, interrupts: s.tally.interrupts, q: s.tally.q, shots: s.shots.length,
    hp: s.player.hp, enemyHp: enemyHp(s), charge: Math.floor(s.player.charge), hold: s.hold,
  }
  for (const key in flags) {
    const value = String(flags[key as keyof typeof flags])
    if (host.dataset[key] !== value) host.dataset[key] = value
  }
}
