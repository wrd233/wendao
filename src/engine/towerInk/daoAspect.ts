import * as builtins from '../../data/natalCraft/builtinRules'
const {
  Math_PI, Math_cos, Math_floor, Math_max, Math_min, Math_round, Math_sin, Math_sqrt,
} = builtins
import { DAO_ATTACH_META, type DaoAttachmentSnapshot } from '../../data/daoAttachment';
import { active, boundedFor, distance, inRange, nearest, offset, point, primary, toward } from './geometry';
import { cue, echoStrike, gainCharge, record, sealStrike } from './exchange';
import type { ArenaDaoState, ArenaEnemy, ArenaHit, ArenaState, Point } from './types';

function pushDaoBanner(s: ArenaState, title: string, move: string, color: string) {
  const ds = s.daoState;
  if (ds && s.tick - ds.lastBannerTick < 72) return;
  if (ds) ds.lastBannerTick = s.tick;
  s.guardianBanners ??= [];
  s.guardianBanners.push({ name: title, move, color, start: s.tick, end: s.tick + 132 });
  if (s.guardianBanners.length > 3) s.guardianBanners.shift();
}

export function initDaoAspect(setup: { daoAttach?: DaoAttachmentSnapshot }, startPlayer: Point): ArenaDaoState | undefined {
  const att = setup.daoAttach;
  if (!att) return undefined;
  const startStacks = att.dao === 'market_tycoon' && att.tier >= 7 ? 20 : 0;
  return {
    dao: att.dao,
    stage: att.stage,
    stacks: startStacks,
    goldCollected: 0,
    hitCounter: 0,
    killCounter: 0,
    poisonBursts: 0,
    arrayCenter: point(startPlayer),
    arrayOutTicks: 0,
    domainUntil: 0,
    bastionUntil: 0,
    guestPos: { x: startPlayer.x - 1.1, y: startPlayer.y + 0.8 },
    starCd: 360,
    starBarrageLeft: 0,
    starBarrageNext: 0,
    elderIndex: 0,
    stanceMode: 'offense',
    regenPool: 0,
    lastBannerTick: -999,
  };
}

/** 战初注入一次性的附身开场效果（如丹道 1 阶丹火护盾、阵道初铺阵盘） */
export function applyDaoOpening(s: ArenaState) {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds) return;
  if (att.dao === 'alchemy_sage') {
    const bonus = s.player.maxHp * 0.12 * att.release * att.masteryScale;
    s.player.shield = s.setup.grandStage ? s.player.shield + bonus : Math_round(s.player.shield + Math_round(bonus));
  }
  if (att.dao === 'cave_world') {
    ds.arrayCenter = point(s.player);
    s.zones ??= [];
    s.zones.push({
      id: ++s.nextZoneId,
      kind: 'dao_array',
      x: ds.arrayCenter.x,
      y: ds.arrayCenter.y,
      radius: 2.35,
      until: 999999,
      ownerId: 'dao_cave',
      color: DAO_ATTACH_META.cave_world.accent,
      power: att.payload.formationPower ?? 1,
      swallowedShots: 0,
    });
  }
}

/** 根据当前附身大道与实时状态，返回对主角出招的乘区修正 */
export function daoAspectDamageMult(s: ArenaState, isSkillQ = false): number {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds) return 1;
  let mult = 1;
  switch (att.dao) {
    case 'cave_world':
      if (distance(s.player, ds.arrayCenter) <= 2.35) {
        mult *= 1 + 0.15 * att.release * att.masteryScale;
      }
      break;
    case 'market_tycoon':
      if (ds.stacks > 0) {
        mult *= 1 + ds.stacks * 0.012 * att.masteryScale;
      }
      break;
    case 'meridian_innate':
      if (ds.stanceMode === 'offense') {
        mult *= 1 + 0.14 * att.release * att.masteryScale;
      }
      break;
    case 'talent_sovereign':
      // 正式把旧引擎漏接的星道战技增伤 (styleSkill) 接进现役锁妖塔
      if (isSkillQ && att.stage >= 2) {
        mult *= 1 + 0.25 * att.release * att.masteryScale;
      }
      break;
    case 'sect_court':
      if (att.stage >= 2 && ds.stacks > 0) {
        mult *= 1 + ds.stacks * 0.025 * att.masteryScale;
      }
      break;
  }
  return mult;
}

