import { describe, expect, it, vi } from 'vitest';
import {
  buildDaoAttachment, daoMasteryScale, effectiveAttachStage, resolveAttachedDao,
  type DaoAttachmentSnapshot,
} from '../../data/daoAttachment';
import { DAO_IDS, DAO_LADDER } from '../../data/daoLadder';
import { REALMS } from '../../data/realms';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { computeDerivedStats } from '../modifierEngine';
import { daoTierStatus } from '../daoLadderEngine';
import { makeHordeSetup, makeInkSetup, type InkSetup } from '../towerFusion';
import { useGameStore } from '../../store/useGameStore';
import { createArena, runInkDuel, stepArena, type ArenaInput } from './index';
import type { ArenaHit } from './types';
import {
  computeDaoGoldBonus, daoAspectBreakVulnerability, daoAspectDamageMult,
  daoAspectExecuteThreshold, daoAspectIncomingMult, daoAspectSkillPoiseMult,
  healWithDaoOverflow, onDaoAspectDefendOrDodge, onDaoAspectHit,
  onDaoAspectPlayerDamaged, onDaoAspectUltimate,
} from './daoAspect';
import type { GameState, SingularityId } from '../../types/game';

function makeDaoSetup(
  daoAttach: DaoAttachmentSnapshot,
  patch: Partial<InkSetup> = {},
): InkSetup {
  return {
    floor: 15,
    form: 'sword',
    stance: 'A',
    auto: false,
    fingerprint: `dao-test-${daoAttach.dao}-s${daoAttach.stage}`,
    player: {
      hp: 4000,
      attack: 220,
      defense: 0,
      crit: 0,
      critDamage: 1.5,
      speed: 1,
      dodge: 0,
      lifesteal: 0,
      shield: 0,
      regen: 0,
      cdr: 0,
    },
    enemy: {
      name: '试阵妖王',
      hp: 45000,
      attack: 120,
      defense: 0,
      speed: 1,
      boss: true,
      domainId: 1,
      domain: '青林',
      phase: '常',
    },
    pills: [],
    sect: 0,
    momentum: 0,
    revive: 0,
    focus: false,
    ultimate: 1,
    daoAttach,
    ...patch,
  };
}

function snap(
  dao: SingularityId,
  stage: 1 | 2 | 3,
  tier: number,
  payload: DaoAttachmentSnapshot['payload'] = {},
): DaoAttachmentSnapshot {
  return {
    dao,
    tier,
    stage,
    release: 1,
    awakened: tier >= 4,
    masteryScale: 1.2,
    payload,
  };
}

function sampleHit(tick: number, target: number, x: number, y: number, broken = false): ArenaHit {
  return {
    tick, kind: '去', source: 0, target, damage: 100, actual: 100, poise: 1,
    phase: '常', critical: false, description: '', hp: 4000, enemyHp: 40000,
    shield: 0, broken, q: false, x, y,
  };
}

