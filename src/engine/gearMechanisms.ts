import { gloryKey, owner, readArchive, stamp, swordAnnals } from './swordDeck/records';
import { TECHNIQUE_COMBOS } from '../data/gearDepth';
import { GEAR_SETS, type GearSetId } from '../data/gearSets';
import { INSCRIPTION_MAP } from '../data/refining';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { equipRelicSlot } from './gearSetEngine';
import { phantomStage } from './phantomEngine';
import { relicSpiritLevel } from './progressionEngine';
import { isSectRelicGifted } from './sectLegacyEngine';
import {
  comboKeys, etchKeys, MECHANISMS, relicKey, relicRank, resolveGearMechanisms, setKeys,
  towerTrainingState, type MechanismKey, type MechanismRanks,
} from './towerInk/attunement';

export { relicKey, resolveGearMechanisms, towerTrainingState, type MechanismKey, type MechanismRanks };

// The existing, scene-only equipment boundary also serves the read-only
// sword memories. No reader has to load the combat table or a second store.
export const swordRecords = { gloryKey, owner, readArchive, stamp, swordAnnals } as const;

export interface MechanismStamp {
  key: MechanismKey;
  name: string;
  line: string;
  rank: 1 | 2;
  sources: string[];
}

// The paper explains what an action does, not the internal coefficient.
// Keep it out of the module imported by the combat loop.
const seals: Record<MechanismKey, readonly [name: string, line: string, stronger: string]> = {
  split: ['分剑穿阵', '命中分出两剑，暴击再追斩', '命中分出三剑，暴击再追斩'],
  storm: ['霆鸣链雷', '出招牵雷，最多连三敌', '出招牵雷，最多连四敌'],
  venom: ['踏影毒爆', '闪身留瘴，毒死一只炸一片', '闪身留瘴，毒爆传得更远'],
  bell: ['金钟破定', '化解震散飞弹，再挥巨刃', '化解震散飞弹，巨刃更易破定'],
  orbit: ['双星落剑', '双环护身，阵剑从天落下', '双环护身，阵剑落得更密'],
  reflux: ['汲血凝盾', '命中回血，满血时转为盾', '汲血更多，满血后凝成护盾'],
};

const reactions = [
  ['split', 'storm', '分剑暴击也能引雷'],
  ['venom', 'bell', '金钟一震，引爆毒瘴'],
  ['storm', 'venom', '雷击带毒的敌人，提前引爆'],
  ['orbit', 'split', '阵中落剑也能分锋'],
  ['reflux', 'bell', '带盾化解，钟声更猛'],
] as const satisfies readonly [MechanismKey, MechanismKey, string][];

function sourceTitle(state: GameState, source: 'relic' | 'etch' | 'set2' | 'set4' | 'combo', id: string) {
  switch (source) {
    case 'relic': return RELIC_MAP[id].name;
    case 'etch': return RELIC_MAP[id].name + '·' + INSCRIPTION_MAP[state.relicInscriptions[id].id].name;
    case 'set2':
    case 'set4': return GEAR_SETS.find(s => s.id === id)!.name + (source === 'set2' ? '两件' : '四件');
    case 'combo': return TECHNIQUE_COMBOS.find(c => c.id === id)!.name;
  }
}

export function mechanismSummary(state: GameState) {
  const sources: Partial<Record<MechanismKey, string[]>> = {};
  let main: MechanismKey | undefined;
  const ranks = resolveGearMechanisms(state, (key, kind, id) => {
    (sources[key] ??= []).push(sourceTitle(state, kind, id));
    if (kind === 'relic' && id === state.equippedBySlot.weapon) main = key;
  });
  // A phone can show only three stamps. Keep the live weapon and both
  // causes of the highlighted reaction visible, even with another art active.
  const priority = ([a, b]: typeof reactions[number]) => Number(a === main || b === main);
  const pairs = reactions.filter(([a, b]) => ranks[a] && ranks[b]).sort((a, b) => priority(b) - priority(a));
  const keys = new Set([...(main ? [main] : []), ...pairs.flatMap(([a, b]) => [a, b]), ...MECHANISMS]);
  const stamps: MechanismStamp[] = [];
  for (const key of keys) {
    const rank = ranks[key];
    if (rank) stamps.push({ key, rank, name: seals[key][0], line: seals[key][rank], sources: sources[key]! });
  }
  return { stamps, reactions: pairs.map(([, , line]) => line) };
}

