import type { GameState } from '../../types/game';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { isBattleActive } from '../../engine/combat/battleActivity';
import { gearSlots } from '../../engine/gearSetEngine';
import { participants25 } from '../../engine/equipmentJourney/lifetime/fightFeed25';
import { compareOriginalTrial23, originalOpeningKey23, snapshotTurnReader25, trialOpening23, type OriginalTrialInput23 } from '../../engine/equipmentJourney/lifetime/trial';
import { applyGrowth, type GrowthCommand } from '../../engine/natalCraft/growth/index';
import { applyStudy26, forecastStudy26, type StudyCommand26 } from '../../engine/natalCraft/research/study26';
import { body23, projectLifetime, readLifetime, resolveOriginal } from '../../engine/natalCraft/lifetime/core';
import { applyLifetime, choiceCandidates23, type LifeAction23 } from '../../engine/natalCraft/lifetime/actions';
import { validLifetime23 } from '../../engine/natalCraft/lifetime/validate';
import { confirmForge23, previewForge23, quoteForge23, type QuoteForge23 } from '../../engine/natalCraft/combat/formalForge';
import type { Shape } from '../../engine/natalCraft/combat/shaping';
import { useWorldStore } from '../worldStore';
import { hasIssuedTower23 } from '../towerActions';
import type { InkResult } from '../../engine/towerFusion';
import { settledResourceChanges24, type DebitLine24 } from './debits';
import { canIssueRematch24, matchVerifiedFight24, type ExpectedFight24 } from './rematch';
import { createOriginalTickets23, type OriginalTicket23 } from './tickets';

export type { OriginalTicket23, OriginalTrialInput23, GrowthCommand, LifeAction23, StudyCommand26 };
export type OriginalAction23 =
  { type: 'life'; action: LifeAction23 } |
  { type: 'growth'; action: GrowthCommand } |
  { type: 'study'; action: StudyCommand26 } |
  { type: 'forge'; id: string; shape: Shape; sourceIds?: readonly string[] };

export type OriginalSession23 = GameState & { saveEpoch: number; saveStatus: string;
  chronicleAction(resolve: (s: GameState) => Partial<GameState> | null): boolean };

const deny = (reason: string) => ({ ok: false, reason } as const);
const choiceOption = (s: OriginalSession23) => s.saveStatus !== 'ready' ? 'save-not-ready'
  : s.tribulation || s.refiningTrial || s.ascensionTrial || s.pendingDestinyChoices.length ? 'pending-choice' : null;

function deltas(state: GameState, patch: Partial<GameState>) {
  const change = (k: 'spirit' | 'spiritStones' | 'relicEssence') => patch[k] === undefined ? 0 : patch[k] - state[k];
  const herbs = patch.herbs ? Object.entries(patch.herbs).filter(([k, n]) => n !== (state.herbs[k] ?? 0))
    .map(([k, n]) => [k, n - (state.herbs[k] ?? 0)] as const) : [];
  return { spirit: change('spirit'), stones: change('spiritStones'), essence: change('relicEssence'), herbs };
}
function target(action: OriginalAction23) {
  if (action.type === 'forge') return action.id;
  if (action.type === 'life') return action.action.id;
  return 'objectId' in action.action ? action.action.objectId : null;
}
function previewPatch(state: GameState, patch: Partial<GameState>, action: OriginalAction23) {
  const a = readLifetime(state), b = patch.relicLifetime ?? a, key = target(action);
  const prior = key ? resolveOriginal(a, key) : null;
  const next = prior ? b.items.find(i => i.id === prior.id) ?? null : null;
  const touched = b.items.filter(o => {
    const old = a.items.find(i => i.id === o.id);
    return !old || old.owner !== o.owner || old.holder !== o.holder || old.phase !== o.phase;
  });
  return { prior, next, touched, wallet: deltas(state, patch),
    slotsBefore: a.slots, slotsAfter: b.slots, contractBefore: a.contract, contractAfter: b.contract,
    carryBefore: a.carry, carryAfter: b.carry };
}
// Book revision freezes all consequential writes; this additionally freezes true
// legacy/slot mutations, recipient identity, and quoted price. Passive wallet drift
// alone does not turn a still affordable ordinary upgrade into a stale button.
function semanticKey(state: GameState, view: ReturnType<typeof previewPatch>, request: OriginalAction23) {
  const studySource = request.type === 'study' && request.action.kind === 'learn' ? request.action.sourceId : null;
  const object = (o: typeof view.prior | undefined) => o
    ? [o.id, o.species, o.form, o.owner, o.holder, o.phase, o.source, o.innate, o.stars, o.refine,
       o.enhance, o.quality, o.forge, o.name, o.locked, o.inscription, o.affixes, o.swordSpirit, o.scars, o.installed,
       request.type === 'life' && ['bind', 'renew', 'gift', 'lend', 'reshape'].includes(request.action.kind) ? o.used : null]
    : null;
  return JSON.stringify([state.reincarnationCount, state.ascensionCount, state.realmIndex, state.relicLifetime?.rev ?? 0,
    state.relicLifetime?.smith, view.wallet, object(view.prior), object(view.next), view.touched.map(object),
    view.slotsBefore, view.slotsAfter, view.contractBefore, view.contractAfter, view.carryBefore, view.carryAfter,
    ...(request.type === 'study' ? [view.prior?.study26,view.next?.study26,
      studySource ? object(state.relicLifetime?.items.find(i => i.id === studySource)) : null] : [])]);
}

