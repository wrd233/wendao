// npx tsx scripts/research/v11PlayerLoopSim.ts
// 纯本地、固定种子。战斗以 10e 预算估时，BOSS 战斗输入待第二轮替换成逐帧回执。
function assert(condition: unknown, message = '仿真断言失败'): asserts condition {
  if (!condition) throw new Error(message);
}
import { createGrandInitialState, parseSave, serializeSave } from '../../src/engine/saveEngine';
import type { GameState } from '../../src/types/game';
import { seededRandom } from '../../src/utils/random';
import { MERIDIAN_NODES } from '../../src/data/meridians';
import { realmSpiritReference } from '../../src/data/realms';
import { GRAND_DOMAINS, grandDomainIndex, grandIdleEssencePerMin, grandIdleStonesPerMin } from '../../src/data/grandTower';
import { REINCARNATION_ARTIFACT_MAP, REBIRTH_SEAL_CRYSTAL_COST, WORLD_BOSS_MAP, WORLD_BOSS_SPECS, WORLD_BOSS_KILL_DURATION_SEC, WORLD_BOSS_RAID_DURATION_SEC,
  WORLD_BOSS_MAX_BARS, type ReincarnationArtifactId, type WorldBossSpec } from '../../src/data/playerLoopContract';
import { canUnlockMeridian } from '../../src/engine/meridianEngine';
import { computeDerivedStats, coreMeridians, tribulationGrade } from '../../src/engine/modifierEngine';
import { cultivationRate, settleCultivation, spiritRecovery } from '../../src/engine/progressionEngine';
import { accrueIdleChestPatch, claimIdleChestPatch } from '../../src/engine/idleChestEngine';
import { canBuildCaveBuilding } from '../../src/data/buildings';
import { buildCaveCell } from '../../src/engine/caveBlueprint';
import { withPlacement } from '../../src/engine/caveFootprint';
import { caveBuildPayment, recordCaveProof, evaluatePracticeArrayBonus, evaluateGameCave, practiceArrayExpPatch } from '../../src/engine/caveGrid';
import { advanceGrandTribulationPatch, beginGrandBreakthroughPatch, completeGrandAscension, grandCultivationGoal,
  lightningGuard, spiritGuardCost } from '../../src/engine/tribulationEngine';
import { advanceAscension, guardAscension } from '../../src/engine/ascensionEngine';
import { duelPrimaryStyle, duelPlayerStats } from '../../src/engine/arenaRules';
import { heartDemonChallenger } from '../../src/data/heartDemon';
import { DuelEngine } from '../../src/engine/combat/DuelEngine';
import { grandTowerWorldLimit, settleGrandTowerClearPatch } from '../../src/engine/towerAutoEngine';
import { makeHordeSetup } from '../../src/engine/towerFusion';
import { toGrandStageRef } from '../../src/data/grandTowerContract';
import { GRAND_MINOR_FORCE } from '../../src/data/grandTower';
import { enhanceMultiplierFor } from '../../src/engine/natalCraft/growth/training';
import { originalStarMultiplier } from '../../src/engine/natalCraft/growth/battle';
import { sealChannels } from '../../src/engine/singularityEngine';
import { grandEnemy, domainBudget } from '../../src/engine/domainBudget';
import { resolveCuratedPick } from '../../src/engine/curatedPickEngine';
import { applyLifetime } from '../../src/engine/natalCraft/lifetime/actions';
import { readLifetime } from '../../src/engine/natalCraft/lifetime/core';
import { applyGrowth } from '../../src/engine/natalCraft/growth';
import { canClaimStarterGuardian, claimStarterGuardianPatch, performStarCall, promoteGuardianRank, upgradeGuardianGu,
  offlineGuardianYield, readStarGuardians, setActiveGuardians } from '../../src/engine/starGuardians/engine';
