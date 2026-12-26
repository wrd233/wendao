import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInkDuel } from '../../engine/towerInk';
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../../engine/saveEngine';
import { REALMS } from '../../data/realms';
import { useWorldStore } from '../worldStore';
import { saveSession } from '../saveSession';
import { beginOriginalTrial23, cancelOriginalAction23, commitOriginalAction23,
  listOriginals23, previewOriginalAction23, recheckOriginalTrial23, cancelOriginalTrial23, readOriginalDebit24, prepareOriginalRematch24 } from './index';

const bamboo = 'relic_wooden_sword';
const get = useWorldStore.getState;
const yes = { deliberate: true } as const;
const plan = { form: 'sword', stance: 'A', auto: true } as const;
function disk() {
  const map = new Map<string, string>();
  let fail = false;
  const storage = { getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { if (fail && key === SAVE_KEY) throw Error('test full disk'); map.set(key, value); } };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', { localStorage: storage });
  const init = { ...createInitialState(), realmIndex: 2, herbs: { green_spirit_grass: 4 }, unlockedSystems: [...REALMS[2].unlocksSystems, 'combat' as const],
    spiritStones: 2_000, relicEssence: 100, soundEnabled: false };
  map.set(SAVE_KEY, serializeSave(init));
  saveSession.load();
  useWorldStore.setState({ ...init, saveEpoch: get().saveEpoch + 1, saveStatus: 'ready' });
  return { map, fail: () => { fail = true; } };
}
function smith() {
  const q = previewOriginalAction23({ type: 'growth', action: { kind: 'smith', species: bamboo, method: 'plain', keep: 'all' } });
  if (!q.ok) throw Error(q.reason);
  const r = commitOriginalAction23(q.ticket, yes);
  if (!r.ok || r.duplicate || !('receipt' in r) || !r.receipt?.target) throw Error(JSON.stringify(r));
  return r.receipt.target;
}
function life(action: Extract<Parameters<typeof previewOriginalAction23>[0], { type: 'life' }>['action']) {
  const q = previewOriginalAction23({ type: 'life', action });
  if (!q.ok) throw Error(q.reason);
  return q.ticket;
}
afterEach(() => vi.unstubAllGlobals());

describe('optional V23B real-store path', () => {
  it('durably changes a named original and keeps two identical equipment types independent after a reload', () => {
    const { map } = disk();
    const first = listOriginals23().slots.weapon!;
    const second = smith(), third = smith();
    expect(new Set([first, second, third]).size).toBe(3);
    expect(previewOriginalAction23({ type: 'life', action: { kind: 'rename', id: bamboo, name: '歧义' } })).toEqual({ ok: false, reason: 'ambiguous-original' });
    const name = life({ kind: 'rename', id: first, name: '岁寒' });
    expect(commitOriginalAction23(name)).toEqual({ ok: false, reason: 'not-confirmed' });
    expect(commitOriginalAction23(name, yes)).toMatchObject({ ok: true, duplicate: false });
    const bytes = map.get(SAVE_KEY)!;
    expect(commitOriginalAction23(name, yes)).toEqual({ ok: true, duplicate: true });
    expect(map.get(SAVE_KEY)).toBe(bytes);
    const star = previewOriginalAction23({ type: 'growth', action: { kind: 'star', objectId: second } });
    expect(star.ok).toBe(true);
    if (!star.ok) throw Error(star.reason);
    expect(commitOriginalAction23(star.ticket, yes)).toMatchObject({ ok: true });
    expect(commitOriginalAction23(life({ kind: 'equip', id: second }), yes)).toMatchObject({ ok: true });
    const parsed = parseSave(map.get(SAVE_KEY)!);
    expect(parsed?.relicLifetime?.items.map(o => [o.id, o.species, o.name ?? '', o.stars]))
      .toEqual([[first, bamboo, '岁寒', 1], [second, bamboo, '', 2], [third, bamboo, '', 1]]);
    expect(parsed?.relicLifetime?.slots.weapon).toBe(second);
    expect(parsed?.equippedRelics).toEqual([bamboo]);
  });

  it('uses a real writer: cancellation, write failure and cross-tab collision never charge or rename', () => {
    const f = disk(), first = listOriginals23().slots.weapon!, existing = f.map.get(SAVE_KEY);
    const q = life({ kind: 'rename', id: first, name: '晨露' });
    expect(cancelOriginalAction23(q)).toBe(true);
    expect(commitOriginalAction23(q, yes)).toEqual({ ok: false, reason: 'closed' });
    const q2 = life({ kind: 'rename', id: first, name: '晨露' });
    f.fail();
    expect(commitOriginalAction23(q2, yes)).toEqual({ ok: false, reason: 'write-not-committed' });
    expect(get().saveStatus).toBe('unavailable');
    expect(f.map.get(SAVE_KEY)).toBe(existing);
    expect(listOriginals23().items.find(x => x.id === first)?.name).toBeUndefined();
    const d = disk(), active = listOriginals23().slots.weapon!;
    const q3 = life({ kind: 'rename', id: active, name: '疏影' });
    d.map.set(SAVE_KEY, serializeSave({ ...createInitialState(), spiritStones: 777 }));
    expect(commitOriginalAction23(q3, yes)).toEqual({ ok: false, reason: 'write-not-committed' });
    expect(get().saveStatus).toBe('stale');
    expect(parseSave(d.map.get(SAVE_KEY)!)?.spiritStones).toBe(777);
  });

  it('holds exact same-enemy trials in memory; issuing or reloading a real fight invalidates unsafe confirmations', () => {
    const { map } = disk();
    const second = smith(), q = life({ kind: 'equip', id: second });
    const raw = map.get(SAVE_KEY);
    const trial = beginOriginalTrial23({ floor: 1, plan }, q);
    if (!trial.ok) throw Error(trial.reason);
    expect(trial.opening.before.enemy).toEqual(trial.opening.after.enemy);
    expect(trial.encounter.pills).toEqual([]);
    expect(trial.before.result).toEqual(trial.after.result);
    expect(map.get(SAVE_KEY)).toBe(raw);
    expect(recheckOriginalTrial23(trial.trial, 'before')).toEqual({ ok: true });
    expect(recheckOriginalTrial23(trial.trial, 'after')).toEqual({ ok: false, reason: 'different-opening' });
    const active = get().beginInk(plan, 1)!;
    expect(active).toBeTruthy();
    expect(commitOriginalAction23(q, yes)).toEqual({ ok: false, reason: 'battle-active' });
    get().leaveInk(active);
    const old = get().saveEpoch;
    useWorldStore.setState({ saveEpoch: old + 1 });
    expect(recheckOriginalTrial23(trial.trial, 'before')).toEqual({ ok: false, reason: 'save-changed' });
    expect(commitOriginalAction23(q, yes)).toEqual({ ok: false, reason: 'save-changed' });
    expect(map.get(SAVE_KEY)).toBe(raw);
  });

  it('does not disclose the paid roll, permit artificial forecast, nor increment serial while opening previews', () => {
    const { map } = disk(), raw = map.get(SAVE_KEY);
    const request = { type: 'growth', action: { kind:'smith', species:bamboo, method:'field',keep:'all' } } as const;
    const q = previewOriginalAction23(request);
    if (!q.ok) throw Error(q.reason);
    expect(Object.keys(q.preview).sort()).toEqual(['offer', 'reveal', 'wallet']);
    expect(beginOriginalTrial23({ floor: 1, plan }, q.ticket)).toEqual({ ok: false, reason: 'not-yet-owned' });
    expect(previewOriginalAction23(request)).toMatchObject({ ok: true, preview: q.preview });
    expect(cancelOriginalAction23(q.ticket)).toBe(true);
    expect(get().relicLifetime?.smith).toBeUndefined();
    expect(map.get(SAVE_KEY)).toBe(raw);
  });
});

