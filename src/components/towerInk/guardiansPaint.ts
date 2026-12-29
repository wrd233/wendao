import { ENEMY_ARCHETYPES, type EnemyArchetypeId, type TowerBossId } from '../../data/towerEcology'
import type { GuardianId } from '../../data/starGuardians'
import { arenaHalfX, arenaHalfY } from '../../engine/towerInk/geometry'
import type { ArenaGuardian, ArenaState, Point } from '../../engine/towerInk/types'
import { arc, dot, legend, line, pale, tau, type Pen } from './figures'
import {
  computeSpriteTransform, drawCenteredSprite, drawTransparentSprite, resolveBossSprite, resolveEnemySprite,
  resolveGuardianSprite, resolveGuardianUltBanner, resolvePropSprite, resolveVfxImpact, resolveVfxZone, type SpriteAction,
} from './sprites'
import type { View } from './view'

/** Layer 1: 大战场宣纸网格与边界线，强化跑动位移与空间感 */
export function paintWideField(view: View, c: Pen, s: ArenaState) {
  if (!s.setup.wideArena) return
  const hx = arenaHalfX(s)
  const hy = arenaHalfY(s)
  const step = 3.2
  c.save()
  c.strokeStyle = 'rgba(229, 185, 92, 0.08)'
  c.lineWidth = 1
  c.beginPath()
  for (let x = -hx; x <= hx + 0.01; x += step) {
    c.moveTo(view.px({ x, y: -hy }), view.py({ x, y: -hy }))
    c.lineTo(view.px({ x, y: hy }), view.py({ x, y: hy }))
  }
  for (let y = -hy; y <= hy + 0.01; y += step) {
    c.moveTo(view.px({ x: -hx, y }), view.py({ x: -hx, y }))
    c.lineTo(view.px({ x: hx, y }), view.py({ x: hx, y }))
  }
  c.stroke()
  // 外边界描边
  const x0 = view.px({ x: -hx, y: -hy }), y0 = view.py({ x: -hx, y: -hy })
  const x1 = view.px({ x: hx, y: hy }), y1 = view.py({ x: hx, y: hy })
  c.strokeStyle = 'rgba(229, 185, 92, 0.30)'
  c.lineWidth = 2
  c.strokeRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0))
  c.restore()
}

