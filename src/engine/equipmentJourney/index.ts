// Optional V21 consumers, no UI, Store singleton, replay or mutation on import.
import { EQUIPMENT_SLOTS, type EquipmentSlot } from '../../data/gearSets';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import type { GameState } from '../../types/game';
import { compareLootLoadouts, equipDecision, previewLoadout, type LoadoutContext } from '../loadoutPreview';
import { isSectRelicGifted } from '../sectLegacyEngine';

type Reader = Parameters<typeof equipDecision>[1];
type Live = ReturnType<Reader>;
export interface LiveEquipmentStore {
  getState: Reader;
  subscribe: (f: (s: Live, before: Live) => void) => () => void;
}
export type AttemptEvidence = Readonly<Record<string, { firstEncounter?: boolean; tried?: boolean } | undefined>>;
export type NewGearReceipt = { readonly newRelicIds: readonly string[] };

export function observeEquipment(s: GameState, id: string) {
  if (!Object.hasOwn(RELIC_MAP, id)) return null;
  const owned = s.ownedRelics.includes(id);
  return { id, species: id, nativeSlot: RELIC_MAP[id].slot, owned, catalogued: s.historicalRelics.includes(id),
    carriedBy: !owned ? 'not-in-inventory' : isSectRelicGifted(s, id) ? 'disciple' : 'character',
    instanceId: null, // V21 cannot infer a physical instance or eyewitness from a species identifier
    material: !owned ? null : s.starterReplicaIds.includes(id) ? 'replica' : s.phantomRelicIds.includes(id) ? 'phantom' : 'real',
    slot: EQUIPMENT_SLOTS.find(k => s.equippedBySlot[k] === id) ?? null,
    bound: s.natalWeaponId === id, stars: owned ? s.relicStars[id] ?? 1 : null,
    refine: owned ? s.relicRefineLevels[id] ?? 0 : null, warmth: owned ? s.relicSpiritExp[id] ?? 0 : null,
    forge: owned ? s.weaponForgeTier[id] ?? 0 : null, etch: owned ? s.relicInscriptions[id] ?? null : null,
  } as const;
}

/** Suggestions are opportunities to try, never verdicts that a higher-grade item wins. */
export function compareEquipmentJourney(s: GameState, receipt: NewGearReceipt, context: LoadoutContext,
  attempts: AttemptEvidence = {}) {
  const result = compareLootLoadouts(s, receipt, context, attempts);
  const rows = result.rows.map(row => {
    const p = row.preview;
    return { id: row.id, evidence: { fromReceipt: true, firstEncounter: row.firstEncounter, tried: row.tried },
      current: observeEquipment(s, row.id), reason: row.reason,
      canTryNow: p.status === 'ready' && p.displaced !== row.id,
      proof: p.status === 'ready' ? {
        chosen: { form: p.before.tower.form, stance: p.before.tower.stance, auto: p.before.tower.auto },
        original: p.displaced, slot: p.slot, favored: { before: p.before.favoredForm, after: p.after.favoredForm },
        changed: p.changes, mechanisms: { before: p.before.sources, after: p.after.sources },
        loans: { before: p.before.loans, after: p.after.loans }, sets: { before: p.before.sets, after: p.after.sets },
        natal: { before: p.before.natal, after: p.after.natal }, arena: { before: p.before.arena, after: p.after.arena },
        tower: { floor: context.floor, entry: context.entry?.kind ?? 'chosen', open: p.before.floorOpen,
          beforeFingerprint: p.before.tower.fingerprint, afterFingerprint: p.after.tower.fingerprint },
        mechanismRoles: { towerLoans: 'tower-entry-only', arena: 'actual-unborrowed-state', setup: 'not-a-fight-result' },
      } : null,
      canConfirmNow: p.status === 'ready' && !!p.action, rematch: p.status === 'ready' ? {
        mode: 'equipment-only', hold: ['same-save-except-slots', 'enemy', 'floor', 'input-tape', 'random-stream', 'carry', 'medicine', 'plan'],
        floor: context.floor, plan: { ...context.plan }, entry: structuredClone(context.entry ?? {kind:'chosen'}),
        arena: context.arena ? structuredClone(context.arena) : null, won: null,
      } : null,
    } as const;
  });
  return { rows, suggestedTry: result.recommended?.id ?? null, recommendedWinner: null, canKeepOriginal: true } as const;
}

