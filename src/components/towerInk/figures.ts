import type { View } from './view'
import type { WorldBossId } from '../../data/playerLoopContract'
import { ENEMY_ARCHETYPES, TOWER_BOSS_MAP } from '../../data/towerEcology'
import { raidMobVisual, WORLD_BOSS_ART } from '../../data/worldBossArt'
import type { ArenaEnemy, ArenaState, Point } from '../../engine/towerInk/types'
import type { PaintBudget } from './clock'
import type { InkFrame, Pose } from './motion'
import { glow } from './landscape'
import { computeSpriteTransform, drawCenteredSprite, drawTransparentSprite, resolveBossSprite, resolveEnemySprite, resolveHeroSprite, resolveWeaponSprite, type SpriteAction } from './sprites'

export type Pen = CanvasRenderingContext2D
export const tau = 2 * Math.PI
export const pale = '#fff9de'
export const mint = '#93ffdf'
export const ochre = '#f1ca83'
export const red = '#ff957b'

const shapes = new Map<string, Path2D>()
function glyph(path: string) {
  let cached = shapes.get(path)
  if (!cached) { cached = new Path2D(path); shapes.set(path, cached) }
  return cached
}

export function silhouette(c: Pen, path: string, color: string, edge?: string, weight = 1.2) {
  const d = glyph(path)
  c.fillStyle = color
  c.fill(d)
  if (edge) { c.strokeStyle = edge; c.lineWidth = weight; c.stroke(d) }
}

export function arc(c: Pen, x: number, y: number, r: number, color: string, weight = 1.3, a = 0, b = tau) {
  c.beginPath()
  c.arc(x, y, r, a, b)
  c.lineWidth = weight
  c.strokeStyle = color
  c.stroke()
}

export function dot(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}

export function line(c: Pen, x: number, y: number, u: number, v: number, color: string, weight = 1.5) {
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.lineWidth = weight
  c.stroke()
}

export function legend(c: Pen, text: string, x: number, y: number, color: string, size: number) {
  c.font = 'bold ' + size + 'px "Noto Serif CJK SC", "Songti SC", serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.strokeStyle = '#06151aea'
  c.lineWidth = 4
  c.strokeText(text, x, y)
  c.fillStyle = color
  c.fillText(text, x, y)
}

const robe = 'M-10-32L-35-36L-22-30L-42-20L-12-23L-17-9L-29-4L-10 2L10 1L10-13L19-10L23-25L5-32L0-45Z'

// These are actual samples of the dash, never a forecast through a wall.
export function echoes(view: View, c: Pen, frame: InkFrame, budget: PaintBudget) {
  for (const trace of frame.echoes) {
    if (!budget.take('effects')) break
    const angle = trace.angle - (view.portrait ? Math.PI / 2 : 0)
    c.save()
    c.translate(view.px(trace), Math.max(50, view.py(trace)))
    c.scale(Math.cos(angle) < 0 ? -1 : 1, 1)
    c.rotate(.18)
    c.globalAlpha = .42 * Math.max(0, 1 - (frame.time - trace.tick) / 27)
    silhouette(c, robe, '#4db59e', mint, 1.5)
    line(c, -9, -28, -47, -23, '#d2ffeb', 1.5)
    c.restore()
  }
}

function silhouettePose(c: Pen, pose: Pose | undefined, direction: number, reverse = false) {
  if (pose) {
    c.translate(pose.dx, pose.dy + pose.lift)
    c.rotate(pose.lean)
    direction = pose.turn
  }
  const breadth = pose ? .69 + .31 * Math.min(1, Math.abs(direction) * 2.8) : 1
  c.scale((direction < -.04 ? -1 : 1) * (reverse ? -1 : 1) * breadth, 1)
}