/** 战技 Q 的额外破定倍率（星道 2 阶 styleSkill） */
export function daoAspectSkillPoiseMult(s: ArenaState, isSkillQ: boolean): number {
  const att = s.setup.daoAttach;
  if (!att || !isSkillQ) return 1;
  if (att.dao === 'talent_sovereign' && att.stage >= 2) {
    return 1 + 0.25 * att.release * att.masteryScale;
  }
  return 1;
}

/** 返回附身大道提供的额外承伤倍率（< 1 代表减伤） */
export function daoAspectIncomingMult(s: ArenaState): number {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds) return 1;
  let mult = 1;
  if (att.dao === 'cave_world' && distance(s.player, ds.arrayCenter) <= 2.35) {
    mult *= 0.88;
  }
  if (att.dao === 'meridian_innate') {
    if (ds.stanceMode === 'balanced') mult *= 0.92;
    else if (ds.stanceMode === 'iron') mult *= 0.82;
    if (ds.bastionUntil > s.tick) mult *= 0.60;
  }
  return mult;
}

/** 返回剑道附身的残血斩杀阈值（正式补通旧引擎漏接的 swordExecution） */
export function daoAspectExecuteThreshold(s: ArenaState, e: ArenaEnemy): number {
  const att = s.setup.daoAttach;
  if (!att || att.dao !== 'gear_soul' || att.stage < 2) return 0;
  const base = (att.payload.swordExecute ?? 0.12) * att.masteryScale;
  return e.role === '王' ? Math_min(0.10, base * 0.56) : Math_min(0.18, base);
}

/** 剑道 7 重尊者：破定期间额外易伤 15% */
export function daoAspectBreakVulnerability(s: ArenaState, e: ArenaEnemy): number {
  const att = s.setup.daoAttach;
  if (!att || att.dao !== 'gear_soul' || att.tier < 7) return 1;
  return s.tick < e.openUntil ? 1.15 : 1;
}

/** 丹道 2 阶：溢疗 50% 转护盾（上限 25% maxHp） */
export function healWithDaoOverflow(s: ArenaState, amount: number) {
  if (amount <= 0) return;
  const p = s.player;
  const room = Math_max(0, p.maxHp - p.hp);
  const actualHeal = Math_min(room, amount);
  p.hp = Math_min(p.maxHp, p.hp + actualHeal);
  const att = s.setup.daoAttach;
  if (att?.dao === 'alchemy_sage' && att.stage >= 2) {
    const excess = amount - actualHeal;
    if (excess > 0) {
      const cap = p.maxHp * 0.25;
      p.shield = Math_max(p.shield, Math_min(cap, p.shield + excess * 0.5));
    }
  }
}

function triggerPillThunder(s: ArenaState, foes: ArenaEnemy[], att: DaoAttachmentSnapshot) {
  const target = primary(s) ?? foes[0];
  if (!target) return;
  const power = s.config.attack * 2.2 * att.release * att.masteryScale;
  cue(s, '霆', { x: target.x, y: target.y - 3.2 }, target, 2.8, 52);
  pushDaoBanner(s, '丹道 · 九转丹雷', '丹劫雷落', DAO_ATTACH_META.alchemy_sage.accent);
  for (const e of foes) {
    if (inRange(target, e, 3.0) || e.venomUntil > s.tick || (e.mireUntil ?? 0) > s.tick) {
      echoStrike(s, e, '丹劫雷', power, true, true);
    }
  }
  s.moments.add('thunder');
  s.moments.add('poison');
}