function preview(state: GameState, id: string) {
  if (state.equippedRelics.includes(id)) return state;
  const patch = equipRelicSlot(state, RELIC_MAP[id].slot, id);
  return patch ? { ...state, ...patch } : null;
}

// Quote a combined rank only if this exact source contributes to it. A
// locked or inactive piece must not inherit a similar art from the loadout.
function activeLine(state: GameState | null | undefined, key: MechanismKey,
  kind: 'relic' | 'etch' | 'set2' | 'set4', id: string) {
  if (!state) return;
  let active = false;
  const rank = resolveGearMechanisms(state, (family, source, ref) => {
    if (family === key && source === kind && ref === id) active = true;
  })[key];
  if (active && rank) return seals[key][rank];
}

export function relicMechanism(state: GameState, id: string): string {
  const key = relicKey(id);
  if (!key) return '';
  if (state.starterReplicaIds.includes(id)) return '寻回真身，再唤醒' + seals[key][0];
  if (phantomStage(state, id) < 3) return '灵醒后 · ' + seals[key][1];
  const line = activeLine(preview(state, id), key, 'relic', id);
  if (line) return line;
  const rank = relicRank(state, id);
  return rank ? seals[key][rank] : '三星或器灵三阶，出手便能分剑';
}

/** A preview belongs in the tower's comparison, not on the item. Inspecting
 * a spare must never make a projected gain look like a current benefit. */
export function relicTrainingLine(state: GameState, id: string, scope: 'preview' | 'worn' = 'preview'): string {
  if (!Object.hasOwn(RELIC_MAP, id) || !state.ownedRelics.includes(id) || isSectRelicGifted(state, id) ||
      state.phantomRelicIds.includes(id) || state.starterReplicaIds.includes(id)) return '';
  const outfit = scope === 'worn' ? state : preview(state, id);
  if (!outfit) return '';
  const loan = towerTrainingState(outfit);
  const stars = loan.relicStars[id] ?? 1;
  const edge = loan.relicRefineLevels[id] ?? 0;
  const spirit = relicSpiritLevel(loan.relicSpiritExp[id] ?? 0);
  const gains = [
    stars > (state.relicStars[id] ?? 1) && stars + '星',
    edge > (state.relicRefineLevels[id] ?? 0) && '淬锋+' + edge,
    spirit > relicSpiritLevel(state.relicSpiritExp[id] ?? 0) && '器灵' + spirit + '阶',
  ].filter(Boolean);
  return gains.length ? '登塔共修 · 借' + gains.join('、') : '';
}

export function inscriptionMechanism(id: string, state?: GameState, relicId?: string): string {
  if (id === 'set_wildcard') return '穿齐三件，便能唤醒四件之力';
  if (id === 'verdant_etch') return '催熟灵草，不改塔中招式';
  if (id === 'gold_etch') return '寻宝易得，不改塔中招式';
  const key = Object.hasOwn(etchKeys, id) && etchKeys[id];
  if (!key) return '';
  if (state && relicId && Object.hasOwn(RELIC_MAP, relicId) && state.relicInscriptions[relicId]?.id === id) {
    return activeLine(preview(state, relicId), key, 'etch', relicId) ?? seals[key][1];
  }
  return seals[key][1];
}

export function setMechanism(id: string, pieces: 2 | 4, state?: GameState): string {
  if (!Object.hasOwn(setKeys, id)) return '';
  const key = setKeys[id as GearSetId][pieces === 2 ? 0 : 1];
  return activeLine(state, key, pieces === 2 ? 'set2' : 'set4', id) ?? seals[key][1];
}

export function comboMechanism(id: string): string {
  if (!Object.hasOwn(comboKeys, id)) return '';
  const keys = comboKeys[id as keyof typeof comboKeys];
  const match = reactions.find(([a, b]) => keys.includes(a) && keys.includes(b));
  return match?.[2] ?? keys.map(k => seals[k][0]).join(' · ');
}

export function compareMechanisms(before: GameState, after: GameState) {
  const a = resolveGearMechanisms(before);
  const b = resolveGearMechanisms(after);
  const gained: string[] = [];
  const lost: string[] = [];
  for (const key of MECHANISMS) {
    const name = seals[key][0];
    if (b[key] > a[key]) gained.push(a[key] ? name + '更强' : name);
    if (b[key] < a[key]) lost.push(b[key] ? name + '转弱' : name);
  }
  for (const [x, y, line] of reactions) {
    const had = a[x] && a[y];
    const has = b[x] && b[y];
    if (has && !had) gained.push(line);
    if (had && !has) lost.push(line);
  }
  return { gained, lost };
}