// Robe, hairpin, scabbard and the player's actual collision seal are separate.
export function hero(view: View, c: Pen, s: ArenaState, budget: PaintBudget, pose?: Pose, quiet = false) {
  const { px, py } = view
  const p = s.player
  c.save()
  c.translate(px(p), py(p))
  const radius = p.radius * 40
  const facing = view.portrait ? Math.atan2(-p.facing.x, p.facing.y) : Math.atan2(p.facing.y, p.facing.x)
  glow(c, 0, -9, 49, '#68efce51')
  dot(c, 0, 0, radius + 3, '#031617')
  dot(c, 0, 0, radius, '#153e3b')
  arc(c, 0, 0, radius, mint, 2.5)
  arc(c, 0, 0, radius + 7, '#041c1fcf', 6.5, facing - .55, facing + .55)
  arc(c, 0, 0, radius + 7, pale, 3, facing - .5, facing + .5)
  const strength = s.flow.momentum / 100
  if (strength && budget.take('effects')) {
    // The gold edge fills in four floors; it is not another health bar.
    const light = radius + 11
    arc(c, 0, 0, light, '#f2bb5aa3', 1.4 + 1.8 * strength, -Math.PI / 2, strength * tau - Math.PI / 2)
    for (let j = 1; j <= strength * 4; j++) {
      dot(c, light * Math.sin(j * Math.PI / 2), -light * Math.cos(j * Math.PI / 2), 2.5, '#ffdd8c')
    }
  }
  if (p.shield > 0 && s.tick < p.shieldUntil && budget.take('effects')) {
    arc(c, 0, -12, 35, '#a4e8ff', 2)
    arc(c, 0, -12, 39, '#a4e8ff7c', 1)
  }
  c.save()
  // At a wall keep the foot seal at the true position and draw the
  // silhouette inward with a short tether rather than cropping the actor.
  if (py(p) < 48) {
    line(c, 0, 0, 0, 50 - py(p), mint, 1)
    c.translate(0, 50 - py(p))
  }
  const heroImg = resolveHeroSprite(s.setup.form)
  const castAge = s.tick - (p.lastCastTick ?? -999)
  const atkAge = s.tick - (p.lastAttackTick ?? -999)
  const isMoving = s.tick < p.dashUntil || Math.hypot(p.move.x, p.move.y) > 0.05 || s.tick - p.lastMove < 10
  let heroAction: SpriteAction = 'idle'
  let heroProg = 0
  if (s.tick < p.guardUntil || (castAge >= 0 && castAge < 34)) {
    heroAction = 'cast'
    heroProg = Math.max(0, Math.min(1, castAge / 34))
  } else if (atkAge >= 0 && atkAge < 24) {
    heroAction = 'attack'
    heroProg = Math.max(0, Math.min(1, atkAge / 24))
  } else if (isMoving) {
    heroAction = 'move'
  }
  if (heroImg) {
    drawTransparentSprite(c, heroImg, 0, 0, {
      size: 78,
      facing: Math.cos(facing) >= 0 ? 1 : -1,
      action: heroAction,
      actionProgress: heroProg,
      flash: !!pose?.flash,
      bobPhase: s.tick * 0.12,
      lean: pose?.lean ?? 0,
      quiet,
    })
    // 元气骑士式独立悬空兵形灵器：实时瞄准攻击方向并在挥砍帧甩出弧光（优先使用 V2 透明武器精灵，缺图矢量回退）
    if (!quiet && budget.take('swords')) {
      const swing = heroAction === 'attack' ? Math.sin(heroProg * Math.PI) * 1.1 - 0.35 : Math.sin(s.tick * 0.08) * 0.1
      const orbitDist = 30 + (heroAction === 'attack' ? Math.sin(heroProg * Math.PI) * 11 : 0)
      const wx = Math.cos(facing + swing * 0.35) * orbitDist
      const wy = -22 + Math.sin(facing + swing * 0.35) * (orbitDist * 0.55)
      const weaponImg = resolveWeaponSprite(s.setup.form)
      if (weaponImg) {
        const isOrb = s.setup.form === 'thunder' || s.setup.form === 'star' || s.setup.form === 'gu'
        const rot = s.setup.form === 'star' ? s.tick * 0.04 : isOrb ? Math.sin(s.tick * 0.09) * 0.14 : facing + swing
        drawCenteredSprite(c, weaponImg, wx, wy, heroAction === 'attack' ? 38 : 31, { angle: rot, alpha: 0.96 })
      } else {
        c.save()
        c.translate(wx, wy)
        c.rotate(facing + swing)
        if (s.config.form === '斩岳') {
          silhouette(c, 'M-6-3 L19-6 L14 4 L-6 3Z', '#c9653c', ochre, 1.4)
        } else if (s.config.form === '引雷') {
          dot(c, 0, 0, 5.5, '#bce3ff')
          arc(c, 0, 0, 8.5, '#7dd3fc', 1.4)
        } else if (s.config.form === '千蛊') {
          dot(c, 0, 0, 5.2, '#b9ff78')
          arc(c, 0, 0, 8, '#5ad6b0', 1.3)
        } else if (s.config.form === '周天') {
          arc(c, 0, 0, 8.5, '#e5b95c', 1.6)
          dot(c, 0, 0, 3.2, '#ffffff')
        } else {
          silhouette(c, 'M-10-2 L18 0 L-10 2 L-6 0Z', pale, mint, 1.1)
        }
        c.restore()
      }
    }
  } else {
  const tf = computeSpriteTransform({
    size: 56,
    facing: Math.cos(facing) >= 0 ? 1 : -1,
    action: heroAction,
    actionProgress: heroProg,
    flash: !!pose?.flash,
    bobPhase: s.tick * 0.12,
    lean: 0,
    quiet,
  })
  c.translate(tf.offsetX, tf.offsetY)
  if (tf.rotate) c.rotate(tf.rotate)
  c.scale(Math.abs(tf.scaleX), tf.scaleY)
  silhouettePose(c, pose, Math.cos(facing))
  const hem = pose?.flash ? '#fffef6' : '#ddf6e4'
  silhouette(c, robe, pose?.flash ? pale : '#082028', pose?.flash ? '#ffb693' : '#082028', 4)
  silhouette(c, 'M-8-32 Q-21-25-43-30 Q-36-22-11-24 L-26-14 -7-20Z', '#a5e4cf')
  silhouette(c, 'M-9-33 Q-19-27-34-36 Q-31-30-19-28 Q-26-23-40-18 Q-12-21-5-29Z', '#102e32', '#8ccbbf')
  silhouette(c, 'M-5-34 Q-10-29-14-21 L-9-23 Q-16-6-28-5 Q-16 2-5-3 L-9 3 9-3 5-18 15-14 16-24 4-30Z', pose?.flash ? '#ffd2b4' : '#358b80', hem)
  silhouette(c, 'M-4-33 L4-31 Q9-19 22-24 L17-12 5-17 11-2 3-3-3-20 Q-10-7-20-6 Q-9-15-9-27Z', hem)
  silhouette(c, 'M-7-33 L2-26 6-31 1-23Z M-9-22 L6-24 6-21-10-19Z', '#236260')
  silhouette(c, 'M-6-34 Q-9-44-1-46 Q10-46 6-36 L4-33Z', '#09222b', mint)
  dot(c, -4, -47, 4, '#122832')
  line(c, -12, -43, 2, -46, ochre, 2)
  line(c, -6, -22, -20, -12, '#ff9165', 2)
  if (budget.take('swords')) {
    switch (s.config.form) {
      case '御剑':
        silhouette(c, 'M14-23 L43-37 38-31 16-21Z', pale)
        line(c, 15, -26, 18, -19, ochre, 2.2)
        break
      case '斩岳':
        silhouette(c, 'M14-25L44-43L36-29L19-20Z', '#a45035', ochre, 2.4)
        line(c, 12, -26, 21, -18, ochre, 2.8)
        break
      case '引雷':
        silhouette(c, 'M17-19L31-34L25-31L37-52L21-31L27-33Z', '#eff8ff', '#96c4ff', 2)
        break
      case '千蛊':
        silhouette(c, 'M19-27Q31-26 26-19Q36-10 24-8Q14-10 21-19Q16-22 19-27Z', '#6c8438', '#e3ff98')
        line(c, 15, -24, 25, -29, ochre, 1.5)
        break
      case '周天':
        arc(c, 26, -24, 11, '#e1d7ff', 2)
        silhouette(c, 'M26-40L29-26L42-24L28-21L26-9L23-22L11-24L23-27Z', pale)
        break
    }
  }
  }
  c.restore()
  dot(c, 0, 0, 2.5, pale)
  c.restore()
}

