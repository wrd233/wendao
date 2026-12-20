import { afterEach, expect, it, vi } from 'vitest';
import { createInitialState, SAVE_KEY, serializeSave } from '../engine/saveEngine';
import { createSaveSession, saveSession } from './saveSession';
import { useGameStore as game } from './useGameStore';
import { REALMS } from '../data/realms';
import { seededRandom } from '../utils/random';
import { createCombatTestEnvironment } from '../test/combatHarness';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('相同时间戳下旧页也不能覆盖领取、导入或重置', () => {
  createCombatTestEnvironment();
  const a = createSaveSession(), b = createSaveSession();
  const state = a.load().state;
  b.load();
  const claimed = serializeSave({ ...state, mainQuest: { meditate: 'claimed' } });
  expect(a.write(claimed)).toBe('ready');
  expect(b.write(serializeSave(state))).toBe('stale');
  expect(b.write(serializeSave(state), true)).toBe('stale');
  expect(localStorage.getItem(SAVE_KEY)).toBe(claimed);
  expect(a.write(serializeSave(state), true)).toBe('ready');
  expect(a.previous()).toBe(claimed);
});

it('坏档保留原码，显式恢复才替换，写入异常不更新基准', () => {
  createCombatTestEnvironment();
  localStorage.setItem(SAVE_KEY, ' broken ');
  const session = createSaveSession();
  expect(session.load().saveStatus).toBe('invalid');
  const next = serializeSave(createInitialState());
  expect(session.write(next)).toBe('invalid');
  expect(localStorage.getItem(SAVE_KEY)).toBe(' broken ');
  vi.spyOn(localStorage, 'setItem').mockImplementationOnce(() => { throw new Error('quota'); });
  expect(session.write(next, true)).toBe('unavailable');
  expect(session.original()).toBe(' broken ');
  expect(session.write(next, true)).toBe('ready');
  expect(localStorage.getItem(SAVE_KEY + ':damaged')).toBe(' broken ');
});

it('导入或重置前的进度跨自动保存与重载仍可恢复', () => {
  createCombatTestEnvironment();
  const session = createSaveSession();
  const state = session.load().state;
  const original = serializeSave({ ...state, bestTowerWave: 23, towerPeakWave: 23 });
  expect(session.write(original)).toBe('ready');
  expect(session.write(serializeSave(state), true)).toBe('ready');
  expect(session.write(serializeSave({ ...state, qi: 42 }))).toBe('ready');
  const next = createSaveSession();
  expect(next.load().state.qi).toBe(42);
  expect(next.beforeReplace()).toBe(original);
});

// An origin-scoped synthetic disk, not a patched parser or offline engine. Hours
// cross local midnight in multiple zones. Saves are opened in new sessions.
const T = 1_800_000_000_000, H = 3_600_000;
function disk25() {
  const disk = new Map<string, string>();
  const now = vi.spyOn(Date, 'now').mockReturnValue(T);
  vi.spyOn(Math, 'random').mockImplementation(seededRandom(42));
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => disk.set(k,v),
    removeItem: (k: string) => disk.delete(k),
  });
  const state = createInitialState(T, seededRandom(17));
  state.realmIndex = 4; state.unlockedSystems = [...REALMS[4].unlocksSystems];
  state.bestTowerWave = state.towerPeakWave = state.towerRewardWave = state.imprintedSweepWave = 10;
  state.herbs = {green_spirit_grass:15}; state.towerAuto.enabled = false; state.soundEnabled = false;
  const original = serializeSave(state, T);
  disk.set(SAVE_KEY, original);
  function open(hour:number) {
    now.mockReturnValue(T + hour * H);
    const session = createSaveSession(), loaded = session.load();
    expect(loaded.saveStatus).toBe('ready');
    return { session, state: loaded.state, save: () => session.write(serializeSave(loaded.state, Math.max(Date.now(), loaded.state.lastSavedAt))) };
  }
  return { disk, now, state, original, open };
}

it('recognises only this paid window after process restart: 8 → 7 → 8 → 9', () => {
  const {open} = disk25();
  const got = [8,7,8,9].map(t => {
    const r=open(t); expect(r.save()).toBe('ready');
    return [r.state.lastSavedAt, r.state.sweepSerial, r.state.spiritStones];
  });
  expect(got.slice(0,3)).toEqual(Array(3).fill([T+8*H,120,571]));
  expect(got[3]).toEqual([T+9*H,135,633]);
});