function dropGoldRain(s: ArenaState, foes: ArenaEnemy[], att: DaoAttachmentSnapshot, ds: ArenaDaoState, mult = 1, fullScreen = false) {
  if (!foes.length) return;
  const center = primary(s) ?? foes[0];
  const radius = fullScreen ? 18 : 2.8;
  const goldScale = att.payload.goldRainScale ?? 1.0;
  const raw = s.config.attack * goldScale * (1 + ds.stacks * 0.03) * att.masteryScale * mult;
  cue(s, '金雨', { x: center.x, y: center.y - 2.6 }, center, fullScreen ? 5.0 : radius, 48);
  let hits = 0;
  for (const e of foes) {
    if (!fullScreen && !inRange(center, e, radius)) continue;
    echoStrike(s, e, fullScreen ? '鎏金千钧' : '万钱金雨', raw, true, true);
    if (!fullScreen && ++hits >= 8) break;
  }
  s.moments.add('loot');
}

/** 每 120Hz 固定帧步进（在 stepGuardiansAndField 之后、receive 之前运行） */
export function stepDaoAspect(s: ArenaState) {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds) return;
  const p = s.player;
  const foes = active(s);

  switch (att.dao) {
    case 'cave_world': {
      // Stage 1: 随身五行阵盘，移出 3 秒自动跟移重铺
      if (distance(p, ds.arrayCenter) <= 2.35) {
        ds.arrayOutTicks = 0;
      } else if (++ds.arrayOutTicks >= 360) {
        ds.arrayCenter = point(p);
        ds.arrayOutTicks = 0;
        const zone = s.zones?.find((z) => z.ownerId === 'dao_cave' && z.kind === 'dao_array');
        if (zone) {
          zone.x = ds.arrayCenter.x;
          zone.y = ds.arrayCenter.y;
        }
        cue(s, '星阵', p, p, 2.35, 36);
      }

      // Stage 2: 每 5 秒落实体阵柱（最多 2 根，5 重起 3 根），拦弹幕 + 拉五行杀线
      if (att.stage >= 2) {
        s.obstacles ??= [];
        const maxPillars = att.tier >= 5 ? 3 : 2;
        const pillars = s.obstacles.filter((o) => o.kind === 'dao_pillar' && o.hp > 0 && o.until > s.tick);
        if (s.tick % 600 === 120 && pillars.length < maxPillars) {
          const idx = pillars.length;
          const angle = (s.tick * 0.015 + idx * (Math_PI * 2 / maxPillars));
          const pos = boundedFor(s, { x: p.x + Math_cos(angle) * 2.9, y: p.y + Math_sin(angle) * 2.1 });
          s.obstacles.push({
            id: ++s.nextZoneId,
            kind: 'dao_pillar',
            x: pos.x,
            y: pos.y,
            radius: 0.65,
            hp: 4,
            maxHp: 4,
            until: s.tick + 1800,
            ownerId: 'dao_cave',
            color: DAO_ATTACH_META.cave_world.accent,
          });
          cue(s, '阵柱', pos, pos, 1.1, 32);
        }
        // 实体柱拦弹幕
        const activePillars = s.obstacles.filter((o) => o.kind === 'dao_pillar' && o.hp > 0 && o.until > s.tick);
        if (activePillars.length && s.shots.length) {
          const kept: typeof s.shots = [];
          for (const shot of s.shots) {
            const blocker = activePillars.find((ob) => distance(ob, shot) <= ob.radius + 0.35);
            if (blocker) {
              blocker.hp = Math_max(0, blocker.hp - 1);
              continue;
            }
            kept.push(shot);
          }
          s.shots = kept;
        }
        // 阵柱与主角拉出五行杀线
        s.tethers ??= [];
        const fPower = att.payload.formationPower ?? 1;
        for (const pil of activePillars) {
          if (distance(p, pil) > 9.5) continue;
          s.tethers.push({ fromX: p.x, fromY: p.y, toX: pil.x, toY: pil.y, color: DAO_ATTACH_META.cave_world.accent });
          if (s.tick % 30 === 0 && foes.length) {
            const vx = pil.x - p.x, vy = pil.y - p.y;
            const len2 = vx * vx + vy * vy || 1;
            for (const e of foes) {
              const t = Math_max(0, Math_min(1, ((e.x - p.x) * vx + (e.y - p.y) * vy) / len2));
              const px = p.x + vx * t, py = p.y + vy * t;
              if (Math_sqrt((e.x - px) ** 2 + (e.y - py) ** 2) <= e.radius + 0.45) {
                sealStrike(s, e, '五行阵线', 38 * fPower * att.release * att.masteryScale, 0.14);
                e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 48);
              }
            }
          }
        }
        // 清理过期或碎裂的阵柱
        s.obstacles = s.obstacles.filter((o) => o.kind !== 'dao_pillar' || (o.hp > 0 && o.until > s.tick));
      }

      // Stage 3: 掌中天降 6 秒剑雨滞敌
      if (att.stage >= 3 && ds.domainUntil > s.tick && s.tick % 60 === 0 && foes.length) {
        const fPower = att.payload.formationPower ?? 1;
        const targets = nearest(p, foes).slice(0, 4);
        for (const t of targets) {
          cue(s, '剑雨', { x: t.x, y: t.y - 2.8 }, t, 1.9, 34);
          for (const e of foes) {
            if (inRange(t, e, 1.9)) {
              sealStrike(s, e, '掌中剑雨', 65 * fPower * att.release * att.masteryScale, 0.6);
              e.slowUntil = Math_max(e.slowUntil ?? 0, s.tick + 90);
            }
          }
        }
      }
      break;
    }

    case 'market_tycoon': {
      // Stage 1: 灵钱自动磁吸拾取叠「聚财」
      gatherDaoGold(s)
      // Stage 2: 周期万钱金雨真伤（5 重缩至 3 秒）
      const rainPeriod = att.tier >= 5 ? 360 : 480;
      if (att.stage >= 2 && s.tick > 0 && s.tick % rainPeriod === 0 && foes.length) {
        dropGoldRain(s, foes, att, ds, 1, false);
      }

      // Stage 3: 客卿剑影 8 秒追斩
      if (att.stage >= 3 && ds.domainUntil > s.tick && foes.length) {
        const target = foes.find((e) => e.role === '王') ?? nearest(p, foes)[0];
        if (target) {
          const dir = toward(ds.guestPos, target);
          ds.guestPos = boundedFor(s, offset(ds.guestPos, dir, Math_min(0.11, distance(ds.guestPos, target))));
          if (s.tick % 60 === 0) {
            cue(s, '去', ds.guestPos, target, 0.55, 28);
            sealStrike(s, target, '客卿剑影', 115 * att.release * att.masteryScale, 0.55);
          }
        }
      }
      break;
    }

    case 'gear_soul': {
      // Stage 3: 万兵剑域 6 秒闲置神兵齐射
      if (att.stage >= 3 && ds.domainUntil > s.tick && s.tick % 48 === 0 && foes.length) {
        const blades = 3 + Math_min(5, att.payload.idlePhantomCount ?? 0);
        const list = nearest(p, foes);
        for (let i = 0; i < blades; i++) {
          const target = list[i % list.length];
          const angle = (i / blades) * Math_PI * 2 + s.tick * 0.04;
          const origin = { x: p.x + Math_cos(angle) * 1.4, y: p.y + Math_sin(angle) * 1.4 };
          cue(s, '分剑', origin, target, 0.35, 32);
          sealStrike(s, target, '万兵齐射', 46 * att.release * att.masteryScale, 0.22);
        }
      }
      break;
    }

    case 'alchemy_sage': {
      // Stage 1: 近身灼烧反伤（每 0.4 秒）
      if (s.tick % 48 === 0 && foes.length) {
        for (const e of foes) {
          if (inRange(p, e, 2.35)) {
            cue(s, '余', p, e, 0.45, 22);
            sealStrike(s, e, '丹火灼身', 24 * att.release * att.masteryScale, 0.08);
          }
        }
      }
      // Stage 2: 每 5 秒引爆丹毒炸范围毒焰并挂毒
      if (att.stage >= 2 && s.tick > 0 && s.tick % 600 === 0 && foes.length) {
        const target = primary(s) ?? foes[0];
        const fuelScale = 1 + Math_min(1.2, (att.payload.toxinFuel ?? 0) / 360);
        cue(s, '毒爆', target, target, 2.8, 42);
        for (const e of foes) {
          if (inRange(target, e, 2.8)) {
            e.venomUntil = Math_max(e.venomUntil, s.tick + 240);
            e.mireUntil = Math_max(e.mireUntil ?? 0, s.tick + 180);
            sealStrike(s, e, '九转毒焰', 55 * fuelScale * att.release * att.masteryScale, 0.25);
          }
        }
        s.poisonBurst = true;
        s.moments.add('poison');
        if (att.stage >= 3 && ++ds.poisonBursts % 3 === 0) {
          triggerPillThunder(s, foes, att);
        }
      }
      break;
    }

    case 'meridian_innate': {
      // Stage 1: 实时三脉换档 + 低血强回血
      const ratio = p.hp / Math_max(1, p.maxHp);
      ds.stanceMode = ratio > 0.70 ? 'offense' : ratio >= 0.40 ? 'balanced' : 'iron';
      const regenPct = ds.stanceMode === 'iron' ? 0.032 : ds.stanceMode === 'balanced' ? 0.015 : 0;
      if (regenPct > 0) {
        const tickHeal = (p.maxHp * regenPct * att.release) / 120;
        p.hp = Math_min(p.maxHp, p.hp + tickHeal);
        ds.regenPool += tickHeal;
      }
      // Stage 2: 每秒把回血折算为近身震脉真伤
      if (att.stage >= 2 && s.tick > 0 && s.tick % 120 === 0 && foes.length) {
        const base = Math_max(s.config.attack * 0.48, ds.regenPool * (att.payload.regenThorns ?? 0.6));
        ds.regenPool = 0;
        const dmg = base * att.masteryScale;
        const nearby = foes.filter((e) => inRange(p, e, 2.65));
        if (nearby.length) {
          cue(s, '金钟', p, p, 2.65, 32);
          for (const e of nearby) echoStrike(s, e, '震脉真伤', dmg, true, true);
        }
      }
      break;
    }

    case 'talent_sovereign': {
      // Stage 1: 每 8 秒砸落星宿虚影聚怪削定
      if (--ds.starCd <= 0 && foes.length) {
        ds.starCd = 960;
        const center = primary(s) ?? foes[0];
        const scale = att.payload.starImpactScale ?? 1;
        cue(s, '星阵', { x: center.x, y: center.y - 2.6 }, center, 2.2, 46);
        for (const e of foes) {
          if (!inRange(center, e, 2.5)) continue;
          if (e.role !== '王' && e !== center) {
            const pull = toward(e, center);
            const moved = boundedFor(s, offset(e, pull, Math_min(0.7, distance(e, center))));
            e.x = moved.x;
            e.y = moved.y;
          }
          sealStrike(s, e, '星宿落影', 85 * scale * att.release * att.masteryScale, 0.8);
        }
        s.moments.add('star');
      }
      // Stage 3: 独断万古 3 颗帝星连轰
      if (att.stage >= 3 && ds.starBarrageLeft > 0 && s.tick >= ds.starBarrageNext && foes.length) {
        ds.starBarrageLeft--;
        ds.starBarrageNext = s.tick + 24;
        const target = foes.find((e) => e.role === '王') ?? nearest(p, foes)[0];
        if (target) {
          const scale = att.payload.starImpactScale ?? 1;
          cue(s, '星阵', { x: target.x, y: target.y - 3.4 }, target, 2.5, 44);
          for (const e of foes) {
            if (inRange(target, e, 2.5)) {
              sealStrike(s, e, '帝星轰击', 110 * scale * att.release * att.masteryScale, 0.9);
            }
          }
          s.moments.add('star');
        }
      }
      break;
    }

    case 'sect_court': {
      // Stage 1: 水墨护法门徒随身，每 3 秒补剑气或套盾
      const desired = boundedFor(s, { x: p.x - 1.15, y: p.y + 0.85 });
      ds.guestPos = boundedFor(s, offset(ds.guestPos, toward(ds.guestPos, desired), Math_min(0.08, distance(ds.guestPos, desired))));
      if (s.tick > 0 && s.tick % 360 === 180) {
        if (p.hp < p.maxHp * 0.72 || !foes.length) {
          p.shield = Math_max(p.shield, Math_min(p.maxHp * 0.45, p.shield + p.maxHp * 0.06 * att.release));
          cue(s, '护', ds.guestPos, p, 1.0, 32);
        } else {
          const target = primary(s) ?? foes[0];
          cue(s, '去', ds.guestPos, target, 0.45, 30);
          sealStrike(s, target, '护法剑气', 60 * att.release * att.masteryScale, 0.3);
        }
      }

      // Stage 2: 护宗合击周期额外补两翼齐射（与原有 1.8 秒合击并肩形成三向齐射）
      if (att.stage >= 2 && s.tick > 0 && s.tick % 216 === 0 && foes.length >= 2) {
        const wings = nearest(p, foes).slice(1, 3);
        for (const w of wings) {
          cue(s, '神', p, w, 0.65, 30);
          sealStrike(s, w, '护宗齐射', 55 * att.release * att.masteryScale, 0.2);
        }
      }

      // Stage 3: 正式接通旧引擎漏掉的「历世祖庭长老轮番入场助战 (elders)」
      const elders = att.payload.elders;
      if (att.stage >= 3 && elders?.length && s.tick > 0 && s.tick % 720 === 0 && foes.length) {
        invokeSectElder(s, foes, att, ds);
      }
      break;
    }
  }
}

