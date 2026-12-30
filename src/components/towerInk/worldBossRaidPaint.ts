import type { WorldBossId } from '../../data/playerLoopContract';
import { WORLD_BOSS_ART } from '../../data/worldBossArt';
import type { ArenaState } from '../../engine/towerInk/types';
import { arc, dot, legend, line, pale, tau, type Pen } from './figures';
import type { View } from './view';

function unitScale(view: View): number {
  return Math.abs(view.px({ x: 1, y: 0 }) - view.px({ x: 0, y: 0 })) ||
    Math.abs(view.py({ x: 1, y: 0 }) - view.py({ x: 0, y: 0 })) ||
    40;
}

function bossIdOf(s: ArenaState): WorldBossId {
  return (s.setup as { bossId?: WorldBossId }).bossId ?? 'red_furnace_lord';
}

/**
 * Layer 2 (地面层): 世界 BOSS 法阵光轮、杀意沸腾流金圈、火羽妖柱灵气锁链、中央反噬星核
 */
export function paintWorldBossRaidUnderlay(view: View, c: Pen, s: ArenaState, time: number, quiet: boolean) {
  const r = s.raid;
  if (!r) return;
  const u = unitScale(view);
  const art = WORLD_BOSS_ART[bossIdOf(s)];
  const boss = r.boss;
  const bx = view.px(boss);
  const by = view.py(boss);
  const br = boss.radius * u;
  const rot = quiet ? 0 : time * 0.018;

  // 1. 巨兽足下墨金巨阵
  c.save();
  c.translate(bx, by);
  const aura = c.createRadialGradient(0, 0, br * 0.3, 0, 0, br * 2.15);
  aura.addColorStop(0, art.glowColor);
  aura.addColorStop(0.6, 'rgba(12, 8, 6, 0.14)');
  aura.addColorStop(1, 'rgba(12, 8, 6, 0)');
  c.fillStyle = aura;
  c.beginPath();
  c.arc(0, 0, br * 2.15, 0, tau);
  c.fill();

  c.rotate(rot);
  c.setLineDash([12, 8]);
  arc(c, 0, 0, br * 1.45, art.accentColor + '8c', 1.8);
  c.setLineDash([]);
  arc(c, 0, 0, br * 1.18, art.auraColor + '7a', 1.4, 0, tau * 0.72);
  c.restore();

  // 2. 杀意沸腾（九幽万骨皇 / 混沌双相）：主角周身随叠层扩张流金气圈
  if (r.frenzyStacks > 0) {
    const px = view.px(s.player);
    const py = view.py(s.player);
    const ratio = Math.min(1, r.frenzyStacks / 20);
    const ringR = u * (1.25 + ratio * 1.35);
    c.save();
    c.translate(px, py);
    const fg = c.createRadialGradient(0, 0, ringR * 0.3, 0, 0, ringR);
    fg.addColorStop(0, 'rgba(247, 201, 110, 0)');
    fg.addColorStop(0.76, `rgba(247, 201, 110, ${(0.12 + ratio * 0.16).toFixed(2)})`);
    fg.addColorStop(1, 'rgba(90, 214, 176, 0)');
    c.fillStyle = fg;
    c.beginPath();
    c.arc(0, 0, ringR, 0, tau);
    c.fill();
    arc(c, 0, 0, ringR, `rgba(247, 201, 110, ${(0.34 + ratio * 0.35).toFixed(2)})`, 1.6);
    c.restore();
  }

  // 3. 火羽献祭柱 → 焚天朱雀 朱砂灵气锁链 + 涅槃咏唱阵
  const pillars = s.enemies.filter((e) => e.hp > 0 && e.raidKind === 'pillar');
  if (pillars.length > 0) {
    c.save();
    for (const p of pillars) {
      const px = view.px(p);
      const py = view.py(p);
      // 底座火焰环
      arc(c, px, py, p.radius * u * 1.32, 'rgba(255, 118, 66, 0.75)', 2);
      // 锁链直连巨兽
      c.globalAlpha = 0.28;
      line(c, px, py - 24, bx, by - 26, '#ff4d2e', 7.5);
      c.globalAlpha = 0.88;
      line(c, px, py - 24, bx, by - 26, '#ffe08a', 2);
      if (!quiet) {
        const flow = ((time * 0.035 + p.id * 0.29) % 1);
        const fx = px + (bx - px) * flow;
        const fy = (py - 24) + ((by - 26) - (py - 24)) * flow;
        dot(c, fx, fy, 4.2, '#fff3bf');
      }
    }
    if (r.castEnd > s.tick) {
      const castRatio = Math.max(0, Math.min(1, 1 - (r.castEnd - s.tick) / (9 * 120)));
      c.globalAlpha = 0.9;
      arc(c, bx, by, br * 1.82, 'rgba(255, 92, 54, 0.32)', 5);
      arc(c, bx, by, br * 1.82, '#ffcf66', 5, -Math.PI / 2, -Math.PI / 2 + tau * castRatio);
    }
    c.restore();
  }

  // 4. 中央反噬星核（太古噬界鲲 / 混沌双相）
  if (r.starCore) {
    const sx = view.px(r.starCore);
    const sy = view.py(r.starCore);
    const coreR = u * 1.15;
    const charge = Math.max(0, Math.min(1, r.starCore.charge / 100));
    c.save();
    c.translate(sx, sy);
    const cg = c.createRadialGradient(0, 0, 4, 0, 0, coreR * 1.65);
    cg.addColorStop(0, `rgba(176, 240, 255, ${(0.28 + charge * 0.45).toFixed(2)})`);
    cg.addColorStop(0.58, `rgba(64, 152, 232, ${(0.14 + charge * 0.24).toFixed(2)})`);
    cg.addColorStop(1, 'rgba(64, 152, 232, 0)');
    c.fillStyle = cg;
    c.beginPath();
    c.arc(0, 0, coreR * 1.65, 0, tau);
    c.fill();

    // 旋转星轨
    c.save();
    c.rotate(quiet ? 0 : time * 0.032);
    arc(c, 0, 0, coreR * 0.95, 'rgba(148, 224, 255, 0.45)', 1.5, 0.3, tau - 0.3);
    c.restore();

    // 充能进度弧
    arc(c, 0, 0, coreR * 1.12, 'rgba(255, 255, 255, 0.16)', 3.5);
    arc(c, 0, 0, coreR * 1.12, charge >= 0.85 ? '#ffe27a' : '#6be3ff', 3.8, -Math.PI / 2, -Math.PI / 2 + tau * charge);
    dot(c, 0, 0, 7 + charge * 7, '#d8f8ff');
    dot(c, 0, 0, 3.5 + charge * 3, '#ffffff');
    legend(c, `星核 ${Math.round(charge * 100)}%`, 0, coreR * 1.38, '#bceeff', 11);
    c.restore();
  }
}

