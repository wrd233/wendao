import { ARENA_UNLOCK_REALM, type ArenaPactId, type MasterId } from '../data/arena';
import { EQUIPMENT_SLOTS, type EquipmentSlot } from '../data/gearSets';
import { RELIC_MAP } from '../data/relicsAndTechniques';
import type { GameState } from '../types/game';
import { activeArenaPacts, applyArenaPacts, arenaMasterUnlocked, duelPlayerStats } from './arenaRules';
import { CURATED_OPTION_MAP } from './curatedPickEngine';
import { grantTreasure } from './gachaEngine';
import { changedEffects, gearEffects } from './gearComparison';
import { effectiveNatalForgeTier, natalForgeTier } from './gearDepthEngine';
import { mechanismSummary } from './gearMechanisms';
import { activeGearSets, effectiveRelics, equipRelicSlot, gearSlots, natalRelicBonus } from './gearSetEngine';
import { ambiguous23, resolveOriginal, wearable23 } from './natalCraft/lifetime/core';
import { computeDerivedStats } from './modifierEngine';
import { phantomStage } from './phantomEngine';
import { natalSlotUnlocked } from './progressionUnlocks';
import { isSectRelicGifted } from './sectLegacyEngine';
import { swordForms } from './swordDeck/equipment';
import { autoHordeSetup, inkForms, makeHordeSetup, openInkFloor, type InkCarry, type InkSetup, type TowerPlan } from './towerFusion';
import { MECHANISMS, resolveGearMechanisms, towerTrainingState, type MechanismKey } from './towerInk/attunement';
import { isFloor, isTowerPlan } from './towerInkState';

export interface LoadoutContext {
  floor: number;
  plan: TowerPlan;
  /** Omit for a read-only calculation. In a live confirmation use the Store's current saveEpoch. */
  saveEpoch?: number;
  entry?: { kind: 'chosen' } | { kind: 'flow'; carry: InkCarry } | { kind: 'sprint' };
  arena?: { masterId: MasterId; pacts?: readonly ArenaPactId[] };
}
export type RelicTarget = { kind: 'owned'; id: string; slot?: EquipmentSlot }
  | { kind: 'pending'; optionId: string; slot?: EquipmentSlot };

type Block = 'invalid-plan' | 'not-pending' | 'not-relic' | 'unknown-relic' | 'not-owned' | 'disciple-held'
  | 'locked-slot' | 'wrong-slot' | 'bound-only' | 'equipment-limit';
const blocked = (reason: Block, originalCause?: 'ambiguous-original'|'unwearable-original') => ({ status: 'blocked', reason, action: null, ...(originalCause&&{originalCause}) } as const);
const slotOf = (s: GameState, id: string) => EQUIPMENT_SLOTS.find(slot => s.equippedBySlot[slot] === id) ?? null;
const identity = (s: GameState, id: string) => s.starterReplicaIds.includes(id) ? 'replica'
  : s.phantomRelicIds.includes(id) ? 'phantom' : 'real';
const training = (s: GameState, id: string) => ({
  stars: s.relicStars[id] ?? 1, refinement: s.relicRefineLevels[id] ?? 0, spiritExp: s.relicSpiritExp[id] ?? 0,
});
type Training = ReturnType<typeof training>;

/** Isolate each idle donor in the *existing* resolver. With a tie, report
 * all independently sufficient sources, not a fictional transfer of experience. */
function towerLoans(state: GameState, trained: GameState) {
  const occupied = new Set([...state.equippedRelics, ...Object.values(state.equippedBySlot)]);
  const rows: { recipient: string; field: keyof Training; own: number; effective: number; donorIds: string[] }[] = [];
  if (state === trained) return rows;
  for (const recipient of state.equippedRelics) {
    const own = training(state, recipient), effective = training(trained, recipient);
    for (const field of ['stars', 'refinement', 'spiritExp'] as const) {
      if (effective[field] > own[field]) rows.push({ recipient, field, own: own[field], effective: effective[field], donorIds: [] });
    }
  }
  if (!rows.length) return rows;
  const on = state.ownedRelics.filter(id => occupied.has(id));
  for (const donor of new Set(state.ownedRelics)) {
    if (occupied.has(donor) || !rows.some(row => RELIC_MAP[donor]?.slot === RELIC_MAP[row.recipient]?.slot &&
      training(state, donor)[row.field] === row.effective)) continue;
    const one = towerTrainingState({ ...state, ownedRelics: [...on, donor] });
    for (const row of rows) if (training(one, row.recipient)[row.field] === row.effective) row.donorIds.push(donor);
  }
  return rows;
}

