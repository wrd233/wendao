// Request-only source map. No combat, RNG, prices, item IDs or entitlements are invented here.
import type { GameState } from '../../types/game';
import { isStock, ore } from '../../data/natalCraft/lifetimeGrowth/templates';
import { availableTargets, suppressionYield } from '../towerSuppression';
import { readBattlePursuit } from './pursuit24';
import { readHunt26, readMaterialRoutes25 } from './sources25';
export { readHunt26 };

/** Exact, ordinary and alternative sources; discovery is not physical ownership or a settled reward. */
export function readForgeSources26(state:GameState,species:string) {
  if(!isStock(species)) return null;
  const material=ore[species], routes=readMaterialRoutes25(state,material);
  if(!routes) return null;
  return {species,material,equipment:readBattlePursuit(state,species),routes,
    hunts:availableTargets(state).filter(f=>suppressionYield(f).material===material).flatMap(f=>{const q=readHunt26(state,f);return q?[q]:[];})};
}
