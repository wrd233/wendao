import { paintExam, type ExamFrame } from './examView'
import { badges, drawBadges, wounds } from './badges'
import { layout, projection, type CameraView, type View } from './view'
import { DRAW_CAPS, PaintBudget, type FrameUse } from './clock'
import { paintDpr, type PowerMode } from '../../utils/powerProfile'
import { arenaHalfX, arenaHalfY } from '../../engine/towerInk/geometry'
import type { ArenaEnemy, ArenaHazard, ArenaState, Point, Shot } from '../../engine/towerInk/types'
import { arc, echoes, foe, hero, legend, line, mint, ochre, pale, parting, red, silhouette, tau, type Pen } from './figures'
import {
  paintEdgeGuidesAndBanners, paintEnemyLinksAndEchoes, paintGuardians, paintHeroBlueShield, paintObstaclesAndPickups, paintPortalSpawns, paintWideField, paintZonesAndTethers,
} from './guardiansPaint'
import { paintDaoAspect } from './daoAspectPaint'
import { paintWorldBossRaidOverlay, paintWorldBossRaidUnderlay } from './worldBossRaidPaint'
import type { WorldBossId } from '../../data/playerLoopContract'
import { washLandscape } from './landscape'
import { technique, warning } from './techniques'
import { drawCenteredSprite, resolveVfxImpact, resolveVfxProjectile } from './sprites'
import { emphatic, type InkFrame, type InkMotion, type Pose } from './motion'
import { isSigil, orbit, pearls, RelicRack } from './relicInk'

// White rime moves inward while freezing and splits outward on exposure.
// Other terrain signatures are not enemy damage footprints (no teeth or '!').
const signs = [
  'M0-8Q-11-7-13 6Q-2 6 0-8Z', 'M-8 8L-2-4 0 2 6-10 7 3 2 9Z',
  'M0-14L5 0 0 9-5 0Z', 'M-5-4Q-12-12-9 2L0 4Q2-9-5-4ZM3-3Q4-11 8-5L9 4Z',
  'M-8 6L-4-8H4L8 6Z', 'M1-12L-7 1H0L-3 11 7-2H2Z',
  'M-7-4L-3-8H3L7-4V4L0 10-7 4Z', 'M-9-9H-2V8H-9ZM2-5H9V12H2Z',
  'M-11 3Q0-8 4 2L11-2Q4 9 0 4Z', 'M-11-2L-5 5H6L11-2Z M-2-10V-4H4Z',
  'M-6-10L8-4-3 0-6 10Z', 'M0-10L2-2 10 0 2 2 0 10-2 2-10 0-2-2Z',
  'M-3 12L-2 1-9-7-1-2 2-12 4-3 10-8 3 2 1 11Z', 'M-12 7L-4-8 1 0 6-10 13 7 7-1 1 7-4 0Z',
]

function terrain(view: View, c: Pen, s: ArenaState, anchor: Point, group: boolean, quiet: boolean) {
  const { px, py } = view
  const phase = s.forecast, ice = s.floor.domain === 3
  if (!group && phase.now === '常' && !phase.next) return
  const open = phase.now === '露'
  const color = ice ? '#d9f4ff' : open ? pale : ochre
  const drift = quiet || !phase.next ? 0 : (phase.inTicks / 72 - .5) * (phase.next === '露' ? -28 : 28)
  const r = group ? 48 : (open ? 77 : 59) + drift
  c.save()
  c.translate(px(anchor), py(anchor))
  arc(c, 0, 0, r, color + 'a6', 1.3, .3, tau - .3)
  for (let n = 0; n < 8; n++) {
    c.rotate(tau / 8)
    c.save()
    c.translate(0, r)
    if (open || phase.next === '露') c.rotate(Math.PI)
    silhouette(c, signs[s.floor.domain - 1], color + (ice ? 'cf' : '99'))
    if (ice && (open || phase.next === '露')) line(c, -3, -8, 4, 6, '#192f42', 1.6)
    c.restore()
  }
  c.restore()
}

