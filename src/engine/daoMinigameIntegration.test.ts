import { afterEach, describe, expect, it, vi } from 'vitest';
import { REALMS } from '../data/realms';
import { daoMasteryScale } from '../data/daoAttachment';
import { SAVE_KEY } from '../saveKey';
import { saveSession } from '../store/saveSession';
import { useWorldStore } from '../store/worldStore';
import { daoProofRoute } from '../components/layout/sceneRouting';
import { caveDisclosure, marketDisclosure } from './craftDisclosure';
import { daoTierStatus } from './daoLadderEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { makeHordeSetup } from './towerFusion';
import { createArena, stepArena } from './towerInk';
import { beginCampaign, readCampaignBook, settleCampaign } from './caveDao/campaignBook';
import { firstMap } from './caveDao/campaignRecord';
import { issue, stepDefense, type Defense } from './caveDao/defense';
import { buildCaveDaoSyncPayload } from './caveDao/worldBridge';
import { blank as blankMarket, identity as marketIdentity } from './marketDao/archive';
import { buildMarketDaoSyncPayload, recordWin } from './marketDao/worldBridge';
import type { V3Session } from './marketDao/pokerV3Types';

const NOW = 1_790_200_000_000;

function clearStageOne(g: Defense) {
  for (const [kind, pad] of [['camp', 4], ['sword', 1], ['sword', 3], ['rune', 5], ['cannon', 7]] as const) {
    issue(g, { type: 'build', kind, pad });
  }
  for (let i = 0; i < 60 && g.status === 'playing'; i++) {
    stepDefense(g, 360);
    for (const [kind, pad] of [['sword', 0], ['cannon', 2], ['rune', 6], ['camp', 8]] as const) {
      issue(g, { type: 'build', kind, pad });
    }
    for (const t of [...g.towers]) issue(g, { type: 'upgrade', pad: t.pad });
  }
  return g;
}

