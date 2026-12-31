import { guardianHit } from './primitives'
import * as builtins from '../../data/natalCraft/builtinRules'
const {
  Math_PI, Math_abs, Math_cos, Math_max, Math_min, Math_sin, Math_sqrt,
} = builtins
import type { GuardianBattleSpec, StarBattleSquad } from '../starGuardians/types';
import { active, boundedFor, clamp, clockwise, distance, nearest, offset, point, toward } from './geometry';
import { cue, gainCharge, record, sealStrike } from './exchange';
import type {
  ArenaEnemy, ArenaGuardian, ArenaObstacle, ArenaPickup, ArenaState, ArenaTether, ArenaZone, Point,
} from './types';

const LANTERN_REVIVE_TICKS = 15 * 120; // 15 秒自动微弱复苏
const MANUAL_REVIVE_TICKS = Math.round(1.8 * 120); // 主角贴近 1.8 秒满盾拉起
const WIDE_HALF_X = 15.6;
const WIDE_HALF_Y = 9.6;

/** 在拓宽大战场生成轻度战术地形（2~4 根可破坏水墨石柱 + 1~2 处天然灵泉眼，中央留足割草走位空间） */
export function buildArenaObstacles(floor: number, boss: boolean): ArenaObstacle[] {
  const obstacles: ArenaObstacle[] = [];
  const pillarCount = boss ? 4 : floor <= 3 ? 2 : 3;
  const slots: readonly [number, number][] = [
    [-6.2, -3.6], [6.2, 3.6], [-6.2, 3.6], [6.2, -3.6],
  ];
  for (let i = 0; i < pillarCount; i++) {
    const [x, y] = slots[(i + floor) % slots.length];
    obstacles.push({
      id: i + 1,
      kind: 'pillar',
      x,
      y,
      radius: 0.72,
      hp: 2,
      maxHp: 2,
      until: 999999,
      color: '#526273',
    });
  }
  // 1~2 处天然灵泉眼（站上去加快蓝盾回复 50%）
  obstacles.push({
    id: 101,
    kind: 'spring',
    x: floor % 2 ? -9.8 : 9.8,
    y: 0,
    radius: 1.45,
    hp: 999,
    maxHp: 999,
    until: 999999,
    color: '#4fd1c5',
  });
  if (boss) {
    obstacles.push({
      id: 102,
      kind: 'spring',
      x: floor % 2 ? 9.8 : -9.8,
      y: 0,
      radius: 1.45,
      hp: 999,
      maxHp: 999,
      until: 999999,
      color: '#4fd1c5',
    });
  }
  return obstacles;
}

// 战场分工独立于图鉴职业，保留图鉴原有的养成属性。
const tacticalRoles: Partial<Record<ArenaGuardian['id'], ArenaGuardian['role']>> = {
  lu_weiyin: 'tank', qihai_laozu: 'tank', hei_loulan: 'dps', chu_du: 'dps', wu_yong: 'control',
  xing_su: 'control', you_hun: 'control', zi_shan: 'support',
}
export const towerRole = (g: GuardianBattleSpec) => tacticalRoles[g.id] ?? g.role

export function spawnArenaGuardians(squad: StarBattleSquad, player: Point, tower = true): ArenaGuardian[] {
  const total = squad.members.length;
  return squad.members.map((spec: GuardianBattleSpec, idx: number) => {
    const angle = (idx / Math_max(1, total)) * Math_PI * 2 - Math_PI * 0.5;
    const role = tower ? towerRole(spec) : spec.role
    const dist = role === 'tank' ? 1.8 : 2.5;
    const x = clamp(player.x + Math_cos(angle) * dist, WIDE_HALF_X - 1);
    const y = clamp(player.y + Math_sin(angle) * dist, WIDE_HALF_Y - 1);
    const openingShield = spec.id === 'long_gong' && spec.apertureCount >= 3
      ? Math.round(spec.maxHp * 0.45)
      : Math.round(spec.maxShield * (1 + squad.aura.shieldBonus));
    const openingEnergy = squad.aura.openingCharge + (spec.id === 'xing_su' && spec.apertureCount >= 3 ? 25 : 0);
    return {
      id: spec.id,
      name: spec.name,
      sigil: spec.sigil,
      faction: spec.faction,
      role,
      rank: spec.effectiveRank,
      guLevel: spec.guLevel,
      apertureCount: spec.apertureCount,
      engraveLevel: spec.engraveLevel,
      isGuest: !!spec.isGuest,
      x,
      y,
      hp: Math.round(spec.maxHp * (1 + squad.aura.hpBonus)),
      maxHp: Math.round(spec.maxHp * (1 + squad.aura.hpBonus)),
      shield: openingShield,
      maxShield: Math.round(spec.maxShield * (1 + squad.aura.shieldBonus)),
      energy: Math_min(100, openingEnergy),
      alive: true,
      lanternTick: 0,
      reviveProgress: 0,
      facing: { x: 1, y: 0 },
      cdBasic: 24 + idx * 11,
      cdSkill: 90 + idx * 35,
      color: spec.color,
      accent: spec.accent,
      anchorDistance: spec.anchorDistance,
      attackRange: spec.attackRange,
      speedScale: spec.speedScale,
      basicInterval: spec.basicInterval,
      skillCooldown: spec.skillCooldown,
      blocksProjectiles: tower ? role === 'tank' : spec.blocksProjectiles,
      specialUsed: false,
      firstBurstUsed: false,
      stacks: 0,
      blockedShots: 0,
      invulnUntil: spec.id === 'xing_su' && spec.apertureCount >= 3 ? 960 : 0,
      lastHitTick: -999,
      history: [],
    };
  });
}

const GUARDIAN_ID_BY_NAME: Record<string, import('../../data/starGuardians').GuardianId> = {
  龙公: 'long_gong', 凤九歌: 'feng_jiuge', 陈衣: 'chen_yi', 薄青: 'bo_qing', 白凝冰: 'bai_ningbing',
  紫山真君: 'zi_shan', 武庸: 'wu_yong', 陆畏因: 'lu_weiyin', 黑楼兰: 'hei_loulan', 东方长凡: 'dongfang_changfan',
  气海老祖: 'qihai_laozu', 楚度: 'chu_du', 星宿仙尊: 'xing_su', 红莲魔尊: 'hong_lian', 幽魂魔尊: 'you_hun',
};

function pushBanner(s: ArenaState, name: string, move: string, color: string, guardianId?: import('../../data/starGuardians').GuardianId) {
  const gid = guardianId ?? GUARDIAN_ID_BY_NAME[name];
  s.guardianBanners ??= [];
  s.guardianBanners.push({ name, move, color, start: s.tick, end: s.tick + 160, ...(gid ? { guardianId: gid } : {}) });
  if (s.guardianBanners.length > 3) s.guardianBanners.shift();
}

function addZone(s: ArenaState, zone: Omit<ArenaZone, 'id'>) {
  s.zones ??= [];
  const id = ++s.nextZoneId;
  s.zones.push({ ...zone, id });
  if (s.zones.length > 10) s.zones.shift();
}

function addPickup(s: ArenaState, pickup: Omit<ArenaPickup, 'id'>) {
  s.pickups ??= [];
  const cap = s.guardians?.some((g) => g.id === 'dongfang_changfan' && g.apertureCount >= 3) ? 5 : 3;
  if (s.pickups.length >= cap) s.pickups.shift();
  s.pickups.push({ ...pickup, id: ++s.nextZoneId });
}