function destination(view: View, c: Pen, target: Point, isAim: boolean) {
  const { px, py } = view
  const x = px(target), y = py(target)
  arc(c, x, y, 12, isAim ? ochre : mint, 2)
  if (isAim) {
    line(c, x - 17, y, x + 17, y, ochre, 1.7)
    line(c, x, y - 17, x, y + 17, ochre, 1.7)
  } else {
    c.save()
    c.translate(x, y)
    silhouette(c, 'M0-6L5 0 0 6-5 0Z', pale)
    c.restore()
  }
}

// One ink bloom per struck body, sampled from confirmed hits only. One path
// per colour keeps the cost bounded when a volley lands on the whole crowd.
function blooms(view: View, c: Pen, s: ArenaState, budget: PaintBudget, time: number, sparse: boolean) {
  let near = 0, far = 0
  for (let i = s.log.length - 1; i >= 0; i--) {
    const hit = s.log[i]
    if (s.tick - hit.tick > 28) break
    // A horde can contain more than 31 bodies: #33 is not #1.
    const mask = 1 << (hit.target & 31)
    if (!hit.actual || ((hit.target < 32 ? near : far) & mask)) continue
    if (!budget.take('effects')) break
    if (hit.target < 32) near |= mask
    else far |= mask
    const phase = Math.max(0, (time - hit.tick) / 30)
    const force = emphatic(hit) ? 1.4 : 1
    const distance = 9 + 43 * (1 - (1 - phase) ** 2)
    const bx = view.px(hit), by = view.py(hit) - 17
    if (phase < 0.72) {
      const impactId = hit.broken
        ? 'frost_shatter'
        : hit.kind === '爆' || hit.kind === '爆蛊' || hit.kind === '爆蛊反噬'
          ? 'bomber_blast'
          : hit.kind === '霆' || hit.kind === '星雷' || hit.kind === '导雷'
            ? 'thunder_crack'
            : 'ink_burst'
      const impactImg = resolveVfxImpact(impactId)
      if (impactImg) {
        drawCenteredSprite(c, impactImg, bx, by, (28 + phase * 38) * force, {
          angle: (hit.tick * 0.7 + hit.target) % tau,
          alpha: (1 - phase / 0.72) * 0.9,
        })
      }
    }
    c.save()
    c.translate(bx, by)
    c.globalAlpha = .98 * (1 - phase)
    for (const bright of sparse ? [true] : [false, true]) {
      c.beginPath()
      for (let n = 0; n < 5 && budget.take('particles'); n++) {
        const a = n * 2.4 + hit.tick * .27 + (bright ? .17 : 0)
        const r = distance * force * (1 - n % 3 * .16)
        const x = Math.cos(a) * r, y = Math.sin(a) * r + phase * phase * 24
        c.moveTo(x, y)
        c.ellipse(x, y, (bright ? 3 : 7) * force * (1 - phase * .65), bright ? 1.2 : 2.8, a, 0, tau)
      }
      c.fillStyle = bright ? !hit.target ? red : force > 1 ? ochre : pale : '#04131a'
      c.fill()
    }
    c.restore()
  }
}

class Palette {
  readonly warnings: ArenaHazard[] = []
  readonly bolts: Shot[] = []
  readonly present: ArenaEnemy[] = []
  readonly rack = new RelicRack()
  readonly poses: Pose[] = []
}

class LeanInk extends PaintBudget {
  constructor(private readonly cap: number, small: boolean) { super(small, false) }

  override take(kind: keyof FrameUse) {
    // Reserve the original warning, named skill and projectile capacity.
    return !(kind === 'particles' && this.used.particles >= this.cap) && super.take(kind)
  }
}

