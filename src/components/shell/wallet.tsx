import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { MAX_ITEM_STARS } from '../../data/gacha';
import { HERB_MAP } from '../../data/herbs';
import { PILL_MAP } from '../../data/pills';
import { IMMORTAL_REALM_INDEX, realmForState } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { alchemyPrivileges, herbBill, isKnownRecipe } from '../../engine/alchemyEngine';
import { evaluateDisclosureNode, isGearSubTabUnlocked } from '../../engine/disclosureEngine';
import { body23, readLifetime } from '../../engine/natalCraft/lifetime/core';
import { enhanceCapFor, trainingPrice24 } from '../../engine/natalCraft/growth/training';
import { alchemyFireUnlocked } from '../../engine/progressionUnlocks';
import { getEffectiveCapsWithDao } from '../../engine/realmCapEngine';
import { breakthroughGates } from '../../engine/tribulationEngine';
import type { GameState, SystemId } from '../../types/game';
import { useWorldStore } from '../../store/worldStore';

type Goal = { kind: 'recipe' | 'weapon'; id: string };
type Selection = { target?: Goal; hidden?: string };
interface Gap {
  key: string;
  action: string;
  material: string;
  need: number;
  have: number;
  destination: SystemId;
  link: string;
}

const WalletContext = createContext<Selection & { select: (goal: Goal) => void; hide: (key: string) => void }>({
  select: () => {}, hide: () => {},
});
export const useWallet = () => useContext(WalletContext);

// Pins are ephemeral. Only remember the original object, never its amount or a past price.
export function WalletProvider({ children }: { children: ReactNode }) {
  const scope = useWorldStore(s => [s.saveEpoch, s.reincarnationCount, s.ascensionCount].join('/'));
  const [choice, set] = useState<Selection & { scope: string }>({ scope });
  const select = useCallback((target: Goal) => set({ scope, target }), [scope]);
  const hide = (hidden: string) => set({ ...choice, scope, hidden });
  return <WalletContext.Provider value={{ ...(choice.scope === scope ? choice : {}), select, hide }}>
    {children}
  </WalletContext.Provider>;
}

export function stoneBudget(state: GameState) {
  if (state.realmIndex >= IMMORTAL_REALM_INDEX) return null;
  const price = realmForState(state).breakthroughReq.spiritStones;
  if (price == null) return undefined;
  const held = Math.min(state.spiritStones, price);
  return { price, held, missing: price - held, spare: state.spiritStones - held };
}

export function growingWeapon(state: GameState, selected?: string) {
  if (!evaluateDisclosureNode(state, 'gear_enhance_main').unlocked) return;
  const book = readLifetime(state);
  const maxStars = Math.min(MAX_ITEM_STARS, getEffectiveCapsWithDao(state).weaponStarCap);
  const starOpen = isGearSubTabUnlocked(state, 'forge');
  const priority = (id: string) => id === selected ? 0 : id === book.slots.weapon ? 1 : 2;
  const candidates = book.items.filter(o => body23(o) && o.form === o.species && RELIC_MAP[o.species]?.slot === 'weapon')
    .sort((a, b) => priority(a.id) - priority(b.id) || a.id.localeCompare(b.id));
  for (const o of candidates) {
    const level = o.enhance ?? 0;
    const cap = enhanceCapFor(o, state);
    const star = level >= cap;
    if (star && (!starOpen || o.stars >= maxStars)) continue;
    const cost = star ? trainingPrice24('star', o.stars + 1) : trainingPrice24('enhance', level + 1);
    const name = o.name || (o.species === 'relic_wooden_sword' ? '青竹剑' : RELIC_MAP[o.species].name);
    return { id: o.id, name, level, cap, star, cost, stars: o.stars };
  }
}

export function currentGap(s: GameState, weapon: ReturnType<typeof growingWeapon>, target?: Goal): Gap | undefined {
  if (target?.kind === 'recipe') {
    const recipe = PILL_MAP[target.id];
    if (!evaluateDisclosureNode(s, 'alchemy_furnace').unlocked || !isKnownRecipe(recipe, s.learnedRecipes)
        || s.alchemy.selectedRecipeId !== target.id) return;
    const p = alchemyPrivileges(s);
    const fire = alchemyFireUnlocked(s) ? s.spiritFire ?? undefined : undefined;
    const row = herbBill(recipe, s.herbs, p.saveHerb, fire, p.deepMaterials).find(r => r.owned < r.need);
    if (row) return { key: 'recipe:' + recipe.id, action: recipe.name, material: HERB_MAP[row.id].name,
      need: row.need, have: row.owned, destination: 'cave', link: '去洞府看灵田' };
    return;
  }
  if (target || s.tracking === 'gear') {
    if (!weapon || (target && target.id !== weapon.id)) return;
    const common = { key: 'weapon:' + weapon.id, action: weapon.name + (weapon.star ? '升星' : '淬锋'),
      destination: 'combat' as const, link: '去塔前看产出' };
    if (weapon.cost.stones > s.spiritStones) return { ...common, material: '灵石', need: weapon.cost.stones, have: s.spiritStones };
    if (weapon.star && weapon.cost.essence > s.relicEssence)
      return { ...common, material: '器魄', need: weapon.cost.essence, have: s.relicEssence };
    return;
  }
  if (s.tracking !== 'gates' && s.tracking !== 'main') return;
  const missing = breakthroughGates(s).filter(g => g.current < g.required);
  if (!missing.length || missing.some(g => !['灵气', '灵石', '神识'].includes(g.label))) return;
  const first = missing[0];
  const stones = first.label === '灵石';
  return { key: ['gate', s.realmIndex, s.domainSegment, s.minorSubStage].join('/'), action: '破境',
    material: first.label, need: first.required, have: first.current,
    destination: stones ? 'combat' : 'meridian', link: stones ? '去塔前看产出' : '去看破境条件' };
}
