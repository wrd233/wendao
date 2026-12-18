import { Array_isArray, JSON_parse, JSON_stringify, Math_imul, Math_max, Number_isFinite, Number_isSafeInteger, Object_entries, Object_hasOwn, Object_keys } from '../data/natalCraft/builtinRules';
import { K_abyssBestWave, K_ascensionCount, K_battlePillSlots, K_bestTowerWave, K_blockedBossWave, K_charCodeAt, K_clones, K_controlledVeins, K_equippedRelics, K_equippedTechniques, K_every, K_filter, K_immortalRank, K_imprintedSweepWave, K_includes, K_length, K_mainTechniqueId, K_realmIndex, K_reincarnationCount, K_relicEssence, K_schemaVersion, K_slots, K_spirit, K_spiritStones, K_split, K_startsWith, K_towerAuto, K_towerInk, K_towerStartWave, V_boolean, V_legacyV20Privileges, V_object, V_towerAuto } from '../data/natalCraft/compactKeys';
import { HERB_MAP } from '../data/herbs';
import { PILL_MAP } from '../data/pills';
import { RELIC_MAP, TECHNIQUE_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { createInitialState, migrateV20ToV21, parseSave } from './saveEngine';
import { initialTowerInk } from './towerInkState';

// There was no V19 -> V20 migration in the release parser. These are the
// *actual* serializer keys at c1edf8a0d909a62c5655350fd0e77c314155ee48.
// Reject partial and re-labelled newer saves rather than guess what to keep.
// Start from the trusted current initializer, never from keys supplied by an imported
// file. This compact version delta is checked against the frozen *complete* V19 schema;
// a future V21 field added in the wrong place fails closed instead of accepting the wrong backup.
// The full field-by-field equality check and exact historical serializer fixture are in historicalSave.test.ts.
const afterV19 = new Set([
  'lives tiandao relicLifetime retreatIntent leylineLevel swordVaultLevel pillRefinedEssence combinedFinePills pillRefinedCounts pillTributeCounts',
  'discipleTraining retreatBonusQi bossInsightLevels bossBreakStacks bossBreakProgressSec towerManualFirstClears lifeManualTowerWave goldenCoreCombatProof sweepRelicPity sweepProgressSec',
  'sweepSerial caveStoneCarry dispatchStoneCarry caveStoneOverflow dispatchStoneOverflow starDust starDustLevel starDustProgressSec longevityEssenceOpens caveCare',
  'idleClock immortalReforge towerInk sectRts sectTeaching sectSteles sectLegacyPending sectLegacySupplies sectLegacyElders sectCauldronLife',
  'hereditaryVeinId sectTournament tracking crossRealmRecords swordGrimoire equippedGrimoire tamedSwordSpirits boundSwordSpirits swordBreakerStance swordTrials',
  V_legacyV20Privileges
].join(' ')[K_split](' '));
function historicalFields(base:GameState):Set<string>|null {
  const names=Object_keys(base)[K_filter](k=>!afterV19.has(k)).sort();
  const description=JSON_stringify(names);
  let stamp=2166136261;
  for(let i=0;i<description[K_length];i++)stamp=Math_imul(stamp^description[K_charCodeAt](i),16777619);
  return names[K_length]===172&&(stamp>>>0)===3933199743?new Set(names):null;
}
const earlierOmissions = new Set(['starIdleProgressSec', 'starIdlePointsEarned', V_towerAuto]);
const validQuantity = (n: number) => Number_isSafeInteger(n) && n >= 0;

function validHistorical(data: GameState, base: GameState) {
  const historical=historicalFields(base);
  if (!historical || Object_keys(data).some((key) => !historical.has(key))) return false;
  for (const field of historical) {
    if (earlierOmissions.has(field) && !Object_hasOwn(data, field)) continue;
    const key = field as keyof GameState;
    const sample = base[key];
    const value = data[key];
    if (value === undefined || (typeof sample === 'number' && !Number_isFinite(value)) ||
      (typeof sample === V_boolean && typeof value !== V_boolean) ||
      (Array_isArray(sample) && !Array_isArray(value)) ||
      (sample && typeof sample === V_object && !Array_isArray(sample) &&
       (!value || typeof value !== V_object || Array_isArray(value)))) return false;
  }
  if (![data[K_bestTowerWave], data.towerPeakWave, data.towerRewardWave, data.towerTokenWave,
    data[K_imprintedSweepWave], data[K_abyssBestWave], data[K_realmIndex], data[K_reincarnationCount], data[K_ascensionCount],
    data[K_immortalRank]][K_every](validQuantity) || data[K_imprintedSweepWave] > data[K_bestTowerWave] ||
    data.towerRewardWave > Math_max(data.towerPeakWave, data[K_abyssBestWave]) ||
    (data[K_towerStartWave] !== null && (!validQuantity(data[K_towerStartWave]) || !data[K_towerStartWave])) ||
    data.qi < 0 || data[K_spirit] < 0 || data[K_spiritStones] < 0 || !Array_isArray(data[K_clones][K_slots]) ||
    !Array_isArray(data.sect.disciples) || !Array_isArray(data.sect[K_controlledVeins]) ||
    !Array_isArray(data.bazaar[K_slots]) || data[K_battlePillSlots][K_length] !== 2 ||
    data[K_battlePillSlots].some((id) => id !== null && !PILL_MAP[id]?.battleOnly) ||
    !data[K_equippedRelics][K_every]((id) => Object_hasOwn(RELIC_MAP, id)) ||
    !data[K_equippedTechniques][K_every]((id) => Object_hasOwn(TECHNIQUE_MAP, id)) ||
    (data[K_mainTechniqueId] !== null && !Object_hasOwn(TECHNIQUE_MAP, data[K_mainTechniqueId])) ||
    Object_entries(data.pills).some(([id, n]) => !Object_hasOwn(PILL_MAP, id) || !validQuantity(n)) ||
    Object_entries(data.herbs).some(([id, n]) => !Object_hasOwn(HERB_MAP, id) || !validQuantity(n))) return false;
  const auto = data[K_towerAuto];
  if (auto && (typeof auto.enabled !== V_boolean || !['push', 'farm'][K_includes](auto.mode) ||
    !validQuantity(auto.currentWave) || !Number_isFinite(auto.progressSec) || auto.progressSec < 0 ||
    (auto[K_blockedBossWave] !== null && !validQuantity(auto[K_blockedBossWave])) ||
    [auto.bankedLoot.herbs, auto.bankedLoot[K_relicEssence], auto.bankedLoot[K_spiritStones]]
      .some((n) => !Number_isFinite(n) || n < -1e-8 || n >= 1))) return false;
  return true;
}

/** Read only. The session keeps the original bytes until a compare-and-swap save succeeds.
 * No write is attempted by this reader, including on corrupt historical records. */
export function readGameBackup(code: string, now = Date.now()): { state: GameState; historical: boolean } | null {
  try {
    const raw = code.trimStart()[K_startsWith]('{') ? code :
      new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(code.trim()), (c) => c[K_charCodeAt](0)));
    const data = JSON_parse(raw) as GameState | null;
    if (data?.[K_schemaVersion] !== 19) {
      const state = parseSave(raw, now);
      return state ? { state, historical: false } : null;
    }
    const base = createInitialState(now);
    if (!validHistorical(data, base)) return null;
    const upgraded = migrateV20ToV21({
      ...base, ...data, [K_clones]: { ...base[K_clones], ...data[K_clones] },
      [K_towerAuto]: { ...base[K_towerAuto], ...data[K_towerAuto] },
      [K_towerInk]: { ...initialTowerInk(), started: data[K_bestTowerWave] > 0 },
    });
    // Recheck the expanded state against the current validator. Do not
    // manufacture any historical conquests from a floor or paid milestone.
    const state = parseSave(JSON_stringify(upgraded), now);
    return state ? { state, historical: true } : null;
  } catch {
    return null;
  }
}