function guardianDamage(s: ArenaState, g: ArenaGuardian, mult: number): number {
  const squad = s.setup.starSquad;
  const baseAtk = squad?.members.find((m) => m.id === g.id)?.attack ?? s.config.attack * 0.7;
  const xingsuBoost = s.guardians?.some((m) => m.alive && m.id === 'xing_su' && m.guLevel >= 10) && g.id !== 'xing_su' ? 1.25 : 1;
  const fengBoost = (s.starBuffs?.fengSongUntil ?? 0) > s.tick ? 1.18 : 1;
  const sectOrderBoost = s.guardianOrder === 'focus' && squad?.reflections.includes('sect') ? 1.18 : 1;
  const fireBoost = squad?.reflections.includes('alchemy') && squad.hasFire ? 1.16 : 1;
  const stackBoost = g.id === 'you_hun' ? 1 + Math_min(10, g.stacks) * 0.08 : 1 + Math_min(8, g.stacks) * 0.05;
  return baseAtk * mult * (1 + (squad?.aura.damageBonus ?? 0)) * xingsuBoost * fengBoost * sectOrderBoost * fireBoost * stackBoost;
}

function strikeFromGuardian(s: ArenaState, g: ArenaGuardian, e: ArenaEnemy, label: string, mult: number, poise = 0.4, knock = 0) {
  if (!e.hp) return;
  const dmg = guardianDamage(s, g, mult);
  const ratio = (dmg / Math_max(1, s.config.attack)) * 100;
  // 薄青 30 级本命仙蛊斩杀
  const boqingExec = g.id === 'bo_qing' && g.guLevel >= 30 && e.raidKind !== 'boss'
    ? (e.role === '王' ? (g.engraveLevel >= 30 ? 0.14 : 0.10) : (g.engraveLevel >= 30 ? 0.22 : 0.16))
    : 0;
  const boqingBrokenBoost = s.guardians?.some((m) => m.alive && m.id === 'bo_qing' && m.apertureCount >= 9) && s.tick < e.openUntil ? 1.35 : 1;
  const baiFreezeBoost = s.guardians?.some((m) => m.alive && m.id === 'bai_ningbing' && m.apertureCount >= 9) && (s.tick < s.frozenUntil || (e.slowUntil ?? 0) > s.tick) ? 1.25 : 1;
  const finalPct = ratio * boqingBrokenBoost * baiFreezeBoost;
  if (boqingExec > 0 && e.hp <= e.maxHp * boqingExec) {
    sealStrike(s, e, '一剑斩首', (e.hp / Math_max(1, s.config.attack)) * 150, poise * 2);
  } else {
    sealStrike(s, e, label, finalPct, poise);
  }
  if (knock > 0 && e.role !== '王' && e.hp > 0) {
    const push = toward(g, e);
    e.kx = (e.kx ?? 0) + push.x * knock;
    e.ky = (e.ky ?? 0) + push.y * knock;
  }
  if (g.id === 'bo_qing' && g.guLevel >= 20) e.erosionUntil = Math_max(e.erosionUntil ?? 0, s.tick + 300);
}

// 移动和击退共用切向滑动，灵泉可穿行。投影修正落在障碍内的出生点。
export function steerAroundPillars(s: ArenaState, from: Point, velocity: Point, radius: number) {
  let next = boundedFor(s, offset(from, velocity, 1))
  for (const ob of s.obstacles ?? []) {
    if (ob.kind === 'spring' || !ob.hp || ob.until <= s.tick) continue
    const clearance = radius + ob.radius + .05
    if (distance(next, ob) >= clearance) continue
    const normal = toward(ob, from)
    const tangent = clockwise(normal)
    const along = velocity.x * tangent.x + velocity.y * tangent.y
    const travel = Math.sqrt(velocity.x ** 2 + velocity.y ** 2)
    next = boundedFor(s, offset(offset(ob, normal, clearance), tangent, along < 0 ? -travel : travel))
  }
  return next
}

function densePack(foes: ArenaEnemy[]) {
  let count = 0, center: Point | undefined
  for (const focus of foes) {
    let x = 0, y = 0, n = 0
    for (const e of foes) {
      if ((focus.x - e.x) ** 2 + (focus.y - e.y) ** 2 > 3.2 ** 2) continue
      x += e.x
      y += e.y
      n++
    }
    if (n > count) {
      count = n
      center = { x: x / n, y: y / n }
    }
  }
  return center
}

function tacticalTarget(g: ArenaGuardian, foes: ArenaEnemy[], pack?: Point) {
  const king = foes.find(e => e.role === '王')
  if (g.role === 'control' && pack) return nearest(pack, foes)[0]
  if (g.role === 'dps') {
    const rear = foes.filter(e => e.archetype === 'shaman_lantern' || e.archetype === 'brood_mother' ||
      e.archetype === 'archer_spirit' || e.archetype === 'laser_obelisk')
    return nearest(g, rear)[0] ?? king ?? nearest(g, foes)[0]
  }
  return king ?? nearest(pack ?? g, foes)[0]
}