/** Layer 2: 低透明地面持续区域（神树治疗圈、龙卷风、魂渊黑洞、星尘棋局、寒冰、时停）与周天星阵连线 */
export function paintZonesAndTethers(view: View, c: Pen, s: ArenaState, time: number) {
  const unitPx = Math.abs(view.px({ x: 1, y: 0 }) - view.px({ x: 0, y: 0 })) || Math.abs(view.py({ x: 1, y: 0 }) - view.py({ x: 0, y: 0 })) || 40
  if (s.zones?.length) {
    for (const z of s.zones) {
      const x = view.px(z), y = view.py(z)
      const r = z.radius * unitPx
      const fade = Math.min(1, (z.until - s.tick) / 48)
      c.save()
      c.translate(x, y)
      if (z.kind === 'heal_tree') {
        const ringImg = resolveVfxZone('heal_lotus_ring')
        if (ringImg) {
          drawCenteredSprite(c, ringImg, 0, 0, r * 2.1, { angle: time * 0.012, alpha: 0.72 * fade })
        } else {
          c.fillStyle = 'rgba(79, 209, 197, 0.16)'
          c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
          arc(c, 0, 0, r, '#4fd1c5', 2)
          arc(c, 0, 0, r * (0.65 + 0.08 * Math.sin(time * 0.09)), '#b7f7e6', 1.2)
        }
        const treeImg = resolvePropSprite('karma_tree')
        if (treeImg) {
          drawTransparentSprite(c, treeImg, 0, 14, { size: Math.min(110, r * 1.15), facing: 1, alpha: 0.84, bobPhase: time * 0.05 })
        } else {
          c.strokeStyle = '#9bf5e4'; c.lineWidth = 2.2
          c.beginPath(); c.moveTo(0, 10); c.lineTo(0, -10); c.moveTo(0, -4); c.lineTo(-9, -11); c.moveTo(0, -4); c.lineTo(9, -11); c.stroke()
        }
      } else if (z.kind === 'black_hole') {
        const g = c.createRadialGradient(0, 0, 4, 0, 0, r)
        g.addColorStop(0, `rgba(18, 6, 36, ${(0.82 * fade).toFixed(2)})`)
        g.addColorStop(0.55, `rgba(128, 52, 206, ${(0.34 * fade).toFixed(2)})`)
        g.addColorStop(1, 'rgba(128, 52, 206, 0)')
        c.fillStyle = g
        c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
        c.rotate(time * 0.11)
        for (let k = 0; k < 4; k++) {
          arc(c, 0, 0, r * (0.35 + k * 0.18), 'rgba(240, 171, 252, 0.45)', 1.5, k * 1.4, k * 1.4 + 1.8)
        }
      } else if (z.kind === 'tornado') {
        const tornImg = resolveVfxZone('tornado_eye')
        if (tornImg) {
          drawCenteredSprite(c, tornImg, 0, 0, r * 2.15, { angle: time * 0.14, alpha: 0.84 * fade })
        } else {
          c.fillStyle = `rgba(90, 214, 176, ${(0.15 * fade).toFixed(2)})`
          c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
          c.rotate(time * 0.18)
          for (let k = 0; k < 3; k++) {
            arc(c, 0, 0, r * (0.4 + k * 0.24), '#8ff0d2', 1.8, k * 2.1, k * 2.1 + 1.7)
          }
        }
      } else if (z.kind === 'star_chess') {
        const chessImg = resolveVfxZone('star_chess_ring')
        if (chessImg) {
          drawCenteredSprite(c, chessImg, 0, 0, r * 2.15, { angle: -time * 0.01, alpha: 0.78 * fade })
        } else {
          c.fillStyle = `rgba(125, 211, 252, ${(0.14 * fade).toFixed(2)})`
          c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
          c.strokeStyle = 'rgba(245, 215, 142, 0.35)'; c.lineWidth = 1.2
          c.strokeRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24)
          arc(c, 0, 0, r, '#7dd3fc', 1.6)
        }
      } else if (z.kind === 'time_slow') {
        c.fillStyle = `rgba(242, 106, 91, ${(0.11 * fade).toFixed(2)})`
        c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
        arc(c, 0, 0, r, 'rgba(255, 200, 185, 0.55)', 1.6)
      } else {
        const frostImg = resolveVfxImpact('frost_shatter')
        if (z.kind === 'frost' && frostImg) {
          drawCenteredSprite(c, frostImg, 0, 0, r * 1.85, { angle: time * 0.02, alpha: 0.42 * fade })
        }
        c.fillStyle = `rgba(147, 229, 255, ${(0.15 * fade).toFixed(2)})`
        c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
        arc(c, 0, 0, r, z.color, 1.5)
      }
      c.restore()
    }
  }

  // 阵道映星 · 周天星阵实体连线
  if (s.tethers?.length) {
    c.save()
    for (const t of s.tethers) {
      const x0 = view.px({ x: t.fromX, y: t.fromY }), y0 = view.py({ x: t.fromX, y: t.fromY })
      const x1 = view.px({ x: t.toX, y: t.toY }), y1 = view.py({ x: t.toX, y: t.toY })
      c.globalAlpha = 0.35
      line(c, x0, y0, x1, y1, t.color, 6)
      c.globalAlpha = 0.85
      line(c, x0, y0, x1, y1, '#e6fff7', 1.6)
    }
    c.restore()
  }
}

