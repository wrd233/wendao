// Scene-only. This computes a patch, not a command accepting a victory or a seed.
import { ARENA_MASTERS, ARENA_MASTER_MAP, type ArenaPactId, type MasterId } from '../../data/arena';
import { CAVE_LEYLINE_COUNT } from '../../data/formations';
import { TREASURE_POOL, type TreasureItem } from '../../data/gacha';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import type { DrawResultItem } from '../../types/market';
import { pickWeighted, seededRandom } from '../../utils/random';
import { activeArenaPacts, arenaPrestige, arenaStandings, fixedMasterAward, requiresCrownPact } from '../arenaRules';
import { CURATED_OPTION_MAP } from '../curatedPickEngine';
import { equipRelicSlot } from '../gearSetEngine';
import { readLootReceipt } from '../lootReceipt';
import { getItemAvailability } from '../itemAvailability';
import { previewArenaVictory } from '../treasurePreview';
import { awardOrigin23, grantWithOrigin } from './origin23';

/** Eligibility band, not a rolled offer. Shared with the item catalogue overlay. */
export function encounterTowerWindow(dropWave: number | undefined) {
  return dropWave !== undefined && dropWave >= 1 ? {min:Math.max(0,dropWave-5),max:dropWave+17} : null;
}

type Seat = { id: string; purpose: string; weight: number };
type Extra = 'none' | 'material' | 'linked-relic' | 'distinct-choice';
type Eligible = ReturnType<typeof seats>;
export type EncounterDetails = {
  extra: Extra; reason: string; material: number; source: MasterId; fixedGrant: DrawResultItem | null;
  signed: readonly ArenaPactId[]; additionalGrant: DrawResultItem | null; choices: readonly string[]; draws: number;
};

function rung(s: GameState, id: MasterId) {
  const others = ARENA_MASTERS.filter(m => m.tier === ARENA_MASTER_MAP[id].tier && m.id !== id);
  const n = others.filter(m => s.lifeDefeatedMasters.includes(m.id) &&
    (!requiresCrownPact(m.id) || s.daoEvidence.crownedMasters?.includes(m.id))).length + 1;
  return { n, last: n === others.length + 1 };
}

function seats(s: GameState, id: MasterId) {
  // A projected first real copy can occupy the native slot only if the native equip action
  // accepts it, including current trials and teacher loans. A dissolved copy is not farmable.
  const eligible = TREASURE_POOL.filter(item => {
    if (item.kind !== 'relic' || item.upperRealm && !s.ascensionCount) return false;
    const i = item.itemId, cfg = RELIC_MAP[i], frontier = encounterTowerWindow(cfg.dropWave), owned = s.ownedRelics.includes(i);
    if (owned && !s.starterReplicaIds.includes(i) && !s.phantomRelicIds.includes(i) ||
      !owned && s.historicalRelics.includes(i) || s.lives?.students.some(x => x.gift?.id === i)) return false;
    return frontier && s.bestTowerWave>=frontier.min && s.bestTowerWave<=frontier.max &&
      !!equipRelicSlot(owned ? s : { ...s, ownedRelics: [...s.ownedRelics, i] }, cfg.slot, i);
  });
  const master = ARENA_MASTER_MAP[id];
  const slot = master.style === 'sword' ? 'weapon' :
    master.preferredRange < 170 ? 'armor' : master.preferredRange > 260 ? 'artifact' : 'ornament';
  const weight = (x: TreasureItem) => (x.archetype === master.style ? 4 : x.archetype === 'universal' ? 2 : 1) *
    (RELIC_MAP[x.itemId].slot === slot ? 3 : 1);
  return { eligible, weight };
}

function choicePool(s: GameState, { eligible, weight }: Eligible): Seat[] {
  const result: Seat[] = [];
  for (const item of eligible) {
    const id = 'relic:' + item.itemId;
    if (Object.hasOwn(CURATED_OPTION_MAP, id)) result.push({id, purpose: RELIC_MAP[item.itemId].slot, weight: weight(item)});
  }
  // An undiscovered entry grants immediate codex knowledge, never counted as a wearable item.
  for (const o of Object.values(CURATED_OPTION_MAP)) {
    if (o.kind === 'codex' && !s.discoveredCodex.includes(o.targetId)) result.push({id:o.id, purpose:'codex', weight:1});
  }
  return result;
}

