/** Consumer-facing projection, loaded with the item detail, not the cold mountain.
 * Every selector takes a physical ID. A species, name, future drawing or projection is not a claim. */
import type { GameState } from '../../../types/game';
import { RELIC_MAP } from '../../../data/relicsAndTechniques';
import { isStock, matrix } from '../../../data/natalCraft/lifetimeGrowth/templates';
import { readOriginalJourney24 } from '../../natalCraft/lifetime/journey';
import { readLifetime } from '../../natalCraft/lifetime/core';
import { CARRIERS, type Species } from '../../natalCraft/combat/carriers';
import { quoteForge23 } from '../../natalCraft/combat/formalForge';
import { forgeAuthority23, forgeGeometry23, forgeOccupancy23, readFittedBuild } from '../../natalCraft/combat/fitted';
import { readTraditionalProgress25 } from '../../natalCraft/growth/milestone';
import { wornOriginals23 } from '../../natalCraft/growth/battle';
import type { Shape } from '../../natalCraft/combat/shaping';

export function readOriginalAppearance25(s: GameState, id: string, draft?: { shape: Shape; sources?: readonly string[] }) {
  const b = readLifetime(s), item = b.items.find(row => row.id === id);
  if (!item) return null;
  const journey = readOriginalJourney24(s, id)!;
  const catalog = RELIC_MAP[item.species], body = Object.hasOwn(CARRIERS, item.species) ? CARRIERS[item.species as Species] : null;
  const fitted = readFittedBuild(s), worn = wornOriginals23(s.relicLifetime ? s : { ...s, relicLifetime: b });
  const active = fitted?.objectId === id ? { shape: fitted.shape, sources: fitted.sources, occupied: fitted.occupancy } : null;
  const offer = draft ? quoteForge23(s, id, draft.shape, 'appearance-preview', draft.sources) : null;
  const installed = item.installed, settled = s.relicLifetime;
  const actual = settled?.items.find(o => o.id === id);
  const inactiveReason = !installed ? 'no-installed-plan' : active ? null : settled && actual
    ? forgeAuthority23(s, settled, actual) ?? forgeGeometry23(item.species, installed.shape, installed.sources)
      ?? (installed.sources.some(r => !item.scars.some(x => x.id === r && x.choice === 'taken')) ? 'source-not-taken' : null)
    : null;
  return { version: 1 as const, id, species: item.species, phase: item.phase, owner: item.owner, holder: item.holder,
    form: item.form, slot: catalog?.slot ?? null, rarity: catalog?.rarity ?? null, material: isStock(item.species) ? matrix[item.species] : null,
    name: item.name ?? null, innate: item.innate, used: item.used, worn: worn.some(row => row.id === id),
    contract: { current: b.contract === id, witnessed: item.bonded === true },
    growth: { enhancement: item.enhance ?? 0, stars: item.stars, refinement: item.refine, spiritExp: item.spirit,
      quality: item.quality ?? 0, consecration: item.forge, inscription: item.inscription ?? null, affixes: item.affixes ?? null,
      swordSpirit: item.swordSpirit ?? null },
    progression: readTraditionalProgress25(s, id), journey, carrier: body && { body: body.body, capacity: body.capacity, triggers: [...body.triggers] },
    // A stored plan may persist while unequipped / projected. Only "active" can supply this real battle.
    installed: installed ?? null, active, inactiveReason,
    quote: offer && { objectId: offer.object, geometry: forgeGeometry23(item.species, offer.shape, offer.sources),
      occupied: body && !forgeGeometry23(item.species, offer.shape, offer.sources) ? forgeOccupancy23(offer.shape) : null,
      payable: offer.ok, refusal: offer.reason ?? null, materials: offer.cost, sources: offer.sources },
  };
}