/** Layer 3a: 可破坏石柱掩体、陆畏因厚土石壁、天然灵泉眼、东方长凡星念光球 */
export function paintObstaclesAndPickups(view: View, c: Pen, s: ArenaState, time: number) {
  const unitPx = Math.abs(view.px({ x: 1, y: 0 }) - view.px({ x: 0, y: 0 })) || Math.abs(view.py({ x: 1, y: 0 }) - view.py({ x: 0, y: 0 })) || 40
  if (s.obstacles?.length) {
    for (const o of s.obstacles) {
      const x = view.px(o), y = view.py(o)
      const r = o.radius * unitPx
      c.save()
      c.translate(x, y)
      if (o.kind === 'spring') {
        const springImg = resolvePropSprite('spirit_spring')?.img
        if (springImg) {
          const pulse = 0.96 + 0.05 * Math.sin(time * 0.08)
          drawCenteredSprite(c, springImg, 0, 0, r * 2.05 * pulse, { alpha: 0.88 })
        } else {
          c.fillStyle = 'rgba(79, 209, 197, 0.14)'
          c.beginPath(); c.arc(0, 0, r, 0, tau); c.fill()
          arc(c, 0, 0, r * (0.62 + 0.14 * Math.sin(time * 0.08)), 'rgba(167, 244, 215, 0.55)', 1.4)
          arc(c, 0, 0, r, 'rgba(79, 209, 197, 0.45)', 1.2)
        }
      } else if (o.kind === 'earth_wall') {
        const wallImg = resolvePropSprite('earth_wall')
        if (wallImg) {
          drawTransparentSprite(c, wallImg, 0, r * 0.45, { size: r * 2.4, facing: 1 })
        } else {
          c.fillStyle = 'rgba(212, 180, 131, 0.25)'
          c.beginPath(); c.arc(0, 0, r * 1.1, 0, tau); c.fill()
          c.fillStyle = '#33281d'
          c.strokeStyle = '#e5b95c'
          c.lineWidth = 2.2
          c.beginPath()
          c.roundRect(-r * 0.78, -r * 0.95, r * 1.56, r * 1.6, 5)
          c.fill(); c.stroke()
          legend(c, '壁', 0, -2, '#ffe9ba', 13)
        }
      } else {
        // 可破坏石柱掩体（支持完好 / 裂纹差分透明贴图）
        const cracked = o.hp < o.maxHp
        const pillarImg = resolvePropSprite(cracked ? 'ink_pillar_cracked' : 'ink_pillar')
        c.fillStyle = 'rgba(5, 14, 18, 0.55)'
        c.beginPath(); c.ellipse(0, r * 0.48, r * 0.95, r * 0.42, 0, 0, tau); c.fill()
        if (pillarImg) {
          drawTransparentSprite(c, pillarImg, 0, r * 0.48, { size: r * 2.6, facing: 1 })
        } else {
          c.fillStyle = '#1c2630'
          c.strokeStyle = cracked ? '#e59a5c' : '#8da2b8'
          c.lineWidth = 2
          c.beginPath()
          c.roundRect(-r * 0.58, -r * 1.15, r * 1.16, r * 1.65, 4)
          c.fill(); c.stroke()
          if (cracked) {
            line(c, -r * 0.35, -r * 0.5, r * 0.25, r * 0.15, '#e59a5c', 1.6)
          }
        }
      }
      c.restore()
    }
  }

  if (s.pickups?.length) {
    for (const orb of s.pickups) {
      const x = view.px(orb), y = view.py(orb)
      const pulse = 8 + 2.5 * Math.sin(time * 0.16 + orb.id)
      c.save()
      c.translate(x, y)
      c.fillStyle = 'rgba(96, 184, 240, 0.26)'
      c.beginPath(); c.arc(0, 0, pulse * 1.85, 0, tau); c.fill()
      dot(c, 0, 0, pulse * 0.85, orb.color)
      dot(c, 0, 0, pulse * 0.4, '#ffffff')
      c.restore()
    }
  }
}

