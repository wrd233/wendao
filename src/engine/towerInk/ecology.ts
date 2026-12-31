import { moveExamBody } from './examDirector'
import * as builtins from '../../data/natalCraft/builtinRules'
const {
  Math_PI, Math_abs, Math_atan2, Math_cos, Math_floor, Math_max, Math_min, Math_round, Math_sin, Math_sqrt,
} = builtins
import {
  grandEcologyFor, ENEMY_ARCHETYPES, TOWER_BOSS_MAP, bossSpecForFloor, fallbackArchetypeForRole, towerThemeForFloor,
  type EnemyArchetypeId, type TowerThemeConfig,
} from '../../data/towerEcology';
import { heartDemonTierFor, grandStageHpBudget } from '../../data/grandTowerContract';
import { stepIntruder } from './demonIntrusion';
import type { InkSetup } from '../towerFusion';
import { active, arenaHalfX, arenaHalfY, boundedFor, clamp, clockwise, distance, offset, point, toward } from './geometry';
import { steerAroundPillars } from './guardians';
import { cue, gainCharge, record, takeHit, impact } from './exchange';
import type { ArenaEnemy, ArenaState, EnemyLink, Point, SpriteEcho } from './types';

export const PORTAL_TELEGRAPH_TICKS = 84; // 0.7 秒地面墨涡预警后落怪，绝不糊脸

function addEcho(s: ArenaState, echo: Omit<SpriteEcho, 'start'>) {
  s.spriteEchoes ??= [];
  s.spriteEchoes.push({ ...echo, start: s.tick });
  if (s.spriteEchoes.length > 20) s.spriteEchoes.shift();
}

function addEnemyLink(s: ArenaState, link: EnemyLink) {
  s.enemyLinks ??= [];
  s.enemyLinks.push(link);
}

/** 为传统模式敌人补全生态原型、体型倍率与妖王 ID（保证全塔透明精灵与视觉区分度 100% 生效） */
export function tagLegacyEnemies(setup: InkSetup, enemies: ArenaEnemy[]): ArenaEnemy[] {
  const floor = setup.floor;
  const bossSpec = bossSpecForFloor(floor);
  return enemies.map((e, idx) => {
    if (e.role === '王') {
      return {
        ...e,
        bossId: bossSpec.id,
        visualScale: bossSpec.visualScale,
        facing: -1,
        abilityCd: 240,
      };
    }
    const arch = e.archetype ?? fallbackArchetypeForRole(e.role, floor, idx);
    const cfg = ENEMY_ARCHETYPES[arch];
    return {
      ...e,
      archetype: arch,
      visualScale: cfg.visualScale,
      facing: e.x > 0 ? -1 : 1,
    };
  });
}

function entryCoordinate(
  pattern: TowerThemeConfig['entryPattern'],
  waveIdx: number,
  slotIdx: number,
  totalInWave: number,
  arch: EnemyArchetypeId,
  floor: number,
): Point {
  const cfg = ENEMY_ARCHETYPES[arch];
  const isRanged = cfg.role === '射' || arch === 'brood_mother';
  const spread = totalInWave > 1 ? slotIdx / (totalInWave - 1) - 0.5 : 0;
  const flip = (floor + waveIdx) % 2 === 0 ? 1 : -1;

  if (pattern === 'flanks') {
    const side = slotIdx % 2 === 0 ? flip : -flip;
    const x = side * (isRanged ? 11.4 : 9.0 + (slotIdx % 3) * 0.9);
    const y = spread * 10.6 + (slotIdx % 2 ? 0.6 : -0.6);
    return { x, y };
  }
  if (pattern === 'corners') {
    const corners: readonly [number, number][] = [
      [10.8, -5.6], [-10.8, 5.6], [10.8, 5.6], [-10.8, -5.6],
    ];
    const [cx, cy] = corners[(slotIdx + waveIdx) % 4];
    const jitter = ((slotIdx * 7 + floor * 3) % 5 - 2) * 0.55;
    return { x: cx + (isRanged ? Math.sign(cx) * 1.1 : -Math.sign(cx) * 0.8), y: cy + jitter };
  }
  if (pattern === 'pincer') {
    const top = slotIdx % 2 === 0 ? flip : -flip;
    if (isRanged) {
      return { x: spread * 14.5, y: top * 7.2 };
    }
    return { x: top * (9.4 + (slotIdx % 3) * 0.8), y: spread * 9.2 };
  }
  // ring: 360 度外圈分布
  const angle = ((slotIdx + 0.5) / Math_max(1, totalInWave)) * Math_PI * 2 + waveIdx * 0.65 + floor * 0.31;
  const rx = isRanged ? 11.8 : 9.4;
  const ry = isRanged ? 7.4 : 6.1;
  return { x: Math_cos(angle) * rx, y: Math_sin(angle) * ry };
}