function invokeSectElder(s: ArenaState, foes: ArenaEnemy[], att: DaoAttachmentSnapshot, ds: ArenaDaoState) {
  const elders = att.payload.elders;
  if (!elders?.length) return;
  const elder = elders[ds.elderIndex % elders.length];
  ds.elderIndex++;
  const target = foes.find((e) => e.role === '王') ?? nearest(s.player, foes)[0];
  if (!target) return;
  pushDaoBanner(s, elder.name, '祖庭长老助战', DAO_ATTACH_META.sect_court.accent);
  cue(s, '神', s.player, target, 2.8, 52);
  for (const e of foes) {
    if (inRange(target, e, 2.8)) {
      sealStrike(s, e, elder.name, 165 * elder.force * att.release * att.masteryScale, 1.2);
    }
  }
  ds.stacks = Math_min(10, ds.stacks + 1);
}

/** 命中、破定、击杀触发附身联动（只对主招触发，永不递归重入） */
export function onDaoAspectHit(s: ArenaState, e: ArenaEnemy, hit: ArenaHit, isPrimary: boolean) {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds || !isPrimary) return;

  switch (att.dao) {
    case 'gear_soul': {
      // Stage 1: 每第 2 次主招命中补本命追锋剑气
      if (++ds.hitCounter % 2 === 0 && e.hp > 0) {
        cue(s, '去', s.player, e, 0.35, 28);
        sealStrike(s, e, '本命追锋', 32 * att.release * att.masteryScale, 0.45);
      }
      // Stage 2: 破定瞬间触发「断墨一闪」真伤并回 10 点怒气
      if (att.stage >= 2 && hit.broken) {
        gainCharge(s, 10);
        if (e.hp > 0) {
          cue(s, '虚空剑', { x: e.x + 0.7, y: e.y - 1.5 }, e, 0.65, 42);
          echoStrike(s, e, '断墨一闪', s.config.attack * 1.4 * att.release * att.masteryScale, true, true);
        }
      }
      break;
    }
    case 'market_tycoon': {
      // Stage 1: 击杀或破定掉落灵钱拾取物
      if (!e.hp || hit.broken) {
        s.pickups ??= [];
        if (s.pickups.length < 12) {
          s.pickups.push({
            id: ++s.nextZoneId,
            kind: 'gold_drop',
            x: e.x,
            y: e.y,
            until: s.tick + 960,
            power: 1,
            color: DAO_ATTACH_META.market_tycoon.accent,
          });
        }
      }
      break;
    }
    case 'talent_sovereign': {
      // Stage 2: 每次暴击缩短星宿落影冷却 0.4 秒
      if (att.stage >= 2 && hit.critical) {
        ds.starCd = Math_max(1, ds.starCd - 48);
      }
      break;
    }
    case 'sect_court': {
      // Stage 2: 每击杀 5 怪叠 1 层宗门士气（上限 10 层）
      if (att.stage >= 2 && !e.hp) {
        ds.killCounter++;
        if (ds.killCounter % 5 === 0) {
          ds.stacks = Math_min(10, ds.stacks + 1);
        }
      }
      break;
    }
  }
}

