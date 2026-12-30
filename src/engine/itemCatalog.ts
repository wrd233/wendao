// Scene-only read model. Do not import into initial-state, save codecs or the app shell.
import { SPIRIT_FIRES } from '../data/alchemyDepth';
import { ARENA_MASTERS } from '../data/arena';
import { MAIN_QUEST, STORY_CHAPTERS } from '../data/mainQuest';
import { SIDE_QUESTS } from '../data/sideQuests';
import { BAZAAR_PRODUCT_MAP, type BazaarProduct } from '../data/bazaar';
import { CAVE_BUILDINGS } from '../data/buildings';
import { CODEX_ENTRIES } from '../data/codex';
import { CURIOS, SYNTHESIS_RECIPES } from '../data/curios';
import { TECHNIQUE_TREASURE_RARITIES, TREASURE_POOL } from '../data/gacha';
import type { RelicSlot } from '../data/gearSets';
import { GLOSSARY, type GlossaryId } from '../data/glossary';
import { HERBS } from '../data/herbs';
import { PILLS } from '../data/pills';
import { RELICS, TECHNIQUES } from '../data/relicsAndTechniques';
import { STAR_CORES, TOWER_STAR_CORES, starCoreCodexId } from '../data/starCores';
import type { ArchetypeTag, GameState, SystemId } from '../types/game';
import type { MarketRarity } from '../types/market';
import { arenaPrestige } from './arenaRules';
import { CURATED_OPTION_MAP } from './curatedPickEngine';

export type ItemKind = 'relic' | 'technique' | 'herb' | 'pill' | 'resource' | 'seed' | 'blueprint' |
  'codex' | 'scroll' | 'curio' | 'star-core' | 'spirit-fire' | 'offer';
export interface ItemRef { readonly kind: ItemKind; readonly id: string }
export type ItemUnit = 'piece' | 'manual' | 'plant' | 'pill' | 'seed' | 'plan' | 'entry' | 'page' |
  'point' | 'stone' | 'drop' | 'token' | 'shard' | 'chest' | 'offer';
export interface ItemIdentity extends ItemRef {
  readonly name: string | null;
  readonly slot: RelicSlot | null;
  readonly archetype: ArchetypeTag | null;
  readonly rarity: MarketRarity | null;
  readonly unit: ItemUnit;
  readonly artKey: string | null;
  readonly glossaryKey: GlossaryId | null;
  readonly codexId: string | null;
  readonly sourceKey: string;
  readonly sources: readonly string[];
  readonly uses: readonly string[];
  readonly marketOffers: readonly string[];
  readonly curatedOptionId: string | null;
  readonly sourceGate: Readonly<{
    upperRealm?: true; towerWave?: number; sweepWave?: number;
    realm?: number; codexId?: string; treasureOnly?: true
  }>;
  readonly system: SystemId | null;
}

type ResourceSpec = {
  read: (s: GameState) => number; unit: ItemUnit; glossary: GlossaryId | null; system: SystemId;
  sources: string[]; uses: string[];
};

const scalar = <K extends keyof GameState>(key: K & (GameState[K] extends number ? K : never)) =>
  (s: GameState): number => Number(s[key]);
const currency = (read: ResourceSpec['read'], unit: ItemUnit, glossary: GlossaryId | null, system: SystemId,
  sources: string[], uses: string[]): ResourceSpec => ({ read, unit, glossary, system, sources, uses });