function grandWaves(setup: InkSetup, ref: NonNullable<InkSetup['grandStage']>, grand: ReturnType<typeof grandEcologyFor>) {
  let seed = setup.eventSeed ?? ref.stage
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  const { count, arch } = grand
  const { role, stage } = ref
  const waves = role === 'blitz' && count >= 30 ? 3 : 2
  const elites = role === 'elite' ? count - 12 : 0
  const enemies: ArenaEnemy[] = []
  const variants = ['妖狼奔袭', '母巢虫海', '赤炎连爆潮', '影刺袭阵']
  const variant = (seed >>> 0) % (stage >= 22 ? 4 : stage >= 12 ? 3 : 2)
  const title = role === 'anomaly' ? variants[variant] : role === 'formation' ? '玄甲推阵' :
    role === 'elite' ? '精英·' + grand.title : '蛊狼奔潮'
  const angle = random() * Math.PI * 2
  // 同一波的盾卫先行，后列跟进。其余关型轮换扇区，种子只决定本关的编队与落点。
  function typeAt(i: number, slot: number, elite: boolean): EnemyArchetypeId {
    if (elite) return arch
    if (role === 'formation') {
      if (slot < 3) return 'shield_guard'
      if (slot === 3 && stage >= 22) return 'shaman_lantern'
      if (slot === 4 && stage >= 12) return 'bomber_spider'
      if (slot === 5 && stage >= 22 && ref.domain === 1) return 'blink_assassin'
      if (slot === 6 && ref.domain > 1) return grand.theme.formation
      if (stage >= 6) return 'archer_spirit'
    }
    if (role === 'anomaly') {
      if (variant === 1) return slot === 0 ? 'brood_mother' : 'swarm_mite'
      if (variant === 2 && slot % 2 === 0) return 'bomber_spider'
      if (variant === 3 && slot % 3 === 0) return 'blink_assassin'
      if (variant === 0 && slot % 3) return 'wolf_stalker'
    }
    if (stage >= 6 && slot === 2) return 'archer_spirit'
    if (stage >= 12 && (slot === 4 || (slot > 7 && random() < .08))) return 'bomber_spider'
    if (stage >= 22 && role === 'elite' && slot === 3) return 'shaman_lantern'
    return slot < 2 ? (i % 2 ? 'wolf_stalker' : 'swarm_mite') : random() < .6 ? 'swarm_mite' : 'wolf_stalker'
  }
  let weight = 0
  for (let i = 0; i < count; i++) {
    const w = Math.floor(i * waves / count)
    const start = Math.ceil(w * count / waves)
    const size = Math.ceil((w + 1) * count / waves) - start
    const slot = i - start
    const elite = slot === 0 && w < elites
    const archetype = typeAt(i, slot, elite)
    const cfg = ENEMY_ARCHETYPES[archetype]
    const yaw = angle + (slot + random() * .72) * Math.PI * 2 / size + w * 1.3
    const radius = 7.2 + random() * 1.8
    const side = w ? -1 : 1
    const pos = role === 'formation'
      ? { x: side * ((slot < 3 ? 6.9 : 9.2) + random() * .5), y: (slot < 3 ? slot - 1 : slot - 4.5) * 1.85 }
      : { x: radius * 1.16 * Math.cos(yaw), y: radius * Math.sin(yaw) }
    const spawnTick = w * (setup.artifacts?.old && setup.artifacts.swordRadius ? PORTAL_TELEGRAPH_TICKS : 350)
    const poise = elite ? Math.max(10, cfg.poise) : role === 'blitz' ? 1 : cfg.poise
    const share = elite ? 8 : cfg.hpWeight
    weight += share
    enemies.push({ ...pos, id: i + 1, name: elite ? title : cfg.name, archetype,
      role: cfg.role, radius: cfg.radius * (elite ? 1.25 : 1), visualScale: cfg.visualScale * (elite ? 1.4 : 1),
      hp: share, maxHp: share, poise, maxPoise: poise, openUntil: 0, spawnTick, wave: w + 1,
      markUntil: 0, venomUntil: 0, sequence: 0, nextCast: spawnTick + 120,
      abilityCd: spawnTick + (elite ? 70 : 120 + slot * 12), facing: pos.x > 0 ? -1 : 1 })
  }
  let assigned = 0
  for (const e of enemies) {
    e.hp = e.maxHp = e.id === count ? setup.enemy.hp - assigned : setup.enemy.hp * (e.hp / weight)
    assigned += e.hp
  }
  return { enemies, waves, themeTitle: title, themeSubtitle: ENEMY_ARCHETYPES[arch].hint }
}

/** 锁妖塔 2.0 空间波次导演：20~35 秒一关，3~4 波递进 + 精英机制穿插，外圈传送门分流刷新 */
export function deployEcologyEncounter(setup: InkSetup): {
  enemies: ArenaEnemy[];
  waves: number;
  themeTitle: string;
  themeSubtitle: string;
} {
  const floor = setup.floor;
  const ref = setup.grandStage;
  const grand = ref && grandEcologyFor(ref);
  if (grand && ref && grand.count) return grandWaves(setup, ref, grand)
  if (setup.enemy.boss || grand) {
    const spec = grand?.spec ?? bossSpecForFloor(floor);
    const poise = ref?.isHardWall ? 32 : floor === 5 ? 10 : floor % 50 === 0 ? 22 : 14;
    const boss: ArenaEnemy = {
      x: 7.4,
      y: 0,
      id: 1,
      role: '王',
      name: setup.enemy.name,
      bossId: spec.id,
      visualScale: spec.visualScale,
      radius: 0.62,
      hp: setup.enemy.hp,
      maxHp: setup.enemy.hp,
      poise,
      maxPoise: poise,
      openUntil: 0,
      spawnTick: ref ? 0 : 48,
      wave: 1,
      venomUntil: 0,
      markUntil: 0,
      nextCast: 168,
      sequence: 0,
      facing: -1,
      abilityCd: 240,
    };
    return {
      enemies: [boss],
      waves: 1,
      themeTitle: grand?.title ?? `${spec.name} · 镇关妖王`,
      themeSubtitle: ref?.isHardWall ? '重甲定力盾 · 破定后全力输出' : ref?.isMiniBoss ? miniTell(ref.slot) : spec.signatureLabel,
    };
  }

  const theme = towerThemeForFloor(floor);
  const rawWaves: EnemyArchetypeId[][] = theme.waves.map((w) => [...w]);
  // 11 层起或每段第 4 层（王关前哨）升级为 4 波高压递进
  if (floor >= 11 || floor % 5 === 4) {
    rawWaves.push(
      floor % 2 === 0
        ? ['juggernaut_ram', 'shaman_lantern', 'blink_assassin', 'archer_spirit', 'bomber_spider', 'swarm_mite']
        : ['brood_mother', 'laser_obelisk', 'shield_guard', 'archer_spirit', 'bomber_spider', 'wolf_stalker'],
    );
  } else if (floor <= 2) {
    // 1~2 层保留温和热身（去掉极难激光/母巢，重点突出虫群/妖狼/爆蛛/重盾/弩妖/巫祝的区分度）
    for (let wi = 0; wi < rawWaves.length; wi++) {
      rawWaves[wi] = rawWaves[wi].map((a) =>
        a === 'laser_obelisk' ? 'archer_spirit' : a === 'brood_mother' ? 'shield_guard' : a,
      );
    }
  }

  // 每波间隔约 7.5~8.5 秒（若玩家提前清光，waveCleared 自动拉进到 0.7 秒后传送入场）
  const waveStarts = [PORTAL_TELEGRAPH_TICKS, 960, 1920, 2880];
  const list: ArenaEnemy[] = [];
  let nextId = 1;

  for (let wi = 0; wi < rawWaves.length; wi++) {
    const wave = rawWaves[wi];
    const baseTick = waveStarts[wi] ?? (PORTAL_TELEGRAPH_TICKS + wi * 920);
    for (let si = 0; si < wave.length; si++) {
      const arch = wave[si];
      const cfg = ENEMY_ARCHETYPES[arch];
      const pos = entryCoordinate(theme.entryPattern, wi, si, wave.length, arch, floor);
      const spawnTick = baseTick + (si % 3) * 14;
      list.push({
        x: clamp(pos.x, 14.4),
        y: clamp(pos.y, 8.6),
        id: nextId++,
        role: cfg.role,
        archetype: arch,
        name: cfg.name,
        radius: cfg.radius,
        visualScale: cfg.visualScale,
        hp: 0,
        maxHp: 0,
        poise: cfg.poise,
        maxPoise: cfg.poise,
        openUntil: 0,
        spawnTick,
        wave: wi + 1,
        venomUntil: 0,
        markUntil: 0,
        nextCast: spawnTick + (cfg.role === '射' ? 110 : 145) + (si % 4) * 22,
        sequence: 0,
        facing: pos.x > 0 ? -1 : 1,
        abilityCd: spawnTick + 130 + (si % 4) * 35,
      });
    }
  }

  // 严格按原型血量权重分摊整关总血量（保证 ∑hp === setup.enemy.hp 守恒）
  let totalWeight = 0;
  for (const e of list) {
    totalWeight += ENEMY_ARCHETYPES[e.archetype!].hpWeight;
  }
  const unit = Math_floor((setup.enemy.hp * 10000) / Math_max(1, totalWeight));
  let allocated = 0;
  for (let i = 0; i < list.length - 1; i++) {
    const amt = Math_round(ENEMY_ARCHETYPES[list[i].archetype!].hpWeight * unit);
    list[i].hp = list[i].maxHp = Math_max(1, amt / 10000);
    allocated += list[i].hp;
  }
  const last = list[list.length - 1];
  last.hp = last.maxHp = Math_max(1, Math_round((setup.enemy.hp - allocated) * 10000) / 10000);

  return {
    enemies: list,
    waves: rawWaves.length,
    themeTitle: theme.title,
    themeSubtitle: theme.subtitle,
  };
}