it('an unknown future file, including a different file at the exact same timestamp, cannot borrow the other clock', () => {
  const {disk,state,open}=disk25();
  expect(open(8).save()).toBe('ready');
  for(const futureHour of [8, 24*365*50]) {
    const other=serializeSave({...state, spiritStones:1801}, T + futureHour*H);
    disk.set(SAVE_KEY, other);
    const fresh=open(7);
    expect(fresh.state.lastSavedAt).toBe(T+7*H);
    expect(fresh.state.spiritStones).toBe(1801);
    expect(fresh.save()).toBe('ready');
    const next=open(8);
    expect(next.state.sweepSerial).toBe(15); expect(next.state.spiritStones).toBe(1863);
  }
});

it('restoring a genuinely older file or opening an empty world starts from its own rights and time', () => {
  const {disk,state,original,open}=disk25();
  expect(open(8).save()).toBe('ready');
  const rawA=disk.get(SAVE_KEY);
  const at7=open(7);
  const older=serializeSave({...state, spiritStones:300},T+7*H);
  expect(at7.session.write(older,true)).toBe('ready');
  expect(at7.session.beforeReplace()).toBe(rawA);
  expect(disk.get(SAVE_KEY)).toBe(older);
  const next=open(8);
  expect(next.state.spiritStones).toBe(362);
  expect(next.state.sweepSerial).toBe(15);
  const backup=at7.session.beforeReplace();
  expect(backup).not.toBe(original);
  disk.delete(SAVE_KEY);
  const empty=open(0);
  expect(empty.state.lastSavedAt).toBe(T);
  expect(empty.state.realmIndex).toBe(0);
  expect(empty.save()).toBe('ready');
  expect(empty.session.paidThrough()).toBe(T);
});

it('a live writer using the rolled-back host stamp cannot lower the primary paid anchor', () => {
  const {open}=disk25();
  expect(open(8).save()).toBe('ready');
  const r=open(7);
  expect(r.session.write(serializeSave({...r.state,spiritStones:r.state.spiritStones-30}, Date.now()))).toBe('ready');
  const loaded=open(8);
  expect(loaded.state.lastSavedAt).toBe(T+8*H);
  expect([loaded.state.spiritStones,loaded.state.sweepSerial]).toEqual([541,120]);
});

it('a quota interruption at primary publication leaves the old paid snapshot valid across restart', () => {
  const {disk,open}=disk25();
  expect(open(8).save()).toBe('ready');
  const raw=disk.get(SAVE_KEY), r=open(9);
  const normal=localStorage.setItem.bind(localStorage);
  const blocked=vi.spyOn(localStorage,'setItem').mockImplementation((k,v) => {
    if(k===SAVE_KEY) throw new DOMException('quota','QuotaExceededError');
    normal(k,v);
  });
  expect(r.save()).toBe('unavailable'); expect(disk.get(SAVE_KEY)).toBe(raw);
  blocked.mockRestore();
  const older=open(7); expect(older.state.sweepSerial).toBe(120);
  expect(open(9).save()).toBe('ready');
  expect(open(9).state.sweepSerial).toBe(135);
});

it('a second tab wins inside staging: stale tab cannot erase the winner’s same-millisecond receipt', () => {
  const {disk,open}=disk25(); expect(open(8).save()).toBe('ready');
  const a=open(8), b=open(8);
  const A=serializeSave({...a.state,spiritStones:600}, T+8*H), B=serializeSave({...b.state,spiritStones:601}, T+8*H);
  const normal=localStorage.setItem.bind(localStorage);
  let raced=false;
  vi.spyOn(localStorage,'setItem').mockImplementation((k,v) => {
    if(!raced && k.startsWith(SAVE_KEY+':paid:r:')) {
      raced=true; expect(b.session.write(B)).toBe('ready');
    }
    normal(k,v);
  });
  expect(a.session.write(A)).toBe('stale'); expect(raced).toBe(true);
  expect(disk.get(SAVE_KEY)).toBe(B);
  const reopened=open(7);
  expect([reopened.state.lastSavedAt,reopened.state.spiritStones]).toEqual([T+8*H,601]);
});