type GrowthReceipt = Extract<ReturnType<typeof applyGrowth>, { ok: true }>['receipt'];
type HeldQuote23 = { request: OriginalAction23; key: string; forge: QuoteForge23 | undefined };
type TrialSide24 = 'before' | 'after';
type HeldTrial23 = { quote: OriginalTicket23; ctx: OriginalTrialInput23; keys: Record<TrialSide24, string>; expected: Record<TrialSide24, ExpectedFight24> };
export interface CraftDebit24 {
  action: string;
  objectId: string | null;
  life: number;
  episode: number;
  revisionBefore: number;
  revisionAfter: number;
  changes: DebitLine24[];
}
type Consent23 = { deliberate: true };

/** Pure dependency boundary for isolated Store tests. Production uses the existing writer below. */
export function createOriginalApi23(read: () => OriginalSession23, battleActive = isBattleActive) {
  const tickets = createOriginalTickets23<HeldQuote23>();
  const trials = createOriginalTickets23<HeldTrial23>(undefined, 300_000, 8);
  const settled24 = new WeakMap<OriginalTicket23, { epoch: number; value: CraftDebit24 }>();
  let sequence = 0;

  const blocked = (s: OriginalSession23) => choiceOption(s) ?? (battleActive() ? 'battle-active' : null);

  function resolve(s: GameState, request: OriginalAction23, forge?: QuoteForge23):
      { ok: true; patch: Partial<GameState>; receipt?: GrowthReceipt } | ReturnType<typeof deny> {
    if (request.type === 'growth') return applyGrowth(s, request.action);
    if (request.type === 'study') return applyStudy26(s, request.action);
    if (request.type === 'life') return applyLifetime(s, request.action);
    return forge ? confirmForge23(s, forge, true) : deny('invalid-ticket');
  }

  function preview(s: OriginalSession23, request: OriginalAction23, forge: QuoteForge23 | undefined) {
    const verdict = resolve(s, request, forge);
    if (!verdict.ok) return verdict;
    const view = previewPatch(s, verdict.patch, request);
    return { ok: true, view, verdict, key: JSON.stringify([semanticKey(s, view, request), verdict.receipt?.cost, verdict.receipt?.forfeited?.id]) } as const;
  }

  return {
    listOriginals23() {
      const state = read(), book = readLifetime(state);
      return { items: book.items.map(o => ({ ...o, fullName: RELIC_MAP[o.species]?.name ?? o.species,
        nativeSlot: RELIC_MAP[o.species]?.slot ?? null })), slots: { ...book.slots }, contract: book.contract,
        choices: choiceCandidates23, allowedSlots: gearSlots(state, state.trials.completed), carry: book.carry ?? {},
        legacyTraining: { stars: book.legacyStars ?? {}, refinement: book.legacyRefine ?? {} },
        canWrite: blocked(state) === null, saveEpoch: state.saveEpoch };
    },
    previewOriginalAction23(input: OriginalAction23) {
      const s = read(), reason = blocked(s);
      if (reason) return deny(reason);
      try {
        const request = structuredClone(input);
        const forge = request.type === 'forge' ? quoteForge23(s, request.id, request.shape,
          'forge:' + (++sequence), request.sourceIds) : undefined;
        const p = preview(s, request, forge);
        if (!p.ok) return p;
        const receipt = p.verdict.receipt;
        const paidChance = request.type === 'growth' && request.action.kind === 'smith' && request.action.method !== 'plain';
        const view = paidChance
          ? { wallet: { stones: -(receipt?.cost.stones ?? 0), essence: -(receipt?.cost.essence ?? 0),
              spirit: 0, herbs: Object.entries(receipt?.cost.herbs ?? {}).map(([id, n]) => [id, -n] as const) },
            offer: { ...request.action }, reveal: 'on-commit' as const }
          : { ...p.view, receipt, forge: forge ? { shape: forge.shape, sources: forge.sources, cost: forge.cost } : undefined };
        return { ok: true, ticket: tickets.issue(s.saveEpoch, { request, key: p.key, forge }),
          preview: structuredClone(view) } as const;
      } catch { return deny('invalid-action'); }
    },
    /** Even a poor eligible owner may try a real donor's hand before saving up. This
     * returns observation only; no earned hand, wallet, live turn, ticket or reward. */
    forecastOriginalStudyTrial26(objectId:string, sourceId:string, input:OriginalTrialInput23) {
      const s=read(), reason=blocked(s);
      if (reason) return deny(reason);
      return forecastStudy26(s,objectId,sourceId,input);
    },
    previewOriginalForge23(id: string, shape: Shape, sourceIds?: readonly string[]) {
      return previewForge23(read(), id, shape, sourceIds);
    },
    /** Prospect only; no authorization, no trial handle, and no authority travels with the result. */
    forecastOriginalForgeTrial23(id: string, shape: Shape, input: OriginalTrialInput23, sources?: readonly string[]) {
      const s = read(), reason = blocked(s);
      if (reason) return deny(reason);
      const b = readLifetime(s), o = resolveOriginal(b, id);
      if (!o || !body23(o) || !Object.values(b.slots).includes(o.id)) return deny('not-held-and-worn');
      const rule = previewForge23(s, id, shape, sources);
      if (!rule.build) return deny(rule.reason ?? 'invalid-shape');
      b.contract = o.id;
      o.used = Math.max(1, o.used);
      o.installed = { shape: { ...rule.build.shape }, sources: [...rule.build.sources] };
      const hypothetical = { ...s, ...projectLifetime(s, b) };
      return { mode: 'unpaid-forecast' as const, withheld: rule.reason ?? null,
        result: compareOriginalTrial23(s, hypothetical, structuredClone(input)) };
    },
    commitOriginalAction23(ticket: OriginalTicket23, consent?: Consent23) {
      const s = read(), q = tickets.find(ticket, s.saveEpoch, consent?.deliberate === true);
      if (!q.ok) return q;
      if (q.done) return { ok: true, duplicate: true } as const;
      const reason = blocked(s);
      if (reason) return deny(reason);
      let error = 'write-not-committed';
      let committed = false;
      let receipt: GrowthReceipt | undefined;
      let debit: CraftDebit24 | undefined;
      try {
        committed = s.chronicleAction(live => {
          const current = read();
          if (live !== current || current.saveEpoch !== s.saveEpoch) { error = 'save-changed'; return null; }
          const stop = blocked(current);
          if (stop) { error = stop; return null; }
          const checked = preview(current, q.payload.request, q.payload.forge);
          if (!checked.ok) { error = checked.reason; return null; }
          if (checked.key !== q.payload.key) { error = 'requote'; return null; }
          if (!validLifetime23({ ...current, ...checked.verdict.patch })) { error = 'invalid-original-book'; return null; }
          receipt = checked.verdict.receipt;
          const after = { ...current, ...checked.verdict.patch };
          const request = q.payload.request;
          debit = {
            action: request.type === 'forge' ? 'forge' : request.action.kind,
            objectId: receipt?.target ?? checked.view.next?.id ?? checked.view.prior?.id ?? null,
            life: current.reincarnationCount + 1, episode: current.ascensionCount,
            revisionBefore: current.relicLifetime?.rev ?? 0, revisionAfter: after.relicLifetime?.rev ?? 0,
            changes: settledResourceChanges24(current, after),
          };
          return checked.verdict.patch;
        });
      } catch { return deny('write-not-committed'); }
      if (!committed) return deny(error);
      tickets.finish(ticket);
      if (debit) settled24.set(ticket, { epoch: s.saveEpoch, value: debit });
      return { ok: true, duplicate: false, receipt: receipt && structuredClone(receipt) } as const;
    },
    /** Separate exact-ticket receipt. No quote, cancelled consent or failed save can produce one. */
    readOriginalDebit24(ticket: OriginalTicket23) {
      const entry = settled24.get(ticket);
      return entry?.epoch === read().saveEpoch ? structuredClone(entry.value) : null;
    },
    cancelOriginalAction23(ticket: OriginalTicket23) { return tickets.cancel(ticket); },
    beginOriginalTrial23(input: OriginalTrialInput23, ticket: OriginalTicket23) {
      const s = read(), reason = blocked(s);
      if (reason) return deny(reason);
      const q = tickets.find(ticket, s.saveEpoch, true);
      if (!q.ok) return q;
      if (q.done) return deny('closed');
      const { request } = q.payload;
      if (request.type === 'growth' && request.action.kind === 'smith') return deny('not-yet-owned');
      try {
        const p = preview(s, q.payload.request, q.payload.forge);
        if (!p.ok) return p;
        if (p.key !== q.payload.key) return deny('requote');
        const ctx = structuredClone(input);
        const compared = compareOriginalTrial23(s, { ...s, ...p.verdict.patch }, ctx);
        if (!compared.ok) return compared;
        const expected = (side: TrialSide24) => {
          const { result, unusedInputs } = compared[side];
          return { result, unusedInputs };
        };
        return { ...compared, trial: trials.issue(s.saveEpoch, { quote: ticket, ctx, keys: { ...compared.keys },
          expected: structuredClone({ before: expected('before'), after: expected('after') }) }) };
      } catch { return deny('invalid-scenario'); }
    },
    recheckOriginalTrial23(trial: OriginalTicket23, side: 'before' | 'after') {
      const s = read(), q = trials.find(trial, s.saveEpoch, true);
      if (!q.ok) return q;
      const key = originalOpeningKey23(s, trialOpening23(s, q.payload.ctx));
      return key === q.payload.keys[side] ? { ok: true } as const : deny('different-opening');
    },
    /** Optional C integration. Attestation uses an actual issued, paid and accepted tower turn. */
    prepareOriginalRematch24(trial: OriginalTicket23, side: TrialSide24) {
      const s = read(), reason = blocked(s);
      if (reason) return deny(reason);
      const q = trials.find(trial, s.saveEpoch, true);
      if (!q.ok) return q;
      if (q.done) return deny('closed');
      if ((side !== 'before' && side !== 'after') || !canIssueRematch24(s)) return deny('invalid-scenario');
      const { ctx, keys, expected } = q.payload;
      if (side === 'after' && settled24.get(q.payload.quote)?.epoch !== s.saveEpoch) return deny('not-confirmed');
      const setup = s.beginInk(ctx.plan, ctx.floor, 'chosen');
      if (!setup) return deny('store-rejected');
      if (originalOpeningKey23(s, setup) !== keys[side]) {
        s.leaveInk(setup);
        return deny('different-opening');
      }
      const observedPeople = ctx.recordEvents25 === true ? participants25(s) : undefined;
      let phase: 'issued' | 'live' | 'closed' = 'issued';
      const current = () => {
        const state = read();
        return canIssueRematch24(state) && state.saveEpoch === s.saveEpoch ? state : null;
      };
      // The renderer uses the actual setup, not a projected trial copy.
      return { ok: true, setup,
        launch: () => {
          if (phase !== 'issued') return false;
          const live = current();
          const consent = live && trials.find(trial, live.saveEpoch, true);
          if (!live || !consent?.ok || consent.done ||
              originalOpeningKey23(live, trialOpening23(live, ctx)) !== keys[side] || !live.launchInk(setup)) {
            live?.leaveInk(setup); phase = 'closed';
            return false;
          }
          trials.finish(trial);
          phase = 'live';
          return true;
        },
        cancel: () => {
          if (phase === 'closed') return false;
          current()?.leaveInk(setup); phase = 'closed';
          return true;
        },
        settle: (result: InkResult, practicedGear?: string) => {
          if (phase !== 'live') return deny('closed');
          const live = current();
          if (!live) { phase = 'closed'; return deny('save-changed'); }
          if (!live.settleInk(setup, result, practicedGear)) return deny('store-rejected');
          phase = 'closed';
          const comparison = matchVerifiedFight24(expected[side], result);
          const replay = observedPeople && snapshotTurnReader25(setup, observedPeople, result);
          return { ok: true, comparison, ...(replay && {
            readAcceptedTurn25: () => {
              const observed = replay();
              return observed && { source: 'accepted-turn-replay' as const, ...observed };
            },
            // Issued only AFTER the Store independently replays and accepts the real turn.
            attestation25: { floor: setup.floor, side, ticks: result.ticks, comparison,
              sameTapeAndResult: comparison === 'matched' || comparison === 'matched-prefix' },
          }) } as const;
        },
      } as const;
    },
    cancelOriginalTrial23(trial: OriginalTicket23) { return trials.cancel(trial); },
  };
}

export const {
  listOriginals23, previewOriginalAction23, previewOriginalForge23, forecastOriginalForgeTrial23, forecastOriginalStudyTrial26, commitOriginalAction23,
  cancelOriginalAction23, beginOriginalTrial23, recheckOriginalTrial23, cancelOriginalTrial23,
  prepareOriginalRematch24, readOriginalDebit24,
} = createOriginalApi23(useWorldStore.getState, () => isBattleActive() || hasIssuedTower23(useWorldStore.getState()));