// IDs refer to actual balances. A reading such as arena prestige has no independent purse and no spend action.
export const ITEM_RESOURCES = {
  qi: currency(scalar('qi'), 'point', 'spiritQi', 'meridian', ['meditation', 'cave-production', 'pill'], ['meridian', 'breakthrough']),
  spirit: currency(scalar('spirit'), 'point', null, 'meridian', ['cultivation', 'pill', 'quest'], ['alchemy-suppression', 'technique-deduction']),
  spiritStones: currency(scalar('spiritStones'), 'stone', 'stones', 'combat', ['tower', 'cave-production', 'arena', 'quest'], ['building', 'market', 'breakthrough']),
  relicEssence: currency(scalar('relicEssence'), 'point', 'essence', 'gear', ['tower', 'relic-dissolution', 'duplicate-relic', 'chapter'], ['upgradeNatalWeapon', 'gathering-payment']),
  immortalSeekTokens: currency(scalar('immortalSeekTokens'), 'token', 'immortalSeekTokens', 'market', ['tower-boss', 'arena', 'chest'], ['treasure-draw']),
  timeDew: currency(scalar('timeDew'), 'drop', 'timeDew', 'meridian', ['qi-overflow', 'chapter', 'tower-milestone'], ['time-warp']),
  daoEssence: currency(scalar('daoEssence'), 'point', 'daoEssence', 'laws', ['tower', 'cave-seal', 'incense'], ['law-study']),
  talentPoints: currency(scalar('talentPoints'), 'point', 'points', 'talents', ['star-idle', 'tower', 'quest'], ['talent-rank', 'constellation']),
  heavenShards: currency(s => s.gacha.heavenShards, 'shard', 'heavenShards', 'market', ['full-star-duplicate', 'duplicate-codex-pick'], ['treasure-exchange']),
  starCoreShards: currency(scalar('starCoreShards'), 'shard', null, 'talents', ['tower-special-floor'], ['synthesis']),
  reforgeStones: currency(scalar('reforgeStones'), 'stone', null, 'gear', ['market', 'chest', 'synthesis'], ['reforge']),
  deductionPoints: currency(scalar('deductionPoints'), 'point', 'myriadDeduce', 'meridian', ['deduction', 'tower-event'], ['talent-exchange', 'technique-deduction']),
  immortalSource: currency(scalar('immortalSource'), 'point', null, 'prestige', ['ascension', 'abyss'], ['immortal-talent']),
  daoFruits: currency(scalar('daoFruits'), 'piece', null, 'prestige', ['reincarnation', 'codex-milestone'], ['dao-upgrade']),
  starDust: currency(scalar('starDust'), 'point', 'starDust', 'talents', ['star-idle-overflow'], ['star-dust-upgrade']),
  fragments: currency(s => s.clones.fragments, 'shard', null, 'clones', ['clone-tower'], ['synthesis', 'fragment-forge']),
  memoirs: currency(s => s.clones.memoirs, 'page', null, 'clones', ['clone-travel'], ['memoir-exchange']),
  faith: currency(s => s.sect.faith, 'point', null, 'sect', ['sect-vein'], ['applyDiscipleTraitReroll']),
  longevityChests: currency(s => Object.values(s.longevityChests).reduce<number>((n, v) => n + (v ?? 0), 0),
    'chest', 'longevityChests', 'meridian', ['offline-overflow'], ['chest-redemption']),
  bodyTemperExp: currency(scalar('bodyTemperExp'), 'point', 'temperBody', 'meridian', ['temper', 'pill-refinement'], ['permanent-growth']),
  bossBreakStacks: currency(scalar('bossBreakStacks'), 'point', null, 'combat', ['tower-auto'], ['boss-break']),
  arenaPrestige: currency(arenaPrestige, 'point', null, 'arena', ['first-ever-arena-win'], ['arena-standing']),
  pendingCuratedPicks: currency(s => Number(s.pendingCuratedPick !== null) + s.queuedCuratedPicks.length, 'chest', 'curatedPick', 'market', ['arena', 'market', 'talent-keystone'], ['resolveCuratedPick']),
  pillRefinedEssence: currency(scalar('pillRefinedEssence'), 'point', null, 'alchemy', ['pill-refinement'], ['permanent-growth']),
} satisfies Record<string, ResourceSpec>;
export type ItemResourceId = keyof typeof ITEM_RESOURCES;