describe('V24B durable transaction and formal rematch adapters', () => {
  it('seals actual debit once, not the quote or a rejected storage attempt', () => {
    const f = disk();
    const q = previewOriginalAction23({ type: 'growth', action: { kind: 'smith', species: bamboo, method: 'plain', keep: 'all' } });
    if (!q.ok) throw Error(q.reason);
    expect(readOriginalDebit24(q.ticket)).toBeNull();
    expect(commitOriginalAction23(q.ticket, yes)).toMatchObject({ok:true, duplicate:false});
    const row = readOriginalDebit24(q.ticket);
    expect(row).toMatchObject({action:'smith', objectId:'r1', life:1, revisionBefore:0});
    expect(row?.changes).toEqual([
      {resource:'stones',before:2000,after:1988,change:-12},
      {resource:'herb:green_spirit_grass',before:4,after:3,change:-1},
    ]);
    expect(commitOriginalAction23(q.ticket, yes)).toEqual({ok:true,duplicate:true});
    expect(readOriginalDebit24(q.ticket)).toEqual(row);
    const q2=life({kind:'rename',id:'r1',name:'无付'});
    f.fail();
    expect(commitOriginalAction23(q2,yes)).toEqual({ok:false,reason:'write-not-committed'});
    expect(readOriginalDebit24(q2)).toBeNull();
    useWorldStore.setState({saveEpoch:get().saveEpoch+1});
    expect(readOriginalDebit24(q.ticket)).toBeNull();
  });

  it('checks named identity, paid launch and exact engine outcome before certifying a replay', () => {
    const { map }=disk(), second=smith(), change=life({kind:'equip',id:second});
    const ctx={floor:1,plan,tape:[{tick:2000,input:{type:'art' as const}}]};
    const raw=map.get(SAVE_KEY);
    const comparison=beginOriginalTrial23(ctx,change);
    if (!comparison.ok) throw Error(comparison.reason);
    expect(comparison.after.unusedInputs).toBe(1);
    expect(comparison.matchesSubmittedTape).toBe(false);
    expect(map.get(SAVE_KEY)).toBe(raw);
    expect(prepareOriginalRematch24(comparison.trial,'after')).toMatchObject({ok:false,reason:'not-confirmed'});
    expect(commitOriginalAction23(change,yes)).toMatchObject({ok:true});
    const live=prepareOriginalRematch24(comparison.trial,'after');
    if(!live.ok)throw Error(live.reason);
    const beforeLaunch=map.get(SAVE_KEY);
    expect(live.settle(comparison.after.result)).toEqual({ok:false,reason:'closed'});
    expect(map.get(SAVE_KEY)).toBe(beforeLaunch);
    expect(live.launch()).toBe(true);
    const actual=runInkDuel(live.setup);
    expect(live.settle({...actual, ticks:actual.ticks+1})).toEqual({ok:false,reason:'store-rejected'});
    expect(live.settle(actual)).toEqual({ok:true,comparison:'matched-prefix'});
    expect(parseSave(map.get(SAVE_KEY)!)?.bestTowerWave).toBe(1);
    expect(live.settle(actual)).toEqual({ok:false,reason:'closed'});
    expect(prepareOriginalRematch24(comparison.trial,'after')).toEqual({ok:false,reason:'closed'});
  });

  it('expires the isolated forecast before any battle is issued, and blocks while another is active', () => {
    disk();
    let now=1;
    const clock=vi.spyOn(performance,'now').mockImplementation(()=>now);
    try{
      const next=smith(), change=life({kind:'equip',id:next});
      const comparison=beginOriginalTrial23({floor:1,plan},change);
      if(!comparison.ok)throw Error(comparison.reason);
      const other=get().beginInk(plan,1)!;
      expect(prepareOriginalRematch24(comparison.trial,'before')).toEqual({ok:false,reason:'battle-active'});
      get().leaveInk(other);
      const opened=prepareOriginalRematch24(comparison.trial,'before');
      if(!opened.ok)throw Error(opened.reason);
      now+=300_000;
      expect(opened.launch()).toBe(false);
      expect(prepareOriginalRematch24(comparison.trial,'before')).toEqual({ok:false,reason:'closed'});
      const upcoming = beginOriginalTrial23({floor:1,plan},life({kind:'equip',id:next}));
      if (!upcoming.ok) throw Error(upcoming.reason);
      const aborted=prepareOriginalRematch24(upcoming.trial,'before');
      if(!aborted.ok)throw Error(aborted.reason);
      expect(cancelOriginalTrial23(upcoming.trial)).toBe(true);
      expect(aborted.launch()).toBe(false);
      expect(get().towerInk.bouts).toBe(0);
    }finally{clock.mockRestore();}
  });

  it('does not attest a cancelled upgrade on an unequipped original even when both openings are identical', () => {
    const {map}=disk();
    const next=smith();
    const quote=previewOriginalAction23({type:'growth',action:{kind:'enhance',objectId:next}});
    if(!quote.ok)throw Error(quote.reason);
    const comparison=beginOriginalTrial23({floor:1,plan},quote.ticket);
    if(!comparison.ok)throw Error(comparison.reason);
    expect(comparison.keys.before).toBe(comparison.keys.after);
    const raw=map.get(SAVE_KEY);
    expect(cancelOriginalAction23(quote.ticket)).toBe(true);
    expect(readOriginalDebit24(quote.ticket)).toBeNull();
    expect(prepareOriginalRematch24(comparison.trial,'after')).toEqual({ok:false,reason:'not-confirmed'});
    expect(map.get(SAVE_KEY)).toBe(raw);
    const unchanged=prepareOriginalRematch24(comparison.trial,'before');
    if(!unchanged.ok)throw Error(unchanged.reason);
    expect(unchanged.launch()).toBe(true);
    expect(unchanged.settle(runInkDuel(unchanged.setup))).toEqual({ok:true,comparison:'matched'});
  });

  it('matches the same accepted action after the engine normalizes field order and signed zero', () => {
    disk();
    const next=smith(), change=life({kind:'equip',id:next});
    const comparison=beginOriginalTrial23({floor:1,plan,tape:[{tick:2,input:{y:2,x:-0,type:'point'}}]},change);
    if(!comparison.ok)throw Error(comparison.reason);
    const live=prepareOriginalRematch24(comparison.trial,'before');
    if(!live.ok)throw Error(live.reason);
    expect(live.launch()).toBe(true);
    const actual=runInkDuel(live.setup,[{tick:2,input:{type:'point',x:0,y:2}}]);
    expect(live.settle(actual)).toEqual({ok:true,comparison:'matched'});
  });

  it('detects a different legal input after settling, without blocking the actual player turn',()=>{
    disk();
    const next=smith(), change=life({kind:'equip',id:next});
    const comparison=beginOriginalTrial23({floor:1,plan},change);
    if(!comparison.ok)throw Error(comparison.reason);
    const live=prepareOriginalRematch24(comparison.trial,'before');
    if(!live.ok)throw Error(live.reason);
    expect(live.launch()).toBe(true);
    const actual=runInkDuel(live.setup,[{tick:2,input:{type:'guard'}}]);
    expect(live.settle(actual)).toEqual({ok:true,comparison:'different-input'});
  });
});