it('a true late return after crossing midnight advances by UTC elapsed hours, not by a calendar date', () => {
  const {open}=disk25();
  const rows=[24,22,24,25].map(h=>{const r=open(h); expect(r.save()).toBe('ready');return [r.state.sweepSerial,r.state.longevityChests,r.state.longevityChestProgressSec]});
  expect(rows[1]).toEqual(rows[0]); expect(rows[2]).toEqual(rows[0]);
  expect(Number(rows[3][0])-Number(rows[2][0])).toBe(15);
});

it('a committed wrong device year can be corrected without freezing genuine later hours or repaying a switch back', () => {
  const {now,open,state,disk}=disk25();
  const far=24*365*20;
  // The device itself had the wrong year; not merely an imported future stamp.
  now.mockReturnValue(T + far*H);
  const born=serializeSave(state,T+far*H-1); // one actual local millisecond, not a bare future import
  disk.set(SAVE_KEY,born);
  const established=open(far); expect(established.save()).toBe('ready');
  const rows=[0,1,far+1,far+2,2,3].map(h=>{const r=open(h); expect(r.save()).toBe('ready');return [r.state.lastSavedAt,r.state.sweepSerial];});
  expect(rows).toEqual([[T,0],[T+H,15],[T+(far+1)*H,15],[T+(far+2)*H,30],[T+2*H,30],[T+3*H,45]]);
});

it('a housekeeping write during an outstanding absence is not a settlement of the first half', () => {
  const original=game.getState(), {now,state}=disk25();
  try{
    saveSession.load();
    expect(game.getState().importSaveBase64(serializeSave(state,T))).toBe(true);
    now.mockReturnValue(T+H/2); game.getState().saveNow();
    expect(game.getState().sweepSerial).toBe(0);
    now.mockReturnValue(T+H);game.getState().resumeFromBackground(T);
    expect(game.getState().sweepSerial,'return.live.save-only-is-not-paid').toBe(15);
    game.getState().resumeFromBackground(T);
    expect(game.getState().sweepSerial).toBe(15);
  }finally{game.setState(original,true);}
});

it('two identical Los Angeles clock faces at the autumn DST fold still represent a true elapsed hour', () => {
  const {disk,now,state}=disk25(), start=Date.UTC(2026,10,1,8,30);
  const face=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Los_Angeles',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  expect(face.format(start)).toBe('01:30');expect(face.format(start+H)).toBe('01:30');
  disk.set(SAVE_KEY,serializeSave(state,start));now.mockReturnValue(start+H);
  const s=createSaveSession(),r=s.load();expect(r.state.sweepSerial).toBe(15);
  expect(s.write(serializeSave(r.state,start+H))).toBe('ready');
  expect(createSaveSession().load().state.sweepSerial).toBe(15);
});

it('after a rollback, an unseen earlier start settles the new ninth-to-tenth tail; prior starts do not replay', () => {
  const original=game.getState(),{now,state}=disk25();
  try{
    saveSession.load();expect(game.getState().importSaveBase64(serializeSave(state,T))).toBe(true);
    for(const [at,since] of [[8,0],[9,8]]){now.mockReturnValue(T+at*H);game.getState().resumeFromBackground(T+since*H);}
    now.mockReturnValue(T+7*H);game.getState().saveNow();expect(game.getState().sweepSerial).toBe(135);
    now.mockReturnValue(T+10*H);game.getState().resumeFromBackground(T+7*H);
    expect([game.getState().sweepSerial,game.getState().spiritStones]).toEqual([150,695]);
    now.mockReturnValue(T+10*H+3000);
    for(const consumed of [0,8,7])game.getState().resumeFromBackground(T+consumed*H);
    expect(game.getState().sweepSerial).toBe(150);expect(game.getState().lastSavedAt).toBe(T+10*H);
  }finally{game.setState(original,true);}
});