/** 爆炸蜘蛛引爆：同时炸玩家与周围妖兽（高操作回报的友军误伤！） */
function detonateBomber(s: ArenaState, bomber: ArenaEnemy) {
  const radius = 2.65;
  cue(s, '爆', bomber, bomber, radius, 44);
  record(s, '爆蛊', `${bomber.name} 剧烈自爆！`, { source: bomber.id }, bomber);
  s.hitstopTicks = Math_max(s.hitstopTicks ?? 0, 2);

  // 自爆读条结束才伤玩家；抢先斩杀仍可引爆周围怪群。
  if (bomber.hp > 0 && distance(s.player, bomber) <= radius) {
    takeHit(s, bomber, '赤炎爆蛊', s.setup.enemy.attack * .55)
  }
  bomber.hp = 0

  // 友军误伤：炸伤并破定附近其他妖兽！
  for (const other of active(s)) {
    if (other === bomber || other.hp <= 0) continue;
    if (distance(bomber, other) <= radius + 0.45) {
      const blastDmg = Math_max(s.config.attack * 1.4, other.maxHp * (other.archetype === 'bomber_spider' ? 1.1 : other.role === '王' ? .025 : .65));
      impact(s, other, '爆蛊反噬', 0, 3, { absolute: blastDmg, derived: true });
    }
  }
}

// 只随本关妖王保存，不进入存档。鳞卫击杀由死亡事件结算一次。
type King = ArenaEnemy & { scalesUntil?: number; summonAt?: number }

function summonScaleGuard(s: ArenaState, boss: King) {
  if ((boss.summonAt ?? 0) > s.tick) return
  const count = 4 + (s.floor.domain + boss.sequence) % 3
  boss.summonAt = s.tick + 960
  boss.scalesUntil = s.tick + 600
  // 重甲冲锋型妖王的鳞卫更耐打。
  const hp = boss.maxHp * (boss.bossId && TOWER_BOSS_MAP[boss.bossId].signature === 'iron_charge' ? .018 : .012)
  for (let i = 0; i < count; i++) {
    const yaw = i * Math.PI * 2 / count
    const pos = boundedFor(s, offset(boss, { x: Math_cos(yaw), y: Math_sin(yaw) }, 1.9))
    const guard: ArenaEnemy & { scaleGuard: true } = {
      ...pos, scaleGuard: true, id: s.enemies.length + 1, role: '追', archetype: 'swarm_mite', name: '毒瘴鳞卫',
      radius: .25, visualScale: .8, hp, maxHp: hp, poise: 1, maxPoise: 1, openUntil: 0, spawnTick: s.tick + 24,
      wave: 1, venomUntil: 0, markUntil: 0, nextCast: s.tick + 140, sequence: 0, summoned: true }
    s.enemies.push(guard)
  }
  cue(s, '护', boss, boss, 2.5, 60)
  record(s, '鳞甲', '斩杀鳞卫，反震鳞甲并回怒', { source: boss.id }, boss)
}

/** 敌人死亡瞬间的生态触发（赤炎爆蛊蛛临死引爆、莲灯巫祝倒地回怒） */
export function onEcologyEnemyDefeated(s: ArenaState, foe: ArenaEnemy, native = true) {
  if (!s.setup.ecologyV2) return;
  if (s.setup.grandStage?.isDomainBoss && 'scaleGuard' in foe) {
    const boss: King = s.enemies[0]
    if (boss.hp) {
      if (native) gainCharge(s, 9)
      if (boss.scalesUntil && boss.scalesUntil > s.tick) boss.scalesUntil = Math_max(s.tick + 1, boss.scalesUntil - 150)
      impact(s, boss, '鳞甲反噬', 0, 2, { absolute: boss.maxHp * .005, derived: true, trueDamage: true })
    }
  }
  if (foe.role === '王' && s.setup.grandStage?.isDomainBoss && !foe.intrusion) {
    for (const guard of s.enemies) if ('scaleGuard' in guard && guard.hp > 0) {
      guard.hp = 0
      guard.escaped = true
    }
  }
  if (foe.archetype === 'bomber_spider') {
    detonateBomber(s, foe);
  } else if (native && foe.archetype === 'shaman_lantern') {
    gainCharge(s, 14);
    record(s, '断奶', '斩杀莲灯巫祝 · 断绝敌方续命 (+14怒)', {}, foe);
  } else if (native && foe.archetype === 'brood_mother') {
    gainCharge(s, 16);
    record(s, '破巢', '拆毁噬灵母巢 · 虫潮溃散 (+16怒)', {}, foe);
  }
}