import type { GuardianId } from '../../src/data/starGuardians';
import { DAO_PRACTICE_XP_EVENTS as events, grantDaoPracticeExpPatch } from '../../src/engine/daoMasteryEngine';
import { getEffectiveCapsWithDao } from '../../src/engine/realmCapEngine';
import { buyWorldBossShopItemPatch, getWorldBossAvailability, markDailyBeatPatch, settleWorldBossBattlePatch,
  sweepWorldBossPatch, syncWorldBossTicketsPatch } from '../../src/engine/worldBossMetaEngine';
import { canReincarnate, recoverOldDomainPatch, resetMortalLife } from '../../src/engine/prestigeEngine';
import { evaluateReincarnationGate, pickReincarnationArtifactPatch, readArtifactAggregateBonuses } from '../../src/engine/reincarnationArtifactEngine';

const DAY = 86400000, ONLINE = 900, OFFLINE = 12 * 3600;
const epoch = new Date(2026, 0, 5, 12).getTime();
const plan = { form: 'sword', stance: 'A', auto: true, ecology: true } as const;
function weapon(s: GameState) {
  const book = readLifetime(s);
  return book.items.find(o => o.id === book.slots.weapon);
}

class Run {
  now = epoch;
  s = createGrandInitialState(epoch);
  remaining = ONLINE;
  starterAt = 0;
  arrayLift = 0;
  maxSpread = 1;
  pulls = seededRandom(11);
  constructor(readonly specialist: boolean) {}
  put(patch: Partial<GameState> | null) {
    if (!patch) return false;
    this.s = { ...this.s, ...patch };
    return true;
  }
  tick(sec: number, online = true) {
    if (!sec) return;
    if (online) {
      this.remaining -= sec;
      assert(this.remaining >= -1e-6);
    }
    const s = this.s, a = readArtifactAggregateBonuses(s), stats = computeDerivedStats(s);
    const rate = cultivationRate(s, stats.qiPerSec) * a.cultivationMult;
    this.put({ ...settleCultivation(s, rate, sec),
      spirit: s.spirit + spiritRecovery(s.spirit, realmSpiritReference(s.realmIndex, s), stats.spiritPerSec, sec),
      ...accrueIdleChestPatch(s, sec, grandIdleStonesPerMin(s.bestTowerWave) * a.idleStonesMult / 60,
        grandIdleEssencePerMin(s, s.bestTowerWave) / 60, online) });
    this.put(claimIdleChestPatch(this.s, online));
    this.put(practiceArrayExpPatch(s, sec));
    if (!online) {
      const { tokens, ...gain } = offlineGuardianYield(this.s, sec);
      const sg = readStarGuardians(this.s);
      for (const k of Object.keys(gain) as (keyof typeof gain)[]) sg.materials[k] += gain[k];
      this.put({ immortalSeekTokens: this.s.immortalSeekTokens + tokens, starGuardians: sg });
    }
  }
  guardians() {
    if (canClaimStarterGuardian(this.s)) {
      assert(this.put(claimStarterGuardianPatch(this.s, 'wu_yong')));
      this.starterAt = ONLINE - this.remaining;
    }
    if (!this.s.starterGuardianPicked) return;
    while (this.s.immortalSeekTokens >= 10) {
      const roll = performStarCall(this.s, 'standard', 10);
      if (!roll) break;
      this.put(roll.nextState);
    }
    const ids = Object.keys(readStarGuardians(this.s).owned) as GuardianId[];
    this.put(setActiveGuardians(this.s, ids.slice(0, getEffectiveCapsWithDao(this.s).guardianSlots)));
    for (const id of ids) {
      while (this.put(promoteGuardianRank(this.s, id))) { /* 逐转付费 */ }
      while (this.put(upgradeGuardianGu(this.s, id))) { /* 逐级付费 */ }
    }
  }
  buildArray() {
    // 只买基础建筑，在新手水泉/灵田两侧补相生。每世重新付费。
    if (!this.specialist || !this.s.unlockedSystems.includes('cave')) return;
    for (let row = 1; row < 4; row++) for (let col = 1; col <= 3; col++) {
      const id = (row + col) % 2 ? 'spirit_spring' : 'herb_plot';
      const s = this.s;
      if (s.caveGrid[row][col].buildingId || !canBuildCaveBuilding(s, id)) continue;
      const { stones, bound } = caveBuildPayment(s, id);
      if (s.spiritStones < stones || bound) continue;
      const caveGrid = withPlacement(s.caveGrid, buildCaveCell(row, col, id, this.now));
      assert(caveGrid);
      this.put({ caveGrid, spiritStones: s.spiritStones - stones, ...recordCaveProof(s, caveGrid) });
    }
  }
  train() {
    for (const node of MERIDIAN_NODES.slice(0, 8)) {
      const s = this.s;
      if (canUnlockMeridian(s, node)) this.put({ qi: s.qi - node.qiCost,
        unlockedMeridians: [...s.unlockedMeridians, node.id],
        ...grantDaoPracticeExpPatch(s, 'meridian_innate', events.meridian_innate.node) });
    }
    if (this.s.pendingCuratedPick?.optionIds.includes('tower:relic_silk_sword')) {
      this.put(resolveCuratedPick(this.s, 'tower:relic_silk_sword'));
      const equip = applyLifetime(this.s, { kind:'equip', id:'relic_silk_sword', inheritEnhance:true });
      if (equip.ok) this.put(equip.patch);
    }
    const spec = GRAND_DOMAINS[grandDomainIndex(this.s)];
    for (;;) {
      const w = weapon(this.s);
      if (!w || !spec) break;
      const kind = w.stars < spec.stars ? 'star' : 'enhance';
      if (kind === 'enhance' && (w.enhance ?? 0) >= spec.endLevel) break;
      const r = applyGrowth(this.s, { kind, objectId: w.id });
      if (!r.ok) break;
      this.put(r.patch);
    }
  }
  ascend() {
    const s = this.s;
    const duel = new DuelEngine(heartDemonChallenger(s.realmIndex, duelPrimaryStyle(s), s), duelPlayerStats(s));
    duel.setAssist(true);
    for (let i = 0; i < 18000 && !duel.getHud().result; i++) duel.step();
    assert(duel.getHud().result === 'victory', '飞升心魔未过');
    this.put({ ascensionMirrorCleared: true });
    assert(this.put(beginGrandBreakthroughPatch(this.s)));
    while (this.s.ascensionTrial) {
      const trial = this.s.ascensionTrial;
      this.put({ ascensionTrial: advanceAscension(trial, trial.strikeTimeLeft - .4).trial });
      assert(this.put(guardAscension(this.s, trial.strike ? 'spirit' : 'relic')));
      const hit = advanceAscension(this.s.ascensionTrial!, .4);
      if (hit.outcome === 'success') {
        assert(this.put(completeGrandAscension(this.s, hit.trial, createGrandInitialState(this.now, this.s))));
        return;
      }
      assert(hit.outcome === 'struck');
      this.put({ ascensionTrial: hit.trial });
    }
  }
  advance() {
    for (;;) {
      if (this.put(recoverOldDomainPatch(this.s))) continue;
      const goal = grandCultivationGoal(this.s);
      if (!goal.ready) return;
      if (goal.requiresAscension) {
        if (canReincarnate(this.s) && this.remaining >= 90) {
          this.tick(90);
          this.ascend();
        }
        return;
      }
      if (!this.put(beginGrandBreakthroughPatch(this.s))) return;
      while (this.s.tribulation) {
        this.put(advanceGrandTribulationPatch(this.s, this.s.tribulation.strikeTimeLeft - .4));
        const t = this.s.tribulation;
        const guard = lightningGuard(t, 'spirit', this.s.spirit, spiritGuardCost(t.targetRealmIndex, this.s));
        assert(guard);
        this.put({ tribulation: guard.trial, spirit: guard.spirit });
        this.put(advanceGrandTribulationPatch(this.s, .4));
      }
      if (this.s.tribulationResult) assert(this.s.tribulationResult.success);
      this.put({ tribulationResult: null, realmCelebration: null });
    }
  }
  seconds(stage: number) {
    // 普通关不反复烘焙 30 秒沙盘。按 10e 主轴、已穿武器、当前小境与七道预算算稳态。
    const s = this.s, d = grandDomainIndex(s), w = weapon(s);
    const old = stage <= (s.reincarnationChronicle.at(-1)?.peakTowerWave ?? 0);
    const level = Math.min(w?.enhance ?? 0, old ? getEffectiveCapsWithDao(s).weaponLevelCap : GRAND_DOMAINS[d].endLevel);
    const stars = Math.min(w?.stars ?? 1, old ? 5 : d + 1, 1 + Math.floor(level / 20));
    const speed = d === 0 ? .05 : d === 1 ? .025 : 0;
    const core = coreMeridians(s.unlockedMeridians).dps;
    const base = core * (2.55 * GRAND_MINOR_FORCE[3]) ** d * GRAND_MINOR_FORCE[s.minorSubStage ?? 0] *
      (1 + speed * Math.min(level, 5)) * 1.25 / (1 + speed * 5) *
      enhanceMultiplierFor(level) * originalStarMultiplier(stars);
    const a = readArtifactAggregateBonuses(s), seals = sealChannels(s);
    const guardians = s.starGuardians?.activeSquad.length ?? 0;
    const b = domainBudget(d + 1, seals.mastery, seals.base - 1 + seals.secondary + tribulationGrade(s) +
      guardians * .1 * (1 + a.guardianStatBonus) + a.daoDamageBonus + a.teamBonus, 0);
    assert(b.spread <= b.L);

    const hp = grandEnemy(toGrandStageRef(stage)).hp;
    if (!old && stage % 50 === 0) {
      const setup = makeHordeSetup(s, plan, stage);
      const actual = setup.budget!;
      assert(actual.spread <= actual.L);
      if (actual.domain === 12) this.maxSpread = Math.max(this.maxSpread, actual.spread);
      return hp / (actual.targetDps * actual.pacing);
    }
    return hp / (base * b.spread * (old ? a.oldStageDamageMult : 1));
  }
  clear(stage: number) {
    assert(this.put(settleGrandTowerClearPatch(this.s, { stage, seed: stage, predictedPressureZ: 0 })));
    this.put(grantDaoPracticeExpPatch(this.s, 'gear_soul', events.gear_soul.stage));
    if (this.s.starGuardians?.activeSquad.length)
      this.put(grantDaoPracticeExpPatch(this.s, 'talent_sovereign', events.talent_sovereign.lead));
    if (canClaimStarterGuardian(this.s)) this.guardians();
  }
  boss(spec: WorldBossSpec, kill: boolean) {
    const stage = kill ? spec.killUnlockStage : Math.ceil(this.s.bestTowerWave / 50) * 50;
    const seconds = this.seconds(stage);
    const durationSec = kill ? seconds * spec.trueKillHpScale : WORLD_BOSS_RAID_DURATION_SEC;
    if (durationSec > this.remaining || durationSec > WORLD_BOSS_KILL_DURATION_SEC) return;
    let barsBroken = 0, left = durationSec;
    while (!kill && barsBroken < WORLD_BOSS_MAX_BARS) {
      left -= seconds * spec.barHpBaseScale * 1.2 ** barsBroken;
      if (left < 0) break;
      barsBroken++;
    }
    this.tick(durationSec);
    assert(this.put(settleWorldBossBattlePatch(this.s, { bossId: spec.id, mode: kill ? 'true_kill' : 'daily_raid',
      victory: true, barsBroken, totalDamage: 0, hordeKills: 0, shieldBreaks: 0, pillarsBroken: 0,
      starCoreBlasts: 0, durationSec, usedManual: false }, this.now)));
  }
  raids() {
    this.put(syncWorldBossTicketsPatch(this.s, this.now));
    const spec = WORLD_BOSS_SPECS.filter(b => b.raidUnlockStage <= this.s.bestTowerWave).at(-1);
    if (!spec) return;
    const availability = getWorldBossAvailability(this.s, spec.id, this.now);
    if (availability.canRaid && !availability.canSweep) this.boss(spec, false);
    while (this.put(sweepWorldBossPatch(this.s, spec.id, this.now))) { /* 蓄令用完 */ }
    const target = WORLD_BOSS_MAP[evaluateReincarnationGate(this.s).spec.requiredWorldBossId];
    if (target.killUnlockStage <= this.s.bestTowerWave && !this.s.worldBoss?.records[target.id]?.lifeSlain)
      this.boss(target, true);
    while (this.put(buyWorldBossShopItemPatch(this.s, 'rebirth_seal'))) { /* 天命印 */ }
  }
  rebirth(preferred?: ReincarnationArtifactId) {
    assert(canReincarnate(this.s));
    const w = weapon(this.s)!;
    const carry = applyLifetime(this.s, {kind:'carry', id:w.id});
    assert(carry.ok, '轮回前未能收入行囊');
    this.put(carry.patch);
    this.s = resetMortalLife(this.s, createGrandInitialState(this.now, this.s), null, 0, this.s.lifeDoctrine, null, this.pulls);
    const choices = this.s.reincarnationArtifacts!.pendingChoices;
    const id = preferred ?? (['spring_autumn_mirror','heaven_palm_bottle','primordial_dao_stele'] as const)
      .find(i => choices.includes(i)) ?? choices[0];
    assert(this.put(pickReincarnationArtifactPatch(this.s, id)));
    this.put({ activeDestinyId: this.s.pendingDestinyChoices[0], pendingDestinyChoices: [] });
    assert(this.s.bestTowerWave === 0 && this.s.worldBoss?.lifeRebirthSeals === 0);
    return REINCARNATION_ARTIFACT_MAP[id].name;
  }
  push(goal: number, reserve = 0) {
    while (this.remaining > reserve) {
      this.train();
      this.advance();
      this.buildArray();
      const next = this.s.bestTowerWave + 1;
      if (next > goal) break;
      if (next > grandTowerWorldLimit(this.s)) {
        if (next > this.s.towerPeakWave) break;
        this.tick(Math.min(10, this.remaining - reserve));
        continue;
      }
      const seconds = .7 + this.seconds(next);
      if (seconds > 60 || seconds > this.remaining - reserve) {
        if (this.remaining - reserve <= 60) break;
        this.tick(60);
        continue;
      }
      this.tick(seconds);
      const stride = seconds <= 5 ? readArtifactAggregateBonuses(this.s).oldStageStride : 1;
      const through = Math.max(next, Math.min(this.s.towerPeakWave, next + stride - 1, Math.ceil(next / 5) * 5));
      for (let stage = next; stage <= through; stage++) this.clear(stage);
    }
  }
  day(d: number) {
    this.now = epoch + (d - 1) * DAY;
    this.remaining = ONLINE;
    const before = this.s;
    if (d > 1) this.tick(OFFLINE, false);
    this.put(markDailyBeatPatch(this.s, 'coffer_harvest', this.now));
    this.guardians();
    this.tick(120);
    // 未开讨伐时可把空档用于推关，开启后给两场讨伐与真身留四分钟。
    const reserve = this.s.worldBoss || this.s.bestTowerWave >= 50 ? 240 : 0;
    this.push(evaluateReincarnationGate(this.s).spec.requiredTowerStage, reserve + (this.specialist ? 240 : 0));
    this.put(markDailyBeatPatch(this.s, 'core_upgrade_push', this.now, this.s.bestTowerWave - before.bestTowerWave));
    this.raids();
    this.guardians();
    if (this.s.starterGuardianPicked) this.put(markDailyBeatPatch(this.s, 'star_dao_craft', this.now));
    this.advance();
    this.tick(this.remaining);
    const s = this.s;
    const loaded = parseSave(serializeSave(s, this.now), this.now);
    assert(loaded, 'V21 round trip');
    this.s = loaded;
    const w = s.worldBoss, seals = w?.lifeRebirthSeals ?? 0;
    const income = (w?.crystals ?? 0) - (before.worldBoss?.crystals ?? 0) +
      (seals - (before.worldBoss?.lifeRebirthSeals ?? 0)) * REBIRTH_SEAL_CRYSTAL_COST;
    const array = evaluatePracticeArrayBonus(s, evaluateGameCave(s));
    const base = getEffectiveCapsWithDao(s).realm.formationPracticeCap;
    this.arrayLift = Math.max(this.arrayLift, array - base);
    const gate = evaluateReincarnationGate(s);
    assert(income >= 0 && s.spiritStones >= 0 && s.relicEssence >= 0);
    return { 日: d, 世: s.reincarnationCount + 1, 境: s.realmIndex, 关: s.bestTowerWave,
      讨伐: s.dailyRoutine?.raidsDoneToday ?? 0, 魂晶收入: income, 余额: w?.crystals ?? 0, 信物: seals,
      四印: gate.metCount, 阵道经验: s.daoMastery?.exp.cave_world ?? 0, 阶: s.daoMastery?.naturalTier.cave_world ?? 0,
      倍率: +array.toFixed(2), 事件: s.ascensionCount ? '飞升' : '' };
  }
}

