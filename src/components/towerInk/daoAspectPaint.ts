import { DAO_ATTACH_META } from '../../data/daoAttachment';
import type { ArenaState } from '../../engine/towerInk/types';
import { arc, line, tau, type Pen } from './figures';
import type { View } from './view';

/** 绘制七大道爬塔附身的清晰水墨战内表现（遵守 prefers-reduced-motion 且不糊屏） */
export function paintDaoAspect(view: View, c: Pen, s: ArenaState, time: number, quiet: boolean) {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds) return;
  const { px, py } = view;
  const meta = DAO_ATTACH_META[att.dao];
  const color = meta.accent;
  const pulse = quiet ? 1 : 0.92 + Math.sin(time * 0.08) * 0.08;

  // 1. 阵道：脚下随身五行阵盘 & 实体五行阵柱 & 掌中天降半屏灵海
  if (att.dao === 'cave_world') {
    const ax = px(ds.arrayCenter), ay = py(ds.arrayCenter);
    const r = 2.35 * view.unit;
    c.save();
    c.globalAlpha = 0.24 * pulse;
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(ax, ay, r, r * 0.62, 0, 0, tau);
    c.fill();
    c.globalAlpha = 0.72;
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    c.setLineDash([7, 5]);
    c.beginPath();
    c.ellipse(ax, ay, r, r * 0.62, 0, 0, tau);
    c.stroke();
    c.setLineDash([]);
    // 五行点位
    const spin = quiet ? 0 : time * 0.015;
    for (let i = 0; i < 5; i++) {
      const a = spin + (i * tau) / 5;
      const vx = ax + Math.cos(a) * r * 0.88;
      const vy = ay + Math.sin(a) * r * 0.62 * 0.88;
      c.fillStyle = '#e6fffb';
      c.beginPath();
      c.arc(vx, vy, 2.5, 0, tau);
      c.fill();
    }
    c.restore();

    // 实体阵柱
    for (const ob of s.obstacles ?? []) {
      if (ob.kind !== 'dao_pillar' || ob.hp <= 0) continue;
      const ox = px(ob), oy = py(ob);
      c.save();
      c.fillStyle = '#142a2c';
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(ox - 8, oy - 30, 16, 32, 4);
      c.fill();
      c.stroke();
      c.fillStyle = color;
      c.beginPath();
      c.arc(ox, oy - 24, 3.5, 0, tau);
      c.fill();
      c.restore();
    }

    // 掌中天降灵海覆屏
    if (ds.domainUntil > s.tick) {
      const ux = px(s.player), uy = py(s.player);
      const ur = 5.2 * view.unit;
      c.save();
      c.globalAlpha = 0.16 * pulse;
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(ux, uy, ur, ur * 0.58, 0, 0, tau);
      c.fill();
      c.restore();
    }
  }

  // 2. 商道：客卿剑影 & 聚财光环 & 金雨落线
  if (att.dao === 'market_tycoon') {
    for (const fx of s.effects) {
      if (fx.kind !== '金雨' || fx.end <= s.tick) continue;
      const fade = Math.min(1, (fx.end - s.tick) / 24);
      const tx = px(fx.to), ty = py(fx.to);
      c.save();
      c.globalAlpha = 0.8 * fade;
      for (let i = -3; i <= 3; i++) {
        const ox = tx + i * 18;
        const oy = ty - 70 * fade + ((i * 19 + s.tick * 3) % 45);
        line(c, ox, oy - 16, ox, oy + 6, '#ffe08a', 2.2);
      }
      arc(c, tx, ty, fx.radius * view.unit * 0.55, '#ffd470', 1.8);
      c.restore();
    }
    if (ds.domainUntil > s.tick) {
      const gx = px(ds.guestPos), gy = py(ds.guestPos);
      c.save();
      c.globalAlpha = 0.85;
      arc(c, gx, gy - 14, 13, '#ffe08a', 2);
      c.fillStyle = '#e5b95c';
      c.beginPath();
      c.moveTo(gx, gy - 32);
      c.lineTo(gx + 9, gy - 8);
      c.lineTo(gx - 9, gy - 8);
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  // 3. 剑道：万兵剑域悬身虚影
  if (att.dao === 'gear_soul' && ds.domainUntil > s.tick) {
    const ux = px(s.player), uy = py(s.player) - 12;
    const count = 3 + Math.min(5, att.payload.idlePhantomCount ?? 0);
    const spin = quiet ? 0 : time * 0.05;
    c.save();
    c.strokeStyle = '#ffdf88';
    c.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const a = spin + (i * tau) / count;
      const bx = ux + Math.cos(a) * 34;
      const by = uy + Math.sin(a) * 20;
      line(c, bx - Math.cos(a) * 10, by - Math.sin(a) * 6, bx + Math.cos(a) * 12, by + Math.sin(a) * 7, '#ffdf88', 2.2);
    }
    c.restore();
  }

  // 4. 脉道：霸体归元青玉护圈 & 三脉换档外环
  if (att.dao === 'meridian_innate') {
    const ux = px(s.player), uy = py(s.player) - 10;
    const ringColor = ds.stanceMode === 'offense' ? '#ff9f6e' : ds.stanceMode === 'iron' ? '#6ed4a5' : '#a8e6cf';
    c.save();
    c.globalAlpha = ds.bastionUntil > s.tick ? 0.85 : 0.42;
    arc(c, ux, uy, ds.bastionUntil > s.tick ? 30 : 21, ringColor, ds.bastionUntil > s.tick ? 3 : 1.5);
    c.restore();
  }

  // 5. 宗道：护法门徒水墨虚影
  if (att.dao === 'sect_court') {
    const gx = px(ds.guestPos), gy = py(ds.guestPos);
    c.save();
    c.globalAlpha = 0.82;
    arc(c, gx, gy - 12, 11, color, 1.8);
    c.fillStyle = color;
    c.beginPath();
    c.arc(gx, gy - 18, 4.5, 0, tau);
    c.fill();
    c.restore();
  }

  // 6. 左下轻量附身状态角标（只显示大道简称 + 实时层数/档位）
  const tag = att.dao === 'market_tycoon' ? `${meta.shortName} · 聚财 ${ds.stacks}`
    : att.dao === 'sect_court' ? `${meta.shortName} · 士气 ${ds.stacks}`
      : att.dao === 'meridian_innate' ? `${meta.shortName} · ${ds.stanceMode === 'offense' ? '伐脉' : ds.stanceMode === 'iron' ? '铁骨' : '平衡'}`
        : `${meta.shortName} · ${att.tier}重`;
  c.save();
  c.font = '600 12px "Noto Sans SC", system-ui, sans-serif';
  const w = c.measureText(tag).width + 18;
  const x = 14, y = view.height - 34;
  c.fillStyle = 'rgba(12, 18, 20, 0.72)';
  c.strokeStyle = color;
  c.lineWidth = 1.2;
  c.beginPath();
  c.roundRect(x, y, w, 24, 12);
  c.fill();
  c.stroke();
  c.fillStyle = '#f3ece0';
  c.fillText(tag, x + 9, y + 16);
  c.restore();
}
