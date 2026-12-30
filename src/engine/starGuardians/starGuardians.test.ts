import { STARTER_GUARDIAN_CHOICE_IDS } from '../../data/playerLoopContract';
import { describe, expect, it } from 'vitest';
import { DAO_LADDER, DAO_MIN_REALMS } from '../../data/daoLadder';
import {
  APERTURE_CRAFT_COST,
  APERTURE_PITY_SELECT,
  ENGRAVE_RESPEC_STONES,
  GUARDIAN_RANKS,
  MAX_GUARDIAN_RANK,
  MERCHANT_GUEST_COST,
  OVERFLOW_COPY_SHARDS,
  REGULAR_FACTIONS,
  SHARD_EXCHANGE_COST,
  STAR_CHESS_STAGES,
  ELITE_GUARDIAN_IDS, STAR_GUARDIANS, STAR_GUARDIAN_MAP,
  STAR_REFLECTIONS,
  type GuardianId,
} from '../../data/starGuardians';
import { daoTierDetail } from '../daoLadderEngine';
import { createGrandInitialState, createInitialState, parseSave, serializeSave } from '../saveEngine';
import { canClaimFirstStarCallGift, claimFirstStarCallGiftPatch, canClaimStarterGuardian, claimStarterGuardianPatch, starPoolUnlocked,
  applyGuardianPreset,
  buildStarBattleSquad,
  carryStarGuardiansAcrossLife,
  claimStarterStarGift,
  completeStarChessStage,
  craftGuardianAperture,
  effectiveGuardianProgression,
  engraveGuardian,
  exchangeGuardianWithShards,
  grantGuardianCopy,
  hireMerchantGuest,
  maxReflectionSlots,
  offlineGuardianYield,
  performStarCall,
  promoteGuardianRank,
  readStarGuardians,
  realmBreakGuardianTokens,
  resetGuardianEngrave,
  saveGuardianPreset,
  setActiveGuardians,
  setFactionPoolConfig,
  setGuardianWishlist,
  setVenerableTarget,
  toggleStarReflection,
  towerGuardianMilestoneRewards,
  unlockedGuardianSlots,
  upgradeGuardianGu,
} from './engine';
import type { GameState } from '../../types/game';

function baseState(overrides: Partial<GameState> = {}): GameState {
  const s = createInitialState(1700000000000);
  return {
    ...s,
    realmIndex: 6,
    unlockedSystems: [...new Set([...s.unlockedSystems, 'talents' as const, 'combat' as const, 'cave' as const, 'alchemy' as const, 'sect' as const])],
    ...overrides,
  };
}

function withPatch(state: GameState, patch: Partial<GameState> | null): GameState {
  expect(patch).not.toBeNull();
  return { ...state, ...patch! };
}

describe('星道七重与 15 位《蛊真人》护道人数据契约', () => {
  it('15 位护道人阵营分布、唯一 ID 与立绘路径完整', () => {
    expect(STAR_GUARDIANS).toHaveLength(15);
    const ids = new Set(STAR_GUARDIANS.map((g) => g.id));
    expect(ids.size).toBe(15);
    for (const f of REGULAR_FACTIONS) {
      expect(STAR_GUARDIANS.filter((g) => g.faction === f)).toHaveLength(3);
    }
    expect(STAR_GUARDIANS.filter((g) => g.faction === 'venerable')).toHaveLength(3);
    for (const g of STAR_GUARDIANS) {
      expect(g.portraitSrc).toBe(`/art/guardians/${g.id}.webp`);
      expect(g.sigil.length).toBeGreaterThan(0);
      expect(g.ultimateName.length).toBeGreaterThan(0);
      expect(g.natalGu.milestones).toHaveLength(3);
      expect(g.natalGu.milestones[2].level).toBe(30);
    }
    expect(GUARDIAN_RANKS).toHaveLength(MAX_GUARDIAN_RANK + 1);
    expect(STAR_REFLECTIONS).toHaveLength(7);
    expect(STAR_CHESS_STAGES).toHaveLength(6);
  });

  it('星道拓展为七重阶梯且各重实证门槛齐全', () => {
    expect(DAO_LADDER.talent_sovereign.maxTier).toBe(7);
    expect(DAO_LADDER.talent_sovereign.tiers).toHaveLength(7);
    expect(DAO_MIN_REALMS.talent_sovereign).toHaveLength(7);
    const highRealm = baseState({ realmIndex: 8 });
    for (let tier = 1; tier <= 7; tier++) {
      const detail = daoTierDetail(highRealm, 'talent_sovereign', tier as 1 | 2 | 3 | 4 | 5 | 6 | 7);
      expect(detail.title.length).toBeGreaterThan(0);
      expect(detail.checklist.length).toBeGreaterThanOrEqual(1);
      expect(detail.powerBenefit.length).toBeGreaterThan(0);
    }
  });
});

