import { describe, expect, it } from 'vitest';
import { createInitialState, serializeSave } from '../saveEngine';
import { captureLongJourneyReturn, readLongJourneyPace } from './longJourneyPace';

const now = 1790000000000;
const fresh = () => ({...createInitialState(now), saveEpoch: 4});
describe('observed idle vs a genuine long-life decision', () => {
  it('does not invent a compulsory wait, a free grant, or a second main suggestion for a resting player', () => {
    const s = fresh(), bytes = serializeSave(s, now), before = captureLongJourneyReturn(s, now, 'observe');
    const after = captureLongJourneyReturn({...s, qi:s.qi+3}, now + 7200000, 'observe');
    const window = readLongJourneyPace([before, after, after]);
    expect(window).toMatchObject({reason:'rest-by-choice',opportunity:null,repeatedReturns:1,observedMs:7200000,
      netWhileFrontierUnchanged:{qi:3},forcedGlobalWaitMs:null});
    expect(serializeSave(s,now)).toBe(bytes);
  });
  it('does not chain a different save, return, intent, frontier or a reversed clock', () => {
    const s=fresh(), a=captureLongJourneyReturn(s,now,'tower-only');
    const b={...a,atMs:now+100};
    for(const changed of [{...b,epoch:5},{...b,life:1},{...b,era:1},{...b,floor:b.floor+1},
      {...b,intent:'observe' as const},{...b,atMs:now-1}]) {
      expect(readLongJourneyPace([a,changed])).toMatchObject({observedMs:0,repeatedReturns:0});
    }
    expect(readLongJourneyPace([a,b])?.reason).toBe('limited-to-tower');
  });
  it('cannot infer a readiness time from a deficit, and gives pending player consent precedence', () => {
    const a=captureLongJourneyReturn(fresh(),now,'ascend');
    expect(a.gates.length).toBeGreaterThan(0);
    expect(readLongJourneyPace([a])).toMatchObject({reason:'not-proven',opportunity:null});
    expect(readLongJourneyPace([{...a, ready:true,pending:true}])).toMatchObject({reason:'pending-player-resolution',opportunity:null});
    expect(readLongJourneyPace([{...a,ready:true}])?.opportunity?.action).toBe('review-breakthrough');
    expect(readLongJourneyPace([{...a, recovery:{action:'review-visible-offer',system:'market',id:'sword_corridor',index:3,price:50,shortfall:1}}]))
      .toMatchObject({reason:'recorded-gate',opportunity:null,diagnostic:{shortfall:1}});
    expect(readLongJourneyPace([])).toBe(null);
    expect(()=>captureLongJourneyReturn(fresh(),NaN,'observe')).toThrow('atMs');
  });
});
