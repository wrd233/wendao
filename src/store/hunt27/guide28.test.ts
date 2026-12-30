import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inkSynth } from '../../audio/inkSynth';
import { createInitialState, parseSave, SAVE_KEY } from '../../engine/saveEngine';
import { runInkDuel } from '../../engine/towerInk';
import { createCombatTestEnvironment } from '../../test/combatHarness';
import { useGameStore as host } from '../useGameStore';
import { create28, type Query28, type Read28 } from './guide28';

const get = host.getState;
const plan = { form:'sword',stance:'A',auto:true } as const;
let epoch = 500;
beforeEach(()=>{
  createCombatTestEnvironment();
  const initial = createInitialState();
  host.setState({...initial,saveStatus:'ready',saveEpoch:++epoch});
});
afterEach(()=>{
  host.setState(host.getInitialState(),true);
  vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true;
});
function contract(v: Read28) {
  expect(typeof v.revision).toBe('string');
  expect(JSON.parse(JSON.stringify(v))).toEqual(v);
  expect(new Set(v.rows.map(r=>r.id)).size).toBe(v.rows.length);
  for(const r of v.rows) {
    expect(Object.values(r.facts).every(x=>['boolean','string','number'].includes(typeof x) &&
      (typeof x!=='number'||Number.isFinite(x)))).toBe(true);
    expect(new Set(r.actions.map(a=>a.id)).size).toBe(r.actions.length);
  }
}
describe('V8-28A: isolated synchronous read and checked scene actions',()=>{
  it('explains one immediate opening action, never invokes a native gesture or writes on a read/navigation',async()=>{
    const api=create28(host),q={view:'next'} as const;
    const state=get(), bytes=localStorage.getItem(SAVE_KEY), v=api.read(q);
    contract(v);
    expect(v.rows).toHaveLength(1);
    const [r]=v.rows,[a]=r.actions;
    expect(r).toMatchObject({kind:'next',facts:{target:'meridian',guide:'dantian'}});
    const req={q,revision:v.revision,rowId:r.id,actionId:a.id};
    expect(api.read(q)).toEqual(v);
    expect(await api.act(req)).toMatchObject({ok:true,target:'meridian',guide:'dantian'});
    expect(get()).toBe(state);
    expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
    expect(await api.act({...req,rowId:'forged'})).toMatchObject({ok:false,reason:'unknown-action'});
    expect(await api.act({...req,q:{view:'after'}})).toMatchObject({ok:false,reason:'stale-revision'});
    get().hardReset();
    expect(await api.act(req)).toMatchObject({ok:false,reason:'stale-revision'});
  });
  it('uses signed native state differences only after successful exact battle settlement',()=>{
    host.setState({unlockedSystems:[...new Set([...get().unlockedSystems,'combat' as const])]});
    const {read}=create28(host), q={view:'after'} as const;
    const setup=get().beginInk(plan,1)!;
    expect(get().launchInk(setup)).toBe(true);
    const result=runInkDuel(setup);
    expect(result.won).toBe(true);
    expect(read(q).rows).toEqual([]);
    expect(get().settleInk(setup,{...result,hp:result.hp+1})).toBe(false);
    expect(read(q).rows).toEqual([]);
    expect(get().settleInk(setup,result)).toBe(true);
    const v=read(q);contract(v);
    const resultRow=v.rows.find(r=>r.facts.observed==='accepted-victory')!;
    expect(resultRow).toMatchObject({floor:1,kind:'reward',facts:{source:'tower',settled:true}});
    expect(v.rows.some(r=>r.facts.unit==='spiritStones'&&Number(r.facts.count)>0)).toBe(true);
    expect(read({...q,eventId:resultRow.id}).rows).toEqual(v.rows);
    expect(read({...q,eventId:'forged'}).rows).toEqual([]);
    expect(read({view:'coach'}).rows).toEqual([]);
    expect(get().settleInk(setup,result)).toBe(false);
    expect(parseSave(localStorage.getItem(SAVE_KEY)!)?.bestTowerWave).toBe(1);
    get().hardReset();
    expect(read(q).rows).toEqual([]);
  });
  it('identifies the exact new object in the combat kit before the gear scene unlocks',async()=>{
    // Same reachable first meridian and real four tower battles, no injected loot.
    for(let i=0;i<200&&get().qi<140;i++) get().manualMeditate();
    get().unlockMeridian('qi_1');
    expect(get().unlockedMeridians).toContain('qi_1');
    expect(get().unlockedSystems).not.toContain('gear');
    const api=create28(host);
    for(let floor=1;floor<=4;floor++) {
      const setup=get().beginInk(plan,floor,'chosen')!;
      expect(get().launchInk(setup)).toBe(true);
      const result=runInkDuel(setup);
      expect(result.won).toBe(true);
      expect(get().settleInk(setup,result)).toBe(true);
    }
    const earned=get().relicLifetime?.items.find(x=>x.species==='relic_silk_sword');
    expect(earned).toBeTruthy();
    const q={view:'after',floor:4,objectId:earned!.id} as const;
    const v=api.read(q);contract(v);expect(v.rows).toHaveLength(1);
    const r=v.rows[0];
    expect(r).toMatchObject({itemId:earned!.species,objectId:earned!.id,
      facts:{target:'combat',sheet:'combat:prepare',controlAttribute:'data-kit-relic',controlValue:earned!.species}});
    const bytes=localStorage.getItem(SAVE_KEY);
    expect(await api.act({q,revision:v.revision,rowId:r.id,actionId:r.actions[0].id})).toEqual({ok:true,target:'combat',floor:4,objectId:earned!.id,guide:'kit-compare-relic_silk_sword'});
    expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
    const nextQ={view:'next'} as const, next=api.read(nextQ);
    const opened=next.rows[0];
    expect(opened).toMatchObject({itemId:earned!.species,objectId:earned!.id,facts:{guide:'kit-compare-relic_silk_sword'}});
    expect(opened.id.endsWith(':'+earned!.id)).toBe(true);
    expect(await api.act({q:nextQ,revision:next.revision,rowId:opened.id,actionId:opened.actions[0].id})).toMatchObject({ok:true,guide:'kit-compare-relic_silk_sword',objectId:earned!.id});
  });
  it('forecasts the same unfinished opening step after a native return and its dismissal',()=>{
    for(let i=0;i<200&&get().qi<140;i++) get().manualMeditate();
    get().unlockMeridian('qi_1');
    const setup=get().beginInk(plan,1,'chosen')!;
    expect(get().launchInk(setup)).toBe(true);
    expect(get().settleInk(setup,runInkDuel(setup))).toBe(true);
    const since=get().lastSavedAt;
    vi.spyOn(Date,'now').mockReturnValue(since+600_000);
    get().resumeFromBackground(since);
    expect(get().pendingOfflineSummary?.elapsedSec).toBe(600);
    const api=create28(host), before=localStorage.getItem(SAVE_KEY);
    const preview=api.read({view:'after'}).rows.filter(r=>r.kind==='next');
    expect(preview).toHaveLength(1);
    expect(preview[0].facts).toMatchObject({reason:'try-tower',target:'combat',afterDismiss:true});
    get().dismissOfflineSummary();
    const opened=api.read({view:'next'}).rows[0];
    expect(opened.facts).toMatchObject({reason:preview[0].facts.reason,target:preview[0].facts.target});
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  });
  it('does not surface a result when quota refuses the native settlement',()=>{
    host.setState({unlockedSystems:[...new Set([...get().unlockedSystems,'combat' as const])]});
    const {read}=create28(host);
    const setup=get().beginInk(plan,1)!;expect(get().launchInk(setup)).toBe(true);
    const bytes=localStorage.getItem(SAVE_KEY), write=localStorage.setItem.bind(localStorage);
    vi.spyOn(localStorage,'setItem').mockImplementation((k,v)=>{
      if(k===SAVE_KEY) throw new DOMException('quota','QuotaExceededError');
      write(k,v);
    });
    expect(get().settleInk(setup,runInkDuel(setup))).toBe(false);
    expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
    expect(read({view:'after'}).rows).toEqual([]);
    expect(read({view:'coach'}).rows).toEqual([]);
  });
  it('has serializable rows in all four views and rejects malformed queries and old sessions',async()=>{
    const a=create28(host),b=create28(host),q={view:'next'} as const;
    for(const view of ['next','hunt','after','coach'] as const) contract(a.read({view,objectId:'relic_silk_sword'}));
    expect(a.read({view:'after',floor:NaN})).toEqual({revision:'invalid-query',rows:[]});
    const v=a.read(q), r=v.rows[0];
    const req={q,revision:v.revision,rowId:r.id,actionId:r.actions[0].id};
    expect(await b.act(req)).toMatchObject({ok:false,reason:'stale-revision'});
    host.setState({saveStatus:'unavailable'});
    expect(await a.act(req)).toMatchObject({ok:false,reason:'save-not-ready'});
    const invalid={view:'unknown'} as unknown as Query28;
    expect(await a.act({...req,q:invalid})).toMatchObject({ok:false,reason:'invalid-query'});
  });
});