/** Shared by the real stage and offscreen overload test. No timer or simulation writes. */
export function paintArena(view: View, c: Pen, s: ArenaState, small: boolean, quiet: boolean,
  frame?: InkFrame, palette = new Palette(), mode: PowerMode = 'rich', visualRank = 1, exam?: ExamFrame) {
  const time = frame?.time ?? s.tick
  const sparse = mode !== 'rich'
  const budget = sparse && !quiet ? new LeanInk(small ? 16 : DRAW_CAPS.particles / 2, small) : new PaintBudget(small, quiet)
  const { warnings, bolts, present, rack } = palette
  warnings.length = bolts.length = present.length = 0
  for (const h of s.hazards) {
    if (h.start <= s.tick && s.tick < h.end && budget.take('effects')) warnings.push(h)
  }
  for (const shot of s.shots) if (budget.take('effects')) bolts.push(shot)
  for (const e of s.enemies) if (e.hp > 0 && e.spawnTick <= s.tick) present.push(e)
  rack.select(s.effects, s.tick, small)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  paintWideField(view, c, s)
  paintZonesAndTethers(view, c, s, time)
  if (s.raid) paintWorldBossRaidUnderlay(view, c, s, time, quiet)
  paintPortalSpawns(view, c, s, time)
  paintObstaclesAndPickups(view, c, s, time)
  paintEnemyLinksAndEchoes(view, c, s, time)
  for (const e of present) {
    const visible = s.forecast.now !== '常' || !!s.forecast.next
    if (((e.role === '王' && visible) || e.markUntil > s.tick) && budget.take('effects')) {
      terrain(view, c, s, e, e.role !== '王', quiet)
    }
  }
  if (s.player.destination && s.mode === 'manual' && budget.take('effects')) destination(view, c, s.player.destination, false)
  if (s.player.aim && budget.take('effects')) destination(view, c, s.player.aim, true)
  // Reserve actual threats before the first friendly mark. Keep one stroke
  // per mechanism and the confirmable pickup, then spend spare ink on repeats.
  orbit(view, c, budget, s, quiet, time)
  rack.reserve(budget, s.flow.beads, small)
  if (!quiet && frame) echoes(view, c, frame, budget)
  rack.draw(view, c, budget, quiet, time)
  for (let i = s.effects.length - 1; i >= 0; i--) {
    const effect = s.effects[i]
    if (effect.start <= s.tick && effect.end > s.tick && !isSigil(effect.kind) && effect.kind !== '金雨') {
      const side = effect.kind === '左折影' ? -1 : effect.kind === '右折影' ? 1 : 0
      const guard = effect.kind === '镇山'
      if (!side && !guard && effect.kind !== '镇山反震') {
        technique(view, c, effect, s, budget, quiet, time, visualRank)
        continue
      }
      if (!budget.take('effects')) continue
      const from = guard ? s.player : effect.from
      const x = view.px(from), y = view.py(from)
      const fade = Math.min(1, (effect.end - s.tick) / 18)
      c.save()
      c.beginPath()
      if (guard) {
        c.arc(x, y, 40, -.9, tau - 1.15)
        c.moveTo(x + 35, y)
        c.arc(x, y, 35, 0, 2.3)
      } else {
        const u = view.px(effect.to), v = view.py(effect.to)
        const bow = side ? side * .065 : .04
        c.moveTo(x, y)
        c.quadraticCurveTo((x+u)/2 - (v-y)*bow, (y+v)/2 + (u-x)*bow, u, v)
      }
      c.strokeStyle = side ? '#086858' : '#a86216'
      c.lineWidth = guard ? 8 : 13
      c.globalAlpha = .44 * fade
      c.stroke()
      c.globalAlpha = .95 * fade
      c.strokeStyle = side ? '#58e3c5' : '#ffd379'
      c.lineWidth = guard ? 4 : 7
      c.stroke()
      c.strokeStyle = side ? '#effff9' : '#fff5ce'
      c.lineWidth = 2
      c.stroke()
      c.restore()
    }
  }
  if (!quiet) blooms(view, c, s, budget, time, sparse)
  pearls(view, c, frame, rack, small, quiet)
  // Lock the footprints above friendly trails. Robes, scales and true
  // ground seals stay readable instead of being tinted by the red wash.
  const plan = badges(view, s, present, small)
  for (const h of warnings) warning(view, c, h, s, small, plan.reserved, budget)
  // Draw the near bank last. Sort only this projection, never the combat array.
  present.sort((a, b) => view.py(a) - view.py(b))
  const worldBossId = (s.setup as { bossId?: WorldBossId }).bossId
  for (const e of present) {
    const lean = quiet || e.role === '王' ? 0 : parting(view, e, present)
    foe(view, c, e, s.tick, s.player, frame?.actors[e.id], lean, quiet, worldBossId)
  }
  paintGuardians(view, c, s, time, quiet)
  hero(view, c, s, budget, frame?.actors[0], quiet)
  paintHeroBlueShield(view, c, s, time)
  paintDaoAspect(view, c, s, time, quiet)
  if (s.raid) paintWorldBossRaidOverlay(view, c, s, time, quiet)
  drawBadges(c, plan, budget, frame)
  const markLimit = (DRAW_CAPS.labels - budget.used.labels) * (sparse ? .5 : 1)
  let marks = 0
  for (const mark of wounds(view, s, plan.reserved, small, quiet, time)) {
    if (++marks > markLimit || !budget.take('labels')) break
    c.globalAlpha = mark.alpha
    if (mark.scale !== 1) {
      c.save()
      c.translate(mark.x, mark.y)
      c.scale(mark.scale, mark.scale)
      legend(c, mark.text, 0, 0, mark.color, mark.size)
      c.restore()
    } else {
      legend(c, mark.text, mark.x, mark.y, mark.color, mark.size)
    }
  }
  c.globalAlpha = 1
  if (!quiet && frame && frame.flashAlpha > 0) {
    const tint = frame.flashTone === 'crimson' ? '229, 98, 76'
      : frame.flashTone === 'jade' ? '126, 232, 206' : '243, 212, 140'
    const cx = view.width * .5, cy = view.height * .5, r = Math.hypot(cx, cy)
    const wash = c.createRadialGradient(cx, cy, r * .42, cx, cy, r)
    wash.addColorStop(0, `rgba(${tint}, 0)`)
    wash.addColorStop(1, `rgba(${tint}, ${frame.flashAlpha.toFixed(3)})`)
    c.fillStyle = wash
    c.fillRect(0, 0, view.width, view.height)
  }
  for (const bolt of bolts) {
    const x = view.px(bolt), y = view.py(bolt)
    const tip = { x: bolt.x + bolt.vx, y: bolt.y + bolt.vy }
    const heading = Math.atan2(view.py(tip) - y, view.px(tip) - x)
    const shooter = s.enemies[bolt.source - 1]
    const projId = shooter?.role === '王'
      ? (shooter.bossId === 'mirage_immortal' || shooter.bossId === 'glaze_crow' || shooter.bossId === 'tribulation_corpse' ? 'qi_crescent' : 'boss_fireball')
      : shooter?.archetype === 'shaman_lantern'
        ? 'shaman_orb'
        : shooter?.archetype === 'brood_mother'
          ? 'venom_glob'
          : 'archer_arrow'
    const projImg = resolveVfxProjectile(projId)
    if (projImg) {
      drawCenteredSprite(c, projImg, x, y, shooter?.role === '王' ? 38 : 30, { angle: heading, alpha: 0.96 })
    } else {
      c.save()
      c.translate(x, y)
      c.rotate(heading)
      silhouette(c, 'M8 0L-5-6L-26-3L-13 0L-26 3L-4 6Z', '#ff967b', '#260f17', 2)
      line(c, -3, -3, 5, 0, pale, 2)
      c.restore()
    }
  }
  if (s.setup.wideArena) paintEdgeGuidesAndBanners(view, c, s)
  if (exam) paintExam(c, view, exam, budget)
  return budget.used
}