describe('请星三池、保底、心愿单与碎玉直换', () => {
  it('新手开盘首礼赠送 20 请星令且不可重复领取', () => {
    let s = baseState({ realmIndex: 2, immortalSeekTokens: 0 });
    s = withPatch(s, claimStarterStarGift(s));
    expect(s.immortalSeekTokens).toBe(20);
    expect(readStarGuardians(s).materials.guMortal).toBe(20);
    expect(readStarGuardians(s).starterGiftClaimed).toBe(true);
    expect(claimStarterStarGift(s)).toBeNull();
  });

  it('常驻请星台 30 抽硬保底且 100% 命中四阵营心愿单', () => {
    let s = baseState({ realmIndex: 2, immortalSeekTokens: 30 });
    s = withPatch(s, setGuardianWishlist(s, 'court', ['long_gong', 'feng_jiuge']));
    const sg = readStarGuardians(s);
    const allWish = new Set<GuardianId>([
      ...sg.wishlist.court,
      ...sg.wishlist.shadow,
      ...sg.wishlist.domains,
      ...sg.wishlist.rogue,
    ]);
    // 固定高随机数 0.9999，只靠硬保底触发
    const res = performStarCall(s, 'standard', 10, () => 0.9999);
    expect(res).not.toBeNull();
    s = { ...s, ...res!.nextState };
    const res2 = performStarCall(s, 'standard', 10, () => 0.9999);
    s = { ...s, ...res2!.nextState };
    const res3 = performStarCall(s, 'standard', 10, () => 0.9999);
    s = { ...s, ...res3!.nextState };

    const allOutcomes = [...res!.outcomes, ...res2!.outcomes, ...res3!.outcomes];
    const pulled = allOutcomes.filter((o) => o.kind === 'guardian');
    expect(pulled.length).toBeGreaterThanOrEqual(1);
    for (const o of pulled) {
      expect(allWish.has(o.guardianId!)).toBe(true);
      expect(o.onWishlist).toBe(true);
    }
  });

  it('阵营星池只出本阵营道痕，首选歪 1 次后下次必中定轨目标', () => {
    let s = baseState({ realmIndex: 3 });
    const sg = readStarGuardians(s);
    s = {
      ...s,
      daoTiers: { ...s.daoTiers, talent_sovereign: 2 },
      starGuardians: {
        ...sg,
        materials: { ...sg.materials, factionTickets: 60 },
      },
    };
    s = withPatch(s, setFactionPoolConfig(s, 'shadow', 'bo_qing'));
    // 让第一次保底落到非首选（roll = 0.99），验证第二次保底绝对命中 bo_qing
    const guardiansHit: GuardianId[] = [];
    for (let i = 0; i < 6; i++) {
      const r = performStarCall(s, 'faction', 10, () => 0.99);
      expect(r).not.toBeNull();
      s = { ...s, ...r!.nextState };
      for (const o of r!.outcomes) {
        if (o.kind === 'guardian') guardiansHit.push(o.guardianId!);
        if (o.kind === 'traces') expect(o.tracesFaction).toBe('shadow');
      }
    }
    expect(guardiansHit.length).toBeGreaterThanOrEqual(2);
    expect(guardiansHit).toContain('bo_qing');
    expect(readStarGuardians(s).materials.traces.shadow).toBeGreaterThan(0);
  });

  it('尊者占星台 40 抽绝对锁中目标且不出废卡', () => {
    let s = baseState({ realmIndex: 5 });
    const sg = readStarGuardians(s);
    s = {
      ...s,
      daoTiers: { ...s.daoTiers, talent_sovereign: 3 },
      starGuardians: {
        ...sg,
        materials: { ...sg.materials, starJade: 40 },
      },
    };
    s = withPatch(s, setVenerableTarget(s, 'hong_lian'));
    const allOutcomes = [];
    for (let i = 0; i < 4; i++) {
      const r = performStarCall(s, 'venerable', 10, () => 0.999);
      expect(r).not.toBeNull();
      s = { ...s, ...r!.nextState };
      allOutcomes.push(...r!.outcomes);
    }
    const hits = allOutcomes.filter((o) => o.kind === 'guardian');
    expect(hits).toHaveLength(1);
    expect(hits[0].guardianId).toBe('hong_lian');
    // 其余 39 抽全为有价值养成资源，无空包
    const mats = allOutcomes.filter((o) => o.kind === 'material');
    expect(mats).toHaveLength(39);
    expect(readStarGuardians(s).owned.hong_lian?.rank).toBe(2); // 尊者天生六转
  });

  it('满阶溢出自动折算 30 天机碎玉，且碎玉可直接兑换指定本体', () => {
    let sg = readStarGuardians(baseState());
    sg = grantGuardianCopy(sg, 'long_gong').sg;
    sg = {
      ...sg,
      owned: {
        ...sg.owned,
        long_gong: { ...sg.owned.long_gong!, rank: MAX_GUARDIAN_RANK },
      },
    };
    const overflow = grantGuardianCopy(sg, 'long_gong');
    expect(overflow.convertedShards).toBe(OVERFLOW_COPY_SHARDS);
    expect(overflow.sg.materials.starShards).toBe(OVERFLOW_COPY_SHARDS);

    // 凑够 90 碎玉直换九转尊者星宿仙尊
    const s = baseState({
      starGuardians: {
        ...overflow.sg,
        materials: { ...overflow.sg.materials, starShards: SHARD_EXCHANGE_COST.venerable },
      },
    });
    const ex = exchangeGuardianWithShards(s, 'xing_su');
    expect(ex).not.toBeNull();
    expect(ex!.outcome.guardianId).toBe('xing_su');
    expect(readStarGuardians({ ...s, ...ex!.nextState }).owned.xing_su?.rank).toBe(2);
    expect(readStarGuardians({ ...s, ...ex!.nextState }).materials.starShards).toBe(0);
  });
});