/** 护道人大招释放（全 15 位大能各具独立机制与演出） */
function castGuardianUltimate(s: ArenaState, g: ArenaGuardian, foes: ArenaEnemy[]) {
  g.energy = 0;
  g.lastCastTick = s.tick;
  const target = s.raid ? foes.find(e => e.role === '王') ?? nearest(g, foes)[0]
    : tacticalTarget(g, foes, densePack(foes));
  const p = s.player;
  const buffs = (s.starBuffs ??= {});

  switch (g.id) {
    case 'long_gong': {
      pushBanner(s, '龙公', '三气归来', g.color);
      g.hp = Math_min(g.maxHp, g.hp + g.maxHp * 0.45);
      g.shield = Math_min(g.maxShield * 1.4, g.shield + g.maxShield * 0.85);
      p.shield = Math_min(p.maxHp * 0.8, p.shield + p.maxHp * 0.16);
      cue(s, '护', g, g, 2.8, 52);
      for (const e of foes) {
        if (distance(g, e) <= 3.8) strikeFromGuardian(s, g, e, '三气震退', 1.4, 1.2, 0.24);
      }
      break;
    }
    case 'feng_jiuge': {
      pushBanner(s, '凤九歌', '命运歌', g.color);
      const dur = g.engraveLevel >= 60 ? 720 : 480;
      buffs.fengSongUntil = Math_max(buffs.fengSongUntil ?? 0, s.tick + dur);
      if (g.guLevel >= 20) {
        p.shield = Math_min(p.maxHp * 0.8, p.shield + p.maxHp * 0.15);
        for (const m of s.guardians ?? []) if (m.alive) m.shield = Math_min(m.maxShield, m.shield + m.maxShield * 0.25);
      }
      if (g.guLevel >= 30) buffs.fengBiasUntil = s.tick + dur;
      for (const e of foes.slice(0, 6)) {
        cue(s, '去', g, e, 0.5, 36);
        strikeFromGuardian(s, g, e, '命运音波', 1.35, 0.6);
      }
      break;
    }
    case 'chen_yi': {
      pushBanner(s, '陈衣', '因果神树', g.color);
      const maxTrees = g.engraveLevel >= 60 ? 2 : 1;
      const existing = (s.zones ?? []).filter((z) => z.kind === 'heal_tree');
      if (existing.length >= maxTrees && s.zones) {
        const idx = s.zones.indexOf(existing[0]);
        if (idx >= 0) s.zones.splice(idx, 1);
      }
      addZone(s, {
        kind: 'heal_tree',
        x: p.x,
        y: p.y,
        radius: g.engraveLevel >= 30 ? 3.2 : 2.5,
        until: s.tick + 720,
        ownerId: g.id,
        color: g.color,
        power: g.engraveLevel >= 30 ? 1.35 : 1,
        swallowedShots: 0,
      });
      cue(s, '回元', p, p, 2.4, 54);
      break;
    }
    case 'bo_qing': {
      pushBanner(s, '薄青', '五指拳心剑', g.color);
      if (!target) break;
      const poiseHit = g.guLevel >= 10 ? 3.2 : 2.0;
      cue(s, '劈', g, target, 1.1, 46);
      strikeFromGuardian(s, g, target, '五指拳心剑', 3.4, poiseHit, 0.12);
      if (g.engraveLevel >= 60 && target.hp > 0) {
        strikeFromGuardian(s, g, target, '双指余韵', 2.1, 1.2);
      }
      s.hitstopTicks = Math_max(s.hitstopTicks ?? 0, 3);
      break;
    }
    case 'bai_ningbing': {
      pushBanner(s, '白凝冰', '北冥冰潮', g.color);
      const dur = g.engraveLevel >= 60 ? 450 : 300;
      buffs.baiFrostUntil = Math_max(buffs.baiFrostUntil ?? 0, s.tick + dur);
      addZone(s, {
        kind: 'frost',
        x: target?.x ?? g.x,
        y: target?.y ?? g.y,
        radius: g.engraveLevel >= 30 ? 4.2 : 3.1,
        until: s.tick + dur,
        ownerId: g.id,
        color: g.color,
        power: 1,
        swallowedShots: 0,
      });
      for (const e of foes) {
        if (distance(g, e) <= 4.6) {
          e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + dur);
          strikeFromGuardian(s, g, e, '北冥冰潮', 1.6, 0.7);
        }
      }
      break;
    }
    case 'zi_shan': {
      pushBanner(s, '紫山真君', '智海镇魂', g.color);
      for (const e of foes) {
        e.erosionUntil = Math_max(e.erosionUntil ?? 0, s.tick + 480);
        e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 240);
        strikeFromGuardian(s, g, e, '智海镇魂', 1.25, 0.9);
      }
      cue(s, '蛊', g, target ?? g, 3.0, 48);
      break;
    }
    case 'wu_yong': {
      pushBanner(s, '武庸', '再见友人风', g.color);
      const anchor = target ?? g;
      const dur = g.engraveLevel >= 30 ? 600 : 420;
      addZone(s, {
        kind: 'tornado',
        x: anchor.x,
        y: anchor.y,
        radius: g.apertureCount >= 3 ? 3.5 : 2.6,
        until: s.tick + dur,
        ownerId: g.id,
        color: g.color,
        power: g.guLevel >= 30 ? 1.45 : 1,
        swallowedShots: 0,
      });
      if (g.engraveLevel >= 60 && foes.length > 1) {
        const alt = foes[foes.length - 1];
        addZone(s, {
          kind: 'tornado',
          x: alt.x,
          y: alt.y,
          radius: 2.6,
          until: s.tick + dur,
          ownerId: g.id,
          color: g.color,
          power: 0.9,
          swallowedShots: 0,
        });
      }
      break;
    }
    case 'lu_weiyin': {
      pushBanner(s, '陆畏因', '三世轮回幻境', g.color);
      const rad = g.apertureCount >= 3 ? 5.2 : 3.6;
      for (const e of foes) {
        if (distance(g, e) <= rad) {
          e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 420);
          if (g.engraveLevel >= 60) e.erosionUntil = Math_max(e.erosionUntil ?? 0, s.tick + 420);
          strikeFromGuardian(s, g, e, '轮回幻境', 1.0, 0.8);
        }
      }
      p.shield = Math_min(p.maxHp * 0.9, p.shield + p.maxHp * 0.22);
      for (const m of s.guardians ?? []) if (m.alive) m.shield = Math_min(m.maxShield, m.shield + m.maxShield * 0.45);
      spawnEarthWall(s, g, target);
      break;
    }
    case 'hei_loulan': {
      pushBanner(s, '黑楼兰', '力道虚影', g.color);
      const hits = 4;
      for (const e of foes) {
        if (distance(g, e) <= 4.0) {
          strikeFromGuardian(s, g, e, '力道虚影', 2.2, 1.8, 0.32 * (g.engraveLevel >= 30 ? 1.6 : 1));
        }
      }
      if (g.guLevel >= 20) {
        addZone(s, {
          kind: 'quake', x: g.x, y: g.y, radius: 3.0, until: s.tick + 360,
          ownerId: g.id, color: g.color, power: 1, swallowedShots: 0,
        });
      }
      cue(s, '劈', g, target ?? g, 2.6, 46);
      if (hits > 0 && target && s.tick < target.openUntil && g.apertureCount >= 9) {
        buffs.heiRampageUntil = s.tick + 600;
      }
      break;
    }
    case 'dongfang_changfan': {
      pushBanner(s, '东方长凡', '星火流星雨', g.color);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math_PI * 2 + (s.tick % 7);
        const pos = boundedFor(s, { x: p.x + Math_cos(a) * 1.9, y: p.y + Math_sin(a) * 1.9 });
        addPickup(s, { kind: 'star_orb', x: pos.x, y: pos.y, until: s.tick + 960, power: g.engraveLevel >= 60 ? 1.5 : 1, color: g.color });
      }
      for (const e of foes.slice(0, 6)) {
        cue(s, '霆', g, e, 0.7, 36);
        strikeFromGuardian(s, g, e, '星火流星', 1.2, 0.5);
      }
      break;
    }
    case 'qihai_laozu': {
      pushBanner(s, '气海老祖', '无量气海', g.color);
      const rad = g.apertureCount >= 3 ? 4.8 : 3.6;
      const before = s.shots.length;
      s.shots = s.shots.filter((shot) => distance(g, shot) > rad);
      const cleared = before - s.shots.length;
      for (const e of foes) {
        if (distance(g, e) <= rad) {
          strikeFromGuardian(s, g, e, '无量气海', 2.0 + cleared * 0.15, g.guLevel >= 20 ? 1.6 : 0.8, 0.25);
        }
      }
      cue(s, '金钟', g, g, rad, 48);
      break;
    }
    case 'chu_du': {
      pushBanner(s, '楚度', '莽牛奔潮', g.color);
      const waves = g.engraveLevel >= 60 ? 2 : 1;
      for (let w = 0; w < waves; w++) {
        for (const e of foes) {
          if (distance(g, e) <= 4.8) strikeFromGuardian(s, g, e, '莽牛奔潮', 1.85, 1.0, 0.28);
        }
      }
      if (g.apertureCount >= 3) {
        p.shield = Math_min(p.maxHp * 0.85, p.shield + p.maxHp * 0.15);
      }
      cue(s, '护', g, target ?? g, 2.5, 46);
      break;
    }
    case 'xing_su': {
      pushBanner(s, '星宿仙尊', '星尘棋局', g.color);
      const anchor = target ?? g;
      addZone(s, {
        kind: 'star_chess',
        x: anchor.x,
        y: anchor.y,
        radius: 3.6,
        until: s.tick + 480,
        ownerId: g.id,
        color: g.color,
        power: g.engraveLevel >= 60 ? 1.4 : 1,
        swallowedShots: 0,
      });
      // 星尘棋局本身不再给其他大招供能。
      break;
    }
    case 'hong_lian': {
      pushBanner(s, '红莲魔尊', '前有古人', g.color);
      const dur = g.engraveLevel >= 30 ? 540 : 360;
      buffs.hongTimeUntil = Math_max(buffs.hongTimeUntil ?? 0, s.tick + dur);
      addZone(s, {
        kind: 'time_slow',
        x: target?.x ?? p.x,
        y: target?.y ?? p.y,
        radius: 5.5,
        until: s.tick + dur,
        ownerId: g.id,
        color: g.color,
        power: 1,
        swallowedShots: 0,
      });
      const echoCount = g.engraveLevel >= 60 ? 2 : 1;
      for (let i = 0; i < echoCount; i++) {
        for (const e of foes.slice(0, 5)) {
          cue(s, '去', p, e, 0.6, 40);
          strikeFromGuardian(s, g, e, '前有古人', 1.9, 1.1);
        }
      }
      break;
    }
    case 'you_hun': {
      pushBanner(s, '幽魂魔尊', '万魂归宗', g.color);
      const anchor = target ?? g;
      const dur = g.apertureCount >= 3 ? 480 : 320;
      addZone(s, {
        kind: 'black_hole',
        x: anchor.x,
        y: anchor.y,
        radius: g.apertureCount >= 3 ? 4.0 : 3.1,
        until: s.tick + dur,
        ownerId: g.id,
        color: g.color,
        power: 1,
        swallowedShots: 0,
      });
      if (g.engraveLevel >= 60 && foes.length > 1) {
        const alt = foes[foes.length - 1];
        addZone(s, {
          kind: 'black_hole', x: alt.x, y: alt.y, radius: 2.9, until: s.tick + dur,
          ownerId: g.id, color: g.color, power: 0.85, swallowedShots: 0,
        });
      }
      break;
    }
  }

  // 队友大招的派生联动只产出效果，不能回灌主角或全队怒气。
  for (const ally of s.guardians ?? []) {
    if (!ally.alive || ally.id === g.id) continue;
    if (ally.id === 'xing_su' && ally.guLevel >= 20 && target && target.hp > 0) {
      cue(s, '束', ally, target, 0.65, 36);
      strikeFromGuardian(s, ally, target, '星柱齐鸣', 1.35, 0.5);
    }
  }
}

