import { describe, expect, it, vi } from 'vitest';
import { ARENA_MASTERS, type ArenaPactId, type MasterId } from '../data/arena';
import { MAX_ITEM_REFINE, MAX_ITEM_STARS } from '../data/gacha';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { seededRandom } from '../utils/random';
import { recordMasterVictory } from './arenaRules';
import { useGameStore } from '../store/useGameStore';
import { CURATED_OPTION_MAP, queueCuratedPick, resolveCuratedPick } from './curatedPickEngine';
import { grantTreasure } from './gachaEngine';
import { equipRelicSlot } from './gearSetEngine';
import { resetMortalLife } from './prestigeEngine';
import { createInitialState, parseSave, serializeSave } from './saveEngine';
import { arenaVictoryReceipt, previewArenaVictory, previewCuratedOption, previewCuratedPick } from './treasurePreview';

const time = 1_700_000_000_000;
const fresh = (realmIndex = 4): GameState => ({ ...createInitialState(time), realmIndex });
const trio: [string, string, string] = ['relic:relic_jiuxiao_armor', 'relic:relic_shennian_mask', 'relic:relic_danhuo_robe'];

function withHead(s: GameState, option: string, deferred: GameState['queuedCuratedPicks'] = []): GameState {
  const other = Object.keys(CURATED_OPTION_MAP).filter(id => id !== option);
  return { ...s, pendingCuratedPick: { optionIds: [option, other[0], other[1]] }, queuedCuratedPicks: deferred };
}

function win(s: GameState, masterId: MasterId, pacts: ArenaPactId[] = []) {
  const after = { ...s, ...recordMasterVictory(s, masterId, pacts, seededRandom(142922)) };
  const receipt = arenaVictoryReceipt(s, after, masterId, pacts);
  expect(receipt).not.toBeNull();
  return { after, receipt: receipt! };
}