const resourcesWithIcons = new Set(['qi', 'spirit', 'spiritStones', 'relicEssence', 'immortalSeekTokens', 'timeDew', 'daoEssence', 'talentPoints', 'heavenShards']);
const ART_CATEGORIES = new Set<ItemKind>(['herb', 'pill', 'technique', 'seed', 'codex', 'blueprint']);
type CatalogInput = Pick<ItemIdentity, 'kind' | 'id' | 'name' | 'unit' | 'sourceKey'> & Partial<Omit<ItemIdentity, 'kind' | 'id' | 'name' | 'unit' | 'sourceKey'>>;
const registry = new Map<string, ItemIdentity>();
const key = (kind: ItemKind, id: string) => kind + ':' + id;
const options = new Map(Object.values(CURATED_OPTION_MAP).map(o => [key(o.kind, o.targetId), o.id]));
const products = Object.values(BAZAAR_PRODUCT_MAP);
const membership = new Set(TREASURE_POOL.map(t => key(t.kind, t.itemId)));
const sourceIndex = new Map<string, string[]>();
function trace(kind: ItemKind, id: string, source: string) {
  const k = key(kind, id); sourceIndex.set(k, [...(sourceIndex.get(k) ?? []), source]);
}
for (const m of ARENA_MASTERS) {
  const { prize, bonusBlueprint, spiritFire } = m.reward;
  if (prize) trace(prize.kind, prize.itemId, 'arena:' + m.id);
  if (bonusBlueprint) trace('blueprint', bonusBlueprint, 'arena:' + m.id);
  if (spiritFire) trace('spirit-fire', spiritFire, 'arena:' + m.id);
}
for (const [wave, id] of Object.entries(TOWER_STAR_CORES)) trace('star-core', id, 'tower-boss:' + wave);
for (const id of ['spirit_core', 'fortune_core']) trace('star-core', id, 'arena-current-life');
trace('star-core', 'dawn_core', 'arena-gauntlet');
for (const q of SIDE_QUESTS) {
  const [kind, id] = q.reward;
  if (kind === 'points') trace('resource', 'talentPoints', 'side-quest:' + q.id);
  else trace(kind === 'core' ? 'star-core' : kind, id, 'side-quest:' + q.id);
}
for (const c of STORY_CHAPTERS) for (const [choice, reward] of Object.entries(c.choices)) {
  const route = 'chapter:' + c.id + ':' + choice;
  if (reward.type === 'core') trace('star-core', reward.reward, route);
  else if (reward.type === 'curio') trace('curio', reward.reward, route);
  else {
    if (reward.stones) trace('resource', 'spiritStones', route);
    if (reward.essence) trace('resource', 'relicEssence', route);
    if (reward.dew) trace('resource', 'timeDew', route);
    if (reward.grass) trace('herb', 'green_spirit_grass', route);
  }
}
for (const q of MAIN_QUEST) {
  const reward = q.reward.kind;
  if (reward === 'grass') trace('herb', 'green_spirit_grass', 'quest:' + q.id);
  else trace('resource', reward === 'stones' ? 'spiritStones' : reward === 'dew' ? 'timeDew' : 'spirit', 'quest:' + q.id);
}
const materialOutput = (category: string, id: string) => SYNTHESIS_RECIPES.filter(r => r.output[0] === category && r.output[1] === id).map(r => 'synthesis:' + r.id);
function put(input: CatalogInput) {
  const { kind, id } = input;
  const k = key(kind, id);
  if (registry.has(k)) throw new Error('duplicate item identity: ' + k);
  const curatedOptionId = options.get(k) ?? null;
  const marketOffers = products.filter(p => {
    const receipt = shopReceipt(p);
    return receipt?.kind === kind && receipt.id === id;
  }).map(p => p.id);
  const sources = [...(sourceIndex.get(k) ?? []), ...(input.sources ?? []), ...(membership.has(k) ? ['treasure-draw'] : []), ...(curatedOptionId ? ['curated-pick'] : []),
  ...marketOffers.map(s => 'market:' + s)];
  const artKey = kind === 'relic' || kind === 'resource' && resourcesWithIcons.has(id) ? k :
    ART_CATEGORIES.has(kind) ? 'category:' + kind : null;
  registry.set(k, Object.freeze({
    slot: null, archetype: null, rarity: null, codexId: null, glossaryKey: null,
    system: null, ...input, artKey, uses: Object.freeze([...(input.uses ?? [])]), sourceGate: Object.freeze({ ...input.sourceGate }),
    sources: Object.freeze([...new Set(sources)]), marketOffers: Object.freeze(marketOffers), curatedOptionId
  }));
}