function spawnEarthWall(s: ArenaState, g: ArenaGuardian, target?: ArenaEnemy) {
  s.obstacles ??= [];
  const maxWalls = g.guLevel >= 10 ? 2 : 1;
  const walls = s.obstacles.filter((o) => o.kind === 'earth_wall');
  if (walls.length >= maxWalls) {
    const idx = s.obstacles.indexOf(walls[0]);
    if (idx >= 0) s.obstacles.splice(idx, 1);
  }
  const dir = target ? toward(s.player, target) : { x: 1, y: 0 };
  const pos = boundedFor(s, offset(s.player, dir, 2.0));
  const maxHp = g.engraveLevel >= 30 ? 8 : 4;
  s.obstacles.push({
    id: ++s.nextZoneId,
    kind: 'earth_wall',
    x: pos.x,
    y: pos.y,
    radius: 0.95,
    hp: maxHp,
    maxHp,
    until: s.tick + 720,
    ownerId: g.id,
    color: g.color,
  });
}

/** 战中星道主动技：斗转星移（F 键，星道 5 重解锁） */
export function triggerStarShift(s: ArenaState) {
  const squad = s.setup.starSquad;
  if (!squad?.starShiftUnlocked || !s.guardians?.length) return;
  if (s.tick < (s.starShiftReady ?? 0)) return;
  s.starShiftReady = s.tick + 12 * 120; // 12 秒冷却
  const foes = active(s);
  const boss = foes.find((e) => e.role === '王') ?? nearest(s.player, foes)[0];
  const dir = boss ? toward(s.player, boss) : { x: 1, y: 0 };
  const side = clockwise(dir);

  pushBanner(s, '星道绝技', '斗转星移', '#7dd3fc');
  record(s, '星移', '斗转星移 · 全队换位齐发');
  s.tally.manual = true;

  let wing = 0;
  s.spriteEchoes ??= [];
  for (const g of s.guardians) {
    if (!g.alive) {
      // 顺带拉起一半星灯进度
      g.reviveProgress += MANUAL_REVIVE_TICKS * 0.5;
      continue;
    }
    s.spriteEchoes.push({
      x: g.x, y: g.y, facing: g.facing.x >= 0 ? 1 : -1,
      start: s.tick, until: s.tick + 32, kind: 'guardian', id: g.id, color: g.color, scale: 1, awakened: g.rank >= 4 || g.guLevel > 0,
    });
    if (g.role === 'tank') {
      // 坦克瞬移到主角与 Boss 正中间挡枪
      const pos = boundedFor(s, offset(s.player, dir, 1.8));
      g.x = pos.x;
      g.y = pos.y;
      g.shield = Math_min(g.maxShield * 1.3, g.shield + g.maxShield * 0.4);
    } else if (g.role === 'healer' || g.role === 'support') {
      // 奶妈/辅助瞬移到主角后方安全侧翼
      const sign = wing++ % 2 === 0 ? 1 : -1;
      const pos = boundedFor(s, offset(offset(s.player, dir, -2.0), side, sign * 1.4));
      g.x = pos.x;
      g.y = pos.y;
    } else {
      // 输出/控场瞬移至侧翼绝佳输出角
      const sign = wing++ % 2 === 0 ? 1 : -1;
      const pos = boundedFor(s, offset(s.player, side, sign * 2.4));
      g.x = pos.x;
      g.y = pos.y;
    }
    g.energy = Math_min(100, g.energy + 35);
    if (foes.length && (g.energy >= 100 || (g.id === 'xing_su' && g.apertureCount >= 9))) {
      castGuardianUltimate(s, g, foes);
    }
  }
}

/** 护道人受伤与星灯倒地判定 */
export function damageGuardian(s: ArenaState, g: ArenaGuardian, rawAmount: number, source?:ArenaEnemy) {
  if (!g.alive || (g.holdUntil??0)>s.tick || s.tick < g.invulnUntil || rawAmount <= 0) return;
  let dmg = rawAmount;
  if (g.id === 'long_gong') {
    const missingPct = Math_max(0, 1 - g.hp / g.maxHp);
    dmg *= Math_max(0.45, 1 - missingPct * 0.4);
  }
  if (g.id === 'chu_du' && g.guLevel >= 10) g.stacks = Math_min(8, g.stacks + 1);

  const abs = Math_min(g.shield, dmg);
  g.shield = Math_max(0, g.shield - abs);
  const rem = Math_max(0, dmg - abs);
  // 黑楼兰 30 级仙蛊破盾反杀
  if (abs > 0 && g.shield === 0 && g.id === 'hei_loulan' && g.guLevel >= 30 && !g.specialUsed) {
    g.specialUsed = true;
    const foes = active(s);
    for (const e of foes) if (distance(g, e) <= 4.2) strikeFromGuardian(s, g, e, '破盾虚影', 2.4, 1.4, 0.3);
    pushBanner(s, '黑楼兰', '破盾反杀', g.color);
  }
  if(source && !s.raid && s.setup.grandStage && guardianHit(s,g,rem,source)) {
    if(!g.alive) record(s,'星灯',g.name+' 化作星灯，走近可救援',{},g)
    return
  }
  g.hp = Math_max(0, g.hp - rem);
  g.lastHitTick = s.tick;
  g.energy = Math_min(100, g.energy + 6);

  // 白凝冰 30 级《白相》
  if (g.id === 'bai_ningbing' && g.guLevel >= 30 && !g.specialUsed && g.hp > 0 && g.hp <= g.maxHp * 0.30) {
    g.specialUsed = true;
    g.invulnUntil = s.tick + 480;
    pushBanner(s, '白凝冰', '白相无敌', g.color);
    for (const e of active(s)) {
      e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 300);
      if (distance(g, e) <= 4.2) strikeFromGuardian(s, g, e, '白相冰爆', 1.8, 1.0);
    }
  }
  // 楚度 30 级《霸仙不屈》
  if (g.id === 'chu_du' && g.guLevel >= 30 && !g.specialUsed && g.hp <= g.maxHp * 0.35) {
    g.specialUsed = true;
    g.hp = Math_max(1, g.hp);
    g.invulnUntil = s.tick + (g.engraveLevel >= 30 ? 960 : 720);
    pushBanner(s, '楚度', '霸仙不屈', g.color);
  }
  // 龙公 30 级濒死强制三气归来
  if (g.hp === 0 && g.id === 'long_gong' && g.guLevel >= 30 && !g.specialUsed) {
    g.specialUsed = true;
    g.hp = g.maxHp;
    g.shield = g.maxShield;
    g.invulnUntil = s.tick + 120;
    pushBanner(s, '龙公', '三气锁命', g.color);
    for (const e of active(s)) if (distance(g, e) <= 4.8) strikeFromGuardian(s, g, e, '三气归来', 1.8, 1.5, 0.35);
    return;
  }

  if (g.hp <= 0) {
    g.alive = false;
    g.hp = 0;
    g.shield = 0;
    g.lanternTick = s.tick;
    g.reviveProgress = 0;
    record(s, '星灯', `${g.name} 化作星灯，走近可救援`, {}, g);
  }
}