// Spread the same attack budget over a longer duel, including the extra casts
// after enrage. Threat (×1.45) is already frozen into the enemy snapshot.
const calmTicks = 245, furiousTicks = 185
const kingCastShare = grandStageHpBudget(5) / grandStageHpBudget(50) * 2 / (1 + calmTicks / furiousTicks)
function castDamage(s: ArenaState, e: ArenaEnemy) {
  return s.setup.enemy.attack * (s.setup.grandStage?.isDomainBoss && e.role === '王' && !e.intrusion
    ? kingCastShare : 1)
}

/** 重锤巨兽/妖王狂暴冲锋撞柱眩晕机制 */
function stepJuggernautCharge(s: ArenaState, e: ArenaEnemy): boolean {
  if (!e.chargeUntil || e.chargeUntil <= s.tick || !e.chargeDir) return false;
  const chargeSpeed = e.role === '王' ? 0.16 : 0.145;
  const next = boundedFor(s, offset(e, e.chargeDir, chargeSpeed));
  e.x = next.x;
  e.y = next.y;
  e.facing = e.chargeDir.x >= 0 ? 1 : -1;

  if (s.tick % 6 === 0) {
    addEcho(s, {
      x: e.x, y: e.y, facing: e.facing, until: s.tick + 24,
      kind: 'enemy', id: e.bossId ?? e.archetype ?? 'juggernaut_ram',
      color: '#f5b041', scale: e.visualScale ?? 1.5,
    });
  }

  // 检测是否撞上水墨石柱或陆畏因厚土石壁！
  for (const ob of s.obstacles ?? []) {
    if (ob.kind === 'spring' || ob.hp <= 0) continue;
    if (distance(e, ob) <= e.radius + ob.radius + 0.12) {
      ob.hp = 0;
      e.chargeUntil = 0;
      e.stunUntil = s.tick + 300; // 2.5 秒重度眩晕！
      e.openUntil = Math_max(e.openUntil, s.tick + 300);
      e.poise = 0;
      cue(s, '破', e, e, 1.8, 48);
      s.hitstopTicks = Math_max(s.hitstopTicks ?? 0, 4);
      gainCharge(s, 22);
      s.guardianBanners ??= [];
      s.guardianBanners.push({
        name: e.name,
        move: '撞柱眩晕 · 易伤破防！',
        color: '#f5b041',
        start: s.tick,
        end: s.tick + 150,
      });
      record(s, '撞柱', `${e.name} 猛撞掩体晕眩 2.5 秒！`, { target: e.id }, e);
      return true;
    }
  }

  // 冲锋擦撞主角产生瞬时伤害判定
  if (distance(e, s.player) <= e.radius + s.player.radius + 0.2 && s.tick % 18 === 0) {
    s.hazards.push({
      source: e.id,
      shape: 'circle',
      start: s.tick - 1,
      end: s.tick + 1,
      from: point(e),
      to: point(e),
      radius: e.radius + 0.35,
      white: false,
      damage: castDamage(s, e) * (e.role === '王' ? 0.65 : 0.35),
      sequence: ++e.sequence,
      name: '重锤冲撞',
    });
  }
  return true;
}

