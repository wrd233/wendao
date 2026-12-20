// Isolated QA-only controls: this code is never a dependency of the shipped game.
// Compile against the exact released product. The keyboard/pointer never invents a turn or reward.
import { useWorldStore } from '../../../../src/store/worldStore';
import * as E from '../../../../src/store/natalCraft';
import { readStudy26 } from '../../../../src/engine/natalCraft/research/study26';
import { readFittedStudy26 } from '../../../../src/engine/natalCraft/research/fitted26';
import { readOriginalBout25 } from '../../../../src/engine/equipmentJourney/lifetime/fightFeed25';
import { runInkDuel } from '../../../../src/engine/towerInk';
import { SAVE_KEY } from '../../../../src/engine/saveEngine';
const get = useWorldStore.getState,
  wood = 'old:relic_wooden_sword',
  silk = 'r1';
const status = document.querySelector('pre')!,
  out = document.querySelector('output')!;
const raw = () => localStorage.getItem(SAVE_KEY);
function state() {
  const s = get(),
    d = JSON.parse(raw()!);
  return {
    ready: s.saveStatus,
    stones: s.spiritStones,
    ess: s.relicEssence,
    owned: s.ownedRelics,
    objects: s.relicLifetime?.items.map((o) => [o.id, o.species, o.source, o.used, o.stars]),
    slot: s.relicLifetime?.slots.weapon,
    contract: s.relicLifetime?.contract,
    bouts: s.towerInk.bouts,
    reforged: readFittedStudy26(s, wood),
    study: readStudy26(s, wood, silk),
    disk: {
      schema: d.schemaVersion,
      stones: d.spiritStones,
      ess: d.relicEssence,
      slot: d.relicLifetime?.slots.weapon,
      contract: d.relicLifetime?.contract,
    },
  };
}
function show(name: string, result: unknown) {
  out.value = JSON.stringify(result);
  status.dataset.done = name;
  status.textContent =
    name +
    '\n' +
    JSON.stringify(
      { state: state(), result },
      (k, v) =>
        ['traces', 'impacts', 'order', 'times', 'frames', 'battle', 'actions'].includes(k)
          ? '[原始条目见下载 JSON]'
          : v,
      2,
    ).slice(0, 2600);
}
let quote: any = null,
  trial: any = null;
const ask = (kind: string, sourceId?: string) =>
  E.previewOriginalAction23({
    type: 'study',
    action: { kind, objectId: wood, ...(sourceId ? { sourceId, fit: true } : {}) },
  } as any);
function on(name: string, op: () => unknown) {
  document.querySelector('#' + name)!.addEventListener('click', () => {
    try {
      show(name, op());
    } catch (e) {
      show(name, { error: String(e) });
    }
  });
}
on('facts', state);
on('unknown', () => {
  const before = raw(),
    v = ask('learn', 'not-owned');
  return { response: v, unchanged: raw() === before };
});
on('decline', () => {
  const before = raw(),
    q = ask('learn', silk);
  if (!q.ok) return q;
  const cancelled = E.cancelOriginalAction23(q.ticket),
    refused = E.commitOriginalAction23(q.ticket, { deliberate: true });
  return { cancelled, refused, unchanged: raw() === before };
});
on('quote', () => {
  const before = raw();
  quote = ask('learn', silk);
  return { ok: quote.ok, reason: quote.reason, listed: quote.preview, unchanged: raw() === before };
});
on('trial', () => {
  const before = raw();
  if (!quote?.ok) throw Error('no quote');
  trial = E.beginOriginalTrial23(
    { floor: 5, plan: { form: 'sword', stance: 'A', auto: true }, recordEvents25: true },
    quote.ticket,
  );
  if (!trial.ok) return trial;
  const a = readOriginalBout25(trial.before),
    b = readOriginalBout25(trial.after);
  return {
    ok: true,
    readOnly: raw() === before,
    opening: trial.opening,
    encounter: trial.encounter,
    before: { result: trial.before.result, record: a },
    after: { result: trial.after.result, record: b },
    unpaid: E.prepareOriginalRematch24(trial.trial, 'after'),
  };
});
on('quota', () => {
  const before = state(),
    original = Storage.prototype.setItem,
    initial = raw(),
    attempts: string[] = [];
  Storage.prototype.setItem = function (key: string, value: string) {
    if (key === SAVE_KEY) {
      attempts.push(key);
      throw new DOMException('Only the anonymous test key ran out of space', 'QuotaExceededError');
    }
    return original.call(this, key, value);
  };
  try {
    const rejected = E.commitOriginalAction23(quote.ticket, { deliberate: true });
    return {
      rejected,
      receipt: E.readOriginalDebit24(quote.ticket),
      attempts,
      unchanged: initial === raw(),
      before,
      after: state(),
    };
  } finally {
    Storage.prototype.setItem = original;
  }
});
on('pay', () => {
  const before = state(),
    a = E.commitOriginalAction23(quote.ticket, { deliberate: true }),
    debit = E.readOriginalDebit24(quote.ticket);
  return { response: a, debit, before, after: state() };
});
on('repeat', () => {
  const before = raw(),
    res = E.commitOriginalAction23(quote.ticket, { deliberate: true });
  return { res, unchanged: raw() === before };
});
on('rematch', () => {
  const before = state(),
    op = E.prepareOriginalRematch24(trial.trial, 'after');
  if (!op.ok) return op;
  if (!op.launch()) throw Error('real tower refused');
  const measured = runInkDuel(op.setup),
    res = op.settle(measured);
  if (!res.ok) return res;
  const detail = 'readAcceptedTurn25' in res ? res.readAcceptedTurn25?.() : null;
  return { ok: true, kernel: measured, comparison: res.comparison, detail, before, after: state() };
});
on('unfit', () => {
  const before = state(),
    q = ask('unfit');
  if (!q.ok) return q;
  const response = E.commitOriginalAction23(q.ticket, { deliberate: true });
  return { response, debit: E.readOriginalDebit24(q.ticket), before, after: state() };
});

function changeStudy(action: Parameters<typeof E.previewOriginalAction23>[0]) {
  const before = state(),
    q = E.previewOriginalAction23(action);
  if (!q.ok) return q;
  const response = E.commitOriginalAction23(q.ticket, { deliberate: true });
  return { response, debit: E.readOriginalDebit24(q.ticket), before, after: state() };
}
on('refit', () =>
  changeStudy({ type: 'study', action: { kind: 'fit', objectId: wood, key: 'silk-recall' } }),
);
on('iron', () =>
  changeStudy({ type: 'study', action: { kind: 'learn', objectId: wood, sourceId: 'r2', fit: true } }),
);
