// Laboratory only. The running game has no import of this module, economy flag or extra save key.
import { ARENA_MASTER_MAP, ARENA_MASTERS, type ArenaPactId, type MasterId } from '../../data/arena';
import { TREASURE_POOL, type TreasureItem } from '../../data/gacha';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { DuelPatternId } from '../combat/duelPatterns';
import type { EquipmentSlot } from '../../data/gearSets';
import type { GameState } from '../../types/game';
import type { DrawResultItem } from '../../types/market';
import { pickWeighted, seededRandom } from '../../utils/random';
import { activeArenaPacts, recordMasterVictory } from '../arenaRules';
import { queueCuratedPick } from '../curatedPickEngine';
import { grantTreasure } from '../gachaEngine';
import { equipRelicSlot } from '../gearSetEngine';
import { readLootReceipt } from '../lootReceipt';
import { previewArenaVictory, previewCuratedPick } from '../treasurePreview';

export type RewardPolicy = 'existing' | 'direct' | 'encounter';
export type EconomyRevision = 'draft' | 'refit' | 'holdout';
export type Victory = { masterId: MasterId; pacts?: readonly ArenaPactId[]; observedOpening?: DuelPatternId | null };
const rules = {
  draft: { chance: .15, essence: 8, reach: 0, cadence: 4 },
  refit: { chance: .45, essence: 24, reach: 12, cadence: 2 },
  holdout: { chance: .32, essence: 16, reach: 5, cadence: 3 },
} as const;
const noRoll = (): never => { throw new Error('battleRewards: fixed awards consumed an extra roll'); };
const queueProbe = { get optionIds(): never { throw new Error('battleRewards.nativeQueue: read inert probe'); } };

function slotFor(id: MasterId, signed: readonly ArenaPactId[], opening: DuelPatternId): EquipmentSlot {
  if (signed.includes('one_sword')) return 'weapon';
  if (signed.includes('no_ultimate')) return 'armor';
  if (signed.includes('twin_masters')) return 'artifact';
  const m = ARENA_MASTER_MAP[id];
  if (m.style === 'sword') return 'weapon';
  if (opening === 'hazard_zones' || opening === 'expanding_rings' || opening === 'turret_summon') return 'artifact';
  return m.preferredRange < 170 ? 'armor' : 'ornament';
}

/** Do not estimate equip legality from realm, ID order or whether a relic is in the codex. */
function sources(s: GameState, reach: number) {
  return TREASURE_POOL.filter(x => {
    if (x.kind !== 'relic' || x.upperRealm && !s.ascensionCount) return false;
    const cfg = RELIC_MAP[x.itemId], wave = cfg.dropWave;
    // Restrict the aspirational band to reachable fixtures; no end-game relic at the opening.
    if (wave === undefined || wave > s.bestTowerWave + reach || wave < Math.max(1, s.bestTowerWave - 17)) return false;
    // A disciple's gift is theirs: don't use candidate grants to mint a duplicate true copy.
    if (s.lives?.students.some(p => p.gift?.id === x.itemId)) return false;
    const awarded = {...s, ...grantTreasure(s, x).nextState};
    return equipRelicSlot(awarded, cfg.slot, x.itemId) !== null;
  });
}
function loadoutTerms(s: GameState, victory: Victory, revision: EconomyRevision) {
  const {masterId, pacts = []} = victory, master = ARENA_MASTER_MAP[masterId];
  // In the fixed duel engine the first telegraph is exactly patterns[0]. Observing it lets the
  // settlement identify a real move, but killing the opponent before it MUST pay identically.
  if (victory.observedOpening != null && victory.observedOpening !== master.patterns[0])
    throw new Error('battleRewards.firstTelegraph');
  const opening = victory.observedOpening ?? master.patterns[0];
  const tier = ARENA_MASTERS.filter(m => m.tier === master.tier);
  // Count distinct prior full seats of THIS ladder, not all past-life wins or repeated practice.
  const crowns = s.daoEvidence.crownedMasters ?? [];
  const rung = 1 + tier.filter(m => m.id !== masterId &&
    s.lifeDefeatedMasters.includes(m.id) && (m.id !== 'bai_wenshan' && m.tier !== 'xian' || crowns.includes(m.id))).length;
  const signed = activeArenaPacts(s, masterId, pacts);
  return { rung, final: rung >= tier.length, signed, opening, slot: slotFor(masterId, signed, opening),
    style: master.style, tune: rules[revision] };
}

