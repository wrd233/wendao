import { previewIdleChest } from '../engine/idleChestEngine';
import { saveSession } from './saveSession';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { grandIdleStonesPerMin } from '../data/grandTower';
import { cultivationGoal } from '../engine/attentionEngine';
import { createInitialState } from '../engine/saveEngine';
import { useWorldStore } from './worldStore';

const DEFAULT_PLAN = { form: 'sword', stance: 'A', auto: true, ecology: true } as const;

function freshSession() {
  const fresh = createInitialState(1_700_000_000_000);
  useWorldStore.setState({
    ...fresh,
    grandTowerScale: undefined,
    domainSegment: undefined,
    minorSubStage: undefined,
    heartDemonGauge: undefined,
    heartDemonFrontier: undefined,
    heartDemonPool: undefined,
    idleChestBank: undefined,
    legacyMigrationFloorCap: undefined,
    saveStatus: 'ready',
    saveEpoch: useWorldStore.getState().saveEpoch + 1,
  });
}

describe('V9 Grand Tower 600 store integration', () => {
  beforeEach(freshSession);

  it.each([false,true])('前台与离线合并封存，不能重复收取，六百关模式 %s', grand => {
    const store = useWorldStore.getState;
    if (grand) store().ensureGrandTower600();
    store().tick(240);
    expect(store().claimIdleChest()).toBeNull();
    store().simulateOfflineHours(1/60);
    expect(previewIdleChest(store()).unitCount).toBe(1);
    const before = store().spiritStones;
    const claimed = store().claimIdleChest()!;
    expect(claimed.stones).toBeGreaterThan(0);
    expect(store().spiritStones).toBe(before + claimed.stones);
    expect(store().claimIdleChest()).toBeNull();
  });

  it('迁入六百关后仍能收取旧匣一次，重置不串账', () => {
    const store = useWorldStore.getState;
    store().tick(310);
    const due = previewIdleChest(store());
    expect(due.unitCount).toBe(1);
    store().ensureGrandTower600();
    expect(previewIdleChest(store())).toMatchObject({unitCount:1,carrySec:10});
    expect(store().claimIdleChest()!.stones).toBeGreaterThanOrEqual(due.stones);
    expect(store().claimIdleChest()).toBeNull();
    store().tick(310);
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key,value),
    });
    try {
      saveSession.load();
      store().hardReset();
      expect(store().saveStatus).toBe('ready');
      expect(store().claimIdleChest()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      saveSession.load();
    }
  });

  it('migrates fresh and legacy saves into grandTowerScale 600', () => {
    const store = useWorldStore.getState();
    expect(store.grandTowerScale).toBeUndefined();
    store.ensureGrandTower600();
    expect(useWorldStore.getState().grandTowerScale).toBe(600);
    expect(useWorldStore.getState().domainSegment).toBe(0);

    // Legacy mid-game state migrates bestTowerWave and preserves floor cap
    const legacy = createInitialState(1_700_000_000_000);
    useWorldStore.setState({
      ...legacy,
      grandTowerScale: undefined,
      realmIndex: 2,
      bestTowerWave: 25,
      towerPeakWave: 25,
      saveStatus: 'ready',
      saveEpoch: useWorldStore.getState().saveEpoch + 1,
    });
    useWorldStore.getState().ensureGrandTower600();
    const migrated = useWorldStore.getState();
    expect(migrated.grandTowerScale).toBe(600);
    expect(migrated.bestTowerWave).toBeGreaterThan(25);
    expect(migrated.legacyMigrationFloorCap).toBeDefined();
  });

  it('enforces grandTowerWorldLimit at domain boundary 1-50 until breakthrough', () => {
    useWorldStore.getState().ensureGrandTower600();
    useWorldStore.setState({
      unlockedSystems: Array.from(new Set([...useWorldStore.getState().unlockedSystems, 'combat'])),
      realmIndex: 0,
      bestTowerWave: 50,
    });
    // Domain 1 cap is 50 -> cannot start 2-1 (stage 51) before breaking through to Domain 2
    expect(useWorldStore.getState().beginGrandChain(DEFAULT_PLAN, 51)).toBeNull();
    // Can still replay 1-50
    const replay = useWorldStore.getState().beginGrandChain(DEFAULT_PLAN, 50);
    expect(replay).not.toBeNull();
    useWorldStore.getState().finishGrandChain('voluntary');
  });

  it('supports heart demon ignite/calm, pending loot boxes, and 5-minute sealed idle chest claims', () => {
    useWorldStore.getState().ensureGrandTower600();
    useWorldStore.setState({
      bestTowerWave: 15,
      spiritStones: 500,
    });

    useWorldStore.getState().igniteHeartDemon(70);
    expect(useWorldStore.getState().heartDemonGauge).toBe(70);
    useWorldStore.getState().calmHeartDemon();
    expect(useWorldStore.getState().heartDemonGauge).toBe(0);

    // Seed idle chest bank with 3 sealed 5-minute units (one double golden crit = +100 bonus) + 25 loose stones + 3 × 5 guaranteed dividend
    useWorldStore.setState({
      idleChestBank: {
        nextUnitSeq: 4,
        carrySec: 30,
        carryBaseStones: 10,
        sealedUnits: [
          { seq: 1, baseStones: 100, crit: 'none' },
          { seq: 2, baseStones: 100, crit: 'double' },
          { seq: 3, baseStones: 100, crit: 'none' },
        ],
        looseStones: 25,
        pendingEssence: 0,
      },
    });
    const beforeClaimStones = useWorldStore.getState().spiritStones;
    const claim = useWorldStore.getState().claimIdleChest();
    expect(claim).not.toBeNull();
    expect(claim!.stones).toBe(125 + 3 * 5);
    expect(claim!.bonusStones).toBe(100);
    expect(useWorldStore.getState().spiritStones).toBe(beforeClaimStones + 125 + 3 * 5);

    // Seed a pending loot box and open it
    useWorldStore.setState({
      heartDemonPool: {
        unlockedStones: 0,
        lockedStones: 0,
        rollingCashMinUsed: 0,
        effectiveMinutes: 10,
        lastGoblinCashMin: -999,
        lastAvatarCashMin: -999,
        qualifiedFrontierClears: 0,
        lastEmbryoMin: -999,
        lastMaterialPackMin: -999,
        pendingBoxes: [{
          id: 'test-box-1',
          kind: 'idle_fortune_box',
          stage: 15,
          rarity: 'gold',
          stones: 300,
          essence: 0,
          label: '金光机缘匣',
        }],
      },
    });
    const beforeBoxStones = useWorldStore.getState().spiritStones;
    const opened = useWorldStore.getState().openGrandLootBox('test-box-1');
    expect(opened).not.toBeNull();
    expect(opened!.id).toBe('test-box-1');
    expect(useWorldStore.getState().spiritStones).toBe(beforeBoxStones + 300);
    expect(useWorldStore.getState().heartDemonPool?.pendingBoxes).toHaveLength(0);
  });

  it('routes cultivationGoal and 以魔炼道 breakthrough through V9 grand progression', () => {
    useWorldStore.getState().ensureGrandTower600();
    const state = useWorldStore.getState();
    const goal = cultivationGoal(state);
    expect(goal.gates.length).toBeGreaterThan(0);

    // Prepare Foundation 2 -> Golden Core lightning breakthrough (realmIndex 3 -> 4) with heartDemonGauge >= 70
    useWorldStore.setState({
      realmIndex: 3,
      domainSegment: 0,
      minorSubStage: 3,
      realmSubStage: 2,
      qi: 1e12,
      spirit: 1e6,
      spiritStones: 1e12,
      bestTowerWave: 150,
      heartDemonGauge: 70,
      unlockedMeridians: ['linghai', 'small_cycle'],
      unlockedSystems: ['meridian', 'combat', 'cave', 'market', 'alchemy'],
    });
    const readyGoal = cultivationGoal(useWorldStore.getState());
    expect(readyGoal.ready).toBe(true);
    expect(readyGoal.requiresLightning).toBe(true);

    useWorldStore.getState().attemptBreakthrough(true);
    const post = useWorldStore.getState();
    expect(post.tribulation).not.toBeNull();
    expect((post.tribulation as { demonRite?: number } | null)?.demonRite).toBe(0.25);
  });
});