describe('七大道爬塔附身战内机制（三阶质变 + 确定性重演）', () => {
  it('阵道三阶：随身阵盘增减伤与移位重铺、实体阵柱拦弹幕拉五行杀线、掌中天降剑雨', () => {
    const setup = makeDaoSetup(snap('cave_world', 3, 6, { formationPower: 1.5 }));
    const s = createArena(setup);
    expect(s.zones?.some((z) => z.kind === 'dao_array')).toBe(true);
    expect(daoAspectDamageMult(s)).toBeCloseTo(1 + 0.15 * 1.2, 5);
    expect(daoAspectIncomingMult(s)).toBeCloseTo(0.88, 5);

    // 移出阵圈 3 秒（360 刻）自动跟移重铺
    s.player.x += 4.2;
    expect(daoAspectDamageMult(s)).toBe(1);
    stepArena(s, 365);
    expect(Math.hypot(s.daoState!.arrayCenter.x - s.player.x, s.daoState!.arrayCenter.y - s.player.y)).toBeLessThan(2.35);

    // 落实体阵柱并拦住敌方弹幕，同时产出主角到阵柱的五行杀线
    const s2 = createArena(setup);
    stepArena(s2, 125);
    const pillar = s2.obstacles?.find((o) => o.kind === 'dao_pillar');
    expect(pillar).toBeDefined();
    expect(s2.tethers?.length ?? 0).toBeGreaterThanOrEqual(1);
    const hpBefore = pillar!.hp;
    s2.shots.push({
      x: pillar!.x,
      y: pillar!.y,
      vx: 0,
      vy: 0,
      until: s2.tick + 40,
      source: s2.enemies[0].id,
      damage: 50,
    });
    stepArena(s2, 1);
    expect(s2.shots).toHaveLength(0);
    expect(pillar!.hp).toBe(hpBefore - 1);

    // 3 阶大招触发掌中天降剑雨
    onDaoAspectUltimate(s2);
    expect(s2.daoState!.domainUntil).toBeGreaterThan(s2.tick);
    expect(s2.zones?.some((z) => z.kind === 'dao_rain')).toBe(true);
    stepArena(s2, 65);
    expect(s2.log.some((h) => h.kind === '掌中剑雨')).toBe(true);
  });

  it('商道三阶：击杀/破定爆灵钱叠聚财、周期万钱金雨真伤、全屏鎏金千钧与客卿剑影、战后灵石加奖', () => {
    const setup = makeDaoSetup(snap('market_tycoon', 3, 7, { goldRainScale: 1.6, goldDropBonus: 0.45 }));
    const s = createArena(setup);
    // 7 重商道开场自带 20 层聚财
    expect(s.daoState!.stacks).toBe(20);
    expect(daoAspectDamageMult(s)).toBeGreaterThan(1.25);

    // 破定爆灵钱并自动磁吸拾取
    const foe = s.enemies[0];
    foe.x = s.player.x + 1.0;
    foe.y = s.player.y;
    onDaoAspectHit(s, foe, sampleHit(s.tick, foe.id, foe.x, foe.y, true), true);
    expect(s.pickups?.some((p) => p.kind === 'gold_drop')).toBe(true);
    stepArena(s, 30);
    expect(s.daoState!.goldCollected).toBeGreaterThanOrEqual(1);

    // 5 重起每 360 刻降落万钱金雨真伤
    stepArena(s, 365);
    expect(s.log.some((h) => h.kind === '万钱金雨')).toBe(true);

    // 3 阶大招引爆半数聚财砸全屏鎏金千钧并召客卿剑影追斩
    const stacksBeforeUlt = s.daoState!.stacks;
    onDaoAspectUltimate(s);
    expect(s.daoState!.stacks).toBeLessThan(stacksBeforeUlt);
    expect(s.log.some((h) => h.kind === '鎏金千钧')).toBe(true);
    stepArena(s, 130);
    expect(s.log.some((h) => h.kind === '客卿剑影')).toBe(true);

    // 战后胜利灵石奖励非零且封顶
    s.status = 'win';
    s.daoState!.goldCollected = 999;
    expect(computeDaoGoldBonus(s)).toBe(30 + setup.floor * 18);
  });

  it('剑道三阶：追锋补剑、残血斩杀线、破定断墨一闪回怒、万兵齐射与 7 重破定易伤', () => {
    const setup = makeDaoSetup(snap('gear_soul', 3, 7, { swordExecute: 0.16, idlePhantomCount: 4 }));
    const s = createArena(setup);
    const boss = s.enemies[0];
    expect(daoAspectExecuteThreshold(s, boss)).toBeLessThanOrEqual(0.10);
    expect(daoAspectExecuteThreshold(s, { ...boss, role: '追' })).toBeCloseTo(0.18, 5);

    // 7 重破定易伤 1.15×
    boss.openUntil = s.tick + 120;
    expect(daoAspectBreakVulnerability(s, boss)).toBe(1.15);

    // 每第 2 次主招补射本命追锋；破定触发断墨一闪并回 10 点怒气
    const chargeBefore = s.player.charge;
    const hit = sampleHit(s.tick, boss.id, boss.x, boss.y, false);
    onDaoAspectHit(s, boss, hit, true);
    onDaoAspectHit(s, boss, { ...hit, broken: true }, true);
    expect(s.log.some((h) => h.kind === '本命追锋')).toBe(true);
    expect(s.log.some((h) => h.kind === '断墨一闪')).toBe(true);
    expect(s.player.charge).toBeGreaterThanOrEqual(chargeBefore + 10);

    // 3 阶大招激活万兵剑域齐射
    onDaoAspectUltimate(s);
    stepArena(s, 60);
    expect(s.log.some((h) => h.kind === '万兵齐射')).toBe(true);
  });

  it('丹道与脉道（4 重封顶自动映射 3 阶）：丹盾毒焰丹雷溢疗转盾、三脉换档反震与霸体清弹', () => {
    expect(effectiveAttachStage('alchemy_sage', 4)).toBe(3);
    expect(effectiveAttachStage('meridian_innate', 4)).toBe(3);

    // 丹道 4 重（3 阶）
    const alch = createArena(makeDaoSetup(snap('alchemy_sage', 3, 4, { toxinFuel: 240, hasSpiritFire: true })));
    expect(alch.player.shield).toBeGreaterThan(0);
    alch.player.hp = alch.player.maxHp - 20;
    const shieldBefore = alch.player.shield;
    healWithDaoOverflow(alch, 600);
    expect(alch.player.hp).toBe(alch.player.maxHp);
    expect(alch.player.shield).toBeGreaterThan(shieldBefore);
    alch.enemies[0].x = alch.player.x + 1.2;
    alch.enemies[0].y = alch.player.y;
    stepArena(alch, 610);
    expect(alch.log.some((h) => h.kind === '丹火灼身')).toBe(true);
    expect(alch.log.some((h) => h.kind === '九转毒焰')).toBe(true);
    onDaoAspectUltimate(alch);
    expect(alch.log.some((h) => h.kind === '丹劫雷')).toBe(true);

    // 脉道 4 重（3 阶）
    const mer = createArena(makeDaoSetup(snap('meridian_innate', 3, 4, { regenThorns: 1.0 })));
    expect(mer.daoState!.stanceMode).toBe('offense');
    expect(daoAspectDamageMult(mer)).toBeCloseTo(1 + 0.14 * 1.2, 5);
    mer.player.hp = mer.player.maxHp * 0.30;
    mer.enemies[0].x = mer.player.x + 1.2;
    mer.enemies[0].y = mer.player.y;
    stepArena(mer, 125);
    expect(mer.daoState!.stanceMode).toBe('iron');
    expect(daoAspectIncomingMult(mer)).toBeCloseTo(0.82, 5);
    expect(mer.log.some((h) => h.kind === '震脉真伤')).toBe(true);

    // 挨打反震 + 闪避/化解清弹与霸体
    onDaoAspectPlayerDamaged(mer, mer.enemies[0], 100);
    expect(mer.log.some((h) => h.kind === '霸体反震')).toBe(true);
    mer.shots.push({
      x: mer.player.x + 1.5, y: mer.player.y, vx: 0, vy: 0,
      until: mer.tick + 50, source: mer.enemies[0].id, damage: 100,
    });
    onDaoAspectDefendOrDodge(mer);
    expect(mer.shots).toHaveLength(0);
    expect(daoAspectIncomingMult(mer)).toBeLessThan(0.55);
  });

  it('星道与宗道三阶：战技 Q 增伤破定、帝星三连轰、护法门徒、宗门士气与祖庭长老轮番入场', () => {
    // 星道 3 阶
    const star = createArena(makeDaoSetup(snap('talent_sovereign', 3, 6, { starImpactScale: 1.6 })));
    expect(daoAspectDamageMult(star, true)).toBeCloseTo(1 + 0.25 * 1.2, 5);
    expect(daoAspectSkillPoiseMult(star, true)).toBeCloseTo(1 + 0.25 * 1.2, 5);
    star.starShiftReady = star.tick + 400;
    stepArena(star, 365);
    expect(star.log.some((h) => h.kind === '星宿落影')).toBe(true);
    onDaoAspectUltimate(star);
    expect(star.starShiftReady).toBeLessThan(star.tick + 220);
    stepArena(star, 80);
    expect(star.log.filter((h) => h.kind === '帝星轰击').length).toBeGreaterThanOrEqual(3);

    // 宗道 3 阶（接通旧引擎 elders 轮番助战）
    const sect = createArena(makeDaoSetup(snap('sect_court', 3, 6, {
      elders: [
        { name: '太初剑祖', force: 1.2 },
        { name: '玄溟丹祖', force: 1.1 },
      ],
    })));
    stepArena(sect, 185);
    expect(sect.log.some((h) => h.kind === '护法剑气')).toBe(true);
    onDaoAspectUltimate(sect);
    onDaoAspectUltimate(sect);
    expect(sect.log.some((h) => h.kind === '太初剑祖')).toBe(true);
    expect(sect.log.some((h) => h.kind === '玄溟丹祖')).toBe(true);
    expect(sect.daoState!.stacks).toBeGreaterThanOrEqual(2);
  });

  it.each(DAO_IDS)('大道 %s 附身下 100% 确定性重演字节一致', (dao) => {
    const stage = effectiveAttachStage(dao, DAO_LADDER[dao].maxTier);
    const setup = makeDaoSetup(snap(dao, stage, DAO_LADDER[dao].maxTier, {
      formationPower: 1.4,
      goldRainScale: 1.3,
      swordExecute: 0.14,
      idlePhantomCount: 3,
      toxinFuel: 160,
      regenThorns: 0.8,
      starImpactScale: 1.3,
      elders: [{ name: '护宗长老', force: 1.1 }],
    }));
    const tape: { tick: number; input: ArenaInput }[] = [
      { tick: 20, input: { type: 'move', x: 0.8, y: -0.4 } },
      { tick: 90, input: { type: 'q' } },
      { tick: 180, input: { type: 'art' } },
      { tick: 260, input: { type: 'move', x: -0.7, y: 0.5 } },
    ];
    const first = runInkDuel(setup, tape);
    const second = runInkDuel(setup, tape);
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
    expect(first.ticks).toBeGreaterThan(260);
  });

  it('无入门大道时 makeInkSetup / makeHordeSetup 不注入 daoAttach，保持老战报兼容', () => {
    const fresh = createInitialState(100);
    expect(makeInkSetup(fresh, { form: 'sword', stance: 'A', auto: true }, 5).daoAttach).toBeUndefined();
    expect(makeHordeSetup(fresh, { form: 'sword', stance: 'A', auto: true }, 5).daoAttach).toBeUndefined();
  });
});