/** Conditional preview; impossible to consume RNG or change inventory here. New options stay unknown. */
export function previewBattleReward(s: GameState, victory: Victory, policy: RewardPolicy,
  revision: EconomyRevision = 'holdout') {
  const fixed = previewArenaVictory(s, victory.masterId, victory.pacts);
  if (!fixed) return null;
  const { rung, final, signed, slot, style, tune, opening } = loadoutTerms(s, victory, revision);
  const mode = !fixed.newBox ? 'no-extra' : policy === 'existing' || policy === 'encounter' && final ? 'choice' :
    policy === 'direct' ? 'chance' : rung % tune.cadence === 0 ? 'linked-item' : 'material';
  return { fixed: fixed.fixed, originalBox: fixed.newBox, prior: fixed.wasPending, mode,
    signed, rung, slot, style, opening, openingObserved: victory.observedOpening != null, chance: mode === 'chance' ? tune.chance : null, material: tune.essence,
    eligibleIdsBeforeFixedAward: mode === 'linked-item' || mode === 'chance' ? sources(s, tune.reach).map(x => x.itemId) : [],
    itemEligibilityRecheckedAfterFixed: true as const, quality: 'candidate' as const };
}

type Extra = 'unchanged' | 'no-extra' | 'old-box-preserved' | 'rare-choice' | 'direct-grant' | 'materials';
type Edit = { action: 'retain' | 'replace' | 'remove' | 'append'; target: string };
export interface RewardResult {
  patch: Partial<GameState> | null;
  extra: Extra; reason: string; draws: number[]; grant: DrawResultItem | null; edits: Edit[];
}
/** Trusted settlement seam, never a request to mint items. Call once inside the existing victory
 * transaction (see the isolated build) or use the ordered test journal below. Preview is separate.
 * Store clue/streak/technique effects are still owned by the original Store. */
export function settleBattleReward(s: GameState, v: Victory, policy: RewardPolicy, seed: number,
  revision: EconomyRevision = 'holdout'): RewardResult {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffff_ffff) throw new RangeError('battleRewards.seed');
  if (!Object.hasOwn(ARENA_MASTER_MAP, v.masterId)) throw new RangeError('battleRewards.masterId');
  const rng = seededRandom(seed), draws: number[] = [];
  const next = () => { const n = rng(); draws.push(n); return n; };
  const edits: Edit[] = [{action:'retain', target:'fixed/crown/pact/equipment/blueprint/fire/core'},
    {action:'retain', target:'prior-head-and-deferred/pity/UP'}];
  function result(patch: Partial<GameState> | null, extra: Extra, reason: string, grant: DrawResultItem | null = null): RewardResult {
    return {patch, extra, reason, draws, grant, edits};
  }
  if (policy === 'existing') return result(recordMasterVictory(s,v.masterId,v.pacts ?? [],next), 'unchanged', 'production');
  // Real native fixed payment; divert precisely ONE extra entitlement into its native lazy queue.
  // No baseline head is rolled and discarded, and never use the dummy head as returned state.
  const afterFixed = recordMasterVictory({...s,pendingCuratedPick:s.pendingCuratedPick ?? queueProbe},v.masterId,v.pacts ?? [],noRoll);
  if (!afterFixed?.queuedCuratedPicks) return result(afterFixed,'no-extra','no-new-entitlement');
  const {queuedCuratedPicks: deferred, ...retained} = afterFixed;
  if (deferred.length !== s.queuedCuratedPicks.length + 1 ||
      s.queuedCuratedPicks.some((x,i)=>deferred[i] !== x) || retained.pendingCuratedPick !== undefined)
    throw new Error('battleRewards.nativeQueue: fixed rules changed');
  const state = {...s,...retained};
  const {rung, final, signed, slot, style, tune} = loadoutTerms(s, v, revision);
  let evaluatedBox: ReturnType<typeof queueCuratedPick> | undefined;
  const box = () => evaluatedBox ??= queueCuratedPick(state, style, next);
  if (policy === 'encounter' && final) {
    const native = box();
    if (native.queuedCuratedPicks) return result({...retained,...native},'rare-choice','deferred-direction-only');
    const all = previewCuratedPick({...state,...native})?.options ?? [];
    // No blind choice just because there are three labels: require at least two distinct
    // immediately usable purposes. A deferred head has no inspectable option list yet.
    const purposes = new Set(all.flatMap(o => {
      if (!o) return [];
      // Codex discovery is the immediate benefit. A dormant seed/blueprint is still
      // real property but not a live alternative to something usable this turn.
      if (o.kind === 'codex') return o.codexAdded.length ? ['codex'] : [];
      if (o.kind === 'relic') return o.availabilityIfClaimed?.equip?.native.canEquip ? [RELIC_MAP[o.targetId].slot] : [];
      return o.availabilityIfClaimed?.canUseNow && o.availabilityIfClaimed.sceneOpen !== false ? [o.kind] : [];
    }));
    if (purposes.size >= 2) return result({...retained,...native},'rare-choice','distinct-immediate-purposes');
  }
  const seek = policy === 'direct' ? next() < tune.chance : final || rung % tune.cadence === 0;
  function nativeInstead(reason: string) {
    return result({...retained,...box()},'old-box-preserved',reason);
  }
  function material(reason: string) {
    // Do not replace an entitlement with an amount silently eaten by an unsafe JS balance.
    const credited = state.relicEssence + tune.essence;
    if (!Number.isFinite(credited) || credited - state.relicEssence !== tune.essence) return nativeInstead('material-precision');

    edits.push({action:'replace',target:'new-curated-entitlement'}, {action:'append',target:'relicEssence'});
    return result({...retained,relicEssence:state.relicEssence + tune.essence},'materials',reason);
  }
  if (!seek) return material('published-material-outcome');
  const items = sources(state,tune.reach);
  if (!items.length) {
    // No legal target is NOT permission to silently reprice an earned item at material value.
    return nativeInstead('no-eligible-item-keep-entitlement');
  }
  const fresh = items.filter(i => !state.ownedRelics.includes(i.itemId) || state.starterReplicaIds.includes(i.itemId) ||
    state.phantomRelicIds.includes(i.itemId));
  const pool = policy === 'encounter' && fresh.length ? fresh : items;
  const weight = (i: TreasureItem) => (i.archetype === style ? 4 : i.archetype === 'universal' ? 2 : 1) *
    (policy === 'encounter' && RELIC_MAP[i.itemId].slot === slot ? (signed.length ? 5 : 3) : 1);
  const item = pickWeighted(pool,weight,next), got = grantTreasure(state,item);
  if (!got.result.isNew) {
    // Compare to the native duplicate conversion, not a hand-maintained rewards table.
    const units = grantTreasure({...state,relicEssence:0,gacha:{...state.gacha,heavenShards:0}},item).nextState;
    if ((got.nextState.relicEssence ?? state.relicEssence) - state.relicEssence !== (units.relicEssence ?? 0) ||
        (got.nextState.gacha?.heavenShards ?? state.gacha.heavenShards) - state.gacha.heavenShards !== (units.gacha?.heavenShards ?? 0))
      return nativeInstead('duplicate-conversion-precision');
  }
  edits.push({action:'replace',target:'new-curated-entitlement'},{action:'append',target:item.itemId});
  return result({...retained,...got.nextState},'direct-grant',fresh.length ? 'encounter-match' : 'native-duplicate-conversion',got.result);
}