it('a real hidden checkpoint, an old chest collection and a restart retain both the unproduced half and the one expense', () => {
  const original=game.getState(),{now,state}=disk25();
  try{
    state.longevityChests={0:1};saveSession.load();expect(game.getState().importSaveBase64(serializeSave(state,T))).toBe(true);
    vi.stubGlobal('document',{hidden:true});game.getState().saveNow();
    now.mockReturnValue(T+H/2);const award=game.getState().openLongevityChest();
    expect(award?.count).toBe(1);game.getState().saveNow();
    now.mockReturnValue(T+H);const independent=createSaveSession(),r=independent.load();
    expect(r.state.sweepSerial).toBe(15);
    expect(r.state.spiritStones).toBe(137+award!.spiritStones);
    expect(r.state.longevityChests[0]??0).toBe(0);
    expect(independent.write(serializeSave(r.state,T+H))).toBe('ready');
    expect(createSaveSession().load().state.sweepSerial).toBe(15);
  }finally{game.setState(original,true);}
});

it('a no-pay wake below the previous floor ends its visibility pause before later real foreground ticks', () => {
  const original=game.getState(),{now,state}=disk25(),view={hidden:false};
  try{
    vi.stubGlobal('document',view);
    saveSession.load();expect(game.getState().importSaveBase64(serializeSave(state,T))).toBe(true);
    now.mockReturnValue(T+8*H);game.getState().resumeFromBackground(T);
    now.mockReturnValue(T+7*H);view.hidden=true;game.getState().saveNow();
    now.mockReturnValue(T+7.5*H);view.hidden=false;game.getState().resumeFromBackground(T+7*H);
    now.mockReturnValue(T+9*H);game.getState().tick(3600);game.getState().saveNow();
    const earned=game.getState().sweepSerial;
    expect(createSaveSession().load().state.sweepSerial,'return.visible.no-stale-pause').toBe(earned);
  }finally{game.setState(original,true);}
});

it('a second explicitly observed pause may have exactly the same wall timestamp as a settled one', () => {
  const original=game.getState(),{now,state}=disk25(),view={hidden:false};
  try{
    vi.stubGlobal('document',view);saveSession.load();expect(game.getState().importSaveBase64(serializeSave(state,T))).toBe(true);
    const run=(start:number,end:number)=>{now.mockReturnValue(T+start*H);view.hidden=true;game.getState().saveNow();
      now.mockReturnValue(T+end*H);view.hidden=false;game.getState().resumeFromBackground(T+start*H);};
    run(0,8);run(8,9);run(8,10);
    expect([game.getState().sweepSerial,game.getState().spiritStones]).toEqual([150,695]);
    now.mockReturnValue(T+10*H+100);game.getState().resumeFromBackground(T+8*H);expect(game.getState().sweepSerial).toBe(150);
  }finally{game.setState(original,true);}
});

it('a housekeeping write at .5h is not a settled horizon when a new clock wakes at .25h and restarts at .75h', () => {
  const original=game.getState(),{now,state}=disk25(),view={hidden:true};
  try{
    vi.stubGlobal('document',view);saveSession.load();expect(game.getState().importSaveBase64(serializeSave(state,T))).toBe(true);
    game.getState().saveNow();now.mockReturnValue(T+H/2);game.getState().saveNow();
    now.mockReturnValue(T+H/4);view.hidden=false;game.getState().resumeFromBackground(T);
    expect(game.getState().sweepSerial).toBe(3);game.getState().saveNow();
    now.mockReturnValue(T+3*H/4);const s=createSaveSession().load().state;
    expect([s.sweepSerial,s.spiritStones]).toEqual([11,120]);
  }finally{game.setState(original,true);}
});

it('when bytes are equal, a failed primary probe must not publish a different paid-through receipt', () => {
  const {now,state,disk}=disk25();const session=createSaveSession();session.load();session.pause(T);
  now.mockReturnValue(T+H/2);const raw=serializeSave(state,T+H/2);
  expect(session.write(raw)).toBe('ready');const previous=new Map(disk);
  const write=localStorage.setItem.bind(localStorage);
  const point=vi.spyOn(localStorage,'setItem').mockImplementation((k,v)=>{if(k===SAVE_KEY)throw new Error('full');write(k,v);});
  expect(session.write(raw,false,T+H/4)).toBe('unavailable');
  point.mockRestore();
  for(const [k,v]of previous)if(k===SAVE_KEY||k.startsWith(SAVE_KEY+':paid:'))expect(disk.get(k)).toBe(v);
  now.mockReturnValue(T+H);expect(createSaveSession().load().state.sweepSerial).toBe(15);
});

