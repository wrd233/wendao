import { EXAMINERS } from '../../data/swordDeck/examiners';
import { CARDS } from '../../data/swordDeck/cards';
import { bounded, draw, swordAuthorities } from './pack';
import type { Battle, CombatFormId, Intent } from './types';

export const critical = (b: Battle) => b.hp * 10 <= b.maxHp * 3;

export function note(b: Battle, line: string) {
  b.log.push(line);
  if (b.log.length > 14) b.log.shift();
}

export function light(b: Battle, count: number) {
  if (!swordAuthorities(b.playerRank).lamps) return;
  const gain = Math.min(5 - b.lamps, count);
  if (!gain) return;
  b.lamps += gain;
  b.stats.lit += gain;
  if (b.lamps === 5) note(b, '剑心通明 · 下道金简省一气，复映半剑。');
}

function hurt(b: Battle, amount: number) {
  b.stats.taken += Math.min(b.hp, amount);
  b.hp = Math.max(0, b.hp - amount);
  if (!b.hp) b.result = 'lost';
}

// A scripted enemy declares its complete attack, including pressure and
// authority bonuses, *before* the player commits. No hidden damage roll.
export function announce(b: Battle): Intent {
  const e = b.enemy;
  const script = EXAMINERS[e.rank - 1].intents;
  const line = script[(b.turn - 1 + b.intentOffset) % script.length];
  const rights = swordAuthorities(e.rank);
  let damage = line.damage;
  let block = line.block;
  const extra: string[] = [];
  if (rights.lock && b.turn === 1) {
    if (damage) damage++;
    else block += 2;
    extra.push('锁魂先手');
  }
  if (rights.swap && b.turn % 3 === 0) {
    const next: Record<CombatFormId, CombatFormId> = {
      flying_sword: 'heavy_melee', heavy_melee: 'thunder_cast', thunder_cast: 'venom_aura',
      venom_aura: 'orbit_array', orbit_array: 'flying_sword',
    };
    e.form = next[e.form];
    if (e.form === 'heavy_melee' || e.form === 'thunder_cast') damage += 2;
    else block += 3;
    extra.push('易兵');
  }
  if (rights.soul && b.turn % 3 === 1 && b.turn > 1 && damage) {
    damage += 2;
    extra.push('器魂相随');
  }
  if (rights.temper && line.kind === 'disrupt') {
    block += 3;
    extra.push('双格护身');
  }
  if (rights.domain && b.turn % script.length === 5) {
    damage += 4;
    extra.push('剑域齐鸣');
  }
  if (e.lamps >= 5 && damage > 0) {
    damage += Math.floor(damage / 2);
    e.lamps = 0;
    extra.push('通明回锋');
  }
  if (b.mode === 'tomb' && !b.elite) {
    damage = Math.floor(damage * 0.7);
    block = Math.floor(block * 0.75);
  }
  if (damage > 0) damage += e.pressure;
  if (line.kind === 'disrupt') extra.push('护身只抵一半');
  return { ...line, damage, block, description: line.description + (extra.length ? extra.join('、') + '。' : '') };
}

export function cut(b: Battle, raw: number) {
  const ratio = b.enemy.open ? 150 : 75;
  return Math.floor(raw * ratio * (b.spirits.includes('breaker') ? 64 : 100) / 10000);
}

/** Closed proofs guard both halves. A single blow cannot certify both. */
function wound(b: Battle, damage: number, manual: boolean) {
  const e = b.enemy;
  const p = b.proof;
  if (damage <= 0) return;
  if (p && manual) p.hit = true;
  const half = Math.ceil(e.maxHp / 2);
  const floor = !p ? 0 : p.phase === 1 ? half : Number(!manual || !p.hit || p.count < p.gap);
  const absorbed = Math.min(e.block, damage);
  e.block -= absorbed;
  const before = e.hp;
  e.hp = Math.max(floor, e.hp - damage + absorbed);
  if (e.open) b.stats.openDamage += before - e.hp;
  if (p?.phase === 1 && p.hit && e.hp === half) {
    p.phase = 2;
    p.hit = false;
    p.count = 0;
    note(b, p.gap ? `后相 · 亲手命中，再破定或弹反${p.gap}次。` : '后相 · 还需亲手递出一剑。');
  }
  if (!e.hp) {
    b.stats.openKill = e.open;
    b.result = 'won';
  }
}

function countProof(b: Battle) {
  if (b.proof?.phase === 2) b.proof.count++;
}

/** Settle the cutting edge before opening the posture window. The breaking
 * card is not amplified by the very window it opens; the next one is. */
export function hit(b: Battle, damage: number, poise: number, manual: boolean) {
  if (b.result !== 'playing') return;
  const e = b.enemy;
  const phase = b.proof?.phase;
  wound(b, damage, manual);
  if (e.open || b.result !== 'playing' || !poise) return;
  e.poise = Math.max(0, e.poise - poise);
  if (e.poise) return;
  if (manual && phase === 2) countProof(b);
  e.open = true;
  b.stats.breaks++;
  if (e.intent.kind === 'charge') {
    e.intent = { ...e.intent, name: '蓄力已断', damage: 0, block: 0, description: '锋芒已散。此刻落剑，剑伤多五成。' };
    b.stats.interrupts++;
  }
  b.energy++;
  draw(b, 1);
  light(b, 1);
  if (manual && b.spirits.includes('blood')) b.hp = Math.min(b.maxHp, b.hp + 4);
  if (b.relics.includes('bell')) wound(b, 3, false);
  note(b, '破定 · 空门。回一剑气，再抽一简。');
}