export interface RewardFrame extends Victory { number: number; seed: number; source: string }
/** Isolated ordered replay, not persistent or an entitlement authority. No writes on rejection;
 * after reopening a save the caller must restore its separate experiment journal or start a new fork. */
export function replayBattleRewards(initial: GameState, frames: readonly RewardFrame[], policy: RewardPolicy,
  revision: EconomyRevision = 'holdout') {
  let state = initial;
  const sources = new Set<string>();
  const receipts = frames.map((frame,i) => {
    if (frame.number !== i + 1 || !frame.source || sources.has(frame.source)) throw new Error('battleRewards.frame.orderOrSource');
    sources.add(frame.source);
    const step = settleBattleReward(state,frame,policy,frame.seed,revision);
    const after = {...state,...step.patch};
    const loot = readLootReceipt(state,after,{kind:'arena',masterId:frame.masterId},step.grant ? [step.grant] : []);
    state = after;
    return { frame, policy, revision, extra:step.extra,reason:step.reason, edits:step.edits, draws:step.draws,
      earned:loot, grant:step.grant };
  });
  return {state, receipts};
}

/** A private, in-memory single-world journal. Replaying an identical delivered callback returns
 * the first receipt without altering state; reusing its source for another pact or a new seed is
 * rejected. A host must validate an actual completed encounter before appending. This journal
 * is an experiment artifact, not persisted in V21; use the saved frame list to reconstruct it. */
export function createRewardFork(initial: GameState, policy: RewardPolicy, revision: EconomyRevision = 'holdout') {
  let state = initial;
  const frames: RewardFrame[] = [];
  const seen = new Map<string,{key:string;log:ReturnType<typeof readLootReceipt>}>();
  function commit(frame: RewardFrame) {
    const key = JSON.stringify([frame.number,frame.masterId,frame.pacts ?? [],frame.observedOpening ?? null,frame.seed]);
    const prior = seen.get(frame.source);
    if (prior) return prior.key === key ? {status:'replayed' as const,log:prior.log}
      : {status:'conflict' as const,log:null};
    if (!frame.source || frame.number !== frames.length + 1) return {status:'out-of-order' as const,log:null};
    const r = settleBattleReward(state,frame,policy,frame.seed,revision), after = {...state,...r.patch};
    const log = readLootReceipt(state,after,{kind:'arena',masterId:frame.masterId},r.grant ? [r.grant] : []);
    state = after;
    seen.set(frame.source,{key,log});
    frames.push({...frame,pacts:frame.pacts?.slice()});
    return {status:'applied' as const,log};
  }
  return {commit, state:()=>state, frames:()=>frames.map(f=>({...f,pacts:f.pacts?.slice()}))};
}