/** 妖王专属招牌招式与阶段推进 */
function stepBossSignature(s: ArenaState, boss: ArenaEnemy, speed: number) {
  if (!boss.bossId || (boss.stunUntil ?? 0) > s.tick) return;
  const spec = TOWER_BOSS_MAP[boss.bossId];
  if (!spec) return;
  const mini = s.setup.grandStage?.isMiniBoss
  const enraged = !mini && boss.hp <= boss.maxHp * 0.5;

  if (s.tick < (boss.abilityCd ?? 240)) return;
  boss.abilityCd = s.tick + Math_round((mini ? 560 : enraged ? 300 : 420) / Math_max(0.6, speed));
  boss.lastCastTick = s.tick;

  const p = s.player;
  const baseYaw = Math_atan2(p.y - boss.y, p.x - boss.x);
  const boltSpeed = (enraged ? 0.072 : 0.058) * speed;
  const boltDmg = castDamage(s, boss) * (mini ? .13 : enraged ? .32 : .25);

  switch (spec.signature) {
    case 'venom_ambush': {
      const count = enraged ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const a = baseYaw + (i - (count - 1) / 2) * 0.24;
        s.shots.push({
          x: boss.x, y: boss.y, vx: Math_cos(a) * boltSpeed, vy: Math_sin(a) * boltSpeed,
          until: s.tick + 260, source: boss.id, damage: boltDmg,
        });
      }
      cue(s, '蛊', boss, p, 1.0, 28);
      break;
    }
    case 'leap_quake': {
      const dir = toward(boss, p);
      addEcho(s, { x: boss.x, y: boss.y, facing: boss.facing ?? -1, until: s.tick + 30, kind: 'enemy', id: boss.bossId, color: spec.accentColor, scale: boss.visualScale ?? 1.7 });
      const land = boundedFor(s, offset(boss, dir, Math_min(5.2, distance(boss, p) * 0.72)));
      boss.x = land.x;
      boss.y = land.y;
      s.hazards.push({
        source: boss.id, shape: 'circle', start: s.tick, end: s.tick + 54,
        from: point(boss), to: point(boss), radius: enraged ? 2.6 : 2.1,
        white: false, damage: castDamage(s, boss) * (mini ? .38 : .72), sequence: ++boss.sequence, name: '虎跃震地',
      });
      break;
    }
    case 'iron_charge': {
      const dir = toward(boss, p);
      boss.chargeDir = dir;
      boss.chargeUntil = s.tick + (mini ? 34 : 56);
      record(s, '狂冲', `${boss.name} 低头冲锋！可引向石柱撞晕`, { source: boss.id }, boss);
      break;
    }
    case 'fire_nova': {
      const spokes = enraged ? 12 : 8;
      const twist = (boss.sequence % 3) * 0.26;
      for (let i = 0; i < spokes; i++) {
        const a = twist + (i / spokes) * Math_PI * 2;
        s.shots.push({
          x: boss.x, y: boss.y, vx: Math_cos(a) * boltSpeed * 0.88, vy: Math_sin(a) * boltSpeed * 0.88,
          until: s.tick + 280, source: boss.id, damage: boltDmg,
        });
      }
      cue(s, '爆', boss, boss, 1.8, 36);
      break;
    }
    case 'feather_fan': {
      const count = enraged ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const a = baseYaw + (i - (count - 1) / 2) * 0.19;
        s.shots.push({
          x: boss.x, y: boss.y, vx: Math_cos(a) * boltSpeed * 1.05, vy: Math_sin(a) * boltSpeed * 1.05,
          until: s.tick + 260, source: boss.id, damage: boltDmg,
        });
      }
      break;
    }
    case 'mirage_barrage': {
      addEcho(s, { x: boss.x, y: boss.y, facing: boss.facing ?? -1, until: s.tick + 40, kind: 'enemy', id: boss.bossId, color: spec.accentColor, scale: boss.visualScale ?? 1.7 });
      const flipPos = boundedFor(s, { x: -boss.x * 0.78, y: clamp(p.y + (boss.sequence % 2 ? 3.2 : -3.2), 7.5) });
      boss.x = flipPos.x;
      boss.y = flipPos.y;
      const newYaw = Math_atan2(p.y - boss.y, p.x - boss.x);
      for (let i = -2; i <= 2; i++) {
        const a = newYaw + i * 0.22;
        s.shots.push({
          x: boss.x, y: boss.y, vx: Math_cos(a) * boltSpeed, vy: Math_sin(a) * boltSpeed,
          until: s.tick + 260, source: boss.id, damage: boltDmg,
        });
      }
      break;
    }
    case 'lantern_summon': {
      const minions = s.enemies.filter((x) => x.summoned && x.hp > 0).length;
      if (minions < 4) {
        const nextId = s.enemies.length + 1;
        for (let k = 0; k < 2; k++) {
          const ang = baseYaw + (k === 0 ? 1.1 : -1.1);
          const pos = boundedFor(s, offset(boss, { x: Math_cos(ang), y: Math_sin(ang) }, 2.2));
          const hp = Math_max(1, boss.maxHp * 0.045);
          s.enemies.push({
            ...pos, id: nextId + k, role: '追', archetype: 'swarm_mite', name: '幽灯残魂',
            radius: 0.22, visualScale: 0.68, hp, maxHp: hp, poise: 1, maxPoise: 1,
            openUntil: 0, spawnTick: s.tick + 24, wave: 1, venomUntil: 0, markUntil: 0,
            nextCast: s.tick + 160, sequence: 0, facing: -1, summoned: true,
          });
        }
      }
      for (let i = -1; i <= 1; i++) {
        const a = baseYaw + i * 0.35;
        s.shots.push({
          x: boss.x, y: boss.y, vx: Math_cos(a) * boltSpeed, vy: Math_sin(a) * boltSpeed,
          until: s.tick + 240, source: boss.id, damage: boltDmg,
        });
      }
      break;
    }
    case 'golden_bell': {
      if (boss.openUntil <= s.tick) {
        boss.poise = Math_min(boss.maxPoise, boss.poise + 2);
      }
      for (let i = 0; i < (enraged ? 10 : 6); i++) {
        const a = baseYaw + (i / (enraged ? 10 : 6)) * Math_PI * 2;
        s.shots.push({
          x: boss.x, y: boss.y, vx: Math_cos(a) * boltSpeed * 0.82, vy: Math_sin(a) * boltSpeed * 0.82,
          until: s.tick + 260, source: boss.id, damage: boltDmg,
        });
      }
      break;
    }
  }
}

/** 每帧推进全部生态 2.0 敌人移动、专属技能、连线与残影 */
function miniTell(slot: number) {
  return ['裂地重击', '截云扇斩', '追魂落雷'][(slot / 5) % 3]
}