/** Layer 2b: 外圈墨涡刷怪传送圈预警（提前 0.7 秒看清即将落地的妖兽分布，适配 24~36 只割草波次性能） */
export function paintPortalSpawns(view: View, c: Pen, s: ArenaState, time: number) {
  if (!s.setup.ecologyV2) return
  let drawn = 0
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.spawnTick <= s.tick || e.spawnTick - s.tick > 96) continue
    if (++drawn > 28) break
    const x = view.px(e), y = view.py(e)
    const left = (e.spawnTick - s.tick) / 96
    const cfg = e.archetype ? ENEMY_ARCHETYPES[e.archetype] : null
    const color = cfg?.accentColor ?? '#f26a5b'
    const baseR = (e.role === '王' ? 42 : 18 * (e.visualScale ?? 1))
    c.save()
    c.translate(x, y)
    const vortexImg = drawn <= 16 ? resolveVfxZone('spawn_vortex') : null
    if (vortexImg) {
      drawCenteredSprite(c, vortexImg, 0, 0, baseR * 2.35 * (0.55 + 0.55 * left), {
        angle: time * 0.11 + e.id,
        alpha: 0.88,
      })
    } else {
      c.fillStyle = 'rgba(7, 13, 20, 0.55)'
      c.beginPath(); c.arc(0, 0, baseR * (0.45 + 0.55 * left), 0, tau); c.fill()
      c.rotate(time * 0.14 + e.id)
      arc(c, 0, 0, baseR * (0.5 + 0.65 * left), color + 'cc', 2, 0, 2.2)
      arc(c, 0, 0, baseR * (0.5 + 0.65 * left), color + 'cc', 2, Math.PI, Math.PI + 2.2)
      dot(c, 0, 0, 3.5, color)
    }
    c.restore()
  }
}

/** Layer 2c: 敌方生态连线（莲灯巫祝回血绿链、裂地阵眼碑旋转红光束）与冲刺/瞬移透明残影 */
export function paintEnemyLinksAndEchoes(view: View, c: Pen, s: ArenaState, time: number) {
  if (s.enemyLinks?.length) {
    c.save()
    for (const lnk of s.enemyLinks) {
      const x0 = view.px({ x: lnk.fromX, y: lnk.fromY }), y0 = view.py({ x: lnk.fromX, y: lnk.fromY })
      const x1 = view.px({ x: lnk.toX, y: lnk.toY }), y1 = view.py({ x: lnk.toX, y: lnk.toY })
      if (lnk.kind === 'heal') {
        c.globalAlpha = 0.32
        line(c, x0, y0 - 16, x1, y1 - 14, '#4fd1c5', 7)
        c.globalAlpha = 0.92
        line(c, x0, y0 - 16, x1, y1 - 14, '#c8fff3', 2)
        const u = (time * 0.04) % 1
        dot(c, x0 + (x1 - x0) * u, y0 - 16 + (y1 - y0) * u, 4, '#ffffff')
      } else {
        c.globalAlpha = 0.38
        line(c, x0, y0 - 20, x1, y1 - 12, '#ff3b30', 12)
        c.globalAlpha = 0.95
        line(c, x0, y0 - 20, x1, y1 - 12, '#ffd6cf', 3.2)
        dot(c, x1, y1 - 12, 6 + 2 * Math.sin(time * 0.5), '#ff7864')
      }
    }
    c.restore()
  }

  if (s.spriteEchoes?.length) {
    for (const ec of s.spriteEchoes) {
      const fade = Math.max(0, Math.min(1, (ec.until - s.tick) / Math.max(1, ec.until - ec.start)))
      const x = view.px(ec), y = view.py(ec)
      const img = ec.kind === 'guardian'
        ? resolveGuardianSprite(ec.id as GuardianId, !!ec.awakened)
        : (ec.id in ENEMY_ARCHETYPES
          ? resolveEnemySprite(ec.id as EnemyArchetypeId)
          : resolveBossSprite(ec.id as TowerBossId, false))
      if (img) {
        drawTransparentSprite(c, img, x, y, {
          size: (ec.kind === 'guardian' ? 70 : 58) * ec.scale,
          facing: ec.facing,
          forceFrame: 1,
          tintColor: ec.color,
          alpha: 0.48 * fade,
          quiet: true,
        })
      } else {
        c.save()
        c.globalAlpha = 0.36 * fade
        dot(c, x, y - 16, 16 * ec.scale, ec.color)
        c.restore()
      }
    }
  }
}