/** 主角挨打时触发（脉道 2 阶：反震 35% 定力 + 45% 反伤） */
export function onDaoAspectPlayerDamaged(s: ArenaState, attacker: ArenaEnemy, rawDamage: number) {
  const att = s.setup.daoAttach;
  if (!att || att.dao !== 'meridian_innate' || att.stage < 2 || rawDamage <= 0 || !attacker.hp) return;
  const poiseHit = Math_max(0.8, attacker.maxPoise * 0.35 * att.release);
  cue(s, '金钟', s.player, attacker, 1.4, 28);
  sealStrike(s, attacker, '霸体反震', 45 * att.release * att.masteryScale, poiseHit);
}

/** 主角完美闪避或化解格挡时触发（脉道 3 阶：霸体归元） */
export function onDaoAspectDefendOrDodge(s: ArenaState) {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds || att.dao !== 'meridian_innate' || att.stage < 3) return;
  triggerMeridianBastion(s, att, ds);
}

function triggerMeridianBastion(s: ArenaState, att: DaoAttachmentSnapshot, ds: ArenaDaoState) {
  const p = s.player;
  s.shots = s.shots.filter((shot) => distance(p, shot) > 3.8);
  const heal = p.maxHp * 0.15 * att.release;
  p.hp = Math_min(p.maxHp, p.hp + heal);
  p.shield = Math_max(p.shield, Math_min(p.maxHp * 0.6, p.shield + heal * 0.8));
  ds.bastionUntil = s.tick + 240;
  cue(s, '金钟', p, p, 3.8, 42);
  pushDaoBanner(s, '脉道 · 霸体归元', '震碎弹幕', DAO_ATTACH_META.meridian_innate.accent);
}