describe('chains seamlessly from 1-1 through 1-15, raises idle stones, offers stage-15 weapon, and cashes out voluntarily', { concurrent: false }, () => {
  // One real store session. Never recreate the chain or mint prior rewards.
  beforeAll(() => {
    freshSession();
    useWorldStore.getState().ensureGrandTower600();
    useWorldStore.setState({
      unlockedSystems: Array.from(new Set([...useWorldStore.getState().unlockedSystems, 'combat'])),
    });

    // Ignite heart demon to tier 1 (30) to build pool rewards
    useWorldStore.getState().igniteHeartDemon(30);
    expect(useWorldStore.getState().heartDemonGauge).toBe(30);

    const started = useWorldStore.getState().beginGrandChain(DEFAULT_PLAN, 1);
    expect(started).not.toBeNull();
    expect(started!.setup.floor).toBe(1);
    expect(started!.idleStart).toBe(0);
  });

  it.each(Array.from({ length: 15 }, (_, i) => i + 1))('clears stage %i in order', target => {
    for (let stage = useWorldStore.getState().bestTowerWave + 1; stage <= target; stage++) {
      const lastOutcome = useWorldStore.getState().commitGrandChainStage(stage, true, {
        intrusionKilled: false,
        treasureSlain: stage === 5,
        manual: false,
        plan: DEFAULT_PLAN,
      });
      expect(lastOutcome).not.toBeNull();
      expect(lastOutcome!.won).toBe(true);
      expect(lastOutcome!.newlyCleared).toBe(true);
      expect(lastOutcome!.idleAfter).toBeGreaterThan(lastOutcome!.idleBefore);
      expect(lastOutcome!.nextSetup?.floor).toBe(stage + 1);
    }

    expect(useWorldStore.getState().bestTowerWave).toBe(target);
    if (target !== 15) return;
    const after15 = useWorldStore.getState();
    expect(after15.bestTowerWave).toBe(15);
    expect(grandIdleStonesPerMin(after15.bestTowerWave)).toBeGreaterThan(grandIdleStonesPerMin(1));
    // Stage 15 (1-15) triggers the curated two-weapon offer
    expect(after15.pendingCuratedPick).not.toBeNull();

    const stonesBeforeCashout = after15.spiritStones;
    const finished = useWorldStore.getState().finishGrandChain('voluntary');
    expect(finished).not.toBeNull();
    expect(useWorldStore.getState().spiritStones).toBeGreaterThanOrEqual(stonesBeforeCashout);
  });
});