describe('四层质变养成、100% 无损重铸与轮回逐境解封', () => {
  it('完整走通 L1 转数突破 → L2 本命仙蛊 → L3 仙窍联动(含30次保底卷) → L4 道痕铭刻与无损洗点', () => {
    let sg = readStarGuardians(baseState());
    sg = grantGuardianCopy(sg, 'long_gong').sg;
    sg = {
      ...sg,
      owned: {
        ...sg.owned,
        long_gong: { ...sg.owned.long_gong!, copies: 20 },
      },
      materials: {
        ...sg.materials,
        traces: { court: 999, shadow: 999, domains: 999, rogue: 999 },
        guMortal: 2000,
        guImmortal: 2000,
        guVenerable: 2000,
        apertureMat: APERTURE_CRAFT_COST * (APERTURE_PITY_SELECT + 5),
        sandCyan: 2000,
        sandViolet: 2000,
      },
    };
    let s = baseState({ spiritStones: 5000, starGuardians: sg });

    // L1: 五转(0) -> 七转(4) -> 八转(6) -> 九转一重(7)
    for (let r = 0; r < 7; r++) {
      s = withPatch(s, promoteGuardianRank(s, 'long_gong'));
    }
    expect(readStarGuardians(s).owned.long_gong?.rank).toBe(7);

    // L2: 本命仙蛊 0 -> 30
    s = withPatch(s, upgradeGuardianGu(s, 'long_gong', 10));
    s = withPatch(s, upgradeGuardianGu(s, 'long_gong', 10));
    s = withPatch(s, upgradeGuardianGu(s, 'long_gong', 10));
    expect(readStarGuardians(s).owned.long_gong?.natalGuLevel).toBe(30);

    // L3: 仙窍联动 0 -> 9，验证每 30 次发保底自选卷且可用卷保底直升
    let crafts = 0;
    while (readStarGuardians(s).owned.long_gong!.apertureCount < 9) {
      s = withPatch(s, craftGuardianAperture(s, 'long_gong', false));
      crafts++;
    }
    expect(crafts).toBe(9);
    expect(readStarGuardians(s).owned.long_gong?.apertureCount).toBe(9);

    // 验证 30 次必发自选卷
    let sg2 = readStarGuardians(s);
    sg2 = grantGuardianCopy(sg2, 'chen_yi').sg;
    sg2 = {
      ...sg2,
      owned: { ...sg2.owned, chen_yi: { ...sg2.owned.chen_yi!, rank: 6 } },
      pity: { ...sg2.pity, apertureCraftCount: APERTURE_PITY_SELECT - 1 },
    };
    s = { ...s, starGuardians: sg2 };
    s = withPatch(s, craftGuardianAperture(s, 'chen_yi', false));
    expect(readStarGuardians(s).materials.apertureSelectScrolls).toBe(1);
    s = withPatch(s, craftGuardianAperture(s, 'chen_yi', true));
    expect(readStarGuardians(s).materials.apertureSelectScrolls).toBe(0);
    expect(readStarGuardians(s).owned.chen_yi?.apertureCount).toBe(2);

    // L4: 道痕铭刻 0 -> 60 后花 500 灵石 100% 返还青紫星砂
    const cyanBefore = readStarGuardians(s).materials.sandCyan;
    const violetBefore = readStarGuardians(s).materials.sandViolet;
    s = withPatch(s, engraveGuardian(s, 'long_gong', 30));
    s = withPatch(s, engraveGuardian(s, 'long_gong', 30));
    expect(readStarGuardians(s).owned.long_gong?.engraveLevel).toBe(60);
    expect(readStarGuardians(s).materials.sandCyan).toBeLessThan(cyanBefore);
    expect(readStarGuardians(s).materials.sandViolet).toBeLessThan(violetBefore);

    const stonesBefore = s.spiritStones;
    s = withPatch(s, resetGuardianEngrave(s, 'long_gong'));
    expect(s.spiritStones).toBe(stonesBefore - ENGRAVE_RESPEC_STONES);
    expect(readStarGuardians(s).owned.long_gong?.engraveLevel).toBe(0);
    expect(readStarGuardians(s).materials.sandCyan).toBe(cyanBefore);
    expect(readStarGuardians(s).materials.sandViolet).toBe(violetBefore);
  });

  it('跨轮回永久保留档案，新世低境自动逐段封印并在高境全开', () => {
    let sg = readStarGuardians(baseState());
    sg = grantGuardianCopy(sg, 'bo_qing').sg;
    sg = {
      ...sg,
      owned: {
        ...sg.owned,
        bo_qing: { ...sg.owned.bo_qing!, rank: 8, natalGuLevel: 30, apertureCount: 9, engraveLevel: 60 },
      },
      firstBattleCleared: true,
      merchantGuestId: 'long_gong',
    };
    const oldLife = baseState({ realmIndex: 7, starGuardians: sg });
    const carried = carryStarGuardiansAcrossLife(oldLife);
    expect(carried.owned.bo_qing?.rank).toBe(8);
    expect(carried.owned.bo_qing?.natalGuLevel).toBe(30);
    expect(carried.firstBattleCleared).toBe(false);
    expect(carried.merchantGuestId).toBeNull();

    // 炼气期：封印为五转巅峰、无仙蛊/仙窍/铭刻
    const qiEff = effectiveGuardianProgression({ realmIndex: 1 }, carried.owned.bo_qing!);
    expect(qiEff.rank).toBe(1);
    expect(qiEff.guLevel).toBe(0);
    expect(qiEff.sealed).toBe(true);

    // 炼虚期：全开不封
    const highEff = effectiveGuardianProgression({ realmIndex: 6 }, carried.owned.bo_qing!);
    expect(highEff.rank).toBe(8);
    expect(highEff.guLevel).toBe(30);
    expect(highEff.apertureCount).toBe(9);
    expect(highEff.engraveLevel).toBe(60);
    expect(highEff.sealed).toBe(false);
  });

  it('存档序列化往返保留 starGuardians，且兼容缺失字段的旧档', () => {
    let s = baseState({ realmIndex: 4, immortalSeekTokens: 25 });
    s = withPatch(s, claimStarterStarGift(s));
    const json = serializeSave(s, 1700000100000);
    const parsed = parseSave(json);
    expect(parsed).not.toBeNull();
    expect(parsed!.starGuardians?.starterGiftClaimed).toBe(true);
    expect(parsed!.starGuardians?.materials.guMortal).toBe(20);

    // 旧档不含 starGuardians 字段时不污染字段表，读取层自动平滑补齐默认值
    const stripped = JSON.parse(json);
    delete stripped.starGuardians;
    const legacyParsed = parseSave(JSON.stringify(stripped));
    expect(legacyParsed).not.toBeNull();
    expect(legacyParsed!.starGuardians).toBeUndefined();
    expect(readStarGuardians(legacyParsed!).wishlist.court).toHaveLength(2);
  });
});