/** 护道人替代主角触发的致死拯救（陈衣 30 级枯树替死 / 红莲 30 级春秋蝉回溯） */
export function tryGuardianSavePlayer(s: ArenaState): boolean {
  const p = s.player;
  const list = s.guardians ?? [];
  // 1. 陈衣 30 级枯树替死
  const chen = list.find((g) => g.alive && g.id === 'chen_yi' && g.guLevel >= 30 && !g.specialUsed);
  if (chen) {
    chen.specialUsed = true;
    p.hp = Math_max(1, Math.round(p.maxHp * 0.50));
    p.shield = Math_max(p.shield, Math.round(p.maxHp * 0.25));
    s.breakInvulnUntil = Math_max(s.breakInvulnUntil ?? 0, s.tick + 240);
    pushBanner(s, '陈衣', '枯树替死', chen.color);
    record(s, '护命', '陈衣 · 因果神树替死锁血');
    return true;
  }
  // 2. 红莲 30 级春秋蝉时光回溯
  const hong = list.find((g) => g.alive && g.id === 'hong_lian' && g.guLevel >= 30 && !g.specialUsed);
  if (hong) {
    hong.specialUsed = true;
    const past = s.playerHistory?.[0];
    if (past) {
      p.x = past.x;
      p.y = past.y;
    }
    p.hp = Math_max(1, Math.round(p.maxHp * 0.70));
    p.shield = Math_max(p.shield, Math.round(p.maxHp * 0.30));
    p.ready.dash = s.tick;
    s.dashCharges = 2;
    s.breakInvulnUntil = Math_max(s.breakInvulnUntil ?? 0, s.tick + 180);
    pushBanner(s, '红莲魔尊', '春秋蝉回溯', hong.color);
    record(s, '护命', '红莲魔尊 · 春秋蝉逆转时光');
    return true;
  }
  return false;
}

/** 主角极限擦弹联动（红莲 9 窍缩 CD、武庸 9 窍放旋风、脉道映星全队回盾） */
export function onPlayerGraze(s: ArenaState, origin: Point) {
  const squad = s.setup.starSquad;
  const list = s.guardians ?? [];
  gainCharge(s, 15);
  s.tally.dodges++;
  record(s, '擦弹', '身法极限擦弹 · 怒气+15');
  if (squad?.reflections.includes('meridian')) {
    for (const g of list) if (g.alive) g.shield = Math_min(g.maxShield, g.shield + g.maxShield * 0.12);
    s.blueShield = Math_min(s.blueShieldMax ?? 0, (s.blueShield ?? 0) + (s.blueShieldMax ?? 0) * 0.12);
  }
  for (const g of list) {
    if (!g.alive) continue;
    if (g.id === 'hong_lian' && g.apertureCount >= 9) {
      s.player.ready.q = Math_max(s.tick, s.player.ready.q - 240);
      for (const m of list) m.cdSkill = Math_max(0, m.cdSkill - 240);
    }
    if (g.id === 'wu_yong' && g.apertureCount >= 9) {
      addZone(s, {
        kind: 'tornado', x: origin.x, y: origin.y, radius: 1.9, until: s.tick + 180,
        ownerId: g.id, color: g.color, power: 0.7, swallowedShots: 0,
      });
    }
  }
}

/** 主角暴击触发剑星同鸣 */
export function onPlayerCritSync(s: ArenaState, target: ArenaEnemy) {
  if (!s.setup.starSquad?.reflections.includes('sword_sync') || !s.guardians?.length || !target.hp) return;
  if (s.tick - (s.lastSwordSyncTick ?? -999) < 36) return;
  const attacker = s.guardians.find((g) => g.alive && (g.role === 'dps' || g.id === 'bo_qing' || g.id === 'wu_yong'));
  if (!attacker) return;
  s.lastSwordSyncTick = s.tick;
  cue(s, '去', attacker, target, 0.4, 28);
  strikeFromGuardian(s, attacker, target, '剑星同鸣', 0.75, 0.35);
}