describe('四路合拢端到端联调（护山大阵 / 掌眼乘局 → 主存档回流 → 7 重升阶 → 爬塔附身）', () => {
  const originalStore = useWorldStore.getState();

  afterEach(() => {
    useWorldStore.setState(originalStore);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    saveSession.load();
  });

  function mountSave(realmIndex: number, patch: Record<string, unknown> = {}) {
    const files = new Map<string, string>();
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', { locks: { request: (_: string, f: () => unknown) => f() } });
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => files.get(k) ?? null,
      setItem: (k: string, v: string) => { files.set(k, v); },
      removeItem: (k: string) => { files.delete(k); },
    });
    const base = {
      ...createInitialState(NOW),
      realmIndex,
      unlockedSystems: REALMS[realmIndex].unlocksSystems,
      ...patch,
    };
    files.set(SAVE_KEY, serializeSave(base, NOW));
    const loaded = saveSession.load();
    useWorldStore.setState({ ...loaded.state, saveStatus: loaded.saveStatus, saveEpoch: 11 });
    return { files };
  }

  it('护山大阵真实结算 → syncCaveDaoProgress 回流 → 阵道升阶 → 附身入塔 → 5 章图纸幂等', async () => {
    const { files } = mountSave(2);
    const book = readCampaignBook(useWorldStore.getState());
    const game = clearStageOne(beginCampaign(book, 1));
    expect(game.status).toBe('won');

    // 真实调用 settleCampaign，不 mock syncCaveDaoProgress
    const settled = await settleCampaign(book, game);
    expect(settled.error).toBe('');
    expect(settled.syncFailed).toBe(false);

    // 1. 真实战绩已落入主存档与 localStorage
    const afterWin = useWorldStore.getState();
    expect(afterWin.daoEvidence.caveTdStars).toBe(game.stars);
    expect(caveDisclosure(afterWin).defense).toBe(true);
    const reparsed = parseSave(files.get(SAVE_KEY)!, NOW);
    expect(reparsed?.daoEvidence.caveTdStars).toBe(game.stars);

    // 2. 阵道 1 重立即就绪，升阶后可设为爬塔附身
    expect(daoTierStatus(afterWin, 'cave_world').ready).toBe(true);
    expect(useWorldStore.getState().advanceDaoTier('cave_world')).toBe(true);
    expect(useWorldStore.getState().daoTiers.cave_world).toBe(1);
    expect(useWorldStore.getState().setAttachedDao('cave_world')).toBe(true);

    // 3. 阶碑指引直达护山大阵按钮
    const route = daoProofRoute(useWorldStore.getState(), 'cave_world', {
      action: 'practice',
      label: '护山大阵累计星数',
      jumpSystem: 'cave',
    });
    expect(route.anchor).toBe('cave-defense');

    // 4. 全 5 章 + 铁律/禁阵 + 无尽 35 波回流，奇观图纸与器魄 100% 幂等入库，并放大塔内阵道附身
    const fullTrack = firstMap();
    fullTrack.stars.fill(3);
    fullTrack.bossKills.fill(true);
    for (let i = 0; i < 10; i++) {
      fullTrack.heroic[i] = true;
      fullTrack.iron[i] = true;
    }
    fullTrack.endlessWaves[0] = 35;
    const payload = buildCaveDaoSyncPayload(fullTrack);
    expect(payload.chaptersCleared).toBe(5);
    expect(payload.stars).toBe(75);

    const essBefore = useWorldStore.getState().relicEssence;
    useWorldStore.getState().syncCaveDaoProgress(payload);
    const afterFull = useWorldStore.getState();
    expect(afterFull.bazaar.blueprints.wind_bell_pavilion).toBe(1);
    expect(afterFull.bazaar.blueprints.sword_corridor).toBe(1);
    expect(afterFull.bazaar.blueprints.thunder_hall).toBe(1);
    expect(afterFull.relicEssence).toBeGreaterThan(essBefore + 500);
    expect(daoMasteryScale(afterFull, 'cave_world')).toBe(1.40);

    // 二次重传完全幂等（不重复给器魄/灵石，不改存档字节）
    const saveBeforeDup = files.get(SAVE_KEY);
    useWorldStore.getState().syncCaveDaoProgress(payload);
    expect(useWorldStore.getState().relicEssence).toBe(afterFull.relicEssence);
    expect(files.get(SAVE_KEY)).toBe(saveBeforeDup);

    // 5. 带着阵道附身进入锁妖塔：实战阵盘正确生效
    const setup = makeHordeSetup(useWorldStore.getState(), { form: 'sword', stance: 'A', auto: false, attachedDao: 'cave_world' }, 10);
    expect(setup.daoAttach?.dao).toBe('cave_world');
    expect(setup.daoAttach?.masteryScale).toBe(1.40);
    const arena = createArena(setup);
    expect(arena.zones?.some((z) => z.kind === 'dao_array')).toBe(true);
    stepArena(arena, 20);
    expect(arena.daoState?.dao).toBe('cave_world');
  });

  it('掌眼乘局真实回流 → 解锁入口零死锁 → 商道升阶 → 奇珍幂等入库 → 附身入塔', () => {
    const { files } = mountSave(3, { daoEvidence: { lockedPurchase: true } });

    // 1. 筑基圆满购入锁定货品后，掌眼乘局入口自动显露（零死锁）
    expect(marketDisclosure(useWorldStore.getState()).appraisal).toBe(true);
    const route = daoProofRoute(useWorldStore.getState(), 'market_tycoon', {
      action: 'practice',
      label: '掌眼乘局赢下首局（白注 8 坊）',
      jumpSystem: 'market',
    });
    expect(route.anchor).toBe('market-appraisal');

    // 2. 用 W3 真实 recordWin + buildMarketDaoSyncPayload 生成首胜 + 多注码/无尽/特试回流包
    const state = useWorldStore.getState();
    const page = blankMarket(marketIdentity(state, null));
    const mockWin = (patch: Partial<V3Session>): V3Session => ({
      edition: 'spirit_v3',
      phase: 'won',
      seed: 777,
      ante: 8,
      blind: 'boss',
      watch: 24,
      deck: 'lantern',
      stake: 1,
      challenge: null,
      best: 88_000,
      ...patch,
    } as V3Session);

    recordWin(page, mockWin({ stake: 1, deck: 'lantern' }), state.ownedCurios);
    const firstPayload = buildMarketDaoSyncPayload(page);
    useWorldStore.getState().syncMarketDaoProgress(firstPayload);

    const afterFirst = useWorldStore.getState();
    expect(afterFirst.daoEvidence.marketPokerWins).toBe(1);
    expect(afterFirst.ownedCurios).toContain('merchant_weights');
    expect(daoTierStatus(afterFirst, 'market_tycoon').ready).toBe(true);
    expect(useWorldStore.getState().advanceDaoTier('market_tycoon')).toBe(true);
    expect(useWorldStore.getState().daoTiers.market_tycoon).toBe(1);
    expect(useWorldStore.getState().setAttachedDao('market_tycoon')).toBe(true);

    // 3. 继续推进 3/5 档注码与无尽第 10 坊，确认三枚固定奇珍与器魄全数入库且二次重传零增发
    recordWin(page, mockWin({ stake: 3, deck: 'crimson_gold' }), useWorldStore.getState().ownedCurios);
    recordWin(page, mockWin({ stake: 5, deck: 'iron', ante: 10 }), useWorldStore.getState().ownedCurios);
    const laterPayload = buildMarketDaoSyncPayload(page);
    useWorldStore.getState().syncMarketDaoProgress(laterPayload);

    const afterLater = useWorldStore.getState();
    expect(afterLater.ownedCurios).toEqual(expect.arrayContaining(['merchant_weights', 'jade_calculator', 'old_vault_key']));
    expect(afterLater.daoEvidence.marketPokerBestEndless).toBe(10);
    expect(daoMasteryScale(afterLater, 'market_tycoon')).toBeGreaterThan(1.0);
    expect(daoMasteryScale(afterLater, 'market_tycoon')).toBeLessThanOrEqual(1.40);

    const saveBeforeDup = files.get(SAVE_KEY);
    const essBeforeDup = afterLater.relicEssence;
    useWorldStore.getState().syncMarketDaoProgress(laterPayload);
    expect(useWorldStore.getState().relicEssence).toBe(essBeforeDup);
    expect(files.get(SAVE_KEY)).toBe(saveBeforeDup);

    // 4. 带着商道附身入塔：快照注入并确定性运行
    const setup = makeHordeSetup(useWorldStore.getState(), { form: 'sword', stance: 'A', auto: false, attachedDao: 'market_tycoon' }, 10);
    expect(setup.daoAttach?.dao).toBe('market_tycoon');
    expect(setup.daoAttach?.payload.goldRainScale).toBeGreaterThan(0);
    const arena = createArena(setup);
    stepArena(arena, 20);
    expect(arena.daoState?.dao).toBe('market_tycoon');
  });
});