describe('诸道映星、预设阵型、星穹棋局与资源脉冲', () => {
  it('星道 4 重开 1 槽、6 重开 2 槽，剑道双分支互斥且孤星破军单刷生效', () => {
    let sg = readStarGuardians(baseState());
    for (const id of ['long_gong', 'feng_jiuge', 'chen_yi', 'xing_su'] as const) {
      sg = grantGuardianCopy(sg, id).sg;
    }
    let s = baseState({
      realmIndex: 7,
      spiritStones: 5000,
      daoTiers: {
        ...createInitialState(1).daoTiers,
        talent_sovereign: 4,
        gear_soul: 3,
        sect_court: 3,
        market_tycoon: 2,
      },
      starGuardians: sg,
    });
    expect(maxReflectionSlots(s)).toBe(1);
    s = withPatch(s, toggleStarReflection(s, 'sword_sync'));
    expect(readStarGuardians(s).activeReflections).toEqual(['sword_sync']);

    // 升级到星道 6 重开 2 槽
    s = { ...s, daoTiers: { ...s.daoTiers, talent_sovereign: 6 } };
    expect(maxReflectionSlots(s)).toBe(2);
    // 剑道两分支互斥：选 sword_lone 自动替掉 sword_sync
    s = withPatch(s, toggleStarReflection(s, 'sword_lone'));
    expect(readStarGuardians(s).activeReflections).toEqual(['sword_lone']);

    // 叠加宗道「万星朝宗」：席位扩至 4，空席触发孤星破军巨额单人加成
    s = withPatch(s, toggleStarReflection(s, 'sect'));
    expect(unlockedGuardianSlots(s)).toBe(4);
    const soloSquad = buildStarBattleSquad(s, { hp: 1000, attack: 100 });
    expect(soloSquad.loneStar.emptySlots).toBe(4);
    expect(soloSquad.loneStar.damageMult).toBeGreaterThan(1.5);
    expect(soloSquad.loneStar.extraSwords).toBe(8);

    // 保存并应用阵型预设
    s = withPatch(s, setActiveGuardians(s, ['long_gong', 'feng_jiuge', 'chen_yi', 'xing_su']));
    s = withPatch(s, saveGuardianPreset(s, 0, '天庭四鸣'));
    s = withPatch(s, setActiveGuardians(s, ['long_gong']));
    s = withPatch(s, applyGuardianPreset(s, 0));
    expect(readStarGuardians(s).activeSquad).toEqual(['long_gong', 'feng_jiuge', 'chen_yi', 'xing_su']);

    // 商道映星雇佣满配客卿
    s = withPatch(s, toggleStarReflection(s, 'sect'));
    s = withPatch(s, toggleStarReflection(s, 'merchant'));
    s = withPatch(s, setActiveGuardians(s, ['long_gong']));
    s = withPatch(s, hireMerchantGuest(s, 'you_hun'));
    expect(s.spiritStones).toBe(5000 - MERCHANT_GUEST_COST);
    const guestSquad = buildStarBattleSquad(s, { hp: 1000, attack: 100 });
    const guest = guestSquad.members.find((m) => m.isGuest);
    expect(guest?.id).toBe('you_hun');
    expect(guest?.guLevel).toBe(20);
  });

  it('星穹棋局 6 关依次通关发奖，爬塔/破境/闭关均有资源脉冲', () => {
    let sg = readStarGuardians(baseState());
    sg = grantGuardianCopy(sg, 'long_gong').sg;
    let s = baseState({ realmIndex: 6, immortalSeekTokens: 0, starGuardians: { ...sg, activeSquad: ['long_gong'] } });
    for (let stage = 1; stage <= 6; stage++) {
      s = withPatch(s, completeStarChessStage(s, stage));
    }
    expect(readStarGuardians(s).chessCleared).toBe(6);
    expect(s.immortalSeekTokens).toBeGreaterThan(0);

    // 脉冲校验
    const tower5 = towerGuardianMilestoneRewards(0, 5);
    expect(tower5.tokens).toBe(5);
    expect(tower5.guMortal).toBe(12);
    const tower45 = towerGuardianMilestoneRewards(44, 45);
    expect(tower45.tokens).toBe(10);
    expect(tower45.factionTickets).toBe(5);
    expect(tower45.starJade).toBe(3);

    expect(realmBreakGuardianTokens(3, 4)).toBe(10);
    expect(realmBreakGuardianTokens(1, 2)).toBe(10);

    const offline = offlineGuardianYield({ ...s, bestTowerWave: 15 }, 8 * 3600);
    expect(offline.tokens).toBeGreaterThan(0);
    expect(offline.guMortal + offline.apertureMat).toBeGreaterThan(0);
  });
});