/** 每帧推进全部护道人 AI、地形/障碍、地面区域、星念拾取球、阵道连线与蓝盾脱战回复 */
export function stepGuardiansAndField(s: ArenaState) {
  for (const h of s.hazards) if (h.backline && h.end===s.tick) {
    const receiver=s.guardians?.find(g=>g.id===h.backline)
    if(receiver)h.previousTarget=point(receiver)
  }
  const p = s.player;
  const squad = s.setup.starSquad;
  const foes = active(s);

  // 记录主角 3 秒前位置（供红莲春秋蝉回溯）
  if (s.tick % 30 === 0) {
    s.playerHistory ??= [];
    s.playerHistory.push(point(p));
    if (s.playerHistory.length > 12) s.playerHistory.shift();
  }

  // 清理过期横幅
  if (s.guardianBanners?.length) {
    s.guardianBanners = s.guardianBanners.filter((b) => b.end > s.tick);
  }

  // 1. 推进敌人击退衰减与减速
  for (const e of foes) {
    if (e.raidKind === 'pillar') continue
    if (e.kx || e.ky) {
      const push = { x: e.kx ?? 0, y: e.ky ?? 0 }
      const next = s.raid ? boundedFor(s, offset(e, push, 1)) : steerAroundPillars(s, e, push, e.radius);
      e.x = next.x;
      e.y = next.y;
      e.kx = (e.kx ?? 0) * 0.78;
      e.ky = (e.ky ?? 0) * 0.78;
      if (Math_abs(e.kx) < 0.005) e.kx = 0;
      if (Math_abs(e.ky) < 0.005) e.ky = 0;
    }
  }

  // 2. 元气骑士双层蓝盾脱战自动回复 + 灵泉加成
  if (s.setup.wideArena && (s.blueShieldMax ?? 0) > 0) {
    const onSpring = (s.obstacles ?? []).some((o) => o.kind === 'spring' && distance(p, o) <= o.radius + 0.3);
    const outOfCombat = s.tick - (s.lastDamageTick ?? -999) >= (s.raid ? 420 : 660); // 锁妖塔脱战 5.5 秒，独立讨伐保留原节奏
    if (outOfCombat && (s.blueShield ?? 0) < (s.blueShieldMax ?? 0)) {
      const rate = (s.blueShieldMax ?? 0) * (onSpring ? 0.375 : 0.25) / 120;
      s.blueShield = Math_min(s.blueShieldMax ?? 0, (s.blueShield ?? 0) + rate);
    }
    // 陆畏因 20 级仙蛊：靠近厚土石壁每秒回 6% 盾
    const lu = s.guardians?.find((g) => g.alive && g.id === 'lu_weiyin' && g.guLevel >= 20);
    if (lu && (s.obstacles ?? []).some((o) => o.kind === 'earth_wall' && distance(p, o) <= 2.4)) {
      s.blueShield = Math_min(s.blueShieldMax ?? 0, (s.blueShield ?? 0) + (s.blueShieldMax ?? 0) * 0.06 / 120);
    }
  }

  // 3. 2 层闪避体力充能
  if (s.setup.wideArena) {
    const maxCharges = 2;
    const fastOrb = (s.starBuffs?.orbHasteUntil ?? 0) > s.tick;
    const cdTicks = fastOrb ? 60 : Math.round(264 / (1 + s.setup.player.cdr));
    if ((s.dashCharges ?? maxCharges) < maxCharges) {
      s.dashRechargeTick = (s.dashRechargeTick ?? 0) + 1;
      if (s.dashRechargeTick >= cdTicks) {
        s.dashRechargeTick = 0;
        s.dashCharges = Math_min(maxCharges, (s.dashCharges ?? 0) + 1);
      }
    }
  }

  // 4. 清理过期障碍，检测敌方子弹撞石柱/土壁
  if (s.obstacles?.length) {
    s.obstacles = s.obstacles.filter((o) => o.hp > 0 && o.until > s.tick);
    if (s.shots.length) {
      s.shots = s.shots.filter((shot) => {
        for (const ob of s.obstacles!) {
          if (ob.kind === 'spring') continue;
          if (distance(shot, ob) <= ob.radius + 0.18) {
            ob.hp--;
            shot.blocked=true
            if (ob.kind === 'earth_wall' && ob.hp <= 0) {
              // 陆畏因 10 级碎壁回血
              p.hp = Math_min(p.maxHp, p.hp + p.maxHp * 0.10);
            } else if (ob.kind === 'pillar' && ob.hp <= 0) {
              cue(s, '爆', ob, ob, 0.85, 24);
            }
            return false;
          }
        }
        return true;
      });
    }
  }

  gatherStarOrbs(s)

  // 6. 推进地面持续区域（神树治疗圈、龙卷风、魂渊黑洞、寒冰、星尘棋局、时停圈）
  if (s.zones?.length) {
    const keep: ArenaZone[] = [];
    for (const z of s.zones) {
      const owner = s.guardians?.find((g) => g.id === z.ownerId);
      if (z.until <= s.tick) {
        // 幽魂黑洞结束轰然引爆！
        if (z.kind === 'black_hole' && owner) {
          const bonus = owner.guLevel >= 20 ? 1 + z.swallowedShots * 0.15 : 1;
          for (const e of foes) {
            if (distance(z, e) <= z.radius * 1.2) {
              const beforeHp = e.hp;
              strikeFromGuardian(s, owner, e, '魂渊爆裂', 2.8 * z.power * bonus, 1.5);
              if (beforeHp > 0 && e.hp <= 0 && owner.guLevel >= 30) {
                for (const other of foes) {
                  if (other !== e && other.hp > 0 && distance(e, other) <= 2.4) {
                    strikeFromGuardian(s, owner, other, '连锁魂爆', 1.4, 0.4);
                  }
                }
              }
            }
          }
          cue(s, '爆', z, z, z.radius, 48);
          s.hitstopTicks = Math_max(s.hitstopTicks ?? 0, 3);
        }
        continue;
      }
      keep.push(z);

      // 每 30 ticks（0.25s）结算一次区域持续效果
      if (s.tick % 30 === 0) {
        if (z.kind === 'heal_tree') {
          if (distance(p, z) <= z.radius) {
            const heal = p.maxHp * 0.032 * z.power;
            const before = p.hp;
            p.hp = Math_min(p.maxHp, p.hp + heal);
            const overflow = Math_max(0, heal - (p.hp - before));
            if (overflow > 0 && owner && owner.guLevel >= 10 && (s.blueShieldMax ?? 0) > 0) {
              s.blueShield = Math_min(s.blueShieldMax!, (s.blueShield ?? 0) + overflow * 0.70);
            }
          }
          for (const m of s.guardians ?? []) {
            if (m.alive && (m.holdUntil??0)<=s.tick && distance(m, z) <= z.radius) {
              m.hp = Math_min(m.maxHp, m.hp + m.maxHp * 0.04 * z.power);
            }
          }
        } else if ((z.kind === 'tornado' || z.kind === 'black_hole' || z.kind === 'star_chess') && owner) {
          let remaining=z.cells?3:Infinity
          for (const e of foes) {
            if (remaining>0 && (z.cells?z.cells.some(q=>distance(q,e)<=z.radius):distance(z,e)<=z.radius)) {
              remaining--
              if (e.role !== '王' && (s.raid || !s.setup.grandStage || z.kind==='black_hole')) {
                const pull = toward(e, z);
                const strength = z.kind === 'black_hole' ? 0.35 : 0.24;
                const pos = boundedFor(s, offset(e, pull, strength));
                e.x = pos.x;
                e.y = pos.y;
              }
              // A zone pulse is derived. Its kill cannot recharge its creator.
              strikeFromGuardian(s, owner, e, z.kind === 'tornado' ? '青风绞杀' : z.kind === 'black_hole' ? '魂渊吞噬' : '星柱落子', 0.45 * z.power, 0.2);
            }
          }
          // 幽魂黑洞吞噬敌方弹幕
          if (z.kind === 'black_hole' && s.shots.length) {
            const before = s.shots.length;
            s.shots = s.shots.filter((shot) => distance(z, shot) > z.radius);
            z.swallowedShots += before - s.shots.length;
          }
        } else if (z.kind === 'frost' || z.kind === 'time_slow' || z.kind === 'quake') {
          for (const e of foes) {
            if (distance(z, e) <= z.radius) e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 48);
          }
        }
      }
    }
    s.zones = keep;
  }

  // 7. 推进全部护道人 AI 与救援
  const list = s.guardians;
  if (!list?.length) return;

  // 开场 3 秒触发型仙窍（陈衣开局种树 / 凤九歌开局音刃 / 红莲开局减速）
  if (s.tick === 180) {
    for (const g of list) {
      if (!g.alive || g.apertureCount < 3) continue;
      if (g.id === 'chen_yi') {
        addZone(s, {
          kind: 'heal_tree', x: p.x, y: p.y, radius: 2.5, until: s.tick + 600,
          ownerId: g.id, color: g.color, power: 1, swallowedShots: 0,
        });
      } else if (g.id === 'hong_lian') {
        s.starBuffs ??= {};
        s.starBuffs.hongTimeUntil = s.tick + 480;
      } else if (g.id === 'feng_jiuge') {
        s.starBuffs ??= {};
        s.starBuffs.fengSongUntil = s.tick + 300;
      }
    }
  }

  const meridian = !!squad?.reflections.includes('meridian');
  const order = !s.raid && p.hp < p.maxHp * .35 ? 'protect' : s.guardianOrder ?? 'focus';
  const pack = !s.raid && order === 'focus' ? densePack(foes) : undefined;
  const zishanCdMult = list.some((g) => g.alive && g.id === 'zi_shan' && g.guLevel >= 20) ? 0.82 : 1;
  const dongfangEnergyBoost = list.some((g) => g.alive && g.id === 'dongfang_changfan') ? 1.20 : 1;
  const dongfangGu30 = list.find((g) => g.alive && g.id === 'dongfang_changfan' && g.guLevel >= 30 && !g.firstBurstUsed);
  const chen9 = list.find((g) => g.alive && g.id === 'chen_yi' && g.apertureCount >= 9);

  // 东方长凡 30 级仙蛊：主角怒气首次达 50% 直接瞬间灌满 100%！
  if (dongfangGu30 && p.charge >= 50 && p.charge < 100) {
    dongfangGu30.firstBurstUsed = true;
    gainCharge(s, 55);
    pushBanner(s, '东方长凡', '太乙聚能满怒', dongfangGu30.color);
  }

  // 紫山真君 30 级仙蛊：妖王亮危险预警自动打断！
  const zishan30 = list.find((g) => g.alive && g.id === 'zi_shan' && g.guLevel >= 30 && g.cdSkill <= 0);
  if (zishan30 && s.hazards.some((h) => h.end - s.tick <= 40 && h.end > s.tick)) {
    const bossThreat = s.hazards.find((h) => h.end - s.tick <= 40);
    if (bossThreat) {
      s.hazards = s.hazards.filter((h) => h !== bossThreat);
      zishan30.cdSkill = 14 * 120;
      pushBanner(s, '紫山真君', '算无遗策·打断', zishan30.color);
      record(s, '打断', '紫山真君识破蓄力并强行打断');
      const src = foes.find((e) => e.id === bossThreat.source);
      if (src) src.erosionUntil = s.tick + 480;
    }
  }

  for (const g of list) {
    // 倒地星灯复活逻辑
    if (!g.alive) {
      const rate = meridian ? 2 : 1;
      const nearPlayer = distance(p, g) <= 1.65;
      if (nearPlayer || chen9) {
        g.reviveProgress += rate * (nearPlayer ? 1.0 : 0.45);
      }
      const autoDone = (s.tick - g.lanternTick) * rate >= LANTERN_REVIVE_TICKS;
      if (g.reviveProgress >= MANUAL_REVIVE_TICKS || autoDone) {
        g.alive = true;
        g.hp = Math.round(g.maxHp * (autoDone ? 0.55 : 0.85));
        g.shield = Math.round(g.maxShield * (autoDone ? 0.4 : 1.0));
        g.invulnUntil = s.tick + 120;
        g.reviveProgress = 0;
        record(s, '复苏', `${g.name} 破灯重归战阵`, {}, g);
      }
      continue;
    }

    if((g.plantedUntil??0)>s.tick || (g.holdUntil??0)>s.tick) continue
    // 护道人自然回怒
    const haste = s.raid?.haste ?? 1
    g.energy = Math_min(100, g.energy + .085 * dongfangEnergyBoost * (s.setup.artifacts?.guardianCharge ?? 1));
    if (g.cdBasic > 0) g.cdBasic -= haste;
    if (g.cdSkill > 0) g.cdSkill -= haste;

    const priority = s.raid?.priority
    const primaryFoe = s.raid
      ? (priority?.hp && !g.blocksProjectiles ? priority : undefined) ?? foes.find(e => e.role === '王') ?? nearest(p, foes)[0]
      : order === 'protect' ? nearest(p, foes)[0] : tacticalTarget(g, foes, pack)
    let targetPos: Point = point(g)
    const slot = list.indexOf(g)
    const sign = slot % 2 ? -1 : 1
    if (s.raid) {
      // 危险红圈规避（高优先级）
      const imminent = s.hazards.find((h) => h.end - s.tick <= 48 && distance(g, h.to) <= h.radius + 0.6);
      if (imminent && g.role !== 'tank') {
        targetPos = boundedFor(s, offset(g, toward(imminent.to, g), 1.8));
      } else if (order === 'protect') {
        const angle = (list.indexOf(g) / list.length) * Math_PI * 2;
        targetPos = boundedFor(s, { x: p.x + Math_cos(angle) * 1.7, y: p.y + Math_sin(angle) * 1.7 });
      } else if (g.role === 'tank' && primaryFoe) {
        // 坦克主动卡在主角与最近威胁之间挡子弹！
        const dir = toward(p, primaryFoe);
        targetPos = boundedFor(s, offset(p, dir, Math_min(g.anchorDistance, distance(p, primaryFoe) * 0.55)));
      } else if ((g.role === 'healer' || g.role === 'support') && primaryFoe) {
        const away = toward(primaryFoe, p);
        const side = clockwise(away);
        const sign = list.indexOf(g) % 2 === 0 ? 1 : -1;
        targetPos = boundedFor(s, offset(offset(p, away, g.anchorDistance * 0.7), side, sign * 1.3));
      } else if (primaryFoe) {
        // 输出/控场保持理想输出射程绕侧翼
        const toFoe = toward(primaryFoe, g);
        const ideal = Math_min(g.attackRange * 0.78, g.anchorDistance + 1.2);
        targetPos = boundedFor(s, offset(primaryFoe, toFoe, ideal));
      } else {
        targetPos = boundedFor(s, offset(p, { x: 1, y: 0 }, g.anchorDistance));
      }
    } else {
      const imminent = s.hazards.find(h => h.end - s.tick <= 72 && distance(g, h.to) <= h.radius + .6)
      if (imminent && g.role !== 'tank') {
        targetPos = boundedFor(s, offset(imminent.to, toward(imminent.to, g), imminent.radius + 1))
      } else if (order === 'protect') {
        const angle = slot / list.length * Math_PI * 2
        targetPos = boundedFor(s, offset(p, { x: Math_cos(angle), y: Math_sin(angle) }, 1.7))
      } else if (primaryFoe) {
        const front = foes.find(e => e.role === '王') ?? pack ?? primaryFoe
        const dir = toward(p, front)
        const side = clockwise(dir)
        if (g.role === 'tank') {
          targetPos = offset(front, dir, primaryFoe.role === '王' ? -1.15 : -.35)
        } else if (g.role === 'healer' || g.role === 'support') {
          const tank = list.find(m => m.alive && m.role === 'tank')
          const mid = offset(p, toward(p, tank ?? front), distance(p, tank ?? front) * .55)
          targetPos = offset(mid, side, sign * (1.6 + .4 * Math_sin(s.tick / 90)))
        } else if (g.role === 'control') {
          targetPos = offset(pack ?? primaryFoe, side, sign * Math_min(3.7, g.attackRange * .76))
        } else {
          targetPos = offset(offset(primaryFoe, dir, primaryFoe.role === '王' ? .75 : 0), side, sign * Math_min(1.6, g.attackRange * .65))
        }
        targetPos = boundedFor(s, targetPos)
      }
    }
    const stepDist = 0.032 * g.speedScale;
    const distToGoal = distance(g, targetPos);
    g.moving = distToGoal > 0.12;
    if (g.moving) {
      const u = toward(g, targetPos);
      const next = s.raid ? boundedFor(s, offset(g, u, Math_min(stepDist, distToGoal))) : steerAroundPillars(s, g, { x: u.x * stepDist, y: u.y * stepDist }, .32);
      g.x = next.x;
      g.y = next.y;
      g.facing = u;
    }

    // 物理拦截敌方飞行弹幕（龙公气墙 / 气海老祖气环 / 陆畏因）
    if ((s.raid || !s.setup.grandStage) && g.blocksProjectiles && s.shots.length) {
      const wallR = g.id === 'long_gong' && g.engraveLevel >= 30 ? 2.1 : 1.45;
      const kept: typeof s.shots = [];
      for (const shot of s.shots) {
        if (distance(g, shot) <= wallR) {
          g.blockedShots++;
          if (s.raid?.starCore && (g.id === 'long_gong' || g.id === 'qihai_laozu')) s.raid.starCore.charge += 3
          if (g.id === 'long_gong') {
            if (g.guLevel >= 10) g.shield = Math_min(g.maxShield, g.shield + g.maxShield * 0.04);
            if (g.engraveLevel >= 60 && g.blockedShots % 8 === 0 && primaryFoe) {
              strikeFromGuardian(s, g, primaryFoe, '龙息反震', 1.6, 1.2, 0.2);
            }
          } else if (g.id === 'qihai_laozu' && primaryFoe) {
            const shotsBack = g.engraveLevel >= 30 ? 2 : 1;
            for (let k = 0; k < shotsBack; k++) strikeFromGuardian(s, g, primaryFoe, '反弹气刃', 0.85, 0.3);
            if (g.apertureCount >= 9) g.energy = Math_min(100, g.energy + 6);
          }
          continue;
        }
        kept.push(shot);
      }
      s.shots = kept;
    }

    // 气海老祖 30 级每 10 秒自动清弹
    if (g.id === 'qihai_laozu' && g.guLevel >= 30 && s.tick % 1200 === 600 && s.shots.length) {
      s.shots = s.shots.filter((shot) => distance(g, shot) > 4.2);
      cue(s, '金钟', g, g, 4.2, 36);
    }

    // 敌人对前排护道人造成轻度接触伤害（让坦克真正承伤、奶妈真正有用）
    if (s.tick % 48 === 0) {
      for (const e of foes) {
        if(s.exam?.questionId==='Q4') continue
        if (distance(g, e) <= e.radius + 0.55) {
          damageGuardian(s, g, s.setup.enemy.attack * (g.role === 'tank' ? 0.16 : 0.24)
            * (s.setup.barrier?.suppression.damageTakenMult ?? 1),e);
          break;
        }
      }
    }

    // 小技能触发
    if (g.cdSkill <= 0 && foes.length) {
      g.cdSkill = Math.round(g.skillCooldown * zishanCdMult);
      g.lastCastTick = s.tick;
      if (g.id === 'chen_yi') {
        p.hp = Math_min(p.maxHp, p.hp + p.maxHp * 0.10);
        cue(s, '回元', g, p, 0.9, 32);
      } else if (g.id === 'dongfang_changfan') {
        const pos = boundedFor(s, offset(p, toward(p, g), 1.4));
        addPickup(s, { kind: 'star_orb', x: pos.x, y: pos.y, until: s.tick + 900, power: g.engraveLevel >= 60 ? 1.5 : 1, color: g.color });
      } else if (g.id === 'lu_weiyin') {
        spawnEarthWall(s, g, primaryFoe);
      } else if (primaryFoe) {
        cue(s, g.role === 'tank' ? '劈' : '去', g, primaryFoe, 0.65, 32);
        strikeFromGuardian(s, g, primaryFoe, g.name + '绝技', 1.35, g.role === 'tank' ? 0.9 : 0.55, g.id === 'hei_loulan' ? 0.22 : 0.08);
      }
      g.energy = Math_min(100, g.energy + 16);
    }

    // 普攻
    if (g.cdBasic <= 0 && primaryFoe && distance(g, primaryFoe) <= g.attackRange * (s.raid?.range ?? 1)) {
      const haste = (s.starBuffs?.fengSongUntil ?? 0) > s.tick ? 0.82 : 1;
      g.cdBasic = Math_max(20, Math.round(g.basicInterval * haste));
      g.lastAttackTick = s.tick;
      cue(s, g.role === 'tank' ? '劈' : '去', g, primaryFoe, 0.35, 22);
      strikeFromGuardian(s, g, primaryFoe, g.name, 0.68, 0.18, g.role === 'tank' ? 0.06 : 0);
      g.energy = Math_min(100, g.energy + 8);
    }

    // 满怒开大（战术指令为 interrupt 时，控场型优先留给妖王蓄力）
    const waitInterrupt = squad?.tactic === 'interrupt' && g.role === 'control' &&
      foes.some((e) => e.role === '王') && !s.hazards.length && g.energy < 100;
    if (g.energy >= 100 && foes.length && !waitInterrupt) {
      castGuardianUltimate(s, g, foes);
    }
  }

  // 8. 诸道映星 · 周天星阵（护道人之间拉出实体雷火杀线！）
  s.tethers = [];
  if (squad?.reflections.includes('formation')) {
    const alive = list.filter((g) => g.alive);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i], b = alive[j];
        const d = distance(a, b);
        if (d >= 1.8 && d <= 9.5) {
          const tether: ArenaTether = { fromX: a.x, fromY: a.y, toX: b.x, toY: b.y, color: '#5ad6b0' };
          s.tethers.push(tether);
          if (s.tick % 36 === 0) {
            for (const e of foes) {
              // 点到线段近似距离判定
              const vx = b.x - a.x, vy = b.y - a.y;
              const len2 = vx * vx + vy * vy || 1;
              const t = Math_max(0, Math_min(1, ((e.x - a.x) * vx + (e.y - a.y) * vy) / len2));
              const px = a.x + vx * t, py = a.y + vy * t;
              if (Math_sqrt((e.x - px) ** 2 + (e.y - py) ** 2) <= e.radius + 0.45) {
                strikeFromGuardian(s, a, e, '周天星阵', 0.42 * (squad.formationPower ?? 1), 0.12);
                e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 42);
              }
            }
          }
        }
      }
    }
  }

  // 9. 诸道映星 · 丹火炼星（主角丹毒转化为前排毒爆煞甲）
  if (squad?.reflections.includes('alchemy') && squad.toxicity > 0 && s.tick % 72 === 0) {
    const scale = Math_min(2.2, 0.5 + squad.toxicity / 120);
    for (const g of list) {
      if (!g.alive) continue;
      const nearby = foes.filter((e) => distance(g, e) <= 2.4);
      if (nearby.length) {
        cue(s, '爆', g, g, 2.2, 32);
        for (const e of nearby) strikeFromGuardian(s, g, e, '丹毒煞甲', 0.55 * scale, 0.15);
      }
    }
  }
}