/** Layer 3b: 全部 15 位实体 AI 护道人（2×2 透明动作表 + 元气骑士步态/前扑/觉醒差分/闪白 + 气墙 + 倒地星灯） */
export function paintGuardians(view: View, c: Pen, s: ArenaState, time: number, quiet = false) {
  const list = s.guardians
  if (!list?.length) return
  const unitPx = Math.abs(view.px({ x: 1, y: 0 }) - view.px({ x: 0, y: 0 })) || Math.abs(view.py({ x: 1, y: 0 }) - view.py({ x: 0, y: 0 })) || 40

  for (const g of list) {
    const x = view.px(g), y = view.py(g)
    c.save()
    c.translate(x, y)

    if (!g.alive) {
      // 倒地星灯 + 救援进度圆环
      const pulse = 1 + 0.12 * Math.sin(time * 0.14)
      const progress = Math.min(1, g.reviveProgress / 216)
      c.fillStyle = 'rgba(229, 185, 92, 0.14)'
      c.beginPath(); c.arc(0, 0, 26 * pulse, 0, tau); c.fill()
      arc(c, 0, 0, 22, 'rgba(229, 185, 92, 0.35)', 2)
      if (progress > 0) arc(c, 0, 0, 22, '#4fd1c5', 3.2, -Math.PI / 2, -Math.PI / 2 + tau * progress)
      const lanternImg = resolvePropSprite('star_lantern')
      if (lanternImg) {
        drawTransparentSprite(c, lanternImg, 0, 6, { size: 46, facing: 1, bobPhase: time * 0.12 })
      } else {
        dot(c, 0, -4, 7, '#ffe6a3')
        dot(c, 0, -4, 3.5, '#ffffff')
      }
      legend(c, g.name + '·星灯', 0, 28, '#ffe6a3', 11)
      c.restore()
      continue
    }

    // 挡弹气墙可视圈（龙公 / 气海老祖 / 陆畏因前排顶阵护盾弧）
    if (g.blocksProjectiles || g.role === 'tank') {
      const wallR = (g.id === 'long_gong' && g.engraveLevel >= 30 ? 2.1 : 1.45) * unitPx
      const ang = Math.atan2(g.facing.y, g.facing.x)
      arc(c, 0, 0, wallR * 0.72, g.color + '99', g.blocksProjectiles ? 3.2 : 2.2, ang - 1.15, ang + 1.15)
      if (!quiet && g.blocksProjectiles) {
        arc(c, 0, 0, wallR * 0.78, g.accent + '55', 1.4, ang - 0.9, ang + 0.9)
      }
    }

    const awakened = g.rank >= 4 || g.guLevel > 0
    // 脚底青玉/阵营身份环
    c.fillStyle = 'rgba(4, 16, 20, 0.72)'
    c.beginPath(); c.ellipse(0, 4, 19, 8.5, 0, 0, tau); c.fill()
    arc(c, 0, 0, 20, g.color, g.invulnUntil > s.tick ? 3 : 1.8)
    if (awakened) {
      arc(c, 0, 0, 24, g.accent + '66', 1.2, time * 0.05, time * 0.05 + 4.4)
    }

    const screenFacing = view.portrait ? (g.facing.y >= 0 ? -1 : 1) : (g.facing.x >= 0 ? 1 : -1)
    const sprite = resolveGuardianSprite(g.id, awakened)
    const hitFlash = s.tick - g.lastHitTick < 8
    const spriteSize = g.faction === 'venerable' ? 80 : 70

    const castAge = s.tick - (g.lastCastTick ?? -999)
    const atkAge = s.tick - (g.lastAttackTick ?? -999)
    let action: SpriteAction = 'idle'
    let actionProgress = 0
    if (castAge >= 0 && castAge < 42) {
      action = 'cast'
      actionProgress = castAge / 42
    } else if (atkAge >= 0 && atkAge < 26) {
      action = 'attack'
      actionProgress = atkAge / 26
    } else if (g.moving) {
      action = 'move'
    }

    if (sprite) {
      drawTransparentSprite(c, sprite, 0, 2, {
        size: spriteSize,
        facing: screenFacing,
        action,
        actionProgress,
        flash: hitFlash,
        bobPhase: time * 0.12 + g.id.length,
        quiet,
      })
      legend(c, g.name, 0, -spriteSize * 0.92 - 4, g.accent, 11)
    } else {
      // 未生成精灵图时的暗黑水墨名章回退（同样套用元气骑士跳步/前扑/蓄势动效）
      const tf = computeSpriteTransform({
        size: 46,
        facing: screenFacing,
        action,
        actionProgress,
        flash: hitFlash,
        bobPhase: time * 0.12 + g.id.length,
        quiet,
      })
      c.save()
      c.translate(tf.offsetX, tf.offsetY)
      if (tf.rotate) c.rotate(tf.rotate)
      c.scale(Math.abs(tf.scaleX), tf.scaleY)
      c.fillStyle = hitFlash ? '#fff6e0' : '#0e1722'
      c.beginPath(); c.arc(0, -14, 16, 0, tau); c.fill()
      arc(c, 0, -14, 16, g.color, awakened ? 2.8 : 2.2)
      legend(c, g.sigil, 0, -13, hitFlash ? '#0d1118' : g.accent, 15)
      c.restore()
      legend(c, g.name, 0, -37 + tf.offsetY, g.accent, 11)
    }

    // 三层迷你条（青血条、蓝盾条、金怒气条）
    const bw = 36
    c.fillStyle = '#061318'
    c.fillRect(-bw / 2, 12, bw, 4)
    c.fillStyle = '#4fd1c5'
    c.fillRect(-bw / 2, 12, bw * Math.max(0, Math.min(1, g.hp / g.maxHp)), 4)
    if (g.shield > 0) {
      c.fillStyle = '#60c8ff'
      c.fillRect(-bw / 2, 12, bw * Math.max(0, Math.min(1, g.shield / g.maxHp)), 2)
    }
    c.fillStyle = '#1b1812'
    c.fillRect(-bw / 2, 17, bw, 2.5)
    c.fillStyle = g.energy >= 95 ? '#ffe38f' : '#e5b95c'
    c.fillRect(-bw / 2, 17, bw * Math.max(0, Math.min(1, g.energy / 100)), 2.5)
    c.restore()
  }
}