export function stepEcologyEnemies(s: ArenaState) {
  s.enemyLinks = [];
  if (s.spriteEchoes?.length) {
    s.spriteEchoes = s.spriteEchoes.filter((ec) => ec.until > s.tick);
  }
  const speed = s.setup.enemy.speed * heartDemonTierFor(s.setup.heartDemonGauge ?? 0).enemySpeedMult;
  const p = s.player;
  const live = active(s);
  const hx = arenaHalfX(s) - 0.5;
  const hy = arenaHalfY(s) - 0.5;

  for (const e of live) {
    if (e.wave && e.wave > s.flow.wave) s.flow.wave = e.wave;
    if (s.exam && moveExamBody(s,e)) continue
    if (e.openUntil && e.openUntil <= s.tick) {
      e.poise = e.maxPoise;
      e.openUntil = 0;
      if (s.setup.grandStage?.isHardWall && e.role === '王' && !e.intrusion) {
        e.chargeDir = toward(e, p)
        e.chargeUntil = s.tick + 48
        e.nextCast = s.tick + 96
        record(s, '重铸', '重铸护甲 · 引向石柱打断反扑', { source: e.id }, e)
      }
    }
    if (e.treasure || e.intrusion === 'crimson_goblin' || e.intrusion === 'light_pouch') {
      stepIntruder(s, e, speed)
      continue
    }
    if (s.tick < s.frozenUntil) {
      e.nextCast++;
      if (e.abilityCd) e.abilityCd++;
      continue;
    }
    if ((e.stunUntil ?? 0) > s.tick) continue;

    // 冲锋中的重锤巨兽/妖王
    if (!e.hp) continue
    if (e.archetype !== 'wolf_stalker' && stepJuggernautCharge(s, e)) continue;

    // 自爆蛊蛛引爆倒计时
    if (e.archetype === 'bomber_spider' && e.fuseUntil) {
      if (s.tick >= e.fuseUntil) {
        detonateBomber(s, e);
      }
      continue;
    }

    const timeSlow = ((s.starBuffs?.hongTimeUntil ?? 0) > s.tick || (s.starBuffs?.baiFrostUntil ?? 0) > s.tick || (e.slowUntil ?? 0) > s.tick) ? 0.28 : 1;
    const effSpeed = speed * timeSlow * (e.affix === 'haste' ? 1.25 : 1);
    if (e.intrusion) {
      stepIntruder(s, e, effSpeed)
      continue
    }

    // 妖王专属机制推进
    if (e.role === '王') {
      e.facing = p.x >= e.x ? 1 : -1;
      if (!s.hazards.length && s.tick >= e.openUntil && distance(e, p) > 5.2) {
        const next = boundedFor(s, offset(e, toward(e, p), effSpeed * 0.024));
        e.x = next.x;
        e.y = next.y;
      }
      if (s.setup.grandStage?.isHardWall && e.openUntil > s.tick) continue
      if (s.setup.grandStage?.isDomainBoss && e.hp <= e.maxHp / 2) {
        s.tally.enraged = true
        summonScaleGuard(s, e)
      }
      stepBossSignature(s, e, effSpeed);
      if (s.tick >= e.nextCast) {
        triggerBossCoreHazard(s, e, effSpeed);
      }
      continue;
    }

    const arch = e.archetype ?? 'wolf_stalker';
    const cfg = ENEMY_ARCHETYPES[arch];
    const tank = cfg.role !== '射' && arch !== 'blink_assassin' &&
      s.guardians?.find(g => g.alive && g.role === 'tank' && distance(g, e) < 3.6)
    const target = tank || p
    const distP = distance(e, target);
    const toP = toward(e, target);
    const side = clockwise(toP);
    const basePace = (0.028 * cfg.speedScale * effSpeed);

    // 差异化移动逻辑
    let vx = 0, vy = 0;
    // 盾阵未散时爆蛛随盾后压，缺口出现才脱队冲向目标。
    const screened = arch === 'bomber_spider' && s.setup.grandStage?.role === 'formation' &&
      live.some(g => g.wave === e.wave && g.archetype === 'shield_guard' && g.hp > 0)
    if (screened) {
      const radial = distP > 5 ? .65 : distP < 4 ? -.9 : 0
      vx = toP.x * radial * basePace
      vy = toP.y * radial * basePace
    } else if (arch === 'wolf_stalker') {
      // 锁定方向后蓄势 36 帧、扑击 32 帧、收招 50 帧。
      if (e.chargeDir && e.chargeUntil) {
        const left = e.chargeUntil - s.tick
        if (left > 32) continue
        if (left > 0) {
          const next = steerAroundPillars(s, e, { x: e.chargeDir.x * .135, y: e.chargeDir.y * .135 }, e.radius)
          Object.assign(e, next)
          continue
        }
        e.chargeDir = undefined
        e.stunUntil = s.tick + 50
        continue
      }
      if (distP <= 4.6 && s.tick >= (e.abilityCd ?? 0)) {
        e.chargeDir = toP
        e.chargeUntil = s.tick + 68
        e.abilityCd = s.tick + 310
        s.hazards.push({ source: e.id, shape: 'line', start: s.tick, end: s.tick + 62,
          from: point(e), to: offset(e, toP, 4.32), radius: .38, white: true,
          damage: s.setup.enemy.attack * (e.maxPoise >= 10 ? .38 : .13), sequence: ++e.sequence, name: '疾影扑击' })
        continue
      }
      const radial = distP > 3.9 ? .9 : distP < 3 ? -.65 : 0
      const orbit = e.id % 2 ? .68 : -.68
      vx = (toP.x * radial + side.x * orbit) * basePace
      vy = (toP.y * radial + side.y * orbit) * basePace
    } else if (arch === 'swarm_mite') {
      const weave = Math_sin(s.tick * 0.045 + e.id * 1.7) * 0.72 + (e.id % 2 ? .24 : -.24);
      vx = (toP.x + side.x * weave) * basePace;
      vy = (toP.y + side.y * weave) * basePace;
    } else if (arch === 'shaman_lantern' || arch === 'archer_spirit') {
      const ideal = cfg.preferredRange;
      const radial = distP < ideal - 1.2 ? -0.9 : distP > ideal + 1.0 ? 0.9 : 0;
      const strafe = (e.id % 2 === 0 ? 1 : -1) * 0.55;
      vx = (toP.x * radial + side.x * strafe) * basePace;
      vy = (toP.y * radial + side.y * strafe) * basePace;
    } else if (arch === 'brood_mother' || arch === 'laser_obelisk') {
      const ideal = cfg.preferredRange;
      const radial = distP < ideal - 1.0 ? -0.5 : distP > ideal + 1.8 ? 0.5 : 0;
      const orbit = (e.id % 2 === 0 ? 1 : -1) * 0.7;
      vx = (toP.x * radial + side.x * orbit) * basePace;
      vy = (toP.y * radial + side.y * orbit) * basePace;
    } else {
      const radial = distP > cfg.preferredRange ? 1 : distP < cfg.preferredRange * 0.65 ? -0.35 : 0;
      const flank = (e.id % 2 === 0 ? 1 : -1) * (arch === 'shield_guard' ? 0 : 0.16);
      vx = (toP.x * radial + side.x * flank) * basePace;
      vy = (toP.y * radial + side.y * flank) * basePace;
    }

    // 强分离力：彻底杜绝同类小怪糊成一团！
    for (const peer of live) {
      if (peer === e) continue;
      const dx = e.x - peer.x, dy = e.y - peer.y;
      const minGap = e.radius + peer.radius + (arch === 'swarm_mite' ? 0.25 : 0.68);
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.0001 && d2 < minGap * minGap) {
        const d = Math_sqrt(d2);
        const push = ((minGap - d) / minGap) * 0.045;
        vx += (dx / d) * push;
        vy += (dy / d) * push;
      }
    }

    const pace = Math_min(1, .029 / (Math_sqrt(vx * vx + vy * vy) || 1))
    const step = steerAroundPillars(s, e, { x: vx * pace, y: vy * pace }, e.radius)
    e.x = clamp(step.x, hx);
    e.y = clamp(step.y, hy);
    if (Math_abs(vx) > 0.002) e.facing = vx >= 0 ? 1 : -1;
    else e.facing = p.x >= e.x ? 1 : -1;

    // 裂地阵眼碑正在扫射红光射线
    if (arch === 'laser_obelisk' && (e.beamUntil ?? 0) > s.tick) {
      e.beamAngle = (e.beamAngle ?? 0) + (e.id % 2 === 0 ? 0.0068 : -0.0068);
      const beamLen = 6.8;
      const endX = clamp(e.x + Math_cos(e.beamAngle) * beamLen, hx);
      const endY = clamp(e.y + Math_sin(e.beamAngle) * beamLen, hy);
      addEnemyLink(s, { fromX: e.x, fromY: e.y, toX: endX, toY: endY, color: '#ff4d4f', kind: 'laser' });
      if (s.tick % 24 === 0) {
        // 点到线段距离判定主角是否撞上激光
        const lx = endX - e.x, ly = endY - e.y;
        const len2 = lx * lx + ly * ly || 1;
        const t = Math_max(0, Math_min(1, ((p.x - e.x) * lx + (p.y - e.y) * ly) / len2));
        const px = e.x + lx * t, py = e.y + ly * t;
        if (Math_sqrt((p.x - px) ** 2 + (p.y - py) ** 2) <= p.radius + 0.34) {
          s.hazards.push({
            source: e.id, shape: 'circle', start: s.tick - 1, end: s.tick + 1,
            from: point(e), to: point(p), radius: 0.45, white: false,
            damage: s.setup.enemy.attack * 0.22, sequence: ++e.sequence, name: '裂地光束',
          });
        }
      }
    }

    // 生态专属主动能力触发
    const cd = e.abilityCd ?? 180;
    if (s.tick >= cd && e.openUntil <= s.tick) {
      switch (arch) {
        case 'wolf_stalker': break;
        case 'bomber_spider':
          if (!screened && distP <= 1.85 && !e.fuseUntil) {
            e.fuseUntil = s.tick + 108; // 0.9 秒红脉警报自爆
            cue(s, '来', e, e, 2.5, 108);
          }
          break;
        case 'archer_spirit': {
          e.abilityCd = s.tick + Math_round(250 / effSpeed);
          e.lastAttackTick = s.tick;
          const yaw = Math_atan2(p.y - e.y, p.x - e.x);
          const boltV = 0.062 * effSpeed;
          const dmg = s.setup.enemy.attack * 0.16;
          for (const spreadA of [-0.22, 0, 0.22]) {
            s.shots.push({
              x: e.x, y: e.y, vx: Math_cos(yaw + spreadA) * boltV, vy: Math_sin(yaw + spreadA) * boltV,
              until: s.tick + 240, source: e.id, damage: dmg,
            });
          }
          break;
        }
        case 'shaman_lantern': {
          e.abilityCd = s.tick + Math_round(360 / effSpeed);
          const patient = live
            .filter((x) => x !== e && x.archetype !== 'shaman_lantern' && x.hp > 0 && x.hp < x.maxHp && distance(e, x) <= 10.5)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
            ?? live.find((x) => x !== e && x.hp > 0 && distance(e, x) <= 10.5);
          if (patient) {
            e.lastCastTick = s.tick;
            patient.hp = Math_min(patient.maxHp, patient.hp + Math_min(patient.maxHp * .14, s.setup.enemy.attack * .6));
            patient.poise = Math_min(patient.maxPoise, patient.poise + 2);
            e.beamUntil = s.tick + 132;
            e.beamAngle = patient.id; // 复用存受疗目标 ID 用于持续画治疗链
            cue(s, '回元', e, patient, 0.7, 45);
          }
          break;
        }
        case 'blink_assassin': {
          e.abilityCd = s.tick + Math_round(520 / effSpeed);
          e.lastCastTick = s.tick;
          e.lastAttackTick = s.tick + 12;
          const backline = s.guardians?.find((g) => g.alive && (g.role === 'healer' || g.role === 'support'));
          const victim: Point = backline && (e.sequence % 2 === 1) ? backline : p;
          addEcho(s, { x: e.x, y: e.y, facing: e.facing ?? 1, until: s.tick + 32, kind: 'enemy', id: arch, color: '#93e5ff', scale: cfg.visualScale });
          const behind = boundedFor(s, offset(victim, toward(victim, e), -1.35));
          e.x = behind.x;
          e.y = behind.y;
          e.facing = victim.x >= e.x ? 1 : -1;
          s.hazards.push({
            source: e.id, shape: 'line', start: s.tick, end: s.tick + 78,
            from: point(e), to: offset(e, toward(e, victim), 2.8), radius: 0.45,
            backline: victim===backline ? backline?.id : undefined,
            white: true, damage: s.setup.enemy.attack * 0.24, sequence: ++e.sequence, name: '鬼影背刺',
          });
          break;
        }
        case 'juggernaut_ram': {
          e.abilityCd = s.tick + Math_round(580 / effSpeed);
          if (distP <= 10.5) {
            e.lastCastTick = s.tick;
            e.chargeDir = toP;
            e.chargeUntil = s.tick + 54;
            cue(s, '闪', e, boundedFor(s, offset(e, e.chargeDir, 6.2)), 0.65, 36);
          }
          break;
        }
        case 'brood_mother': {
          e.abilityCd = s.tick + Math_round(680 / effSpeed);
          const summonedCount = s.enemies.filter((x) => x.summoned && x.hp > 0).length;
          if (summonedCount < 6) {
            e.lastCastTick = s.tick;
            const nextId = s.enemies.length + 1;
            const miteCfg = ENEMY_ARCHETYPES.swarm_mite;
            for (let k = 0; k < 2; k++) {
              const ang = (s.tick * 0.1 + k * Math_PI);
              const pos = boundedFor(s, offset(e, { x: Math_cos(ang), y: Math_sin(ang) }, 1.2));
              const mHp = Math_max(1, e.maxHp * 0.08);
              s.enemies.push({
                ...pos, id: nextId + k, role: '追', archetype: 'swarm_mite', name: miteCfg.name,
                radius: miteCfg.radius, visualScale: miteCfg.visualScale,
                hp: mHp, maxHp: mHp, poise: 1, maxPoise: 1,
                openUntil: 0, spawnTick: s.tick + 18, wave: e.wave ?? 1,
                venomUntil: 0, markUntil: 0, nextCast: s.tick + 180, sequence: 0,
                facing: -1, summoned: true,
              });
            }
            cue(s, '蛊', e, e, 1.4, 34);
          }
          break;
        }
        case 'laser_obelisk': {
          e.abilityCd = s.tick + Math_round(620 / effSpeed);
          e.lastCastTick = s.tick;
          e.beamAngle = Math_atan2(p.y - e.y, p.x - e.x) - 0.55;
          e.beamUntil = s.tick + 192;
          break;
        }
        default: {
          e.abilityCd = s.tick + Math_round(320 / effSpeed);
          if (distP <= cfg.preferredRange + 1.2 && s.hazards.length < 4) {
            e.lastAttackTick = s.tick;
            s.hazards.push({
              source: e.id,
              shape: arch === 'shield_guard' ? 'cone' : 'circle',
              start: s.tick,
              end: s.tick + 68,
              from: point(e),
              to: arch === 'shield_guard' ? offset(e, toP, 2.5) : point(target),
              radius: arch === 'shield_guard' ? 2.5 : 1.05,
              white: false,
              damage: s.setup.enemy.attack * 0.16,
              sequence: ++e.sequence,
              name: arch === 'shield_guard' ? '玄甲盾冲' : '疾影扑咬',
            });
          }
          break;
        }
      }
    }

    // 莲灯巫祝渲染持续绿色治疗链
    if (arch === 'shaman_lantern' && (e.beamUntil ?? 0) > s.tick && e.beamAngle) {
      const target = live.find((x) => x.id === e.beamAngle);
      if (target) {
        addEnemyLink(s, { fromX: e.x, fromY: e.y, toX: target.x, toY: target.y, color: '#4fd1c5', kind: 'heal' });
      }
    }
  }
}