/**
 * Layer 4/6 (特效层): 冥壳护盾罩 / 破壳易伤光环 / 噬主煞火拖尾 / 碧绿魂火与满怒球 / 碎管冲击波
 */
export function paintWorldBossRaidOverlay(view: View, c: Pen, s: ArenaState, time: number, quiet: boolean) {
  const r = s.raid;
  if (!r) return;
  const u = unitScale(view);
  const boss = r.boss;
  const bx = view.px(boss);
  const by = view.py(boss);
  const br = boss.radius * u;

  // 1. 冥壳护盾罩 vs 破壳/坠地/反噬 易伤爆发圈
  const vulnTicks = Math.max(0, r.brokenUntil - s.tick, r.stunnedUntil - s.tick, r.exposedUntil - s.tick);
  if (r.shieldHp > 0) {
    const ratio = Math.max(0, Math.min(1, r.shieldHp / 100));
    c.save();
    c.translate(bx, by - br * 0.45);
    const domeR = br * 1.48;
    const sg = c.createRadialGradient(0, 0, domeR * 0.55, 0, 0, domeR);
    sg.addColorStop(0, 'rgba(255, 130, 72, 0.04)');
    sg.addColorStop(1, 'rgba(255, 136, 76, 0.34)');
    c.fillStyle = sg;
    c.beginPath();
    c.arc(0, 0, domeR, 0, tau);
    c.fill();

    // 六角熔岩盾纹
    c.save();
    c.rotate(quiet ? 0 : -time * 0.02);
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * tau;
      const hx = Math.cos(a) * domeR;
      const hy = Math.sin(a) * domeR;
      if (i === 0) c.moveTo(hx, hy);
      else c.lineTo(hx, hy);
    }
    c.closePath();
    c.strokeStyle = '#ff9d5c';
    c.lineWidth = 2.4;
    c.stroke();
    c.restore();

    // 护盾残量弧
    arc(c, 0, 0, domeR + 6, 'rgba(255, 214, 136, 0.25)', 3);
    arc(c, 0, 0, domeR + 6, '#ffb25c', 3.4, -Math.PI / 2, -Math.PI / 2 + tau * ratio);
    c.restore();
  } else if (vulnTicks > 0) {
    c.save();
    c.translate(bx, by - br * 0.42);
    const pulse = quiet ? 1 : 1 + 0.05 * Math.sin(time * 0.22);
    arc(c, 0, 0, br * 1.42 * pulse, '#60efc8', 3);
    arc(c, 0, 0, br * 1.62 * pulse, 'rgba(255, 226, 138, 0.6)', 1.5);
    legend(c, '破防易伤！', 0, -br * 1.52, '#8efce0', 12);
    c.restore();
  }

  // 2. 噬主煞火（小妖死后飞向巨兽炸盾）
  if (r.homingFlames.length > 0) {
    c.save();
    for (const f of r.homingFlames) {
      const fx = view.px(f);
      const fy = view.py(f) - 16;
      const angle = Math.atan2((by - 24) - fy, bx - fx);
      const tailX = fx - Math.cos(angle) * 26;
      const tailY = fy - Math.sin(angle) * 26;
      c.globalAlpha = 0.42;
      line(c, tailX, tailY, fx, fy, '#ff5430', 8);
      c.globalAlpha = 0.95;
      line(c, tailX, tailY, fx, fy, '#ffe285', 2.8);
      dot(c, fx, fy, 6, '#ff6836');
      dot(c, fx, fy, 2.8, '#fff9db');
    }
    c.restore();
  }

  // 3. 地面碧绿魂火（soulOrbs）与满怒金球（rageOrbs）
  const px = view.px(s.player);
  const py = view.py(s.player) - 14;
  for (const orb of r.soulOrbs) {
    const ox = view.px(orb);
    const oy = view.py(orb) - 8;
    const dist = Math.hypot(orb.x - s.player.x, orb.y - s.player.y);
    if (dist <= 3.6) {
      c.save();
      c.globalAlpha = 0.35;
      line(c, ox, oy, px, py, '#52e8bd', 2.4);
      c.restore();
    }
    const rPulse = quiet ? 6.5 : 6.5 + 1.4 * Math.sin(time * 0.2 + orb.id);
    dot(c, ox, oy, rPulse * 1.75, 'rgba(68, 224, 178, 0.24)');
    dot(c, ox, oy, rPulse, '#4ee6ba');
    dot(c, ox, oy, rPulse * 0.45, '#eafff8');
  }
  for (const orb of r.rageOrbs) {
    const ox = view.px(orb);
    const oy = view.py(orb) - 10;
    const dist = Math.hypot(orb.x - s.player.x, orb.y - s.player.y);
    if (dist <= 5) {
      c.save();
      c.globalAlpha = 0.4;
      line(c, ox, oy, px, py, '#ffd966', 2.6);
      c.restore();
    }
    const rPulse = quiet ? 7.5 : 7.5 + 1.6 * Math.sin(time * 0.24 + orb.id);
    dot(c, ox, oy, rPulse * 1.9, 'rgba(247, 198, 78, 0.28)');
    dot(c, ox, oy, rPulse, '#ffd55e');
    dot(c, ox, oy, rPulse * 0.45, '#ffffff');
  }

  // 4. 关键战内大事件冲击波（碎管 / 破盾 / 星核反噬 / 涅槃打断）
  if (!quiet) {
    for (let i = r.events.length - 1; i >= 0; i--) {
      const ev = r.events[i];
      const age = s.tick - ev.tick;
      if (age > 64) break;
      const p = age / 64;
      const ex = view.px(ev);
      const ey = view.py(ev) - 18;
      const ringColor =
        ev.kind === 'break' || ev.kind === 'interrupt' ? '#66f2cb'
          : ev.kind === 'blast' ? '#7fdfff'
            : ev.kind === 'phase' || ev.kind === 'rain' ? '#ff6947'
              : '#ffd666';
      const maxR = ev.kind === 'blast' ? 320 : ev.kind === 'shatter' ? 210 : 180;
      c.save();
      c.globalAlpha = Math.max(0, 1 - p) * 0.85;
      arc(c, ex, ey, 24 + p * maxR, ringColor, 4.5 * (1 - p * 0.65));
      if (ev.kind === 'shatter' || ev.kind === 'break' || ev.kind === 'blast') {
        arc(c, ex, ey, 10 + p * maxR * 0.68, pale, 1.8 * (1 - p));
      }
      c.restore();
    }
  }
}