const receiptFamily = SAVE_KEY + ':paid:r:';
const hintKey = SAVE_KEY + ':paid-slots';
function unpackReceipt(value: string) {
  const proof = value.slice(value.indexOf('\n') + 1);
  if (proof[0] === 'R') return proof.slice(1);
  expect(proof[0]).toBe('P');
  const phrases: string[] = [''];
  let text = '';
  for (let i = 1; i + 1 < proof.length; i += 2) {
    const prefix = phrases[proof.charCodeAt(i)];
    expect(prefix).toBeDefined();
    const phrase = prefix + proof[i + 1];
    text += phrase;
    phrases.push(phrase);
    if (phrases.length === 65536) phrases.length = 1;
  }
  return text + phrases[proof.charCodeAt(proof.length - 1)];
}

it('compact receipt proof is reversible UTF-16 data, not a digest or a raw save in a key', () => {
  const { disk, open } = disk25();
  const started = open(8);
  started.state.logs = [{id:'v26',kind:'info',timestamp:T,text:'印、𠮷\u0000\ud812'.repeat(3000)}];
  expect(started.save()).toBe('ready');
  const receipt = [...disk].find(([key]) => key.startsWith(receiptFamily))!;
  expect(receipt[0]).toMatch(/:paid:r:[a-f0-9]{32}$/);
  expect(unpackReceipt(receipt[1])).toBe(disk.get(SAVE_KEY));
  expect(receipt[1].length).toBeLessThan(disk.get(SAVE_KEY)!.length / 2);
  const changed = disk.get(SAVE_KEY)!.replace('印、','云、');
  expect(changed.length).toBe(disk.get(SAVE_KEY)!.length);
  disk.set(SAVE_KEY,changed);
  expect(open(7).state.lastSavedAt).toBe(T+7*H);
});

it('a 25A receipt survives failed migration, then migrates without dropping the primary or user backups', () => {
  const {disk,open}=disk25();expect(open(8).save()).toBe('ready');
  const raw=disk.get(SAVE_KEY)!;
  for (const k of [...disk.keys()]) if(k.startsWith(receiptFamily)||k===hintKey) disk.delete(k);
  const old=SAVE_KEY+':paid:'+raw;
  disk.set(old,'0');
  disk.set(SAVE_KEY+':beforeReplace','my backup');
  const r=open(7);expect(r.state.lastSavedAt).toBe(T+8*H);
  const normal=localStorage.setItem.bind(localStorage);
  const fault=vi.spyOn(localStorage,'setItem').mockImplementation((k,v)=>{
    if(k.startsWith(receiptFamily)) throw Error('interrupted migration');
    normal(k,v);
  });
  expect(r.save()).toBe('unavailable');
  expect(disk.get(old)).toBe('0'); expect(disk.get(SAVE_KEY)).toBe(raw);
  expect(open(7).state.lastSavedAt).toBe(T+8*H);
  fault.mockRestore();
  expect(r.save()).toBe('ready');expect(disk.has(old)).toBe(false);
  expect(disk.get(SAVE_KEY+':beforeReplace')).toBe('my backup');expect(open(9).state.sweepSerial).toBe(135);
});

it('two tabs with identical primary bytes still fence a changed settlement inside the receipt', () => {
  const {disk,now,state}=disk25();const init=createSaveSession();init.load();init.pause(T);
  now.mockReturnValue(T+H/2);const raw=serializeSave(state,T+H/2);
  expect(init.write(raw)).toBe('ready');
  const a=createSaveSession(), b=createSaveSession();a.load();b.load();
  expect(b.write(raw,false,T+H/2)).toBe('ready');expect(disk.get(SAVE_KEY)).toBe(raw);
  expect(a.write(raw,false,T+H/4)).toBe('stale');
});