function triggerBossCoreHazard(s: ArenaState, e: ArenaEnemy, speed: number) {
  e.lastAttackTick = s.tick;
  const lock = point(s.player);
  const dir = toward(e, lock);
  const sequence = ++e.sequence;
  const furious = s.tally.enraged;
  const studied = s.mode === 'manual' ? Math_round((s.setup.warning ?? 0) * 120) : 0;
  const charge = Math_max(54, Math_round((furious ? 74 : 88) / Math_max(0.6, speed))) + studied;
  e.nextCast = s.tick + Math_max(charge + 48, Math_round((furious ? furiousTicks : calmTicks) / Math_max(0.6, speed)));
  const damage = castDamage(s, e) * (furious ? 1.15 : 1);
  if (s.setup.grandStage?.isHardWall) {
    // The armoured gatekeeper pounds a broad circle while its poise holds.
    // Breaking it cancels the wind-up. A manual dash can leave the locked circle.
    e.nextCast = s.tick + Math.round(372 / speed)
    if (e.poise > 0 && sequence % 2) s.hazards.push({
      source: e.id, shape: 'circle', start: s.tick, end: s.tick + charge, from: point(e), to: lock,
      radius: 4.1, white: false, damage, sequence, name: '重甲震地',
    })
    else if (e.poise > 0) s.hazards.push({ source: e.id, shape: 'line', start: s.tick, end: s.tick + charge,
      from: point(e), to: offset(e, dir, 13), radius: 1.1, white: true, damage, sequence, name: '重甲贯穿' })
    return
  }
  const mini = s.setup.grandStage?.isMiniBoss
  const pattern = mini ? (s.setup.grandStage!.slot / 5 + (sequence - 1) % 2) % 3 : furious ? (sequence + s.floor.domain) % 4 : (sequence - 1) % 3;
  if (pattern === 0) {
    s.hazards.push({
      source: e.id, shape: 'line', start: s.tick, end: s.tick + charge,
      from: point(e), to: boundedFor(s, offset(e, dir, 14)), radius: 0.72,
      white: true, damage, sequence, name: mini ? '裂地重击' : '破阵冲锋',
    });
  } else if (pattern === 1) {
    s.hazards.push({
      source: e.id, shape: 'cone', start: s.tick, end: s.tick + charge,
      from: point(e), to: offset(e, dir, 6.2), radius: 6.2,
      white: false, damage, sequence, name: '截云扇斩',
    });
  } else if (pattern === 2) {
    s.hazards.push({
      source: e.id, shape: 'circle', start: s.tick, end: s.tick + charge,
      from: point(e), to: lock, radius: 1.95,
      white: false, damage, sequence, name: '追魂落雷',
    });
  } else {
    s.hazards.push({
      source: e.id, shape: 'circle', start: s.tick, end: s.tick + charge,
      from: point(e), to: point(e), radius: 1.4,
      white: false, damage, sequence, name: '环刃血潮', barrage: true,
    });
  }
}