// The receipt is not necessarily the catalog identity printed on the offer. A codex sale rolls a box;
// only selecting a codex option credits its named entry. Two token SKUs credit the same wallet.
function shopReceipt(p: BazaarProduct): ItemRef | null {
  switch (p.category) {
    case 'token': return { kind: 'resource', id: 'immortalSeekTokens' };
    case 'reforge-stone': return { kind: 'resource', id: 'reforgeStones' };
    case 'relic-blank': return { kind: 'relic', id: p.targetId };
    case 'curated': case 'codex': return null;
    default: return { kind: p.category, id: p.targetId };
  }
}
export function getMarketItemIdentity(productId: string) {
  if (!Object.hasOwn(BAZAAR_PRODUCT_MAP, productId)) return null;
  const p = BAZAAR_PRODUCT_MAP[productId];
  const receipt = shopReceipt(p);
  return {
    offer: getItemIdentity('offer', productId), receipt: receipt ? getItemIdentity(receipt.kind, receipt.id) : null,
    amount: p.amount, queuesChoice: p.category === 'codex' || p.category === 'curated'
  };
}
for (const r of RELICS) put({
  kind: 'relic', id: r.id, name: r.name, slot: r.slot, archetype: r.archetype, rarity: r.rarity,
  unit: 'piece', system: 'gear', codexId: r.codexId, sourceKey: 'RELIC_MAP.' + r.id,
  sources: [...(r.id === 'relic_wooden_sword' ? ['initial-state'] : []), ...(r.dropWave === undefined ? [] : ['tower-drop']),
  ...(r.sweepMinWave === undefined ? [] : ['tower-sweep']), ...(r.acquisition ? ['RELIC_MAP.' + r.id + '.acquisition'] : []), ...materialOutput('relic', r.id)],
  uses: ['equipRelicSlot', 'dissolveIdleRelic', 'setNatalWeapon', 'upgradeNatalWeapon'],
  sourceGate: { ...(r.upperRealm && { upperRealm: true }), ...(r.dropWave !== undefined && { towerWave: r.dropWave }), ...(r.sweepMinWave !== undefined && { sweepWave: r.sweepMinWave }) }
});
for (const t of TECHNIQUES) put({
kind: 'technique', id: t.id, name: t.name, archetype: t.archetype, rarity: TECHNIQUE_TREASURE_RARITIES[t.id] ?? null,
  unit: 'manual', system: 'gear', codexId: t.codexId, sourceKey: 'TECHNIQUE_MAP.' + t.id,
  sources: [...(!t.treasureOnly ? ['unlockTechnique'] : []), ...(t.id === 'tech_qingyun_sword' ? ['initial-state'] : []), 'TECHNIQUE_MAP.' + t.id], uses: ['toggleEquipTechnique', 'setMainTechnique', 'deduceTechniqueMastery'],
  sourceGate: { ...(t.treasureOnly ? { treasureOnly: true } : { realm: t.minRealmIndex ?? 4 }), ...(t.unlockWave !== undefined && { towerWave: t.unlockWave }) }
});
for (const h of HERBS) {
  const recipeIds = PILLS.filter(p => !p.basePillId && !p.isWaste && Object.hasOwn(p.ingredients, h.id)).map(p => 'alchemy:' + p.id);
  put({
kind: 'herb', id: h.id, name: h.name, rarity: h.rarity, unit: 'plant', system: 'cave', codexId: h.codexId, glossaryKey: 'herbs',
    sourceKey: 'HERB_MAP.' + h.id, sources: [...(h.dropWave === undefined ? [] : ['tower-drop']), ...HERBS.filter(p => [p.mutatesIntoId, p.ascendedMutationId].includes(h.id)).map(p => 'mutation:' + p.id),
    ...(h.acquisition ? ['HERB_MAP.' + h.id + '.acquisition'] : []), ...(h.seedCostStones > 0 || products.some(p => p.category === 'seed' && p.targetId === h.id) ? ['farm-harvest'] : [])],
    uses: [...recipeIds, ...SYNTHESIS_RECIPES.filter(r => r.materials.some(m => m[0] === 'herb' && m[1] === h.id)).map(r => 'synthesis:' + r.id)],
    sourceGate: { ...(h.upperRealm && { upperRealm: true }), ...(h.dropWave !== undefined && { towerWave: h.dropWave }) }
});
  if (h.seedCostStones > 0 || products.some(p => p.category === 'seed' && p.targetId === h.id))
    put({
kind: 'seed', id: h.id, name: products.find(p => p.category === 'seed' && p.targetId === h.id)?.name ?? h.name, rarity: h.rarity,
      unit: 'seed', system: 'cave', sourceKey: 'HERB_MAP.' + h.id + '.seedCostStones', sources: h.seedCostStones > 0 ? ['buy-on-plant'] : [], uses: ['farm-plant'],
      sourceGate: { ...(h.upperRealm && { upperRealm: true }), ...(h.seedUnlockCodexId && { codexId: h.seedUnlockCodexId }) }
});
}
for (const p of PILLS) put({
kind: 'pill', id: p.id, name: p.name, unit: 'pill', system: 'alchemy', glossaryKey: 'pills', codexId: p.hidden?.codexId ?? null,
  sourceKey: 'PILL_MAP.' + p.id, sources: [p.isWaste ? 'furnace-failure' : 'furnace:' + (p.basePillId ?? p.id)], uses: p.battleOnly ? ['setBattlePill', 'prepareBattleMedicine'] : ['consumePill']
});
for (const c of CODEX_ENTRIES) put({
kind: 'codex', id: c.id, name: c.name, rarity: c.rarity, codexId: c.id, unit: 'entry', system: 'codex', sourceKey: 'CODEX_MAP.' + c.id,
  sources: ['CODEX_MAP.' + c.id], uses: ['codex-synergy', 'codex-milestone']
});
for (const b of CAVE_BUILDINGS.filter(b => b.blueprint || products.some(p => p.category === 'blueprint' && p.targetId === b.id))) {
  const p = products.find(p => p.category === 'blueprint' && p.targetId === b.id);
  put({
kind: 'blueprint', id: b.id, name: p?.name ?? b.name, rarity: p?.rarity ?? null, archetype: p?.archetype ?? null, unit: 'plan', system: 'cave', sourceKey: 'CAVE_BUILDING_MAP.' + b.id,
    sources: materialOutput('blueprint', b.id), uses: ['placeCaveBuilding', 'buildingBlueprintMultiplier']
});
}
for (const c of CURIOS) put({ kind: 'curio', id: c.id, name: c.name, unit: 'piece', system: 'codex', codexId: c.codexId, sourceKey: 'CURIO_MAP.' + c.id, sources: [c.source, ...materialOutput('curio', c.id)], uses: ['displayCurio'] });
for (const c of STAR_CORES) put({ kind: 'star-core', id: c.id, name: c.name, unit: 'piece', system: 'talents', codexId: starCoreCodexId(c.id), glossaryKey: 'starCore', sourceKey: 'STAR_CORE_MAP.' + c.id, sources: ['STAR_CORE_MAP.' + c.id, ...materialOutput('core', c.id)], uses: ['socketStarCore'] });
for (const [id, f] of Object.entries(SPIRIT_FIRES)) put({ kind: 'spirit-fire', id, name: f.name, unit: 'piece', system: 'alchemy', sourceKey: 'SPIRIT_FIRES.' + id, sources: ['collectSpiritFire'], uses: ['setSpiritFire'] });
for (const p of products) {
  put({ kind: 'offer', id: p.id, name: p.name, archetype: p.archetype, rarity: p.rarity, unit: 'offer', system: 'market', sourceKey: 'BAZAAR_PRODUCT_MAP.' + p.id, sources: ['market-slot'], uses: ['buyBazaarSlot'] });
  if (p.category === 'scroll') put({ kind: 'scroll', id: p.targetId, name: p.name, archetype: p.archetype, rarity: p.rarity, unit: 'page', system: 'market', sourceKey: 'BAZAAR_PRODUCT_MAP.' + p.id, uses: ['TECHNIQUE_SCROLLS_REQUIRED'] });
}
for (const [id, r] of Object.entries(ITEM_RESOURCES)) put({
kind: 'resource', id, name: r.glossary ? GLOSSARY[r.glossary].term : id === 'spirit' ? GLOSSARY.spiritSense.term : null, unit: r.unit, system: r.system,
  sourceKey: ({ heavenShards: 'gacha.heavenShards', fragments: 'clones.fragments', memoirs: 'clones.memoirs', faith: 'sect.faith', arenaPrestige: 'defeatedMasters', pendingCuratedPicks: 'pendingCuratedPick+queuedCuratedPicks' } as Record<string, string>)[id] ?? id,
  glossaryKey: r.glossary, sources: r.sources, uses: r.uses
});

const all = Object.freeze([...registry.values()]);
export function listItemCatalog(kind?: ItemKind): readonly ItemIdentity[] { return kind ? all.filter(x => x.kind === kind) : all; }
export function getItemIdentity(kind: ItemKind, id: string): ItemIdentity | null { return registry.get(key(kind, id)) ?? null; }