describe('curated read model', () => {
  it('compares every real option against the resolver before and after collection, including upper-realm options and duplicate codex', () => {
    const s = { ...fresh(8), ascensionCount: 1 };
    const kinds = new Set<string>();
    for (const o of Object.values(CURATED_OPTION_MAP)) {
      kinds.add(o.kind);
      let before = withHead(s, o.id);
      for (let i = 0; i < 2; i++) {
        const v = previewCuratedOption(before, o.id)!;
        const paid = { ...before, ...resolveCuratedPick(before, o.id, seededRandom(4)) };
        expect(v).toMatchObject({ phase: 'if-claimed', optionId: o.id, targetId: o.targetId, kind: o.kind, action: { optionId: o.id } });
        expect(v.availability, o.id).not.toBeNull();
        expect(v.availabilityIfClaimed, o.id).not.toBeNull();
        expect(v.resources.heavenShards).toBe(paid.gacha.heavenShards - before.gacha.heavenShards);
        expect(v.resources.relicEssence).toBe(paid.relicEssence - before.relicEssence);
        expect(v.codexAdded).toEqual(paid.discoveredCodex.filter(id => !before.discoveredCodex.includes(id)));
        if (o.treasure) {
          expect(v.equipmentGrant).toEqual(grantTreasure(before, o.treasure).result);
          expect(v.equipmentGrant?.toStar).toBe((o.kind === 'relic' ? paid.relicStars : paid.techniqueStars)[o.targetId]);
          expect(v.stockAfter).toBe(1);
          if (o.kind === 'relic') {
            const wearable = equipRelicSlot(paid, RELIC_MAP[o.targetId].slot, o.targetId) !== null || equipRelicSlot(paid, 'natal', o.targetId) !== null;
            expect(v.availabilityIfClaimed?.canEquipNow, o.id).toBe(wearable);
          }
        } else if (o.kind === 'codex') {
          expect(v.stockAfter).toBe(Number(paid.discoveredCodex.includes(o.targetId)));
          expect(v.resources.heavenShards).toBe(v.stockBefore ? 3 : 0);
        } else {
          expect(v.stockAfter).toBe(paid.bazaar[o.kind === 'seed' ? 'seeds' : 'blueprints'][o.targetId]);
          expect(v.stockAfter - v.stockBefore).toBe(1);
        }
        before = withHead(paid, o.id);
      }
    }
    expect([...kinds].sort()).toEqual(['blueprint', 'codex', 'relic', 'seed', 'technique']);
  });

  it('projects the real original image at Foundation/Jindan/Yuanying without mixing up slots and schools', () => {
    for (const [realm, expected] of [[2, [false, false, false]], [4, [true, false, true]], [5, [true, true, true]]] as const) {
      const s = fresh(realm);
      const drawn = { ...s, ...queueCuratedPick(s, 'sword', seededRandom(142922)) };
      expect(drawn.pendingCuratedPick?.optionIds).toEqual(trio);
      const v = previewCuratedPick(drawn);
      expect(v.options.map(o => o?.newAndWearable)).toEqual(expected);
      expect(v.options.map(o => RELIC_MAP[o!.targetId].slot)).toEqual(['armor', 'ornament', 'armor']);
      expect(v.options.map(o => o?.stockBefore)).toEqual([0, 0, 0]);
    }
  });

  it('distinguishes saturation, refinement cap, replica recall and phantom restoration', () => {
    const s = fresh(), o = CURATED_OPTION_MAP[trio[0]], id = o.targetId;
    const owned = { ...s, ...grantTreasure(s, o.treasure!).nextState };
    for (const ref of [0, MAX_ITEM_REFINE]) {
      const full = withHead({ ...owned, relicStars: { ...owned.relicStars, [id]: MAX_ITEM_STARS }, relicRefineLevels: { [id]: ref } }, o.id);
      const v = previewCuratedOption(full, o.id)!;
      expect(v.equipmentGrant).toMatchObject({ isNew: false, fromStar: 5, toStar: 5, fromRefine: ref, toRefine: Math.min(10, ref + 1) });
      expect(v.resources).toMatchObject({ relicEssence: 36, heavenShards: 3 });
      expect(v.newAndWearable).toBe(false);
      const paid = resolveCuratedPick(full, o.id)!;
      expect(paid.gacha!.heavenShards).toBe(full.gacha.heavenShards + 3);
      expect(paid.relicEssence).toBe(full.relicEssence + 36);
    }
    expect(previewCuratedOption(withHead({ ...owned, starterReplicaIds: [id] }, o.id), o.id)).toMatchObject({
      convertedReplica: true, equipmentGrant: { isNew: true, recalled: true }, resources: { relicEssence: 0 } });
    expect(previewCuratedOption(withHead({ ...owned, phantomRelicIds: [id] }, o.id), o.id)).toMatchObject({
      equipmentGrant: { isNew: false, brokePhantom: true }, resources: { relicEssence: 18 } });
  });

  it('does not roll, consume or expose the next box; a real subsequent claim consumes exactly three draws', () => {
    const s = { ...fresh(), pendingCuratedPick: { optionIds: trio }, queuedCuratedPicks: ['thunder', null] } satisfies GameState;
    const original = structuredClone(s);
    const empty = fresh();
    const rng = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('unexpected random draw'); });
    try {
      expect(previewCuratedPick(s)).toEqual(previewCuratedPick(s));
      expect(previewCuratedPick(s).deferredDirections).toEqual(['thunder', null]);
      expect(previewCuratedOption(s, trio[0])?.availabilityIfClaimed?.condition.pendingChoice).toBeNull();
      expect(previewCuratedOption({ ...s, queuedCuratedPicks: [] }, trio[0])?.availabilityIfClaimed?.condition.pendingChoice).toBe(false);
      expect(previewCuratedOption(s, 'relic:relic_cloud_sword')).toBeNull();
      expect(previewCuratedOption(s, 'toString')).toBeNull();
      expect(previewArenaVictory(empty, 'lu_qingsong')?.newBox).toEqual({ position: 'head', direction: 'sword', optionIds: null });
      expect(rng).not.toHaveBeenCalled();
    } finally { rng.mockRestore(); }
    expect(s).toEqual(original);
    const next = vi.fn(seededRandom(123));
    resolveCuratedPick(s, trio[0], next);
    expect(next).toHaveBeenCalledTimes(3);
  });

  it('reloads and resets through real V21 paths; the same head is reevaluated in the new life', () => {
    const start = fresh(5);
    const gear = grantTreasure(start, CURATED_OPTION_MAP[trio[0]].treasure!);
    const before = { ...start, ...gear.nextState, pendingCuratedPick: { optionIds: trio }, queuedCuratedPicks: ['thunder'] } satisfies GameState;
    const reload = parseSave(serializeSave(before, time), time)!;
    const next = resetMortalLife(reload, fresh(0), null, 0);
    expect(previewCuratedPick(reload).headOptionIds).toEqual(trio);
    expect(previewCuratedOption(reload, trio[0])?.equipmentGrant?.isNew).toBe(false);
    expect(previewCuratedPick(next)).toMatchObject({ headOptionIds: trio, deferredDirections: ['thunder'] });
    expect(previewCuratedOption(next, trio[0])).toMatchObject({ stockBefore: 0, newAndWearable: false, equipmentGrant: { isNew: true, recalled: true } });
  });
});