/** 施放大招/神通时触发 3 阶尊者法相大招 */
export function onDaoAspectUltimate(s: ArenaState) {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (!att || !ds || att.stage < 3) return;
  const foes = active(s);

  switch (att.dao) {
    case 'cave_world':
      ds.domainUntil = s.tick + 720;
      pushDaoBanner(s, '阵道 · 掌中天降', '洞府灵海投影', DAO_ATTACH_META.cave_world.accent);
      s.zones ??= [];
      s.zones.push({
        id: ++s.nextZoneId,
        kind: 'dao_rain',
        x: s.player.x,
        y: s.player.y,
        radius: 5.2,
        until: s.tick + 720,
        ownerId: 'dao_cave_ult',
        color: DAO_ATTACH_META.cave_world.accent,
        power: att.payload.formationPower ?? 1,
        swallowedShots: 0,
      });
      record(s, '掌中天降', '阵道尊相 · 洞府灵海剑雨降世');
      break;

    case 'market_tycoon': {
      const spend = Math_floor(ds.stacks / 2);
      ds.stacks = Math_max(0, ds.stacks - spend);
      ds.domainUntil = s.tick + 960;
      ds.guestPos = point(s.player);
      pushDaoBanner(s, '商道 · 鎏金千钧', '全屏金雨 + 客卿助斩', DAO_ATTACH_META.market_tycoon.accent);
      dropGoldRain(s, foes, att, ds, 1.8 + spend * 0.04, true);
      record(s, '鎏金千钧', '商道尊相 · 满屏金雨真伤与客卿剑影');
      break;
    }

    case 'gear_soul':
      ds.domainUntil = s.tick + 720;
      pushDaoBanner(s, '剑道 · 万兵剑域', '神兵虚影齐射', DAO_ATTACH_META.gear_soul.accent);
      record(s, '万兵剑域', '剑道尊相 · 藏剑库虚影齐射');
      break;

    case 'alchemy_sage':
      triggerPillThunder(s, foes, att);
      record(s, '九转丹雷', '丹道尊相 · 金色丹劫雷烧穿抗性');
      break;

    case 'meridian_innate':
      triggerMeridianBastion(s, att, ds);
      record(s, '霸体归元', '脉道尊相 · 震碎弹幕与霸体护持');
      break;

    case 'talent_sovereign':
      ds.starBarrageLeft = 3;
      ds.starBarrageNext = s.tick;
      if (s.guardians?.length) {
        for (const g of s.guardians) {
          if (g.alive) g.energy = Math_min(100, g.energy + 25);
        }
      }
      if ((s.starShiftReady ?? 0) > s.tick) {
        s.starShiftReady = s.tick + Math_floor(((s.starShiftReady ?? s.tick) - s.tick) / 2);
      }
      pushDaoBanner(s, '星道 · 独断万古', '帝星三连轰', DAO_ATTACH_META.talent_sovereign.accent);
      record(s, '独断万古', '星道尊相 · 帝星连轰与全队聚能');
      break;

    case 'sect_court':
      invokeSectElder(s, foes, att, ds);
      record(s, '仙庭群攻', '宗道尊相 · 历世长老入场助战');
      break;
  }
}

