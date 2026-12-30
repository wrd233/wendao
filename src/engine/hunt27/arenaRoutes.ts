// Scene-only. A player may leave the entire earned purse alone. These routes
// exchange a small part of that purse; they are not passive drops or a new roll.
import { ARENA_MASTER_MAP, ARENA_UNLOCK_REALM, type ArenaPactId, type MasterId } from '../../data/arena';
import { HERB_MAP } from '../../data/herbs';
import { REALMS } from '../../data/realms';
import type { GameState } from '../../types/game';
import { activeArenaPacts, arenaMasterUnlocked, arenaVictoryTerms } from '../arenaRules';
import { smithPrice24 } from '../natalCraft/growth/training';

const merchants = [
  ['gu_yinpo', 'corrosive_vine', 'no_ultimate'],
  ['tang_luoyi', 'crimson_ginseng', 'realm_sync'],
  ['shi_wulei', 'scorpion_grass', 'one_sword'],
  ['ning_jizhen', 'jade_dew_orchid', 'twin_masters'],
] as const satisfies readonly (readonly [MasterId, string, ArenaPactId])[];

function offer(s: GameState, [masterId, material, repeatPact]: typeof merchants[number]) {
  const m = ARENA_MASTER_MAP[masterId], herb = HERB_MAP[material];
  const open = s.realmIndex >= ARENA_UNLOCK_REALM && arenaMasterUnlocked(s, masterId);
  const first = !s.lifeDefeatedMasters.includes(masterId);
  const pacts = activeArenaPacts(s, masterId, first ? [] : [repeatPact]);
  const gross = arenaVictoryTerms(s, masterId, pacts.length).stones;
  const stones = 2 * Math.max(herb.sellValue, herb.seedCostStones);
  const stock = s.herbs[material] ?? 0, limit = smithPrice24('directed').units;
  const reserve = REALMS[s.realmIndex]?.breakthroughReq?.spiritStones ?? 0;
  const grossBalance = s.spiritStones + gross, net = gross - stones, after = grossBalance - stones;
  const reason = !open ? 'opponent-locked' : !Number.isSafeInteger(stock) || stock < 0 ? 'invalid-stock' :
    stock >= limit ? 'already-enough' : !first && !pacts.includes(repeatPact) ? 'pact-locked' :
    !Number.isSafeInteger(gross) || gross < stones || !Number.isFinite(after) ||
      s.spiritStones<0 || grossBalance>Number.MAX_SAFE_INTEGER || grossBalance-after!==stones ? 'purse-cannot-pay' : null;
  return {masterId, material, stock, count:1 as const, limit, first, open, ready:reason===null, reason,
    pacts, stones, gross, net, patterns:m.patterns.slice(), style:m.style, range:m.preferredRange,
    breakthroughBudget:{required:reserve, before:s.spiritStones, withoutTrade:grossBalance, after,
      displaced:reserve > 0 && grossBalance >= reserve && after < reserve}};
}

/** An inspectable opportunity; no authority, future draws, or inferred victories. */
export function readArenaRoutes27(s:GameState, material?:string) {
  return merchants.filter(row => material===undefined || row[1]===material).map(row=>offer(s,row));
}
export function readArenaMaterial27(s:GameState, id:MasterId) {
  const row=merchants.find(([master])=>master===id);
  return row ? offer(s,row) : null;
}
export type ArenaOffer27 = NonNullable<ReturnType<typeof readArenaMaterial27>>;

/** Called only by the native victory owner, with the *actual* award patch. A
 * changed quote keeps the complete ordinary purse and never debits another source. */
export function tradeFromVictory27(s:GameState, id:MasterId, signed:readonly ArenaPactId[],
  authorized:ArenaOffer27|null, paid:Partial<GameState>) {
  if (!authorized) return null;
  const q=readArenaMaterial27(s,id);
  if (!q || !q.ready || q.masterId!==authorized.masterId || q.material!==authorized.material ||
    q.stock!==authorized.stock || q.first!==authorized.first || q.gross!==authorized.gross ||
    q.stones!==authorized.stones || q.breakthroughBudget.displaced!==authorized.breakthroughBudget.displaced || q.pacts.length!==signed.length || !q.pacts.every(p=>signed.includes(p)) ||
    paid.spiritStones!==s.spiritStones+q.gross || (paid.herbs?.[q.material]??q.stock)!==q.stock) return null;
  const stockAfter=q.stock+1;
  return {receipt:{masterId:id,material:q.material,count:q.count,stones:q.stones,gross:q.gross,net:q.net,
    first:q.first,pacts:q.pacts.slice(),stockBefore:q.stock,stockAfter},patch:{
      spiritStones:paid.spiritStones-q.stones, herbs:{...s.herbs,...paid.herbs,[q.material]:stockAfter},
      discoveredCodex:[...new Set([...(paid.discoveredCodex??s.discoveredCodex), HERB_MAP[q.material].codexId])],
  } satisfies Partial<GameState>};
}