export function shock(b: Battle, add: number) {
  const e = b.enemy;
  e.shock += add;
  if (e.shock >= 5) {
    e.shock -= 5;
    hit(b, cut(b, 16), 7, false);
    note(b, '雷满五重，九霄劫雷落。');
  }
}

function answer(b: Battle) {
  const e = b.enemy;
  const { damage, block, kind } = e.intent;
  // A parry was committed in hand, unlike passive poison and delayed thunder.
  if (b.parry > 0 && damage > 0) {
    b.stats.parries++;
    countProof(b);
    hit(b, cut(b, Math.min(b.parry, damage)), 0, true);
    if (!e.hp) return;
    note(b, '照影 · 借来剑一分力。');
  }
  const stopped = Math.min(damage, kind === 'disrupt' ? Math.floor(b.block / 2) : b.block);
  b.stats.blocked += stopped;
  hurt(b, damage - stopped);
  if (!b.hp) return;
  e.block = block;
  const rights = swordAuthorities(e.rank);
  if (rights.lamps && !e.open) e.lamps = Math.min(5, e.lamps + (kind === 'defend' ? 2 : 1));
  // The examiner too has one chance to use a pill. Telegraph it on the brink.
  if (!e.healed && e.hp * 4 <= e.maxHp && b.mode === 'exam') {
    e.hp += 2 + rights.potionSlots;
    e.healed = true;
    note(b, `${e.name}拈丹回气。`);
  }
  // A guardian presses on schedule. A common shade learns only from unanswered turns.
  const passivePressure = !b.elite && !b.attacked && b.stats.idleTurns % 3 === 0;
  if ((b.elite && b.turn % 3 === 0) || passivePressure) {
    e.pressure += 2;
    note(b, `剑气压顶 · 来剑多${e.pressure}点力。`);
  }
}

export function endTurn(b: Battle) {
  const e = b.enemy;
  if (!b.attacked) {
    b.lamps = Math.max(0, b.lamps - 2);
    b.stats.idleTurns++;
    b.rhythm = 'none';
  }
  b.stats.wastedEnergy += b.energy;
  const wounds = b.hand.filter(c => c.id === 'ember').length;
  if (wounds) {
    hurt(b, 2 * wounds);
    note(b, '余烬灼掌。温养它，或舍去它。');
    if (!b.hp) return;
  }
  if (e.poison) {
    hit(b, cut(b, e.poison), Math.floor(e.poison / 2), false);
    e.poison--;
  }
  if (e.shock >= 3) {
    e.shock -= 3;
    hit(b, cut(b, 8), 4, false);
    note(b, '积雷循剑而落。');
  }
  if (b.result !== 'playing') return;
  answer(b);
  if (b.result !== 'playing') return;
  // Puzzles have one opportunity (trial five: the response, then the cut).
  if (b.mode === 'trial' && b.turn >= (b.trial === 5 ? 2 : 1)) {
    b.result = 'lost';
    note(b, '竹叶已过，明日仍可再练。');
    return;
  }
  if (e.open) {
    e.fortitude = Math.min(2, e.fortitude + 1);
    e.maxPoise = Math.ceil(e.basePoise * (100 + 15 * e.fortitude) / 100);
    e.poise = e.maxPoise;
    e.fortified = true;
    e.open = false;
  } else if (e.fortified) {
    e.fortitude = 0;
    e.fortified = false;
    e.maxPoise = e.basePoise;
    e.poise = Math.min(e.poise, e.maxPoise);
  }
  const retained = [];
  for (const c of b.hand) {
    if (CARDS[c.id].retain) retained.push(c);
    else if (c.temporary) b.exhaust.push(c);
    else b.discard.push(c);
  }
  b.hand = retained;
  b.turn++;
  b.attacked = false;
  b.energy = 3;
  b.plays = b.heat = b.parry = b.block = 0;
  b.switched = false;
  b.discountUid = undefined;
  b.pulseReady = true;
  draw(b, 5);
  e.intent = announce(b);
}

export function heat(b: Battle) {
  b.heat = bounded(b.plays - 10, 0, 4);
  if (b.heat) {
    b.stats.overheats++;
    b.enemy.block += b.heat * 4;
    hurt(b, b.heat * 2);
    note(b, '真气燥热 · 越出剑，棘甲越重。');
  }
  const limit = swordAuthorities(b.enemy.rank).temper ? 12 : 14;
  if (b.result === 'playing' && b.plays >= limit) {
    note(b, limit === 12 ? '十二剑封 · 轮到对手出招。' : '剑气已尽，收剑。');
    endTurn(b);
  }
}
