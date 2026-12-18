import { describe, it, expect } from 'vitest';
import { createInitialState, parseSave, serializeSave } from '../saveEngine';
import { observeJourney, checkJourneyClaim } from './replay';

describe('journey replay witnesses', () => {
  it('reads the same persisted evidence and never makes passive goals an action receipt', () => {
    const state = createInitialState(1890000000000);
    const text = serializeSave(state, 1890000000000);
    expect(observeJourney(state)).toEqual(observeJourney(parseSave(text, 1890000000000)!));
    expect(serializeSave(state,1890000000000)).toBe(text);
    expect(observeJourney(state).fixed).toBe(0);
  });
  const example = { elapsedMs: 20000, previousLife: 1, life: 1, beforeFloor: 3, afterFloor: 4, foughtFloor: 4, won:true, newFixed:0, fixedBefore: 2, fixedAfter: 2 };
  it('accepts a genuine frontier, defeat and rematch', () => {
    expect(checkJourneyClaim(example)).toBeNull();
    expect(checkJourneyClaim({...example,won:false,afterFloor:3})).toBeNull();
    expect(checkJourneyClaim({...example,foughtFloor:2,afterFloor:3})).toBeNull();
  });
  it.each([
    ['defeat reported as a win',{won:false},'afterFloor'],
    ['quiet reward auto-claim',{newFixed:1,fixedAfter:3},'fixedAfter'],
    ['old-life closure',{life:2},'life'],
    ['time reversal',{elapsedMs:-1},'elapsedMs'],
    ['no combat tick',{elapsedMs:0},'elapsedMs'],
    ['non-finite position',{beforeFloor:Infinity},'beforeFloor'],
    ['skipping a frontier',{foughtFloor:12,afterFloor:3},'foughtFloor'],
    ['negative historical claims',{fixedBefore:-1},'fixedBefore'],
  ] as const)('rejects %s', (_, delta, path) => { expect(checkJourneyClaim({...example,...delta})).toEqual(path); });
});