describe('附身与极境主印合二为一、专精封顶、小游戏幂等回流与 V21 存档兼容', () => {
  it('setAttachedDao：1 重可直接附身，4 重+觉醒自动升为极境主印并保留副印，null 明确取消附身', () => {
    const prior = useGameStore.getState();
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      setItem: (k: string, v: string) => storage.set(k, v),
      getItem: (k: string) => storage.get(k) ?? null,
    });
    try {
      const base = createInitialState(1000);
      useGameStore.setState({
        ...base,
        realmIndex: 8,
        unlockedSystems: REALMS[8].unlocksSystems,
        daoTiers: { cave_world: 1, market_tycoon: 5, gear_soul: 5 },
        awakenedSingularities: ['market_tycoon', 'gear_soul'],
        activeSingularities: ['gear_soul', 'market_tycoon'],
      });
      // 1 重阵道可附身，但未觉醒不顶替极境主印
      expect(useGameStore.getState().setAttachedDao('cave_world')).toBe(true);
      expect(useGameStore.getState().towerInk.attachedDao).toBe('cave_world');
      expect(useGameStore.getState().activeSingularities[0]).toBe('gear_soul');

      // 切换附身到已觉醒 5 重商道：自动提至 activeSingularities[0]，原主印剑道保在副印
      expect(useGameStore.getState().setAttachedDao('market_tycoon')).toBe(true);
      expect(useGameStore.getState().towerInk.attachedDao).toBe('market_tycoon');
      expect(useGameStore.getState().activeSingularities).toEqual(['market_tycoon', 'gear_soul']);

      // 明确取消附身
      expect(useGameStore.getState().setAttachedDao(null)).toBe(true);
      expect(resolveAttachedDao(useGameStore.getState())).toBeNull();

      // 未入门大道拒绝附身
      expect(useGameStore.getState().setAttachedDao('alchemy_sage')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
      useGameStore.setState(prior, true);
    }
  });

  it('daoMasteryScale 在全满战绩下严格封顶 1.40', () => {
    const maxState: GameState = {
      ...createInitialState(2000),
      realmIndex: 10,
      daoEvidence: {
        caveTdStars: 75,
        caveTdHeroicClears: 25,
        caveTdIronClears: 25,
        caveTdBestEndless: 200,
        marketPokerDeckStamps: 64,
        marketPokerChallenges: 20,
        marketPokerBestEndless: 30,
      },
      meridianOverclockLevel: 20,
      bodyTemperExp: 1e9,
      spiritFires: ['lotus', 'moon', 'thunder', 'nether', 'chaos'],
      swordGrimoire: ['lake', 'echo', 'heart'],
      swordTrials: {
        ...createInitialState().swordTrials,
        tombCleared: 6,
        nineThunderRelics: ['relic_wooden_sword'],
      },
    };
    for (const dao of DAO_IDS) {
      const scale = daoMasteryScale(maxState, dao);
      expect(scale).toBeGreaterThanOrEqual(1);
      expect(scale).toBeLessThanOrEqual(1.40);
    }
    const snapCave = buildDaoAttachment({ ...maxState, daoTiers: { cave_world: 7 } }, computeDerivedStats(maxState), 'cave_world');
    expect(snapCave?.stage).toBe(3);
    expect(snapCave?.masteryScale).toBe(1.40);
  });

  it('syncCaveDaoProgress 与 syncMarketDaoProgress 单调取高且里程碑 100% 幂等（重复图纸/奇珍转 +30 器魄）', () => {
    const prior = useGameStore.getState();
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      setItem: (k: string, v: string) => storage.set(k, v),
      getItem: (k: string) => storage.get(k) ?? null,
    });
    try {
      const base = createInitialState(3000);
      useGameStore.setState({
        ...base,
        realmIndex: 8,
        unlockedSystems: REALMS[8].unlocksSystems,
        relicEssence: 100,
        spiritStones: 5000,
      });

      // 阵道回流：首次给奖 + 给奇观图纸；第二次重复调用零增发；更低数字不倒退
      useGameStore.getState().syncCaveDaoProgress({
        stars: 35,
        chaptersCleared: 2,
        heroicClears: 4,
        ironClears: 2,
        bestEndlessWave: 25,
        bossesCleared: 2,
        milestoneRewards: [
          { id: 'cave_ch1', relicEssence: 50, spiritStones: 1000, blueprintId: 'taiji_pool' },
          { id: 'cave_ch2', relicEssence: 80, blueprintId: 'taiji_pool' },
        ],
      });
      const afterCave1 = useGameStore.getState();
      expect(afterCave1.daoEvidence).toMatchObject({
        caveTdStars: 35,
        caveTdChapters: 2,
        caveTdHeroicClears: 4,
        caveTdIronClears: 2,
        caveTdBestEndless: 25,
        caveTdBossesCleared: 2,
      });
      expect(afterCave1.bazaar.blueprints.taiji_pool).toBe(1);
      // 100 + 50 + 80 + 30(重复图纸补偿) = 260
      expect(afterCave1.relicEssence).toBe(260);
      expect(afterCave1.spiritStones).toBe(6000);

      // 重复同步同一里程碑 + 更小数值：不回退、不重发
      useGameStore.getState().syncCaveDaoProgress({
        stars: 10,
        chaptersCleared: 1,
        heroicClears: 1,
        ironClears: 0,
        bestEndlessWave: 5,
        bossesCleared: 1,
        milestoneRewards: [{ id: 'cave_ch1', relicEssence: 50, spiritStones: 1000 }],
      });
      const afterCave2 = useGameStore.getState();
      expect(afterCave2.daoEvidence.caveTdStars).toBe(35);
      expect(afterCave2.relicEssence).toBe(260);
      expect(afterCave2.spiritStones).toBe(6000);

      // 商道回流：首次入库奇珍 + 重复奇珍转 +30 器魄；重复 ID 零增发
      useGameStore.getState().syncMarketDaoProgress({
        totalWins: 3,
        maxStakeCleared: 4,
        deckStamps: 8,
        uniqueDecksCleared: 3,
        challengesCleared: 5,
        bestEndlessAnte: 11,
        milestoneRewards: [
          { id: 'poker_stake_1', relicEssence: 40, spiritStones: 500, curioId: 'merchant_weights' },
          { id: 'poker_stake_2', relicEssence: 60, curioId: 'merchant_weights' },
        ],
      });
      const afterMarket1 = useGameStore.getState();
      expect(afterMarket1.daoEvidence).toMatchObject({
        marketPokerWins: 3,
        marketPokerMaxStake: 4,
        marketPokerDeckStamps: 8,
        marketPokerUniqueDecks: 3,
        marketPokerChallenges: 5,
        marketPokerBestEndless: 11,
      });
      expect(afterMarket1.ownedCurios).toContain('merchant_weights');
      // 260 + 40 + 60 + 30(重复奇珍补偿) = 390
      expect(afterMarket1.relicEssence).toBe(390);
      expect(afterMarket1.spiritStones).toBe(6500);

      useGameStore.getState().syncMarketDaoProgress({
        totalWins: 1,
        maxStakeCleared: 1,
        deckStamps: 1,
        uniqueDecksCleared: 1,
        challengesCleared: 0,
        bestEndlessAnte: 0,
        milestoneRewards: [{ id: 'poker_stake_1', relicEssence: 40, spiritStones: 500 }],
      });
      expect(useGameStore.getState().daoEvidence.marketPokerWins).toBe(3);
      expect(useGameStore.getState().relicEssence).toBe(390);
    } finally {
      vi.unstubAllGlobals();
      useGameStore.setState(prior, true);
    }
  });

  it('阵道/商道 7 重升级门槛可读且 V21 存档完全向后兼容并往返保留新字段', () => {
    expect(DAO_LADDER.cave_world.maxTier).toBe(7);
    expect(DAO_LADDER.market_tycoon.maxTier).toBe(7);

    const saveTime = Date.now();
    const state: GameState = {
      ...createInitialState(4000),
      realmIndex: 9,
      unlockedSystems: REALMS[9].unlocksSystems,
      daoTiers: { cave_world: 7, market_tycoon: 7 },
      towerInk: { ...createInitialState().towerInk, attachedDao: 'cave_world' },
      daoEvidence: {
        caveTdStars: 72,
        caveTdChapters: 5,
        caveTdHeroicClears: 15,
        caveTdIronClears: 15,
        caveTdBestEndless: 35,
        caveTdBossesCleared: 5,
        caveTdClaimedChapters: [1, 2, 3, 4, 5],
        caveTdClaimedMilestones: ['cave_ch1'],
        marketPokerWins: 12,
        marketPokerMaxStake: 8,
        marketPokerDeckStamps: 36,
        marketPokerUniqueDecks: 6,
        marketPokerChallenges: 15,
        marketPokerBestEndless: 15,
        marketPokerClaimedMilestones: ['poker_stake_8'],
      },
      lastSavedAt: saveTime,
    };

    const roundTrip = parseSave(serializeSave(state, saveTime), saveTime);
    expect(roundTrip).not.toBeNull();
    expect(roundTrip!.daoTiers).toEqual({ cave_world: 7, market_tycoon: 7 });
    expect(roundTrip!.towerInk.attachedDao).toBe('cave_world');
    expect(roundTrip!.daoEvidence).toEqual(state.daoEvidence);

    // 模拟老 V21 档缺失 attachedDao 与 caveTd*/marketPoker* 字段：必须 100% 合法读出
    const legacyRaw = JSON.parse(serializeSave(createInitialState(5000), saveTime));
    delete legacyRaw.towerInk.attachedDao;
    legacyRaw.daoEvidence = { placedWonder: true };
    const parsedLegacy = parseSave(JSON.stringify(legacyRaw), saveTime);
    expect(parsedLegacy).not.toBeNull();
    expect(parsedLegacy!.daoEvidence.placedWonder).toBe(true);
    expect(daoTierStatus(parsedLegacy!, 'cave_world').next?.[0]).toBe('阵道入门');
    expect(daoTierStatus(parsedLegacy!, 'market_tycoon').next?.[0]).toBe('商道入门');
  });
});