export function previewArenaEncounter(s: GameState, masterId: MasterId, pacts: readonly ArenaPactId[] = []) {
  const original = previewArenaVictory(s, masterId, pacts);
  if (!original) return null;
  const r = rung(s, masterId);
  return {
    phase: 'conditional' as const, masterId, fixed: original.fixed, terms: original.terms,
    prior: original.wasPending, pacts: original.pacts, rankWithinTier: r.n,
    opportunity: !original.terms.fullReward ? 'none' : r.last ? 'check-different-uses' :
      r.n % 3 === 0 ? 'check-linked-relic' : 'material',
    // Post-fixed state decides what is actually available; never call a random function or
    // advertise hypothetical candidates, a new box, or facts about the player's tactics.
    rolledIds: null, newBoxes: original.terms.fullReward && r.last && original.wasPending.count === 0 ? null : 0,
    opponentStyle: ARENA_MASTER_MAP[masterId].style, basis: 'opponent-and-distinct-wins' as const,
  };
}

/** Distribution given a genuine eligible win, not a prediction of the world's
 * hidden seat. A voluntary three-way choice is explicitly not a grant. The
 * fixed path may legally settle as a duplicate or a returned old original. */
export function readArenaRelicChance27(s:GameState,id:MasterId,species:string,pacts:readonly ArenaPactId[]=[]) {
  const none=(reason:string)=>({kind:'none' as const,probability:0,numerator:0,denominator:1,reason});
  if (!Object.hasOwn(ARENA_MASTER_MAP,id)||!Object.hasOwn(RELIC_MAP,species)) return none('unknown');
  const fixed=fixedMasterAward(s,id,pacts,(a,item)=>grantWithOrigin(a,item,awardOrigin23(s,'arena',id,'full:fixed')));
  if (!fixed?.terms.fullReward) return none('no-full-entitlement');
  const prize=ARENA_MASTER_MAP[id].reward.prize;
  if (prize?.kind==='relic'&&prize.itemId===species) return {kind:'fixed' as const,
    probability:1,numerator:1,denominator:1,reason:'fixed-award-not-necessarily-new-original'};
  const r=rung(s,id);
  if (!r.last && r.n%3!==0) return none('ordinary-material');
  const after={...s,...fixed.patch}, pool=seats(after,id), row=pool.eligible.find(x=>x.itemId===species);
  if (!row) return none('ineligible-or-unusable');
  if (r.last && !after.pendingCuratedPick && !after.queuedCuratedPicks.length) {
    const options=choicePool(after,pool);
    if (options.length>=3 && new Set(options.map(x=>x.purpose)).size>=2)
      return options.some(x=>x.id==='relic:'+species)
        ? {kind:'choice' as const,probability:null,numerator:0,denominator:0,reason:'possible-seat-and-voluntary-selection'}
        : none('not-a-choice-seat');
  }
  const numerator=pool.weight(row),denominator=pool.eligible.reduce((n,x)=>n+pool.weight(x),0);
  return {kind:'weighted' as const,probability:numerator/denominator,numerator,denominator,reason:'weighted-linked-relay'};
}

function encounterSeed(key: string, s: GameState): number {
  // Immutable world traits diversify sessions. Waiting, taking damage, refreshing and
  // shopping never advance a hidden draw counter or improve a result.
  const births = s.caveLeylines.slice(0,CAVE_LEYLINE_COUNT).map(l => l.row + '/' + l.col + '/' + l.kind).join(',');
  let n = 2166136261;
  for (const ch of key + ':' + births) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return n >>> 0;
}