function serpent(c: Pen, angry: boolean, flash: boolean) {
  const scale = flash ? pale : angry ? '#612a2e' : '#1c423b'
  const edge = angry ? '#ff9c6a' : '#d9b974'
  silhouette(c, 'M-34-15 C-52 3 22 9 36-7 Q52-16 27-29 Q18-36 26-49 Q11-47 13-33 Q15-24 28-18 Q7-27-13-23Z',
    '#131820', edge, 2)
  silhouette(c, 'M-30-11 Q29 6 31-13 Q29-26 2-22 C36-73-1-68-17-62 L-37-67-31-58-45-50-27-44 Q-16-45-12-51 C4-50-5-41-14-33 Q-26-21-30-11Z',
    scale, edge, 2)
  silhouette(c, 'M-23-14Q-17-32-2-40Q-8-25-12-21Q10-22 24-15Q14-8-23-14Z', '#ede3ad99')
  for (let j = 0; j < 4; j++) {
    line(c, -21 + 4 * j, -16 - 5 * j, -9 + 3 * j, -13 - 6 * j, scale, 1.7)
    line(c, 2 + j * 6, -59 + 3 * j, -3 + j * 4, -53 + 5 * j, edge, 1.4)
  }
  silhouette(c, 'M-37-49L-32-39L-30-48Z M-26-46L-19-39L-21-48Z', pale)
  silhouette(c, 'M-32-55L-11-61L-24-53Z', '#ffe48b')
  line(c, -25, -56, -25, -54, '#2b1613', 2)
  line(c, -38, -49, -49, -43, red, 2)
  line(c, -49, -43, -53, -44, red, 1.2)
  line(c, -49, -43, -52, -40, red, 1.2)
}