it('failure at the directory, exact record, or published primary never replaces a confirmed snapshot', () => {
  for(const fault of ['directory','record','primary']){
    const {disk,open}=disk25();expect(open(8).save()).toBe('ready');const raw=disk.get(SAVE_KEY);
    const normal=localStorage.setItem.bind(localStorage);
    const stop=vi.spyOn(localStorage,'setItem').mockImplementation((k,v)=>{
      if(fault==='directory'?k===hintKey:fault==='record'?k.startsWith(receiptFamily):k===SAVE_KEY)throw Error(fault);
      normal(k,v);
    });
    expect(open(9).save(),fault).toBe('unavailable');expect(disk.get(SAVE_KEY)).toBe(raw);
    expect(open(7).state.sweepSerial).toBe(120);stop.mockRestore();
    expect(open(9).save(),fault).toBe('ready');expect(open(9).state.spiritStones).toBe(633);
  }
});

it('a cleanup failure leaves an orphan, not a second reward; an explicit restore can retire that old proof', () => {
  const {disk,open}=disk25();expect(open(8).save()).toBe('ready');const old=disk.get(SAVE_KEY)!;
  const failure=vi.spyOn(localStorage,'removeItem').mockImplementation(()=>{throw Error('cannot clean');});
  expect(open(9).save()).toBe('ready');expect(open(9).state.sweepSerial).toBe(135);
  const back=open(7);
  expect(back.session.write(old,true)).toBe('unavailable');
  expect(open(8).state.sweepSerial).toBe(135);
  failure.mockRestore();expect(back.session.write(old,true)).toBe('ready');
  expect(open(7).state.lastSavedAt).toBe(T+7*H);
});

it.each([-1,0,1])('one millisecond around the 32-day wrong-clock cutoff (%i)', delta=>{
  const {disk,now,state}=disk25();
  const high=T+32*24*H+delta;now.mockReturnValue(high);
  disk.set(SAVE_KEY,serializeSave(state,high-1));
  const seed=createSaveSession(),loaded=seed.load();
  expect(seed.write(serializeSave(loaded.state,high))).toBe('ready');
  now.mockReturnValue(T);const reloaded=createSaveSession().load();
  expect(reloaded.state.lastSavedAt).toBe(delta>0?T:high);
  expect(reloaded.state.sweepSerial).toBe(0);
});

it('lookup-hint interruption can recover only the exact winner from its own slots', () => {
  const {disk,open}=disk25();expect(open(8).save()).toBe('ready');
  Object.defineProperties(localStorage,{
    length:{get:()=>disk.size,configurable:true},
    key:{value:(i:number)=>[...disk.keys()][i]??null,configurable:true},
  });
  disk.set(hintKey,'nonexistent');
  expect(open(7).state.lastSavedAt).toBe(T+8*H);
  const raw=disk.get(SAVE_KEY)!;disk.set(SAVE_KEY,raw.replace('"spiritStones":571','"spiritStones":572'));
  expect(open(7).state.lastSavedAt).toBe(T+7*H);
});

it('explicitly restoring identical bytes gives a fresh clock only after the primary probe and marker retirement both succeed', () => {
  const {open,disk}=disk25();expect(open(8).save()).toBe('ready');
  const raw=disk.get(SAVE_KEY)!, r=open(7);
  const write=localStorage.setItem.bind(localStorage);
  const blocked=vi.spyOn(localStorage,'setItem').mockImplementation((k,v)=>{if(k===SAVE_KEY)throw Error('primary');write(k,v);});
  expect(r.session.write(raw,true)).toBe('unavailable');expect(open(7).state.lastSavedAt).toBe(T+8*H);blocked.mockRestore();
  const cleanup=vi.spyOn(localStorage,'removeItem').mockImplementation(()=>{throw Error('retire');});
  expect(r.session.write(raw,true)).toBe('unavailable');expect(open(7).state.lastSavedAt).toBe(T+8*H);cleanup.mockRestore();
  expect(r.session.write(raw,true)).toBe('ready');expect(disk.get(SAVE_KEY)).toBe(raw);
  expect(open(7).state.lastSavedAt).toBe(T+7*H);
});