export function settleArenaEncounter(s: GameState, masterId: MasterId, pacts: readonly ArenaPactId[]) {
  const signed = activeArenaPacts(s, masterId, pacts);
  const origin = (part: string) => awardOrigin23(s, 'arena', masterId, part);
  const detail: EncounterDetails = { source:masterId, extra:'none', reason:'no-new-entitlement',
    material:0, fixedGrant:null, signed, additionalGrant:null, choices:[], draws:0 };
  const fixed = fixedMasterAward(s,masterId,signed,(state,item) => {
    const g = grantWithOrigin(state,item,origin('full:fixed'));
    detail.fixedGrant = g.result;
    return g;
  });
  const patch: Partial<GameState> = { ...fixed?.patch };
  if (!fixed?.terms.fullReward) return { patch, detail };
  const after: GameState = { ...s, ...patch }, r = rung(s, masterId);
  const rng = seededRandom(encounterSeed(origin('full:extra').eventKey,s));
  const draw = () => { detail.draws++; return rng(); };
  if (r.last || r.n % 3 === 0) {
    const pool = seats(after, masterId);
    if (r.last && !after.pendingCuratedPick && !after.queuedCuratedPicks.length) {
      const options = choicePool(after,pool);
      if (options.length >= 3 && new Set(options.map(x=>x.purpose)).size>=2) {
        // Draw ONLY after two distinct useful purposes are known. Exactly three draws, all
        // three offered. An old head or deferred right is never rerolled or discarded.
        const w = (x: Seat) => x.weight;
        const a = pickWeighted(options,w,draw);
        const b = pickWeighted(options.filter(x=>x.purpose!==a.purpose),w,draw);
        const c = pickWeighted(options.filter(x=>x.id!==a.id && x.id!==b.id),w,draw);
        patch.pendingCuratedPick = {optionIds:[a.id,b.id,c.id]};
        detail.choices = patch.pendingCuratedPick.optionIds.slice();
        detail.extra = 'distinct-choice'; detail.reason='two-proven-uses';
        return { patch, detail };
      }
    }
    if (pool.eligible.length) {
      const item = pickWeighted(pool.eligible,pool.weight,draw);
      const g = grantWithOrigin(after,item,origin('full:linked'));
      Object.assign(patch,g.nextState);
      detail.additionalGrant = g.result; detail.extra='linked-relic'; detail.reason='wearable-unheld';
      return { patch, detail };
    }
  }
  // Key the saturation taper to durable discovery, so dissolving a collection can't increase
  // its material income. A fixed duplicate has already been paid in the native fixed path.
  const amount = after.historicalRelics.length >= 32 ? 4 : 16;
  detail.extra='material'; detail.material=amount;
  detail.reason=after.historicalRelics.length>=32?'collection-taper':'ordinary-research';
  patch.relicEssence=after.relicEssence+amount;
  if (patch.relicEssence-after.relicEssence!==amount) {
    // No new economic rule is allowed to consume an existing right on an unrepresentable
    // balance. Reject the complete atomic proposal, including its fixed first-win claim.
    return null;
  }
  return { patch, detail };
}

export function encounterReceipt(before:GameState, after:GameState, detail:EncounterDetails) {
  const grants = [detail.fixedGrant,detail.additionalGrant].filter(x=>x!==null);
  const ledger=readLootReceipt(before,after,{kind:'arena',masterId:detail.source},grants);
  const oldRank=arenaStandings(before), nextRank=arenaStandings(after);
  return { phase:'credited' as const, detail, ledger, newBoxes:ledger.curated.added,
    standing:{before:oldRank.playerRank,after:nextRank.playerRank,prestigeDelta:arenaPrestige(after)-arenaPrestige(before),
      thisLifeFirst:!before.lifeDefeatedMasters.includes(detail.source)&&after.lifeDefeatedMasters.includes(detail.source),
      historicalFirst:!before.defeatedMasters.includes(detail.source)&&after.defeatedMasters.includes(detail.source),
      pactRecordBefore:before.arenaPactClears[detail.source]??0,pactRecordAfter:after.arenaPactClears[detail.source]??0,
      streakBefore:before.daoEvidence.arenaWinStreak??0,streakAfter:after.daoEvidence.arenaWinStreak??0},
    // Only this payment's goods. The catalog distinguishes owning a star core from
    // being able to socket it, and currency from an immediately affordable purchase.
    availability:[
      ...grants.map(g=>getItemAvailability(after,g.kind,g.itemId)),
      ...ledger.amounts.filter(x=>x.delta>0).map(x=>getItemAvailability(after,x.kind,x.id)),
      ...ledger.collection.filter(x=>!x.before&&x.after).map(x=>getItemAvailability(after,x.kind,x.id)),
    ],
    entry:{ openNewChoice: ledger.curated.added===1 && detail.extra==='distinct-choice',
      oldHead:before.pendingCuratedPick?.optionIds.slice()??null, oldDeferred:before.queuedCuratedPicks.slice(),
      currentHead:after.pendingCuratedPick?.optionIds.slice()??null } };
}