function tiger(c: Pen, angry: boolean, flash: boolean) {
  const coat = flash ? pale : angry ? '#8f3727' : '#71442e'
  const stripes = '#1f1720'
  silhouette(c, 'M20-29Q48-26 45-50Q43-63 35-56Q41-69 49-58Q64-30 32-16Z', coat, '#facb84')
  silhouette(c, 'M-30-46Q-10-60 20-46L37-37L28-21L34-4H20L12-22L-6-17L-15-3L-27-3L-22-21L-34-5H-46L-37-19 L-43-39Z',
    coat, '#ffbe7b', 2)
  silhouette(c, 'M-43-33L-52-51L-48-61L-36-54L-23-53L-12-60L-11-45L-15-30L-33-23Z', coat, '#ffe7b8', 2)
  silhouette(c, 'M-36-52L-34-43L-40-50Z M-22-51L-30-43L-29-50Z M-36-42L-31-36L-28-42Z M-8-49L-5-33L-14-49Z M1-46L0-32L9-47Z M15-43L10-30L23-42Z M29-35L19-33L28-30Z', stripes)
  silhouette(c, 'M-44-43L-36-39L-41-39Z M-27-40L-17-45L-21-40Z M-43-36L-34-31L-32-20Z M-33-32L-19-35L-27-19Z', pale)
}