/** 主角元气骑士护体蓝盾圈 + 破盾无敌闪光 */
export function paintHeroBlueShield(view: View, c: Pen, s: ArenaState, time: number) {
  if (!s.setup.wideArena) return
  const x = view.px(s.player), y = view.py(s.player)
  const blue = s.blueShield ?? 0
  const maxBlue = s.blueShieldMax ?? 0
  const invuln = (s.breakInvulnUntil ?? 0) > s.tick || s.player.dashUntil > s.tick
  if (blue <= 0 && !invuln) return
  c.save()
  c.translate(x, y - 10)
  if (invuln) {
    arc(c, 0, 0, 31 + 2 * Math.sin(time * 0.4), '#e8fbff', 2.6)
  }
  if (blue > 0 && maxBlue > 0) {
    const frac = Math.max(0.08, Math.min(1, blue / maxBlue))
    arc(c, 0, 0, 27, 'rgba(96, 200, 255, 0.25)', 3)
    arc(c, 0, 0, 27, '#68d4ff', 3, -Math.PI / 2, -Math.PI / 2 + tau * frac)
  }
  c.restore()
}

/** Layer 6: 视野外方位指引箭头（妖王 / 星灯 / 治疗树）与边缘极薄大招横幅 */
export function paintEdgeGuidesAndBanners(view: View, c: Pen, s: ArenaState) {
  const pad = 26
  const targets: { pt: Point; color: string; tag: string }[] = []
  const boss = s.enemies.find((e) => e.hp > 0 && e.role === '王')
  if (boss) targets.push({ pt: boss, color: '#ff8a73', tag: '王' })
  for (const e of s.enemies) {
    if (e.hp <= 0 || e.spawnTick > s.tick) continue
    if (e.archetype === 'shaman_lantern') targets.push({ pt: e, color: '#4fd1c5', tag: '巫' })
    else if (e.archetype === 'brood_mother') targets.push({ pt: e, color: '#d8b4fe', tag: '巢' })
  }
  for (const g of s.guardians ?? []) {
    if (!g.alive) targets.push({ pt: g, color: '#ffe09e', tag: '救' })
  }
  for (const z of s.zones ?? []) {
    if (z.kind === 'heal_tree') targets.push({ pt: z, color: '#4fd1c5', tag: '疗' })
  }
  for (const item of targets) {
    const x = view.px(item.pt), y = view.py(item.pt)
    if (x >= pad && x <= view.width - pad && y >= pad && y <= view.height - pad) continue
    const cx = view.width / 2, cy = view.height / 2
    const ang = Math.atan2(y - cy, x - cx)
    const ex = Math.max(pad, Math.min(view.width - pad, cx + Math.cos(ang) * (view.width / 2 - pad)))
    const ey = Math.max(pad + 36, Math.min(view.height - pad - 44, cy + Math.sin(ang) * (view.height / 2 - pad)))
    c.save()
    c.translate(ex, ey)
    c.fillStyle = '#09151bcc'
    c.beginPath(); c.arc(0, 0, 12, 0, tau); c.fill()
    arc(c, 0, 0, 12, item.color, 1.8)
    legend(c, item.tag, 0, 1, item.color, 11)
    c.restore()
  }

  // 开场 3.5 秒顶部轻量阵局战术主题提示条（告知玩家本关核心机制，绝不挡视线）
  if (s.themeTitle && s.tick < 420) {
    const fade = s.tick > 340 ? Math.max(0, (420 - s.tick) / 80) : Math.min(1, s.tick / 24)
    c.save()
    c.globalAlpha = 0.9 * fade
    const label = s.themeSubtitle ? `${s.themeTitle} · ${s.themeSubtitle}` : s.themeTitle
    c.font = '600 12px "Noto Serif CJK SC", sans-serif'
    const w = Math.min(view.width - 28, Math.max(180, c.measureText(label).width + 28))
    const x0 = (view.width - w) / 2
    c.fillStyle = 'rgba(8, 17, 24, 0.84)'
    c.strokeStyle = 'rgba(229, 185, 92, 0.45)'
    c.lineWidth = 1.2
    c.beginPath()
    c.roundRect(x0, 82, w, 24, 12)
    c.fill(); c.stroke()
    c.fillStyle = '#f8e6bd'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(label, view.width / 2, 94)
    c.restore()
  }

  // 屏幕左上边缘极薄护道人大招提示条（支持 -ult.webp 宽幅特写切入图，未到位时自动水墨回退）
  const banners = s.guardianBanners ?? []
  for (let i = 0; i < banners.length; i++) {
    const b = banners[i]
    const fade = Math.min(1, (b.end - s.tick) / 36)
    const ultImg = b.guardianId ? resolveGuardianUltBanner(b.guardianId) : null
    const bh = ultImg ? 36 : 22
    const bw = ultImg ? 186 : 164
    const y = 78 + i * (ultImg ? 42 : 26)
    c.save()
    c.globalAlpha = 0.92 * fade
    c.beginPath()
    c.roundRect(14, y, bw, bh, 5)
    c.save()
    c.clip()
    c.fillStyle = 'rgba(10, 16, 24, 0.86)'
    c.fillRect(14, y, bw, bh)
    if (ultImg) {
      c.drawImage(ultImg, 14, y, bw, bh)
      const grad = c.createLinearGradient(14, y, 14 + bw, y)
      grad.addColorStop(0, 'rgba(8, 13, 20, 0.88)')
      grad.addColorStop(0.65, 'rgba(8, 13, 20, 0.52)')
      grad.addColorStop(1, 'rgba(8, 13, 20, 0.15)')
      c.fillStyle = grad
      c.fillRect(14, y, bw, bh)
    }
    c.restore()
    c.strokeStyle = b.color
    c.lineWidth = 1.5
    c.stroke()
    c.font = 'bold 12px "Noto Serif CJK SC", sans-serif'
    c.fillStyle = pale
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillText(`${b.name} · ${b.move}`, 22, y + bh / 2)
    c.restore()
  }
}

export function guardianVisualCount(list?: readonly ArenaGuardian[]) {
  return list?.length ?? 0
}