/** 战后为商道附身计算可验证的额外灵石结算奖（严格封顶） */
export function computeDaoGoldBonus(s: ArenaState): number {
  const att = s.setup.daoAttach;
  const ds = s.daoState;
  if (s.status !== 'win' || !att || !ds || att.dao !== 'market_tycoon') return 0;
  const floor = s.setup.floor;
  const raw = ds.goldCollected * (2 + Math_floor(floor / 3)) * (att.stage >= 3 ? 2 : 1);
  return Math_min(Math_round(30 + floor * 18), Math_round(raw));
}

export function gatherDaoGold(s: ArenaState) {
  const { player: p, daoState: ds, setup: { daoAttach: att } } = s
  if (!ds || !att || ds.dao !== 'market_tycoon') return
  const cap = att.tier >= 5 ? 40 : 20;
  if (s.pickups?.length) {
    const kept: typeof s.pickups = [];
    for (const pk of s.pickups) {
      if (pk.kind !== 'gold_drop') {
        kept.push(pk);
        continue;
      }
      if (pk.until <= s.tick) continue;
      const dist = distance(p, pk);
      const age = 960 - (pk.until - s.tick);
      if (age >= 360 || dist <= 2.6) {
        const dir = toward(pk, p);
        pk.x += dir.x * 0.16;
        pk.y += dir.y * 0.16;
      }
      if (distance(p, pk) <= 1.2) {
        ds.stacks = Math_min(cap, ds.stacks + 1);
        ds.goldCollected++;
        continue;
      }
      kept.push(pk);
    }
    s.pickups = kept;
  }
}