function monster(c: Pen, e: ArenaEnemy, angry: boolean, flash: boolean, tick: number) {
  const arch = e.archetype
  const cfg = arch ? ENEMY_ARCHETYPES[arch] : null
  const dark = flash ? pale : (cfg?.bodyColor ?? '#151e26')
  const edge = flash ? '#ffffff' : (cfg?.accentColor ?? '#f7ad80')
  const vs = e.visualScale ?? 1

  if (e.role === '王') {
    if (e.name.includes('蟒') || e.bossId === 'python_king') { serpent(c, angry, flash); return }
    if (e.name.includes('虎') || e.bossId === 'tiger_king') { tiger(c, angry, flash); return }
    const bSpec = e.bossId ? TOWER_BOSS_MAP[e.bossId] : null
    const bBody = flash ? pale : (bSpec?.bodyColor ?? '#151e26')
    const bEdge = angry ? (bSpec?.enragedColor ?? '#ff5e47') : (bSpec?.accentColor ?? '#edb676')
    c.save()
    c.scale(Math.min(1.25, vs / 1.55), Math.min(1.25, vs / 1.55))
    silhouette(c, 'M-38-9 Q-18-15-19-38 L-31-57-17-50-21-64-1-52 Q19-62 25-75 L22-53 37-60 18-39 Q53-33 40-11 L32-17 Q29-8 42-4 L19-2 10-7-18-1-13-10Z', bBody, bEdge, 2.2)
    silhouette(c, 'M-23-49 L-9-40 17-45 0-35 18-32-2-24-16-26Z', '#5e2f36', bEdge)
    silhouette(c, 'M-16-36 L-4-34-11-31Z M-6-29 L-14-22-4-23Z', pale)
    silhouette(c, 'M16-39 Q48-58 48-29 Q34-40 25-30 L36-21 15-25 6-15Z', '#4d2630', bEdge)
    line(c, -3, -20, -9, -8, ochre, 2)
    c.restore()
    return
  }

  c.save()
  c.scale(vs, vs)
  switch (arch) {
    case 'swarm_mite': {
      const scuttle = Math.sin(tick * 0.4 + e.id) * 2
      silhouette(c, 'M-14-6 L-9-13 0-15 11-12 16-6 9-2 -10-2Z', dark, edge, 1.4)
      line(c, -12, -5, -18, -1 + scuttle, edge, 1.5)
      line(c, 12, -5, 19, -2 - scuttle, edge, 1.5)
      dot(c, -6, -9, 2.3, edge)
      dot(c, -1, -10, 2.0, pale)
      break
    }
    case 'bomber_spider': {
      const pulse = e.fuseUntil ? 1 + 0.16 * Math.sin(tick * 0.65) : 1 + 0.05 * Math.sin(tick * 0.18 + e.id)
      c.save()
      c.scale(pulse, pulse)
      silhouette(c, 'M-15-8 Q-17-24 0-26 Q18-24 16-8 Q8-1 -10-2Z', dark, edge, 1.8)
      dot(c, 3, -15, 7.5, e.fuseUntil && tick % 8 < 4 ? '#ffffff' : edge)
      dot(c, 3, -15, 3.8, '#fff2c4')
      line(c, -14, -7, -21, 0, edge, 1.8)
      line(c, 14, -7, 21, 0, edge, 1.8)
      c.restore()
      break
    }
    case 'shaman_lantern': {
      const floatY = Math.sin(tick * 0.11 + e.id) * 3
      c.translate(0, floatY)
      silhouette(c, 'M-10-4 L-12-26 L-5-38 L5-38 L12-26 L10-4 L0-9Z', dark, edge, 1.6)
      line(c, -14, -4, -17, -42, '#c8a978', 2.2)
      glow(c, -17, -34, 18, '#4fd1c58c')
      dot(c, -17, -34, 6.2, edge)
      dot(c, -17, -34, 3, '#ffffff')
      break
    }
    case 'blink_assassin': {
      silhouette(c, 'M-11-3 L-14-21 L-4-34 L8-31 L14-18 L8-2 L0-10Z', dark, edge, 1.5)
      silhouette(c, 'M-5-31 L3-31 L1-23 L-4-23Z', pale)
      line(c, -12, -16, -27, -24, edge, 2.4)
      line(c, 10, -14, 24, -22, pale, 2.2)
      break
    }
    case 'juggernaut_ram': {
      silhouette(c, 'M-22-3 L-25-24 L-15-42 L14-42 L25-24 L21-3 L8-10 L-8-10Z', dark, edge, 2.2)
      // 炽金巨角
      silhouette(c, 'M-14-35 Q-30-46 -26-56 Q-18-46 -8-38Z M14-35 Q30-46 26-56 Q18-46 8-38Z', edge, pale, 1.2)
      line(c, -8, -30, 8, -30, red, 2.4)
      break
    }
    case 'brood_mother': {
      const throb = 1 + 0.06 * Math.sin(tick * 0.14 + e.id)
      c.scale(throb, 2 - throb)
      silhouette(c, 'M-24-5 Q-28-30 0-36 Q28-30 24-5 Q10 2 -10 2Z', dark, edge, 2)
      dot(c, -9, -22, 6, '#9333ea')
      dot(c, 6, -24, 7, edge)
      dot(c, 0, -14, 5.5, '#f5d0fe')
      break
    }
    case 'laser_obelisk': {
      const hover = Math.sin(tick * 0.09 + e.id) * 4 - 6
      c.translate(0, hover)
      silhouette(c, 'M-10-4 L-14-36 L0-50 L14-36 L10-4 Z', dark, edge, 1.8)
      dot(c, 0, -28, 6.2, edge)
      dot(c, 0, -28, 2.8, '#ffffff')
      break
    }
    case 'shield_guard': {
      silhouette(c, 'M-7-23 L-9-34 0-39 9-34 7-25 13-23 18-9 8-13 11-2 5-1 0-9-6 0-13-1Z', dark, edge, 1.6)
      line(c, -5, -30, 2, -31, red, 2)
      silhouette(c, 'M-23-25 L-10-31 4-24 2-7-10 0-22-7Z', '#5c3c28', edge, 2)
      silhouette(c, 'M-10-24 L-5-15-10-6-15-15Z', edge)
      break
    }
    case 'archer_spirit': {
      silhouette(c, 'M-3-20 Q-16-36-30-29 Q-21-23-27-18 Q-17-21-18-12 Q-10-16-4-10 L0-3 5-12 Q10-18 17-14 Q17-22 27-18 Q22-28 31-34 Q12-35 4-20 L3-26-1-23-5-26Z', dark, edge, 1.6)
      arc(c, -15, -18, 12, edge, 2.2, -1.2, 1.2)
      line(c, -18, -18, -3, -18, pale, 1.8)
      break
    }
    default: {
      // wolf_stalker
      silhouette(c, 'M-22-9 L-16-15-16-25-8-20 0-25-3-19 Q12-21 18-12 Q28-13 29-24 Q34-4 15-6 L13-1 6-1 10-8-5-10-14 0-20-1-10-11Z', dark, edge, 1.5)
      silhouette(c, 'M-15-16 L-8-16-12-13Z M-7-18 L4-15-3-13Z', pale)
      break
    }
  }
  c.restore()
}