export function createPainter(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d', { alpha: false })
  if (!c) throw new Error('此处无法铺开画卷')
  const paper = canvas.ownerDocument.createElement('canvas')
  const palette = new Palette()
  let previousMask = -1
  let domain = 0, width = 0, height = 0, ratio = 0
  let frame = layout(800, 480)
  let cam: CameraView | undefined
  let lastBattleTick = -1
  return {
    getCamera: () => cam,
    resize() {
      if (canvas.ownerDocument.hidden) return
      const rect = canvas.getBoundingClientRect()
      const dpr = paintDpr()
      if (!rect.width || !rect.height || (width === rect.width && height === rect.height && ratio === dpr)) return
      width = rect.width
      height = rect.height
      ratio = dpr
      frame = layout(width, height, cam)
      canvas.width = paper.width = Math.max(1, Math.floor(width * ratio))
      canvas.height = paper.height = Math.max(1, Math.floor(height * ratio))
      domain = 0
    },
    draw(s: ArenaState, quiet: boolean, ink: InkMotion, alpha: number, mode: PowerMode = 'rich', visualRank = 1, shakeEnabled = true, exam?: ExamFrame) {
      if (!ratio || canvas.ownerDocument.hidden) return
      quiet ||= mode === 'still'
      if (domain !== s.floor.domain) {
        washLandscape(paper, s.floor.domain)
        domain = s.floor.domain
      }
      if (s.setup.wideArena) {
        const targetZoom = s.tally.enraged || (s.guardianBanners?.length ?? 0) > 0 ? 0.85 : 0.94
        const maxX = Math.max(0, arenaHalfX(s) - 10 / targetZoom)
        const maxY = Math.max(0, arenaHalfY(s) - 6 / targetZoom)
        const tx = Math.max(-maxX, Math.min(maxX, s.player.x))
        const ty = Math.max(-maxY, Math.min(maxY, s.player.y))
        if (!cam || s.tick < lastBattleTick) {
          cam = { x: tx, y: ty, zoom: targetZoom }
        } else {
          cam = {
            x: cam.x + (tx - cam.x) * 0.14,
            y: cam.y + (ty - cam.y) * 0.14,
            zoom: (cam.zoom ?? targetZoom) + (targetZoom - (cam.zoom ?? targetZoom)) * 0.08,
          }
        }
        lastBattleTick = s.tick
      } else {
        cam = undefined
      }
      c.resetTransform()
      c.drawImage(paper, 0, 0)
      if (canvas.hasAttribute('data-exam') !== !!exam) canvas.toggleAttribute('data-exam', !!exam)
      frame = layout(width, height, cam, !!exam)
      const { scale, left, top } = frame
      const view = cam ? projection(frame.view.portrait, cam) : frame.view
      const motionFrame = ink.frame(view, s.tick, alpha, quiet, palette.poses)
      const hitPulse = !quiet && shakeEnabled && (s.hitstopTicks ?? 0) > 0 ? ((s.tick % 2 ? 1 : -1) * 2.5) : 0
      const sx = !quiet && shakeEnabled ? (motionFrame.shakeX + hitPulse) * scale : 0
      const sy = !quiet && shakeEnabled ? motionFrame.shakeY * scale : 0
      c.setTransform(scale * ratio, 0, 0, scale * ratio, (left + sx) * ratio, (top + sy) * ratio)
      const px = (left + view.px(s.player) * scale).toFixed(2)
      const py = (top + view.py(s.player) * scale).toFixed(2)
      if (canvas.dataset.px !== px) canvas.dataset.px = px
      if (canvas.dataset.py !== py) canvas.dataset.py = py
      const used = paintArena(view, c, s, scale < .86, quiet, motionFrame, palette, mode, visualRank, exam)
      if (previousMask !== palette.rack.mask) {
        previousMask = palette.rack.mask
        canvas.dataset.strokes = palette.rack.names()
      }
      return used
    },
  }
}