it.each(STARTER_GUARDIAN_CHOICE_IDS)('旧塔第十关首礼 %s 入首席，首十抽另得一人', id => {
  const before = { ...createInitialState(123), bestTowerWave: 9 };
  expect(canClaimStarterGuardian(before)).toBe(false);
  expect(starPoolUnlocked(before, 'standard')).toBe(false);
  expect(claimStarterGuardianPatch(before, id)).toBeNull();
  const s = { ...before, bestTowerWave: 10 };
  expect(starPoolUnlocked(s, 'standard')).toBe(true);
  expect(claimStarterGuardianPatch(s, 'chen_yi' as typeof id)).toBeNull();
  const picked = withPatch(s, claimStarterGuardianPatch(s, id));
  expect(picked.starGuardians?.owned[id]?.rank).toBe(0);
  expect(picked.starGuardians?.activeSquad).toEqual([id]);
  expect(picked.immortalSeekTokens).toBe(s.immortalSeekTokens + 10);
  expect(picked.daoMastery?.naturalTier.talent_sovereign).toBe(1);
  expect(claimStarterStarGift(picked)).toBeNull();
  expect(claimStarterGuardianPatch(parseSave(serializeSave(picked))!, 'long_gong')).toBeNull();
  const pulled = performStarCall(picked, 'standard', 10, () => .99)!;
  expect(Object.keys(pulled.nextState.starGuardians!.owned)).toHaveLength(2);
  expect(pulled.nextState.daoMastery?.exp.talent_sovereign).toBe(300);
});
it('席位按境界、星道、过关各自开放，封印不改写持有进度', () => {
  const s = createGrandInitialState(100);
  expect([0, 1, 2, 3, 4, 5, 6].map(realmIndex => unlockedGuardianSlots({ ...s, realmIndex }))).toEqual([0, 1, 2, 2, 3, 4, 4]);
  expect(canClaimFirstStarCallGift({ ...s, realmIndex: 1 })).toBe(true);
  const sg = grantGuardianCopy(readStarGuardians(s), 'long_gong').sg;
  const owned = { ...sg.owned.long_gong!, rank: 11, natalGuLevel: 30, apertureCount: 9, engraveLevel: 60 };
  const at = (realmIndex: number, t: number) => ({ ...s, realmIndex, daoTiers: { talent_sovereign: t } });
  expect(unlockedGuardianSlots(at(2, 6))).toBe(4);
  expect(effectiveGuardianProgression(at(3, 4), owned).guLevel).toBe(20);
  expect(effectiveGuardianProgression(at(4, 6), owned).apertureCount).toBe(9);
  expect(effectiveGuardianProgression(at(2, 7), owned)).toEqual({ rank: 11, guLevel: 30, apertureCount: 9, engraveLevel: 60, sealed: false });
  expect(effectiveGuardianProgression({ ...at(2, 0), reincarnationArtifacts: { owned: { star_myriad_seal: 1 }, pendingChoices: [] } }, owned)).toMatchObject({ rank: 4, guLevel: 30 });
});
it('600 关新档不能叠领旧首礼，清空心愿单时十连必得首位且阵营相符', () => {
  const base = { ...createGrandInitialState(123), bestTowerWave: 10 };
  expect(claimStarterStarGift(base)).toBeNull();
  const s = withPatch(base, claimFirstStarCallGiftPatch(base));
  s.starGuardians!.wishlist = { court: [], shadow: [], domains: [], rogue: [] };
  const result = performStarCall(s, 'standard', 10, () => .99)!;
  expect(Object.keys(result.nextState.starGuardians!.owned)).toHaveLength(1);
  const last = result.outcomes.at(-1)!;
  expect(last.kind).toBe('guardian');
  if (last.kind === 'guardian') expect(last.faction).toBe(STAR_GUARDIAN_MAP[last.guardianId!].faction);
});