// At a crossing the two heads can be closer than the diameter of one
// seal. Fan their shoulders apart, leaving both feet at their true marks.
export function parting(view: View, e: ArenaEnemy, crowd: readonly ArenaEnemy[]) {
  if (crowd.length > 28) return 0
  let lean = 0
  let hits = 0
  for (const other of crowd) {
    if (other === e) continue
    const dx = view.px(e) - view.px(other), dy = view.py(e) - view.py(other)
    if (Math.abs(dx) >= 36 || Math.abs(dy) >= 36) continue
    const gap = Math.hypot(dx, dy)
    lean += dx / Math.max(gap, 9) * Math.max(0, 36 - gap) * .022
    if (++hits >= 6) break
  }
  return Math.max(-.25, Math.min(.25, lean))
}

export function foe(view: View, c: Pen, e: ArenaEnemy, tick: number, player: Point, pose?: Pose, lean = 0, quiet = false, worldBossId?: WorldBossId) {
  const { px, py } = view
  const boss = e.role === '王'
  const broken = e.openUntil > tick
  const stunned = (e.stunUntil ?? 0) > tick
  const unitPx = Math.abs(px({ x: 1, y: 0 }) - px({ x: 0, y: 0 })) || Math.abs(py({ x: 1, y: 0 }) - py({ x: 0, y: 0 })) || 40
  const r = e.radius * unitPx
  const y = py(e)
  const raidMob = !boss && e.raidKind ? raidMobVisual(e.raidKind) : null
  const raidBossArt = boss && e.raidKind === 'boss' && worldBossId ? WORLD_BOSS_ART[worldBossId] : null
  const effectiveArchetype = e.archetype ?? raidMob?.archetype
  const effectiveBossId = e.bossId ?? raidBossArt?.bossSpriteId
  const effectiveScale = e.visualScale ?? raidBossArt?.visualScale ?? raidMob?.visualScale
  const archCfg = effectiveArchetype ? ENEMY_ARCHETYPES[effectiveArchetype] : null
  const accent = boss
    ? (raidBossArt?.accentColor ?? (effectiveBossId ? TOWER_BOSS_MAP[effectiveBossId]?.accentColor ?? '#edb676' : '#edb676'))
    : (raidMob?.accent ?? archCfg?.accentColor ?? '#cb755d')
  const flash = !!pose?.flash || (e.flashUntil ?? 0) > tick

  c.save()
  c.translate(px(e), y)

  // 自爆蛊蛛红脉引爆预警圈
  if (e.archetype === 'bomber_spider' && e.fuseUntil && e.fuseUntil > tick) {
    const prog = Math.max(0, Math.min(1, 1 - (e.fuseUntil - tick) / 108))
    const blastR = 2.65 * unitPx
    c.fillStyle = `rgba(255, 72, 48, ${(0.12 + 0.16 * prog).toFixed(2)})`
    c.beginPath(); c.arc(0, 0, blastR, 0, tau); c.fill()
    arc(c, 0, 0, blastR, '#ff5e3a', 2.2)
    arc(c, 0, 0, blastR * prog, '#ffe19c', 2.5)
  }

  // 割草击退动势线：非妖王受强击退时绘出墨尘拖尾与后仰倾角，增强清屏打击感
  const knockMag = !boss ? Math.hypot(e.kx ?? 0, e.ky ?? 0) : 0
  if (!quiet && knockMag > 0.025) {
    const kdx = -(e.kx ?? 0) / knockMag
    const kdy = -(e.ky ?? 0) / knockMag
    const streak = Math.min(28, knockMag * 170)
    c.save()
    c.globalAlpha = Math.min(0.75, knockMag * 6)
    line(c, 0, -10, kdx * streak, -10 + kdy * streak, '#f5e6c4', 2.4)
    line(c, kdx * 4, -4, kdx * streak * 0.72, -4 + kdy * streak * 0.72, accent, 1.5)
    c.restore()
  }

  dot(c, 0, 0, r, '#150e19b0')
  arc(c, 0, 0, r, e.scaleGuard ? '#7bf2c9' : accent + 'b8', boss || e.scaleGuard || (e.visualScale ?? 1) >= 1.3 ? 1.8 : 1.2)
  if (e.scaleGuard) {
    arc(c, 0, 0, r + 5, '#f6d17a', 1.7, tick * 0.06, tick * 0.06 + 4.4)
  }

  // 妖王鳞甲（镇域王二阶段召鳞卫减伤）或真元护盾（魔将/世界BOSS护盾）
  const scalesActive = boss && (e.scalesUntil ?? 0) > tick
  const wardActive = boss && (e.wardHp ?? 0) > 0
  if (scalesActive || wardActive) {
    const pulse = 1 + 0.05 * Math.sin(tick * 0.16)
    c.save()
    c.fillStyle = scalesActive ? 'rgba(116, 234, 198, 0.13)' : 'rgba(235, 192, 102, 0.13)'
    c.beginPath(); c.arc(0, -16, (r + 14) * pulse, 0, tau); c.fill()
    arc(c, 0, -16, (r + 14) * pulse, scalesActive ? '#7bf2c9' : '#f6d17a', 2.6)
    arc(c, 0, -16, (r + 19) * pulse, '#f6d17acc', 1.5, tick * 0.04, tick * 0.04 + 4.2)
    c.restore()
  }

  if (broken) {
    for (let i = 0; i < 4; i++) {
      arc(c, 0, 0, r + 4, pale, 3, i * tau / 4 + .18, (i + 1) * tau / 4 - .18)
      c.rotate(tau / 4)
      silhouette(c, 'M13 0 L21-5 19 0 26-2 18 6 20 1Z', pale)
    }
  } else {
    arc(c, 0, 0, r + 2, ochre, 2, -Math.PI / 2, tau * e.poise / e.maxPoise - Math.PI / 2)
  }
  const lift = Math.max(0, (boss ? 74 : 40) - y)
  c.save()
  if (lift) {
    line(c, 0, 0, 0, lift, red, 1)
    c.translate(0, lift)
  }
  const angry = boss && e.hp <= e.maxHp / 2
  if (angry) {
    glow(c, 0, -30, 76, '#ff725784')
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      silhouette(c, 'M26-12Q45-35 36-69L47-49L54-66Q55-29 26-12Z', '#eb684b89', red)
      c.restore()
    }
  }
  const recoilLean = !quiet && knockMag > 0.025 ? Math.sign(e.kx ?? 1) * Math.min(0.28, knockMag * 2.1) : 0
  const totalLean = lean + recoilLean
  if (totalLean) c.transform(1, 0, -totalLean, 1, 0, 0)

  const screenFacing = (px(player) - px(e)) >= 0 ? 1 : -1
  const spriteImg = boss
    ? (effectiveBossId ? resolveBossSprite(effectiveBossId, angry) : null)
    : (effectiveArchetype ? resolveEnemySprite(effectiveArchetype) : null)

  if (spriteImg) {
    const scale = effectiveScale ?? (boss ? 1.75 : 1)
    const castAge = tick - (e.lastCastTick ?? -999)
    const atkAge = tick - (e.lastAttackTick ?? -999)
    const isCasting = !!(e.fuseUntil && e.fuseUntil > tick)
      || (e.chargeUntil ?? 0) > tick
      || (e.beamUntil ?? 0) > tick
      || (castAge >= 0 && castAge < 38)
    const isAttacking = (atkAge >= 0 && atkAge < 28) || (e.nextCast > tick && e.nextCast - tick < 20)
    const isMoving = !stunned && (!pose || Math.abs(pose.dx) + Math.abs(pose.dy) > 0.22 || Math.abs(pose.lean) > 0.025)
    let action: SpriteAction = 'idle'
    let actionProgress = 0
    if (isCasting) {
      action = 'cast'
      actionProgress = castAge >= 0 && castAge < 38 ? castAge / 38 : (tick % 36) / 36
    } else if (isAttacking) {
      action = 'attack'
      actionProgress = atkAge >= 0 && atkAge < 28 ? atkAge / 28 : 0.5
    } else if (isMoving) {
      action = 'move'
    }
    drawTransparentSprite(c, spriteImg, 0, 0, {
      size: (boss ? 76 : 58) * scale,
      facing: screenFacing,
      action,
      actionProgress,
      flash,
      bobPhase: tick * 0.12 + e.id * 1.3,
      lean: pose?.lean ?? 0,
      quiet,
    })
  } else {
    silhouettePose(c, pose, px(player) - px(e), true)
    monster(c, e, angry, flash, tick)
  }
  c.restore()

  // 眩晕星环 / 高危优先目标标识 / 精英小血条
  const topY = -((boss ? 68 : 34) * (effectiveScale ?? 1)) - 10
  if (stunned) {
    const a = tick * 0.15
    for (let k = 0; k < 3; k++) {
      dot(c, Math.cos(a + k * 2.1) * 16, topY + Math.sin(a + k * 2.1) * 5, 3, '#ffe082')
    }
    legend(c, '撞柱眩晕 +60%', 0, topY - 11, '#ffe082', 11)
  } else if (scalesActive) {
    legend(c, '鳞甲护体 · 斩鳞卫破盾', 0, topY - 6, '#7bf2c9', 11)
  } else if (wardActive) {
    legend(c, '真元护体', 0, topY - 6, '#f6d17a', 11)
  } else if (e.scaleGuard) {
    legend(c, '斩此破鳞', 0, topY, '#7bf2c9', 10)
  } else if (e.raidKind === 'pillar') {
    legend(c, '先斩妖柱', 0, topY, '#ffba6b', 11)
  } else if (e.raidKind === 'gold') {
    legend(c, '金骨贪灵', 0, topY, '#ffe17a', 11)
  } else if (!boss && archCfg?.priorityTag) {
    legend(c, archCfg.priorityTag, 0, topY, accent, 10)
  }

  if (!boss && (e.hp < e.maxHp || (effectiveScale ?? 1) >= 1.2 || effectiveArchetype === 'shaman_lantern' || e.raidKind === 'pillar')) {
    const bw = Math.max(24, Math.min(48, r * 1.9))
    c.fillStyle = '#071216cc'
    c.fillRect(-bw / 2, r + 5, bw, 3.5)
    c.fillStyle = effectiveArchetype === 'shaman_lantern' ? '#4fd1c5' : accent
    c.fillRect(-bw / 2, r + 5, bw * Math.max(0, Math.min(1, e.hp / e.maxHp)), 3.5)
  }
  c.restore()
}