function opening(state: GameState, ctx: LoadoutContext) {
  if (ctx.entry?.kind === 'sprint') return autoHordeSetup(state, ctx.plan, ctx.floor);
  if (ctx.entry?.kind === 'flow') return makeHordeSetup({ ...state, battlePillSlots: [null, null] },
    ctx.plan, ctx.floor, undefined, ctx.entry.carry);
  return makeHordeSetup(state, ctx.plan, ctx.floor);
}

function snapshot(state: GameState, ctx: LoadoutContext) {
  const tower = opening(state, ctx);
  const trained = towerTrainingState(state);
  const sources: { key: MechanismKey; kind: 'relic' | 'etch' | 'set2' | 'set4' | 'combo'; id: string }[] = [];
  const mechanisms = resolveGearMechanisms(state, (key, kind, id) => sources.push({ key, kind, id }));
  const effects = [...gearEffects(trained, computeDerivedStats(trained)).keys()];
  const sets = activeGearSets(trained).map(({id, count, two, four}) => ({id, count, two, four}));
  const bound = state.natalWeaponId, natal = state.equippedBySlot.natal;
  const boundActive = !!bound && effectiveRelics(state).includes(bound);
  const favoredForm = (Object.keys(inkForms) as TowerPlan['form'][]).find(f => inkForms[f] === tower.formTraits?.id) ?? null;
  const saved = { form: tower.form, stance: tower.stance, auto: tower.auto };
  const learned = swordForms(state);
  const canSwitch = favoredForm && (tower.stance === 'A' ? learned[inkForms[favoredForm]].learned : learned[inkForms[favoredForm]].second);
  // Explicit counterfactual, not a new selected form and never an action.
  const alternative = favoredForm && canSwitch && favoredForm !== tower.form
    ? opening(state, { ...ctx, plan: { ...saved, form: favoredForm } }) : null;
  const a = ctx.arena;
  const pacts = a ? activeArenaPacts(state, a.masterId, a.pacts ?? []) : [];
  const arena = a ? {
    masterId: a.masterId, open: state.realmIndex >= ARENA_UNLOCK_REALM && arenaMasterUnlocked(state, a.masterId),
    pacts, ...applyArenaPacts(a.masterId, duelPlayerStats(state), pacts), // deliberately NOT trained
  } : null;
  return { tower, floorOpen: openInkFloor(state, ctx.floor), favoredForm, alternative, arena,
    mechanisms, sources, effects, sets, reactions: mechanismSummary(state).reactions, loans: towerLoans(state, trained),
    natal: { bound, boundActive, storedForgeTier: bound ? natalForgeTier(state, bound) : 0,
      effectiveForgeTier: bound && boundActive && phantomStage(state, bound) >= 2 ? effectiveNatalForgeTier(state, bound) : 0,
      independentSlotOpen: natalSlotUnlocked(state), independentOccupant: natal,
      slotBonus: !!natal && natalRelicBonus(state, natal), activeSpirit: tower.natalSpirit?.relicId ?? null } };
}
type Snapshot = ReturnType<typeof snapshot>;

function compare(before: Snapshot, after: Snapshot) {
  const stats = (Object.keys(before.tower.player) as (keyof InkSetup['player'])[]).flatMap(field => {
    const from = before.tower.player[field], to = after.tower.player[field];
    return to === from ? [] : [{ field, from, to, delta: to - from }];
  });
  const mechanisms = MECHANISMS.flatMap(key => {
    const from = before.mechanisms[key], to = after.mechanisms[key];
    return from === to ? [] : [{ key, from, to }];
  });
  const ids = (s: Snapshot) => new Map(s.effects.map(id => [id, id]));
  const effects = changedEffects(ids(before), ids(after));
  const gained = effects.gained.map(([id]) => id), lost = effects.lost.map(([id]) => id);
  const reactions = { gained: after.reactions.filter(v => !before.reactions.includes(v)),
    lost: before.reactions.filter(v => !after.reactions.includes(v)) };
  const formChanged = before.favoredForm !== after.favoredForm;
  const changesPlay = formChanged || mechanisms.some(m => m.to > m.from) || gained.length > 0 ||
    stats.some(s => ['speed', 'crit', 'critDamage', 'dodge', 'lifesteal', 'cdr'].includes(s.field) && s.delta > 0);
  // Values from the identical sealed tower setup used by trial and launch, not a DPS score.
  const effects26=(['openingEcho','retaliation'] as const).flatMap((field,i)=>{
    const old=before.tower.gear?.[field]??0, next=after.tower.gear?.[field]??0;
    return old===next?[]:[{key:i?'on-hit-answer':'opening-echo',before:old,after:next}];
  });
  return { stats, mechanisms, gained, lost, reactions, formChanged, changesPlay:changesPlay||effects26.some(x=>!x.before&&x.after>0),effects26 };
}
function checkSlot(state: GameState, id: string, slot: EquipmentSlot): Block | null {
  if (!state.ownedRelics.includes(id)) return 'not-owned';
  if (isSectRelicGifted(state,id)) return 'disciple-held';
  if (!gearSlots(state, state.trials.completed).includes(slot)) return 'locked-slot';
  if (slot !== 'natal' && RELIC_MAP[id].slot !== slot) return 'wrong-slot';
  if (slot === 'natal' && state.realmIndex < 6 && id !== state.natalWeaponId) return 'bound-only';
  return null;
}

