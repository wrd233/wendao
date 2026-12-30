import { DEVICE, WAVES } from '../../data/caveDao/catalog.ts'
import { isValidBoard, movePiece, previewMove } from './board.ts'
import { advanceFormation, chooseOffer, createFormation, launch, reroll, stepFormation } from './formation.ts'
import type { FormationState, Offer } from './types.ts'
import { PaintCadence, powerProfile, setPowerMode, type PowerMode } from '../../utils/powerProfile.ts'

export const schools = ['周天雷劫', '毒藤焚林', '庚金聚剑', '洞天折光', '静观不动'] as const
export type School = typeof schools[number]
const preferred: Record<School, string[]> = {
  周天雷劫: ['storm', 'blend', 'flood', 'rest'],
  毒藤焚林: ['spark', 'embers', 'root', 'forest'],
  庚金聚剑: ['rain', 'edgeBond', 'quarry', 'blend'],
  洞天折光: ['prism', 'flood', 'blend', 'bastion'],
  静观不动: [],
}

function weight(style: School, o: Offer) {
  if (style === '庚金聚剑' && o.kind === 'piece' && o.element === 'metal') return 20
  if (preferred[style].includes(o.key)) return 16
  if (o.kind === 'seal') return 1
  if (o.kind === 'piece' && DEVICE[o.key].role === 'wonder') return style === '洞天折光' ? 14 : 0
  if (style === '周天雷劫') return o.kind === 'upgrade' ? 9 : 4
  if (style === '毒藤焚林' && (o.element === 'fire' || o.element === 'wood')) return 12
  if (style === '庚金聚剑' && o.element === 'metal') return 15
  if (style === '庚金聚剑' && o.element === 'earth') return 7
  if (style === '洞天折光' && o.kind === 'piece') return DEVICE[o.key].period <= 20 ? 9 : 6
  return o.kind === 'upgrade' ? 3 : 4
}

function requireTruth(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(reason)
}

function placement(s: FormationState, style: School) {
  let best = -Infinity
  let at = -1
  for (let i = 0; i < s.size ** 2; i++) {
    const p = previewMove(s, -1, i)
    if (!p.valid || p.action === 'merge' || style !== '周天雷劫' && p.ring.length) continue
    let points = 0
    for (const l of p.links) {
      const target = p.pieces.find(piece => piece.cell === l.to)
      if (l.kind === 'charge') points += style === '洞天折光' ? 12 : 1
      else if (l.kind === 'clash') points--
      else if (style === '毒藤焚林' && (target?.element === 'fire' || target?.element === 'wood')) points += 10
      else if (style === '庚金聚剑' && target?.element === 'metal') points += 12
      else points += 3
    }
    if (points > best) { best = points; at = i }
  }
  return at
}

/** Only legal actions from an ordinary three-card deal; no direct writes,
 * custom hero stats, fabricated rolls or pre-selected inventory. */
export function prepare(s: FormationState, style: School) {
  if (style === '静观不动') {
    stepFormation(s, s.remaining)
    return
  }
  if (s.wave === 1) {
    const n = s.size
    if (style === '周天雷劫') requireTruth(movePiece(s, 2 * n, n + 1), '落金闭环失败')
    if (style === '毒藤焚林') {
      requireTruth(movePiece(s, 3 * n + 2, n + 2), '移藤失败')
      requireTruth(movePiece(s, 3 * n + 3, 2 * n + 2), '移泉失败')
      requireTruth(movePiece(s, 3 * n + 1, n + 1), '移火失败')
    }
    if (style === '庚金聚剑') requireTruth(movePiece(s, 2 * n + 3, n + 1), '聚剑失败')
  }
  if (Math.max(...s.offers.map(o => weight(style, o))) < 8) reroll(s)
  const cards = s.offers.map((o, i) => ({ i, score: weight(style, o) })).sort((a, b) => b.score - a.score)
  for (const card of cards) {
    const i = card.i
    if (s.offers[i].kind === 'piece') {
      const ghost: FormationState = { ...s }
      chooseOffer(ghost, i)
      const at = placement(ghost, style)
      if (at < 0) continue
      requireTruth(chooseOffer(s, i) && movePiece(s, -1, at), '落子失败')
    } else requireTruth(chooseOffer(s, i), '玉简不可用')
    break
  }
  requireTruth(launch(s), '启阵失败')
}