it.each([{ realmIndex: 0, bestTowerWave: 10 }, { realmIndex: 1, bestTowerWave: 0 }])('首礼只送十令，读档不重领，首抽入阵 $realmIndex', progress => {
  const before = createGrandInitialState(123);
  expect(claimFirstStarCallGiftPatch({ ...before, bestTowerWave: 9 })).toBeNull();
  const s = { ...before, ...progress };
  expect(canClaimStarterGuardian(s)).toBe(false);
  expect(claimStarterGuardianPatch(s, 'long_gong')).toBeNull();
  const patch = claimFirstStarCallGiftPatch(s)!;
  expect(patch).toEqual({ immortalSeekTokens: s.immortalSeekTokens + 10, starterGuardianPicked: true,
    starGuardians: { ...readStarGuardians(s), starterGiftClaimed: true } });
  const loaded = parseSave(serializeSave({ ...s, ...patch }))!;
  expect(claimFirstStarCallGiftPatch(loaded)).toBeNull();
  const pull = performStarCall(loaded, 'standard', 10, () => .99)!;
  expect(pull.nextState.immortalSeekTokens).toBe(s.immortalSeekTokens);
  expect(pull.nextState.starGuardians?.activeSquad).toEqual([pull.outcomes[9].guardianId]);
  expect(pull.nextState.starGuardians?.pity.standardPity).toBe(0);
});