// An aggregate fingerprint cannot observe A→gift→A or a same-ID duplicate between two reads.
// Observe transitions while a preview is open; never persist an intent. No timers or simulations inside this listener.
function lineage(s: Live, id: string) {
  const seen = observeEquipment(s,id);
  return JSON.stringify([s.saveEpoch, s.saveStatus, s.reincarnationCount, s.ascensionCount,
    s.towerInk.form, s.towerInk.stance, s.towerInk.auto, EQUIPMENT_SLOTS.map(k => s.equippedBySlot[k]),
    seen?.owned, seen?.carriedBy, seen?.material, seen?.bound, seen?.stars, seen?.refine, seen?.forge, seen?.etch,
    s.relicAffixes[id], s.boundSwordSpirits[id], s.natalWeaponId]);
}

/**
 * Open on the user's click. Pass the actual Store; call invalidate('disconnected') on a transport/page break,
 * and invalidate('receipt-changed') for a duplicate grant the host saw but V21 cannot identify (e.g. max overflow).
 * The current capability is deliberately non-serializable and one-shot. dispose on unmount.
 */
export function openEquipmentTrial(store: LiveEquipmentStore, id: string, context: LoadoutContext, slot?: EquipmentSlot) {
  const s = store.getState(), preview = previewLoadout(s, {kind:'owned', id, slot}, {...context, saveEpoch:s.saveEpoch});
  const original = observeEquipment(s,id);
  const dispatch = preview.status === 'ready' && preview.action ? equipDecision(preview.action,store.getState) : null;
  let invalid: 'disconnected' | 'receipt-changed' | 'world-changed' | null = null, closed = false;
  const issued = lineage(s,id);
  let unsubscribe: (() => void) | undefined;
  const close = () => { closed = true; unsubscribe?.(); unsubscribe = undefined; };
  // Stop the listener as soon as continuity is broken. Clock ticks and ordinary warmth within a level
  // aren't a grant or a change of custody. Real combat setup is recomputed by equipDecision on confirmation.
  if (dispatch) unsubscribe = store.subscribe((now, before) => {
    if (lineage(now,id) !== issued || now.ownedRelics !== before.ownedRelics && now.relicStars !== before.relicStars) {
      invalid = 'world-changed'; unsubscribe?.(); unsubscribe = undefined;
    }
  });
  return { original, preview,
    invalidate(reason: 'disconnected' | 'receipt-changed') { if (!closed) { invalid = reason; unsubscribe?.(); unsubscribe = undefined; } },
    dispose: close,
    decide(d: 'keep'|'confirm'|'cancel'|'automatic') {
      if (closed) return { status: 'closed' } as const;
      if (d === 'automatic') return { status:'requires-player' } as const;
      close();
      if (d !== 'confirm') return {status:d, current:observeEquipment(store.getState(),id)} as const;
      if (invalid) return { status:'stale', reason:invalid } as const;
      if (!dispatch) return { status:'no-action' } as const;
      const status = dispatch('confirm'), current = observeEquipment(store.getState(),id);
      // Never claim refresh/durable evidence we did not receive from the save reader.
      return { status, current, persisted: null } as const;
    },
  };
}

/** Feed an actual independently reopened/parsed save, not the preview projection. */
export function checkReopenedEquipment(reopened: GameState | null, id: string, slot: EquipmentSlot) {
  if (!reopened) return {status:'unverified', current:null, relationToPriorInstance:null} as const;
  const current = observeEquipment(reopened,id);
  return { status: current?.owned && current.slot === slot && current.carriedBy === 'character' ? 'verified-worn' : 'not-worn', current, relationToPriorInstance:null } as const;
}
