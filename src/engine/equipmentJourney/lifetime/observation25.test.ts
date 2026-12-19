import { describe, it, expect } from 'vitest';
import { createInitialState } from '../../saveEngine';
import { seededRandom } from '../../../utils/random';
import { runInkDuel } from '../../towerInk';
import { readLifetime, projectLifetime } from '../../natalCraft/lifetime/core';
import { openOriginalPlayback25 } from './playback25';
import { readOriginalAppearance25 } from './appearance25';
import { readOriginalBout25, readOriginalMove25, readNativeCast25 } from './fightFeed25';
import { compareOriginalTrial23 } from './trial';
import { measureShowcaseOpponent25 } from './opponent25';

const plan = { form: 'sword', stance: 'A', auto: true } as const;
const uid = 'old:relic_wooden_sword';
const wooden = { payload: 'native', trigger: 'return', aim: 'origin', hold: 0, branches: 0, tether: false } as const;
function game() {
  const s = createInitialState(1725, seededRandom(17)); s.unlockedSystems = ['combat']; s.realmIndex = 2; s.bestTowerWave = 4;
  return s;
}
function fixture() {
  const s = game(), b = readLifetime(s), o = b.items.find(i=>i.id===uid)!;
  o.used = 1; o.bonded = true; b.contract = uid; o.installed = { shape: { ...wooden }, sources: [] };
  return { ...s, ...projectLifetime(s,b) };
}
describe('render-facing original observations (no mutation or presentation rules)', () => {
  it('resolves only a named original; distinguishes unknown provenance, proposed, paid and active', () => {
    const s = game(), before = structuredClone(s);
    const sketch = readOriginalAppearance25(s, uid, { shape: { ...wooden, payload: 'thunder' } })!;
    expect(sketch).toMatchObject({ id: uid, material: 'bamboo', active: null, installed: null, contract: { current: false },
      journey: { source: null }, quote: { payable: false } });
    expect(readOriginalAppearance25(s,'relic_wooden_sword')).toBeNull();
    expect(sketch.progression?.steps.every(v=>v.to>v.from)).toBe(true);
    expect(s).toEqual(before);
    const embodied = fixture(), shown = readOriginalAppearance25(embodied, uid)!;
    expect(shown.active?.shape).toEqual(wooden); expect(shown.carrier?.capacity).toBeGreaterThanOrEqual(shown.active!.occupied);
    const b = readLifetime(embodied); b.slots={};
    const unheld = readOriginalAppearance25({ ...embodied, ...projectLifetime(embodied,b) }, uid)!;
    expect(unheld.installed).not.toBeNull(); expect(unheld.active).toBeNull();
  });
  it('uses actual same-floor outcomes and impact records; chart sampling cannot change the duel', () => {
    const s = fixture(), before = structuredClone(s);
    const simple = compareOriginalTrial23(s,s,{ floor: 5, plan });
    const detailed = compareOriginalTrial23(s,s,{ floor: 5, plan, recordEvents25: true });
    if (!simple.ok || !detailed.ok) throw Error('fixture-floor-not-open');
    expect(readOriginalBout25(simple.after)).toBeNull();
    const side = detailed.after, bout = readOriginalBout25(side)!;
    expect(bout.floor).toBe(5); expect(bout.terminal.tick).toBe(side.result.ticks);
    expect(bout.impacts).toEqual(simple.after.hits); expect(bout.traces).toEqual(simple.after.relicEvents);
    expect(side.result).toEqual(runInkDuel(detailed.opening.after)); expect(s).toEqual(before);
    expect(bout.order).toHaveLength(bout.impacts.length+bout.traces.length+bout.casts.length+bout.warnings.length+
      bout.decisions.length+bout.inputs.length+bout.bank.length);
    expect(bout.order.every((ev,i)=>i===0 || ev.tick>=bout.order[i-1].tick)).toBe(true);
    const release = bout.traces.find(ev=>ev.phase==='launch')!;
    expect(release).toBeTruthy();
    const key = { objectId: release.objectId, lane: release.lane, root: release.root };
    const move = readOriginalMove25(bout,key); if (!move.ok) throw Error(move.reason);
    expect(move.finished).toBe(true); expect(move.strands[0].from).toEqual(release.from);
    expect(move.contribution.hpDamage).toBe(move.events.reduce((n,e)=>n+(e.phase==='hit'?e.amount:0),0));
    expect(readOriginalMove25(bout,{...key,objectId:'a different twin'})).toEqual({ok:false,reason:'unobserved-carrier'});
    expect(readOriginalMove25(bout,{...key,root:-1})).toEqual({ok:false,reason:'unobserved-release'});
    const playback=openOriginalPlayback25(detailed,'after'), first=playback.frameAt(0)!;
    expect(playback.frameAt(-1)).toBeNull();expect(playback.frameAt(playback.endTick+1)).toBeNull();
    expect(playback.frameAt(playback.endTick)?.terminalMatches).toBe(true);
    expect(playback.frameAt(0)).toEqual(first);const paused=playback.frameAt(32)!;
    paused.player.hp=-999;expect(playback.frameAt(32)?.player.hp).not.toBe(-999);
    expect(playback.frameAt(playback.endTick)?.terminalMatches).toBe(true);
    const native=readNativeCast25(bout,0)!;expect(native.originalId).toBeNull();expect(native.contribution).toBeNull();
  });
  it('a locked candidate cannot alter the selected enemy; equal pair cannot become an advertised advantage',()=>{
    const s=game(); const locked=measureShowcaseOpponent25(s,s,1,{floor:100,plan},uid);
    expect(locked).toEqual({selectedFloor:1,candidate:100,offer:null,reason:'floor-locked'});
    expect(measureShowcaseOpponent25(s,s,1,{floor:5,plan},uid)).toEqual({selectedFloor:1,candidate:5,offer:null,reason:'no-measured-carrier-difference'});
  });
});
