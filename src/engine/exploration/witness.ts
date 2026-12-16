import { SPIRIT_FIRES } from '../../data/alchemyDepth';
import { PILL_MAP } from '../../data/pills';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { LIFE_DOCTRINES } from '../../data/singularities';
import type { GameState } from '../../types/game';
import { signed } from '../chronicle/livesCarry';
import { favor, keeps } from '../chronicle/tiandaoLens';
import { FOES } from '../chronicle/tiandaoSchema';
import { herbRings } from '../farmEngine';
import { ghostView } from '../ghostMarketEngine';
import { phantomStage } from '../phantomEngine';
import { isSectRelicGifted } from '../sectLegacyEngine';
import type { Memory, Witness } from './model';

function equippedBlade(s: GameState) {
  const id = s.equippedBySlot.weapon;
  return !!id && id !== 'relic_wooden_sword' && RELIC_MAP[id]?.slot === 'weapon' &&
    RELIC_MAP[id].archetype === 'sword' && s.ownedRelics.includes(id) &&
    !s.starterReplicaIds.includes(id) && !isSectRelicGifted(s, id) && phantomStage(s, id) === 4;
}

// Preview selectors see immutable snapshots. Re-read the actual market when
// accepting a choice, even if it appeared in a prior render.
const nights = new WeakMap<NonNullable<GameState['bazaar']['ghost']>, { market: boolean; snub: boolean }>();

/** Read only the last actual market night; a mere visit does not count. */
function acrossWater(s: GameState, preview: boolean) {
  const night = s.bazaar.ghost;
  if (!night || typeof night !== 'object' || Array.isArray(night)) return { market: false, snub: false };
  const old = preview && nights.get(night);
  if (old) return old;
  const view = ghostView({ ...s, bazaar: { ...s.bazaar, gathering: undefined } }, 0);
  const facts = {
    market: !view.corrupt && view.lots.some(l => l.inspected),
    snub: !view.corrupt && view.grudges.some(g => FOES.some(f => f === g.foe)),
  };
  if (preview) nights.set(night, facts);
  return facts;
}

function authored(s: GameState) {
  // A true signature, never a stock formula, a draft or a borrowed copy.
  return signed(s).some(r => !!r.authored && Object.hasOwn(PILL_MAP, r.id) && !PILL_MAP[r.id].battleOnly &&
    typeof r.name === 'string' && /^[\p{L}\p{N}·]{1,6}$/u.test(r.name) && (r.note === 'warm' || r.note === 'clear')) ||
    !!s.lives?.history.some(leaf => leaf.recipes.some(r => r.authored !== false));
}

export function witnessOf(s: GameState, memories: Memory[], preview = false): Witness {
  const earlier: Witness['earlier'] = {};
  for (const m of memories) if (m.act === 'core') earlier[m.id] = m.choice;
  const past = s.lives?.history.flatMap(leaf => leaf.students) ?? [];
  const pupils = [...s.lives?.students ?? [], ...past];
  // Opening another market replaces the nightly deals. Plucking a plant
  // starts its rings over. If we saw either event in a completed scene we
  // still know it happened. Never infer it from inventory or a visited shop.
  const remembered = (fact: 'market' | 'snub' | 'plant' | 'favor') => memories.some(m => m.witness[fact]);
  const night = acrossWater(s, preview);
  const pond = s.towerInk.discoveries, flame = s.spiritFire;
  return {
    life: s.reincarnationCount + 1,
    realm: s.realmIndex,
    dao: Object.hasOwn(LIFE_DOCTRINES, s.lifeDoctrine) ? s.lifeDoctrine : 'free',
    form: s.towerInk.form,
    sword: s.daoTiers.gear_soul ?? 0,
    alchemy: s.daoTiers.alchemy_sage ?? 0,
    array: s.daoTiers.cave_world ?? 0,
    blade: equippedBlade(s),
    duel: s.lifeDefeatedMasters.includes('lu_qingsong') || s.defeatedMasters.includes('lu_qingsong'),
    fire: (!!flame && Object.hasOwn(SPIRIT_FIRES, flame) && s.spiritFires.includes(flame)) ||
      (s.daoEvidence.fireBrews ?? 0) > 0,
    recipe: authored(s),
    plant: remembered('plant') || keeps(s).some(p => herbRings(p.keptSec).years >= 1000),
    favor: remembered('favor') || favor(s, 'herbalist') > 0 || favor(s, 'taoist') > 0,
    market: night.market || remembered('market'),
    snub: night.snub || remembered('snub'),
    gift: pupils.some(p => !!p.gift && RELIC_MAP[p.gift.id]?.archetype === 'sword'),
    taught: pupils.some(p => !!p.recipe),
    past: past.length > 0,
    ascended: s.ascensionCount > 0,
    root: pond.includes('root'),
    frost: pond.includes('frost'),
    return: pond.includes('return'),
    earlier,
  };
}