describe('master victory: forecast versus credited receipt', () => {
  it('separates first-ever, this-life, parked head and new deferred offer', () => {
    const s = fresh(), lu = win(s, 'lu_qingsong'), repeat = win(lu.after, 'lu_qingsong');
    expect(lu.receipt).toMatchObject({ phase: 'credited', credited: { resources: { spiritStones: 520, immortalSeekTokens: 2 }, prestige: 12,
      starCoresAdded: ['fortune_core'], starCoreGrant: 'new' }, wasPending: { count: 0 }, newBox: { position: 'head', optionIds: trio } });
    expect(repeat.receipt).toMatchObject({ credited: { resources: { spiritStones: 0, immortalSeekTokens: 0 }, prestige: 0,
      starCoresAdded: [], starCoreGrant: 'none' }, newBox: null, wasPending: { count: 1, headOptionIds: trio }, queueNow: { count: 1 } });
    const tang = win(repeat.after, 'tang_luoyi');
    expect(tang.receipt).toMatchObject({ credited: { starCoresAdded: ['spirit_core'] }, newBox: { position: 'deferred', direction: 'thunder', optionIds: null },
      queueNow: { count: 2, headOptionIds: trio, deferredDirections: ['thunder'] } });
    const nextLife = win({ ...lu.after, pendingCuratedPick: null, lifeDefeatedMasters: [] }, 'lu_qingsong');
    expect(nextLife.receipt).toMatchObject({ terms: { firstWin: true, firstEver: false }, credited: { prestige: 0, starCoresAdded: [], starCoreGrant: 'already-owned' } });
  });

  it('distinguishes inert first requests, signed record, repeat terms and conditional crown', () => {
    const s = fresh(8);
    expect(previewArenaVictory(s, 'lu_qingsong', ['no_ultimate'])!.pacts).toEqual([]);
    const first = win(s, 'lu_qingsong');
    const signed = win(first.after, 'lu_qingsong', ['no_ultimate', 'no_ultimate']);
    const repeated = win(signed.after, 'lu_qingsong', ['no_ultimate']);
    expect(signed.receipt).toMatchObject({ pacts: ['no_ultimate'], terms: { newPactRecord: true }, credited: { resources: { spiritStones: 312, immortalSeekTokens: 3, reforgeStones: 2 } }, newBox: null });
    expect(repeated.receipt).toMatchObject({ terms: { newPactRecord: false }, credited: { resources: { spiritStones: 208, immortalSeekTokens: 2, reforgeStones: 1 } }, newBox: null });
    const practice = win(s, 'bai_wenshan');
    expect(practice.receipt).toMatchObject({ terms: { crownRequired: true, newCrown: false, fullReward: false }, newBox: null });
    const crown = win(practice.after, 'bai_wenshan', ['one_sword']);
    expect(crown.receipt).toMatchObject({ terms: { fullReward: true, newCrown: true }, newBox: { position: 'head' }, credited: { prestige: 0 } });
    expect(previewArenaVictory(fresh(0), 'lu_qingsong')).toBeNull();
  });

  it('matches all master awards, including two blueprints, manuals, spirit fire and fixed equipment overflow', () => {
    const s = { ...fresh(8), ascensionCount: 1 };
    for (const master of ARENA_MASTERS) {
      const won = win(s, master.id, ['no_ultimate']);
      expect(won.receipt.credited.starCoresAdded).toEqual(won.after.ownedStarCores.filter(id => !s.ownedStarCores.includes(id)));
      expect(won.receipt.credited.resources.spiritStones).toBe(won.after.spiritStones - s.spiritStones);
      const prize = master.reward.prize;
      if (prize?.kind === 'blueprint') expect(won.receipt.credited.blueprints.map(b => b.id)).toEqual([prize.itemId, ...(master.reward.bonusBlueprint ? [master.reward.bonusBlueprint] : [])]);
      else if (prize) expect(won.receipt.credited.equipmentGrant).toEqual(grantTreasure(s, prize).result);
      if (master.reward.spiritFire) expect(won.receipt.credited.spiritFiresAdded).toContain(master.reward.spiritFire);
    }
    const cap = { ...s, ownedRelics: [...s.ownedRelics, 'relic_cloud_sword'], relicStars: { ...s.relicStars, relic_cloud_sword: 5 } };
    expect(win(cap, 'shi_wulei').receipt.credited).toMatchObject({ resources: { relicEssence: 36, heavenShards: 3 }, equipmentGrant: { toRefine: 1 } });
  });

  it('observes the real Store transition and separates incidental clue awards from the listed fixed payout', () => {
    const prior = useGameStore.getState(), base = fresh(5);
    useGameStore.setState({ ...base, lifeDefeatedMasters: ['lu_qingsong'], defeatedMasters: ['lu_qingsong'],
      daoTiers: { gear_soul: 1, talent_sovereign: 1 }, daoPity: { gear_soul: 3, talent_sovereign: 3 },
      daoEvidence: { ...base.daoEvidence, arenaWinStreak: 1 } });
    const receipts: NonNullable<ReturnType<typeof arenaVictoryReceipt>>[] = [];
    const stop = useGameStore.subscribe((after, before) => {
      if (after.daoEvidence.arenaWinStreak !== (before.daoEvidence.arenaWinStreak ?? 0) + 1) return;
      const receipt = arenaVictoryReceipt(before, after, 'lu_qingsong', ['no_ultimate']);
      if (receipt) receipts.push(receipt);
    });
    try {
      expect(useGameStore.getState().recordMasterVictory('lu_qingsong', ['no_ultimate'])).toBe(true);
      expect(receipts).toHaveLength(1);
      expect(receipts[0]).toMatchObject({ eventEvidence: 'store-victory', newBox: null,
        credited: { starCoreGrant: 'none', resources: { spiritStones: 312, relicEssence: 25 } }, extra: { relicEssence: 25 } });
      expect(receipts[0].extra.starCoresAdded).toHaveLength(1);
    } finally { stop(); useGameStore.setState(prior, true); }
  });

  it('rejects the wrong master, a claim after the event, wrong wallet delta or uncredited first win', () => {
    const before = fresh(), won = win(before, 'lu_qingsong');
    const claimed = { ...won.after, ...resolveCuratedPick(won.after, won.after.pendingCuratedPick!.optionIds[0]) };
    expect(arenaVictoryReceipt(before, claimed, 'lu_qingsong')).toBeNull();
    expect(arenaVictoryReceipt(before, { ...won.after, spiritStones: won.after.spiritStones + 1 }, 'lu_qingsong')).toBeNull();
    expect(arenaVictoryReceipt(before, before, 'lu_qingsong')).toBeNull();
    expect(arenaVictoryReceipt(before, won.after, 'tang_luoyi')).toBeNull();
  });
});