it('a stale tab cannot use an orphaned legacy proof after another tab migrated the same primary bytes', () => {
  const {disk,open,now}=disk25();expect(open(8).save()).toBe('ready');
  const raw=disk.get(SAVE_KEY)!;
  for(const key of [...disk.keys()])if(key.startsWith(receiptFamily)||key===hintKey)disk.delete(key);
  const legacy=SAVE_KEY+':paid:'+raw;disk.set(legacy,'0');
  now.mockReturnValue(T+8*H);
  const a=createSaveSession(),b=createSaveSession();a.load();b.load();
  const cleanup=vi.spyOn(localStorage,'removeItem').mockImplementation(()=>{throw Error('blocked cleanup');});
  expect(a.write(raw)).toBe('ready');expect(disk.has(legacy)).toBe(true);
  expect(b.write(raw)).toBe('stale');
  cleanup.mockRestore();expect(open(7).state.sweepSerial).toBe(120);
});

it('malformed marker numbers neither authorize a borrowed clock nor make an explicit restore stale forever', () => {
  for(const bad of ['NaN','0,-1','0,1,2','',',','9007199254740992']){
    const {disk,open}=disk25();expect(open(8).save()).toBe('ready');
    const [key,value]=[...disk].find(([k])=>k.startsWith(receiptFamily))!;
    const raw=disk.get(SAVE_KEY)!;disk.set(key,bad+value.slice(value.indexOf('\n')));
    const fresh=open(7);expect(fresh.state.lastSavedAt,bad).toBe(T+7*H);
    expect(fresh.session.write(raw,true),bad).toBe('ready');
    expect(open(7).state.lastSavedAt,bad).toBe(T+7*H);
  }
});

it.each([false,true])('same candidate bytes with a different hidden horizon obey only the published winner (orphan=%s)', orphan=>{
  const {disk,state,now}=disk25();const a=createSaveSession(),b=createSaveSession();a.load();b.load();
  now.mockReturnValue(T+H);const raw=serializeSave(state,T+H);
  if(orphan)vi.spyOn(localStorage,'removeItem').mockImplementation(()=>{throw Error('cleanup interrupted');});
  const normal=localStorage.setItem.bind(localStorage);let nested=false;
  vi.spyOn(localStorage,'setItem').mockImplementation((key,value)=>{
    if(!nested&&key===hintKey){nested=true;expect(b.write(raw,false,T+H/2)).toBe('ready');}
    normal(key,value);
  });
  expect(a.write(raw,false,T)).toBe('stale');expect(nested).toBe(true);
  expect(disk.get(SAVE_KEY)).toBe(raw);
  const fresh=createSaveSession().load();expect(fresh.saveStatus).toBe('ready');
  expect(fresh.state.pendingOfflineSummary?.elapsedSec).toBe(1800);
  expect(fresh.state.sweepSerial).toBe(7);
});
it('if the post-publication look-up hint cannot be stored, one exact staged witness still recovers',()=>{
  const {open}=disk25();const normal=localStorage.setItem.bind(localStorage);
  vi.spyOn(localStorage,'setItem').mockImplementation((k,v)=>{
    if(k===SAVE_KEY+':paid-current')throw Error('hint interrupted');normal(k,v);
  });
  expect(open(8).save()).toBe('ready');expect(open(7).state.sweepSerial).toBe(120);
  expect(open(8).save()).toBe('ready');expect(open(9).state.sweepSerial).toBe(135);
});

it('with both winner hint and cleanup interrupted, ambiguous equal primaries are preserved instead of paying a guessed time', () => {
  const {disk,state,now}=disk25();
  Object.defineProperties(localStorage,{length:{get:()=>disk.size,configurable:true},key:{value:(i:number)=>[...disk.keys()][i]??null,configurable:true}});
  const a=createSaveSession(),b=createSaveSession();a.load();b.load();now.mockReturnValue(T+H);
  const raw=serializeSave(state,T+H),normal=localStorage.setItem.bind(localStorage);let nested=false;
  vi.spyOn(localStorage,'removeItem').mockImplementation(()=>{throw Error('cleanup');});
  vi.spyOn(localStorage,'setItem').mockImplementation((key,value)=>{
    if(key===SAVE_KEY+':paid-current')throw Error('lost last hint');
    if(key===hintKey&&!nested){nested=true;expect(b.write(raw,false,T+H/2)).toBe('ready');}
    normal(key,value);
  });
  expect(a.write(raw,false,T)).toBe('stale');
  const reader=createSaveSession();expect(reader.load().saveStatus).toBe('unavailable');
  expect(reader.original()).toBe(raw);expect(disk.get(SAVE_KEY)).toBe(raw);
});
