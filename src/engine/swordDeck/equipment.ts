import { activeTechniqueCombos } from '../../data/gearDepth';
import { GEAR_SETS } from '../../data/gearSets';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { SEAL_NAMES, SET_POWERS, SIGNATURES } from '../../data/swordDeck/signatures';
import type { GameState } from '../../types/game';
import { relicCombatForm, type CombatFormId } from '../combat/combatForm';
import { resolveGearMechanisms } from '../gearMechanisms';
import { inkForms } from '../towerFusion';

const hints = {
  flying_sword: '起手一剑，便可御风。',
  heavy_melee: '得重刃或明王一器，可悟斩岳。',
  thunder_cast: '得雷器、九霄一器或雷法，可悟引雷。',
  venom_aura: '得蛊器、九幽一器或毒经，可悟千蛊。',
  orbit_array: '得星器、周天一器或星法，可悟星轨。',
} satisfies Record<CombatFormId, string>;
const paths = { thunder: 'thunder_cast', poison: 'venom_aura', formation: 'orbit_array' } as const;
const families = { mingwang: 'heavy_melee', jiuyou: 'venom_aura', jiuxiao: 'thunder_cast', zhoutian: 'orbit_array' } as const;

function lineage(tag: string) {
  if (tag === 'thunder' || tag === 'poison' || tag === 'formation') return paths[tag];
}

function relicPath(id: string) {
  const item = RELIC_MAP[id];
  const set = item?.gearSet;
  const family = set === 'mingwang' || set === 'jiuyou' || set === 'jiuxiao' || set === 'zhoutian'
    ? families[set] : undefined;
  return relicCombatForm(id) ?? family ?? lineage(item?.archetype);
}

/** Knowledge remains after a gift or rebirth. A codex preview is not evidence
 * of acquisition; inherited paper replicas are not newly acquired weapons. */
export function swordForms(s: GameState) {
  const learned = new Set<string>(['flying_sword', inkForms[s.towerInk.form], ...s.daoEvidence.weaponForms ?? []]);
  const relics = new Set([...s.historicalRelics, ...s.ownedRelics.filter(id =>
    !s.phantomRelicIds.includes(id) && !s.starterReplicaIds.includes(id))]);
  const books = new Set([...s.historicalTechniques, ...s.unlockedTechniques.filter(id => !s.starterReplicaIds.includes(id))]);
  const pieces = new Map<string, number>();
  let second = s.realmIndex >= 2 || s.towerInk.stance === 'B' || !!s.daoEvidence.combatCombos?.length ||
    s.reincarnationChronicle.some(leaf => leaf.peakRealmIndex >= 2) || activeTechniqueCombos([...books]).length > 0;
  for (const id of relics) {
    const item = RELIC_MAP[id];
    if (!item) continue;
    const set = item.gearSet;
    const form = relicPath(id);
    if (form) learned.add(form);
    if (set) {
      const count = (pieces.get(set) ?? 0) + 1;
      pieces.set(set, count);
      second ||= count >= 2;
    }
    if (!s.starterReplicaIds.includes(id) && !s.phantomRelicIds.includes(id))
      second ||= (s.relicStars[id] ?? 1) > 1 || (s.relicRefineLevels[id] ?? 0) > 0;
  }
  for (const id of books) {
    const form = lineage(TECHNIQUE_MAP[id]?.archetype);
    if (form) learned.add(form);
  }
  // Fifth-rank veterans already earned free secondary-form switches. A V20
  // sword master with the old full seal must likewise keep those choices.
  const master = Math.max(s.daoTiers.gear_soul ?? 0, s.everDaoTiers.gear_soul ?? 0) >= 5 ||
    !!s.legacyV20Privileges?.fullSeals.includes('gear_soul');
  const access = (id: CombatFormId) => ({
    learned: master || learned.has(id), second: master || (learned.has(id) && second), hint: hints[id],
    secondHint: '筑基、真器升星祭炼、成双器或合击，可悟乙式。',
  });
  return {
    flying_sword: access('flying_sword'), heavy_melee: access('heavy_melee'),
    thunder_cast: access('thunder_cast'), venom_aura: access('venom_aura'), orbit_array: access('orbit_array'),
  };
}

/** The exact tower resolver checks actual slots, gifts, replica/phantom
 * strength, lone-sword limits, wildcard inscriptions and virtual sets. Never
 * import the deck or its scripts to show a name in the tower. */
export function swordSeals(s: GameState, preferred?: CombatFormId) {
  const signatures: string[] = [];
  const powers: string[] = [];
  const lines: string[] = [];
  resolveGearMechanisms(s, (_, source, id) => {
    if (source === 'relic' && Object.hasOwn(SIGNATURES, id)) {
      const key = SIGNATURES[id];
      signatures.push(key);
      // The gate has space for a single line. Prioritise its selected art
      // without reordering the actual opening hand or changing the shuffle.
      const line = '佩' + RELIC_MAP[id].name + '，携金简【' + SEAL_NAMES[key] + '】';
      if (preferred && preferred === relicPath(id)) lines.unshift(line);
      else lines.push(line);
    } else if (source === 'set4' && Object.hasOwn(SET_POWERS, id)) {
      const key = SET_POWERS[id];
      powers.push(key);
      lines.push(GEAR_SETS.find(set => set.id === id)!.name + '成套，起手即有【' + SEAL_NAMES[key] + '】');
    }
  });
  return { signatures, powers, lines };
}