/** 计算敌方护甲/破防修正（重盾未破定减伤 35%、不动明王金钟减伤 40%、撞柱眩晕易伤，镇域王 +20%、其余 +60%） */
export function ecologyDamageMultiplier(s: ArenaState, e: ArenaEnemy): number {
  if (s.setup.grandStage?.isDomainBoss && ((e as King).scalesUntil ?? 0) > s.tick) {
    // 召魂与重甲冲锋型妖王借护卫维系甲壳，优先清掉鳞卫。
    const armored = e.bossId && ['lantern_summon', 'iron_charge'].includes(TOWER_BOSS_MAP[e.bossId].signature)
    if (armored) return s.setup.oldBossAwe ? .70 : .18
    return s.setup.oldBossAwe ? .89 : .30
  }
  if ((e.stunUntil ?? 0) > s.tick && (e.role === '王' || e.archetype === 'juggernaut_ram')) return s.setup.grandStage?.isDomainBoss && e.role === '王' ? 1.2 : 1.60;
  if (!s.setup.ecologyV2) return 1;
  if (s.setup.grandStage?.isHardWall && e.role === '王' && !e.intrusion && e.poise > 0) return .65
  if (e.role === '射' && s.enemies.some(g => g.archetype === 'shield_guard' && g.hp && g.spawnTick <= s.tick &&
    g.poise > 0 && distance(g, e) < 4 && distance(s.player, g) < distance(s.player, e))) return .78
  if (e.archetype === 'shield_guard' && e.openUntil <= s.tick && e.poise > 0) return 0.65;
  if (!s.setup.grandStage?.isMiniBoss && e.bossId && TOWER_BOSS_MAP[e.bossId]?.signature === 'golden_bell' && e.openUntil <= s.tick && e.poise > 0) return 0.60;
  return 1;
}