it('单抽累计十次，空心愿覆盖全精英池，指定心愿生效，前九抽已有护道人则不强保', () => {
  let s = { ...createGrandInitialState(100), realmIndex: 1, immortalSeekTokens: 10 };
  for (let n = 0; n < 9; ++n) s = { ...s, ...performStarCall(s, 'standard', 1, () => .99)!.nextState };
  const sg = s.starGuardians!;
  sg.wishlist = { court: [], shadow: [], domains: [], rogue: [] };
  const ids = ELITE_GUARDIAN_IDS.map((_, i) => performStarCall(s, 'standard', 1,
    () => (i + .5) / ELITE_GUARDIAN_IDS.length)!.outcomes[0].guardianId);
  expect(ids).toEqual(ELITE_GUARDIAN_IDS);
  sg.wishlist.shadow = ['bo_qing'];
  expect(performStarCall(s, 'standard', 1, () => .99)!.outcomes[0]).toMatchObject({ guardianId: 'bo_qing', onWishlist: true });
  let roll = 0;
  const early = performStarCall({ ...s, starGuardians: undefined, immortalSeekTokens: 10 }, 'standard', 10, () => roll++ ? .99 : 0)!;
  expect(early.outcomes.filter(o => o.kind === 'guardian')).toHaveLength(1);
  expect(early.nextState.starGuardians?.activeSquad).toEqual([early.outcomes[0].guardianId]);
});