export function sampleRun(seed: number, style: School) {
  const core = style === '洞天折光'
  const s = createFormation(seed, core ? {
    size: 6, tier: 2, cores: 1, secondCores: seed % 2,
    wonders: ['taiji_pool', 'thunder_hall', 'sword_corridor'],
  } : {})
  let enemies = 0, effects = 0, closest = 0
  let gold = 0, lenses = 0
  let frames = 0
  while (s.phase === 'arrange') {
    prepare(s, style)
    requireTruth(isValidBoard(s), '阵器相叠或越界')
    if (style !== '周天雷劫') requireTruth(!s.ring.length, '非周天流派意外成环')
    const n = s.size ** 2
    requireTruth(s.links.every(l => l.from < n && l.to < n && l.from >= 0 && l.to >= 0), '连线越界')
    gold = Math.max(gold, s.pieces.filter(p => p.element === 'metal').length)
    lenses = Math.max(lenses, s.pieces.filter(p => p.role === 'wonder').length)
    const wave = s.wave
    while (s.remaining > 0 && s.wave === wave) {
      stepFormation(s)
      frames++
      if (s.enemies.length > enemies) enemies = s.enemies.length
      if (s.effects.length > effects) effects = s.effects.length
      requireTruth(s.hp >= 0 && s.hp <= s.maxHp && s.beads >= 0 && s.remaining >= 0 && s.effects.length <= 112,
        '灵珠、阵眼、余时或演出预算失常')
      requireTruth(s.spawned <= WAVES[wave - 1].count, '妖潮超额')
      for (const e of s.enemies) {
        requireTruth(e.progress >= 0 && e.progress <= 1 && e.hp > 0 && e.hp <= e.maxHp
          && e.gate >= 0 && e.gate < 4 && e.armor >= 0 && Math.abs(e.x) <= 1.25 && Math.abs(e.y) <= 1.25,
        '妖兽越界或伤势失常')
        if (e.progress > closest) closest = e.progress
      }
      for (const p of s.pieces) requireTruth(p.charge >= 0 && p.charge <= p.capacity && p.cooldown >= 0
        && p.star >= 1 && p.star <= 3, '充能、星阶或出手节拍失常')
    }
  }
  requireTruth(s.phase === 'won' || s.phase === 'lost', '未得终局')
  requireTruth(Object.values(s.stats).every(Number.isFinite), '战果数值失常')
  if (style !== '周天雷劫') requireTruth(!s.stats.thunder, '非雷流触发青雷')
  return { s, gold, lenses, closest, enemies, effects, frames }
}

export function sweep(samples = 256) {
  return schools.map(style => {
    let wins = 0, hp = 0, deaths = 0, pressure = 0, frames = 0, peakFoes = 0, peakEffects = 0
    let signature = 0, recoveries = 0, strikes = 0, beams = 0, pierces = 0, vines = 0, blazes = 0
    let perfect = 0, untouched = 0, detonations = 0, barrages = 0
    const losses = [0, 0, 0, 0, 0, 0]
    for (let seed = 1; seed <= samples; seed++) {
      const r = sampleRun(seed, style)
      const { s } = r
      const won = s.phase === 'won'
      const st = s.stats
      if (won) wins++
      else losses[s.wave - 1]++
      if (s.hp === s.maxHp) perfect++
      if (!st.leaks) untouched++
      hp += s.hp
      deaths += st.kills
      pressure += r.closest
      frames += r.frames
      peakFoes = Math.max(peakFoes, r.enemies)
      peakEffects = Math.max(peakEffects, r.effects)
      strikes += st.thunder
      beams += st.beams
      pierces += st.pierces
      vines += st.vines
      blazes += st.blazes
      detonations += st.detonations
      barrages += st.barrages
      recoveries += st.leaks
      if (won && (style === '周天雷劫' ? st.thunder > 0 : style === '毒藤焚林' ? st.vines > 0 && st.detonations > 0
        : style === '庚金聚剑' ? r.gold >= 3 && st.barrages > 0 : style === '洞天折光'
          ? r.lenses > 0 && st.coreBeams > 0 : true)) signature++
    }
    requireTruth(signature > 0, style + '没有以本流派通关')
    const avg = (total: number) => Number((total / samples).toFixed(2))
    return { style, games: samples, wins, signatureWins: signature, losses, perfect, untouched,
      meanHp: avg(hp), meanKills: avg(deaths), meanBreaches: avg(recoveries), furthestPct: avg(pressure * 100),
      meanThunder: avg(strikes), meanDetonations: avg(detonations), meanBarrages: avg(barrages), meanPierces: avg(pierces), meanVines: avg(vines), meanBlazes: avg(blazes),
      meanBeams: avg(beams), peakFoes, peakEffects, frames }
  })
}

/** Drive the actual fixed-step wall clock with sampled frame arrivals.
 * The renderer's preference is device-local; it never enters a run. */
export async function fingerprint(mode: PowerMode, speed: 1 | 2, seed = 181_823) {
  setPowerMode(mode)
  const cadence = new PaintCadence()
  const s = createFormation(seed, { size: 6, tier: 2, cores: 1, secondCores: 1 })
  const records: string[] = []
  let paints = 0, frame = 0, last = 0, bank = 0
  for (let wave = 1; wave <= 6; wave++) {
    requireTruth(s.phase === 'arrange' && s.wave === wave, '未能守到第' + wave + '潮')
    prepare(s, '周天雷劫')
    while (s.remaining > 0 && s.wave === wave) {
      const now = ++frame * 1000 / 60
      if (!cadence.due(now)) continue
      paints++
      bank = advanceFormation(s, now - last, speed, bank)
      last = now
    }
    records.push(JSON.stringify(s))
  }
  requireTruth(s.phase === 'won' && s.stats.thunder && s.stats.coreBeams, '未曾引雷、折光并平定六潮')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(records.join('\n')))
  const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
  return { mode, speed, fps: powerProfile().fps, paints, ticks: s.tick, sha256 }
}