function simple() {
  const run = new Run(false), rows = [];
  let first = 0;
  for (let day = 1; day <= 5; day++) {
    rows.push(run.day(day));
    if (!first && canReincarnate(run.s)) first = day;
  }
  console.table(rows);
  console.log('A 首礼秒数', run.starterAt.toFixed(1), '四印齐备日', first);
  assert(first >= 4 && first <= 5 && run.starterAt > 0 && run.starterAt <= ONLINE);
  // 同一首世存档各自兵解，连续在线计时，不领取夜间收益。
  for (const choice of ['ten_thousand_swords_box', 'spring_autumn_mirror', 'star_myriad_seal'] as const) {
    const replay = new Run(false);
    replay.s = structuredClone(run.s);
    replay.now = run.now;
    const name = replay.rebirth(choice);
    replay.remaining = 1800;
    replay.push(run.s.bestTowerWave);
    console.log('A', name, '旧关', replay.s.bestTowerWave, '分钟', ((1800 - replay.remaining) / 60).toFixed(2));
    assert(replay.s.bestTowerWave === 200 && replay.remaining > 0, name + '未在半小时内回到旧域末');
  }
}

function specialist() {
  const run = new Run(true), rows: ReturnType<Run['day']>[] = [];
  let ascension = 0;
  for (let day = 1; day <= 20; day++) {
    const row = run.day(day);
    rows.push(row);
    if (run.s.ascensionCount) {
      if (!ascension) ascension = day;
      else row.事件 = '上界复核';
      continue;
    }
    if (canReincarnate(run.s) && run.s.reincarnationCount < 3) row.事件 = run.rebirth();
  }
  console.table(rows);
  const floor = domainBudget(12, 0, 0, 0), ceiling = domainBudget(12, 1e9, 1e9, 1e9);
  console.log('B 飞升日', ascension, '阵道额外倍率峰值', run.arrayLift.toFixed(2),
    '大乘实测预算峰值', run.maxSpread.toFixed(3), '同主轴 D/A 极限', (ceiling.spread / floor.spread).toFixed(3));
  assert(ceiling.spread / floor.spread <= ceiling.L && run.maxSpread > 1 && run.maxSpread <= ceiling.L);
  assert(ascension >= 15 && ascension <= 20 && run.s.reincarnationCount === 3 && run.s.realmIndex === 11);
  assert(rows.length === 20 && rows.some(r => r.阶 === 4) && rows.some(r => r.阶 === 7) && run.arrayLift > 0);
  assert(rows.every((r,i) => !i || r.阵道经验 >= rows[i-1].阵道经验));
}

// 初始物品与部分旧接口使用全局随机源，固定在脚本作用域并及时恢复。
const random = Math.random;
try {
  console.log('每日在线 15 分钟，离线有效 12 小时。塔关与 BOSS 为预算估时，掉落、四印、破境、飞升按真实引擎结算。');
  Math.random = seededRandom(1101);
  simple();
  Math.random = seededRandom(1101);
  specialist();
} finally {
  Math.random = random;
}