export function guardianDamageMitigation(s: ArenaState): number {
  const list = s.guardians ?? [];
  let mult = 1;
  // 龙公 9 窍：主角躲在其身后 2.6 单位内减伤 40%
  const lg = list.find((g) => g.alive && g.id === 'long_gong' && g.apertureCount >= 9);
  if (lg && distance(s.player, lg) <= 2.6) mult *= 0.60;
  // 星宿 3 窍：开局 8 秒全队免伤 30%
  const xs = list.find((g) => g.alive && g.id === 'xing_su' && g.apertureCount >= 3);
  if (xs && s.tick <= 960) mult *= 0.70;
  return mult;
}

export function gatherStarOrbs(s: ArenaState) {
  const p = s.player
  // 5. 推进地面拾取球（东方长凡星念光球）
  if (s.pickups?.length) {
    s.pickups = s.pickups.filter((orb) => {
      if (orb.kind === 'gold_drop' && s.daoState?.dao === 'market_tycoon') return true;
      if (orb.until <= s.tick) return false;
      const distP = distance(p, orb);
      // 自动磁吸
      if (distP < 2.2) {
        const u = toward(orb, p);
        orb.x += u.x * 0.11;
        orb.y += u.y * 0.11;
      }
      if (distP <= 0.65) {
        gainCharge(s, 22 * orb.power);
        const df = s.guardians?.find((g) => g.id === 'dongfang_changfan');
        if (df && df.guLevel >= 10 && (s.blueShieldMax ?? 0) > 0) {
          s.blueShield = Math_min(s.blueShieldMax!, (s.blueShield ?? 0) + s.blueShieldMax! * 0.20 * orb.power);
        }
        if (df && df.apertureCount >= 9) {
          s.starBuffs ??= {};
          s.starBuffs.orbHasteUntil = s.tick + 720;
        }
        for (const m of s.guardians ?? []) if (m.alive) m.energy = Math_min(100, m.energy + 18 * orb.power);
        record(s, '星念', '拾取星念光球 · 怒气大涨');
        return false;
      }
      return true;
    });
  }

}