// Include explanatory provenance as well as opening power: the same number may
// now come from a different lender or a newly bound sword. Ignore clocks and wallets.
const comparisonKey = (s: Snapshot) => JSON.stringify([s.tower.fingerprint, s.loans, s.natal, s.arena]);
const sameEquipment = (a: GameState['equippedBySlot'], b: GameState['equippedBySlot']) => EQUIPMENT_SLOTS.every(k => a[k] === b[k]);

// A UI can pass typed arguments, but cannot revive an old page's confirmation
// by hydrating JSON (a fresh Store may reuse the same numeric saveEpoch).
const liveIntent = Symbol('loadout-intent');
// A second modal wrapper must not resurrect a closed or already used ticket.
const closedIntents26 = new WeakSet<EquipIntent>();
const selectedPlan = ({ form, stance, auto }: TowerPlan): TowerPlan => ({ form, stance, auto });
const samePlan = (a: TowerPlan, b: TowerPlan) => a.form === b.form && a.stance === b.stance && a.auto === b.auto;

export interface EquipIntent {
  readonly [liveIntent]: true;
  readonly livePlan: TowerPlan;
  readonly originals?: readonly [target: string|null, seats: string];
  readonly revision26?: number;
  readonly method: 'equipRelicSlot';
  readonly args: readonly [slot: EquipmentSlot, id: string];
  readonly saveEpoch: number;
  readonly slots: GameState['equippedBySlot'];
  readonly identity: 'real' | 'replica' | 'phantom';
  readonly ctx: LoadoutContext;
  readonly beforeKey: string;
  readonly afterKey: string;
}

/** A read model only: no real grant, equip, bind, save, formation switch, queue advancement or external RNG. */
export function previewLoadout(state: GameState, target: RelicTarget, ctx: LoadoutContext) {
  if (!isFloor(ctx.floor) || !isTowerPlan(ctx.plan)) return blocked('invalid-plan');
  let owner = state;
  let id: string;
  if (target.kind === 'pending') {
    if (!state.pendingCuratedPick?.optionIds.includes(target.optionId)) return blocked('not-pending');
    const opt = Object.hasOwn(CURATED_OPTION_MAP,target.optionId) ? CURATED_OPTION_MAP[target.optionId] : null;
    if (opt?.kind !== 'relic' || !opt.treasure) return blocked('not-relic');
    id = opt.targetId;
    owner = { ...state, ...grantTreasure(state, opt.treasure).nextState };
  } else { id = target.id; }
  if (!Object.hasOwn(RELIC_MAP, id)) return blocked('unknown-relic');
  const slot = target.slot ?? RELIC_MAP[id].slot;
  const reason = checkSlot(owner, id, slot);
  if (reason) return blocked(reason);
  const patch = equipRelicSlot(owner, slot, id);
  if (!patch) {
    const found=owner.relicLifetime&&resolveOriginal(owner.relicLifetime,id);
    return blocked('equipment-limit',ambiguous23(owner,id)?'ambiguous-original':found&&!wearable23(found)?'unwearable-original':undefined);
  }
  const future = { ...owner, ...patch };
  const before = snapshot(state, ctx), after = snapshot(future, ctx);
  const acquisition = target.kind === 'pending' ? snapshot(owner, ctx) : null;
  const from = slotOf(state, id), displaced = state.equippedBySlot[slot];
  const action: EquipIntent | null = target.kind === 'owned' && from !== slot && ctx.saveEpoch !== undefined ? {
    [liveIntent]: true, livePlan: selectedPlan(state.towerInk),
    method: 'equipRelicSlot', args: [slot, id], saveEpoch: ctx.saveEpoch,
    slots: { ...state.equippedBySlot }, identity: identity(state, id), ctx: structuredClone(ctx),
    ...(state.relicLifetime && { revision26:state.relicLifetime.rev, originals: [resolveOriginal(state.relicLifetime,id)?.id??null, JSON.stringify(EQUIPMENT_SLOTS.map(s=>state.relicLifetime!.slots[s]))] as const }),
    beforeKey: comparisonKey(before), afterKey: comparisonKey(after),
  } : null;
  return { status: 'ready', possession: target.kind, id, slot, movedFrom: from, displaced,
    identity: identity(owner, id), before, after, acquisition, changes: compare(before, after),
    equipOnlyChanges: acquisition ? compare(acquisition, after) : null, action } as const;
}

/** Takes an actual receipt (single settlement or accumulated tower leg). Stable tie order, no rarity score. */
export function compareLootLoadouts(state: GameState, receipt: { readonly newRelicIds: readonly string[] },
  ctx: LoadoutContext, history: Readonly<Record<string, { firstEncounter?: boolean; tried?: boolean } | undefined>> = {}) {
  const rows = [...new Set(receipt.newRelicIds)].map(id => {
    const known = history[id];
    const tried = known?.tried ?? null, firstEncounter = known?.firstEncounter ?? null;
    const native = previewLoadout(state, { kind: 'owned', id }, ctx);
    const secondary = Object.hasOwn(RELIC_MAP, id) && gearSlots(state, state.trials.completed).includes('natal') &&
      slotOf(state,id) === null
      ? previewLoadout(state, { kind: 'owned', id, slot: 'natal' }, ctx) : null;
    const alternatives = [native, secondary].filter(p => p?.status === 'ready');
    const preview = native.status === 'ready' && native.changes.changesPlay ? native
      : secondary?.status === 'ready' && (native.status !== 'ready' || secondary.changes.changesPlay) ? secondary : native;
    const reason = preview.status === 'blocked' ? preview.reason
      : preview.identity !== 'real' ? 'not-restored'
      : slotOf(state,id) !== null ? 'already-worn'
      : tried ? 'already-tried' : !preview.changes.changesPlay ? 'no-new-play' : 'new-play';
    return { id, firstEncounter, tried, reason, preview, alternatives };
  });
  // Prefer a genuinely new move/form to a tempo-only change. Receipt order breaks ties.
  const rank = (row: typeof rows[number]) => row.preview.status === 'ready'
    ? Number(row.preview.changes.formChanged || row.preview.changes.mechanisms.some(m => m.to > m.from) ||
        row.preview.changes.gained.length > 0) * 4 + Number(row.firstEncounter === true) * 2 + Number(row.tried === false) : 0;
  const candidates = rows.filter(row => row.reason === 'new-play').sort((a, b) => rank(b) - rank(a));
  return { rows, candidates, recommended: candidates[0] ?? null, canContinue: true } as const;
}

type LiveStore = GameState & { saveEpoch: number; saveStatus: string; chronicleAction?: (resolve:(s:GameState)=>Partial<GameState>|null)=>boolean; equipRelicSlot: (slot: EquipmentSlot, id: string | null) => boolean };

/** Keep only in the live reader's component/session. No persistence or automatic action.
 * The sole write is the existing synchronous Store action after re-reading current authority. */
export function equipDecision(intent: EquipIntent, read: () => LiveStore) {
  return (decision: 'confirm' | 'keep' | 'cancel' | 'automatic') => {
    if (closedIntents26.has(intent)) return 'closed';
    if (decision === 'automatic') return 'requires-player';
    closedIntents26.add(intent);
    if (decision !== 'confirm') return decision;
    const live = read(), [slot, id] = intent.args;
    if (intent[liveIntent] !== true || live.saveStatus !== 'ready' || live.saveEpoch !== intent.saveEpoch ||
        !samePlan(live.towerInk, intent.livePlan)) return 'stale';
    const b=live.relicLifetime, selected=b?resolveOriginal(b,id)?.id:null;
    if ((intent.originals?.[0]??null)!==(selected??null)) return 'stale';
    if (live.equippedBySlot[slot] === id && (!b||selected&&b.slots[slot]===selected) &&
        live.ownedRelics.includes(id) && !isSectRelicGifted(live,id)) return 'already-worn';
    if (b&&(intent.revision26!==b.rev||intent.originals?.[1]!==JSON.stringify(EQUIPMENT_SLOTS.map(s=>b.slots[s]))))return 'stale';
    if (!sameEquipment(live.equippedBySlot, intent.slots) || identity(live, id) !== intent.identity) return 'stale';
    const checked = previewLoadout(live, { kind: 'owned', slot, id }, intent.ctx);
    if (checked.status !== 'ready' || comparisonKey(checked.before) !== intent.beforeKey || comparisonKey(checked.after) !== intent.afterKey) return 'stale';
    // The browser Store's consequential writer writes first, then publishes.
    // A ritual/battle refusal must not fall back to the unsafe old A writer.
    const durable=typeof window!=='undefined'&&live.chronicleAction;
    const ok=durable?live.chronicleAction!(s=>equipRelicSlot(s,slot,id)):live.equipRelicSlot(slot,id);
    if (!ok) return read().saveStatus==='ready'?'store-rejected':'save-unconfirmed';
    return read().saveStatus === 'ready' ? 'equipped' : 'save-unconfirmed';
  };
}
