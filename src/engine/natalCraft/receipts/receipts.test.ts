import { describe,it,expect,vi,beforeEach,afterEach } from 'vitest';
import { inkSynth } from '../../../audio/inkSynth';
import { REALMS } from '../../../data/realms';
import { STORY_CHAPTERS } from '../../../data/mainQuest';
import { useGameStore as store } from '../../../store/useGameStore';
import { createCombatTestEnvironment } from '../../../test/combatHarness';
import type { GameState } from '../../../types/game';
import { proveAbyssHerb } from '../../../../docs/development/V8-22B/receipts/abyss-proof';
import { saveSession } from '../../../store/saveSession';
import { seededRandom } from '../../../utils/random';
import { computeDerivedStats } from '../../modifierEngine';
import { calculateOfflineProgress } from '../../offlineEngine';
import { collectRelics } from '../../equipmentCollection';
import { createInitialState,parseSave,serializeSave } from '../../saveEngine';
import { runInkDuel } from '../../towerInk';
import { advanceTowerAuto } from '../../towerAutoEngine';
import { CURATED_OPTION_MAP,queueCuratedPick,resolveCuratedPick } from '../../curatedPickEngine';
import { previewCuratedPick } from '../../treasurePreview';
import { auditReceiptChain,inspectSettlement,isInspectionFor,type ReceiptFrame } from './index';
const t=1_790_000_000_000;
const fresh=(realm=4):GameState=>({...createInitialState(t,seededRandom(281)),realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems]});
const issue=(s:GameState,seed=142922)=>({...s,...queueCuratedPick(s,'sword',seededRandom(seed))});
const get=store.getState;
const scope='sanitized-fixture';
const fr=(seq:number,id:string,before:GameState,after:GameState,witness:ReceiptFrame['witness']):ReceiptFrame=>({seq,id,scope,before,after,witness});
beforeEach(()=>{createCombatTestEnvironment();store.setState({...fresh(),saveStatus:'ready',saveEpoch:62});});
afterEach(()=>{store.setState(store.getInitialState(),true);vi.restoreAllMocks();vi.unstubAllGlobals();inkSynth.enabled=true;});
const plan={form:'sword',stance:'A',auto:true} as const;
describe('same event, same current wallet is not a new roll',()=>{
  it('binds a receipt to the ordered snapshot objects; matching balances, a copy and a second event are not the same window',()=>{
    const b=issue(fresh()),opt=b.pendingCuratedPick!.optionIds[0];
    const a={...b,...resolveCuratedPick(b,opt,seededRandom(3))}, w={kind:'choice',optionId:opt} as const;
    const r=inspectSettlement(b,a,w),otherBefore={...b},otherAfter={...a},copied=JSON.parse(JSON.stringify(r));
    expect(r.phase).toBe('checked');expect(isInspectionFor(r,b,a)).toBe(true);
    expect(isInspectionFor(r,otherBefore,otherAfter)).toBe(false);
    expect(isInspectionFor(r,a,b)).toBe(false);expect(isInspectionFor(copied,b,a)).toBe(false);
    expect(isInspectionFor(inspectSettlement(otherBefore,otherAfter,w),otherBefore,otherAfter)).toBe(true);
    expect(Object.isFrozen(r)).toBe(true);expect(r.items.every(x=>Object.isFrozen(x))).toBe(true);
    expect(Object.isFrozen(b.herbs)).toBe(false);
  });
  it('tracks old head across two appended boxes, pop/real reroll of identical three and equal length issue+claim',()=>{
    const a=issue(fresh()),b=issue(a),c=issue(b);
    const o=a.pendingCuratedPick!.optionIds[0];
    const d={...c,...resolveCuratedPick(c,o,seededRandom(142922))};
    expect(d.pendingCuratedPick).toEqual(a.pendingCuratedPick);
    const frames=[fr(1,'add1',a,b,{kind:'enqueue'}),fr(2,'add2',b,c,{kind:'enqueue'}),fr(3,'claim',c,d,{kind:'choice',optionId:o})];
    const audit=auditReceiptChain([...frames,frames[2]]);
    expect(audit.ok).toBe(true);expect(audit.replayed).toEqual(['claim']);
    expect(audit.entries[2].consumed[0]).toEqual({id:'existing/0',origin:'existing-before-capture',frameId:null});
    expect(audit.entries[2].nextHead?.frameId).toBe('add1');
    expect(audit.pending.map(x=>x.frameId)).toEqual(['add1','add2']);
    expect(inspectSettlement(b,d)).toMatchObject({source:'unknown',boxes:{net:0,headOrigin:'unknown',issued:null,consumed:null}});
    expect(inspectSettlement(b,d,{kind:'choice',optionId:o})).toMatchObject({source:'unknown',phase:'invalid'});
    const bad={...frames[2],reported:{issued:1}};expect(auditReceiptChain([...frames.slice(0,2),bad]).ok).toBe(false);
  });
  it('finds skipped snapshots, aliased IDs, cross-save pairing, missing consumer rows; never consumes on audit read',()=>{
    const a=issue(fresh()), b=issue(a), c={...b,...resolveCuratedPick(b,b.pendingCuratedPick!.optionIds[0],seededRandom(2))};
    const add=fr(1,'one',a,b,{kind:'enqueue'}),take=fr(2,'two',b,c,{kind:'choice',optionId:b.pendingCuratedPick!.optionIds[0]});
    const raw=JSON.stringify([a,b,c]);
    expect(auditReceiptChain([add,{...take,seq:3}]).issues[0].reason).toBe('missing-or-out-of-order-boundary');
    expect(auditReceiptChain([add,{...take,before:{...b,spiritStones:b.spiritStones+1}}]).issues[0].reason).toBe('discontinuity-or-lost-operation');
    expect(auditReceiptChain([add,{...take,before:{...b,abyssBestWave:b.abyssBestWave+1}}]).issues[0].reason).toBe('discontinuity-or-lost-operation');
    expect(auditReceiptChain([add,{...take,id:'one'}]).issues[0].reason).toBe('event-id-reused-with-different-boundary');
    expect(auditReceiptChain([add,{...take,scope:'other'}]).issues[0].reason).toBe('different-save-scope');
    expect(auditReceiptChain([add,{...take,reported:{items:[]}}]).ok).toBe(false);
    expect(inspectSettlement({...b,saveStatus:'stale'},c,take.witness).phase).toBe('invalid');
    expect(auditReceiptChain([add,take])).toEqual(auditReceiptChain([add,take]));expect(JSON.stringify([a,b,c])).toBe(raw);
  });
  it('compares all five genuine rolled kind offers against real Store payments, V21 reload, zero preview RNG and three next-box rolls only',()=>{
    const start={...fresh(8),ascensionCount:1};const seen=new Set<string>();
    let state=43;
    const rng=vi.spyOn(Math,'random').mockImplementation(()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32;});
    for(let seed=0;seed<8192 && seen.size<5;seed++){
      const source=issue(start,Math.imul(seed+1,7919)),pending=issue(source);
      const opt=source.pendingCuratedPick!.optionIds.map(id=>CURATED_OPTION_MAP[id]).find(o=>!seen.has(o.kind));if(!opt)continue;
      store.setState(pending);
      const before=get(),clock=state,forecast=previewCuratedPick(before);expect(state).toBe(clock);
      const option=forecast.options.find(o=>o?.optionId===opt.id)!;
      const calls=rng.mock.calls.length;expect(get().resolveCuratedPick(opt.id)).toBe(true);
      expect(rng.mock.calls.length-calls).toBe(3);
      const after=get(), position=state;
      const receipt=inspectSettlement(before,after,{kind:'choice',optionId:opt.id});expect(state).toBe(position);
      expect(receipt.phase).toBe('checked');expect(receipt.detail.choice).toMatchObject({kind:opt.kind,targetId:opt.targetId,stockAfter:option.stockAfter,pityBefore:receipt.detail.choice!.pityAfter});
      const reload=parseSave(serializeSave(after,t),t)!;expect(reload.pendingCuratedPick).toEqual(after.pendingCuratedPick);
      const standalone=inspectSettlement(parseSave(serializeSave(before,t),t)!,reload,{kind:'choice',optionId:opt.id});
      expect(standalone.items).toEqual(receipt.items);seen.add(opt.kind);
    }
    expect([...seen].sort()).toEqual(['blueprint','codex','relic','seed','technique']);
  });
  it('recognizes a capped conversion with zero new equipment, stale codex with three shards and tampered cost',()=>{
    const a=fresh(), arm='relic_jiuxiao_armor',id='relic:'+arm;
    const known=issue(a),full={...known,...collectRelics(known,[arm]),relicStars:{...known.relicStars,[arm]:5},relicRefineLevels:{[arm]:10}};
    store.setState(full);const before=get();expect(before.resolveCuratedPick(id)).toBe(true);const after=get();
    const r=inspectSettlement(before,after,{kind:'choice',optionId:id});
    expect(r.phase).toBe('checked');expect(r.stock.equipment[0]).toMatchObject({id:arm,acquired:null,overflowShards:3,refineGain:0});
    expect(r.items.find(x=>x.id===arm)).toMatchObject({delta:0,mode:'training-only'});
    expect(r.detail.choice!.resources).toMatchObject({heavenShards:3,relicEssence:36});expect(inspectSettlement(before,{...after,spiritStones:after.spiritStones+1},{kind:'choice',optionId:id}).phase).toBe('invalid');
    const box=issue(fresh(),3);let b=box;
    for(let i=1;!b.pendingCuratedPick!.optionIds.some(x=>CURATED_OPTION_MAP[x].kind==='codex');i++) b=issue(fresh(),Math.imul(63247,i));
    const cid=b.pendingCuratedPick!.optionIds.find(x=>CURATED_OPTION_MAP[x].kind==='codex')!;
    b={...b,discoveredCodex:[...b.discoveredCodex,CURATED_OPTION_MAP[cid].targetId]};store.setState(b);
    const cb=get();expect(cb.resolveCuratedPick(cid)).toBe(true);
    expect(inspectSettlement(cb,get(),{kind:'choice',optionId:cid}).detail.choice).toMatchObject({stockBefore:1,stockAfter:1,resources:{heavenShards:3}});
  });
});
describe('native reward boundaries; no labels from names or wallet guesses',()=>{
  it('distinguishes guaranteed minimum from cause in six original first-Abyss clears with matched tickets',()=>{
    const {storage}=createCombatTestEnvironment();
    const random=vi.spyOn(Math,'random');
    const r=proveAbyssHerb(()=>{random.mockImplementation(seededRandom(177));storage.clear();saveSession.load();});
    expect(r.pairs.map(p=>[p.discoveryAbsent.net,p.discoveryAlreadyPresent.net,p.discoveryAbsent.basis]))
      .toEqual([[1,0,'net-only'],[1,1,'net-only'],[2,2,'random']]);
    expect(r.pairs.every(p=>p.sameSetup && p.sameDuel && p.won && p.ticks===488)).toBe(true);
  });

  it('settles independent floors, revisits without treasure, distinguishes exit from battle-lost and prevents duplicate bouts',()=>{
    const frames:ReceiptFrame[]=[];
    for(const floor of [1,2,3,4,5,4]){
      const h=get().beginInk(plan,floor)!;const before=get();expect(before.launchInk(h)).toBe(true);const ready=get();
      frames.push(fr(frames.length+1,'open'+frames.length,before,ready,{kind:'launch'}));
      const result=runInkDuel(h);expect(result.won).toBe(true);expect(ready.settleInk(h,result)).toBe(true);
      frames.push(fr(frames.length+1,'settle'+frames.length,ready,get(),{kind:'tower',floor,won:true}));
    }
    const h=get().beginInk(plan,3)!;const prev=get();expect(prev.launchInk(h)).toBe(true);const ready=get();
    frames.push(fr(frames.length+1,'open-exit',prev,ready,{kind:'launch'}));get().leaveInk(h);
    expect(get().settleInk(h,runInkDuel(h))).toBe(false);frames.push(fr(frames.length+1,'exit',ready,get(),{kind:'exit'}));
    const book=auditReceiptChain(frames);expect(book.issues).toEqual([]);expect(book.applied).toBe(14);
    expect(book.entries.filter(x=>x.receipt.detail.bout).map(x=>x.receipt.items.filter(r=>r.kind==='relic'&&r.delta===1).map(r=>r.id))).toEqual([[],[],[],['relic_silk_sword'],['relic_iron_cleaver'],[]]);
    expect(book.entries.at(-1)?.receipt.phase).toBe('no-award');
  });
  it('manual boss before the frontier is closed, duplicate callback, attempted loss and blocked auto stay distinct',()=>{
    store.setState({...fresh(),bestTowerWave:9,towerPeakWave:9});
    let before=get();before.recordTowerBossDefeat(10,true);let after=get();
    const b=inspectSettlement(before,after,{kind:'boss',floor:10,manual:true});expect(b.phase).toBe('witness-only');
    expect(after.bestTowerWave).toBe(9);expect(b.detail.milestone?.through).toBe(10);
    expect(b.items).toContainEqual(expect.objectContaining({id:'timeDew',delta:5,basis:'milestone'}));
    before=get();before.recordTowerBossDefeat(10,true);after=get();expect(inspectSettlement(before,after,{kind:'boss',floor:10,manual:true}).items).toEqual([]);
    const s=fresh(0);store.setState({...s,unlockedSystems:[...s.unlockedSystems,'combat'],bestTowerWave:4,towerPeakWave:4});
    const setup=get().beginInk({...plan,auto:false},5)!;expect(get().launchInk(setup)).toBe(true);before=get();const res=runInkDuel(setup);
    expect(res.won).toBe(false);expect(before.settleInk(setup,res)).toBe(true);after=get();
    expect(inspectSettlement(before,after,{kind:'tower',floor:5,won:false})).toMatchObject({phase:'checked',items:[],detail:{bout:{won:false}}});
    const low={...after,towerAuto:{...after.towerAuto,enabled:true}};
    const moved={...low,...advanceTowerAuto(low,24,computeDerivedStats(low))};
    expect(inspectSettlement(low,moved,{kind:'auto'})).toMatchObject({phase:'witness-only',detail:{auto:{noManualVictory:true}}});
    expect(moved.bestTowerWave).toBe(4);
  });
  it('records first-ever prestige vs old box, no-purse rematch vs pact, and actual next-life holding changes',()=>{
    const a=fresh(5);store.setState(issue(a));let before=get();expect(before.recordMasterVictory('lu_qingsong')).toBe(true);
    let after=get();const w={kind:'arena',masterId:'lu_qingsong'} as const;
    const r=inspectSettlement(before,after,w);expect(r.issues).toEqual([]);expect(r.phase).toBe('checked');
    expect(r.items).toContainEqual({kind:'resource',id:'arenaPrestige',delta:12,mode:'derived-counter',basis:'first-prestige'});
    expect(r.boxes).toMatchObject({issued:1,headOrigin:'prior-stock'});
    before=get();expect(before.recordMasterVictory('lu_qingsong')).toBe(false);after=get();
    expect(inspectSettlement(before,after,w)).toMatchObject({phase:'checked',boxes:{issued:0},detail:{arena:{eventEvidence:'store-victory'}}});
    before=get();expect(before.recordMasterVictory('lu_qingsong',['one_sword'])).toBe(true);after=get();
    expect(inspectSettlement(before,after,{...w,pacts:['one_sword']}).detail.arena).toMatchObject({terms:{newPactRecord:true},credited:{prestige:0}});
    before=get();expect(before.performReincarnation()).toBe(true);after=get();const rebirth=inspectSettlement(before,after,{kind:'rebirth'});
    expect(rebirth.phase).toBe('witness-only');expect(rebirth.boxes).toMatchObject({consumed:0,discarded:0,issued:0,headOrigin:'prior-stock'});expect(after.defeatedMasters).toContain('lu_qingsong');
  });
  it('isolates individual offline sweep IDs, not all aggregate production; persist/reopen is not a second payout',()=>{
    const b=fresh(),s={...b,bestTowerWave:10,towerPeakWave:10,imprintedSweepWave:10,sweepRelicPity:100,towerAuto:{...b.towerAuto,enabled:false}};
    const away=calculateOfflineProgress(s,600,()=>.04), after={...s,...away.nextState};
    const r=inspectSettlement(s,after,{kind:'offline',summary:away.summary});
    expect(r.issues).toEqual([]);expect(r.detail.offline!.sweep.runs).toBe(2);
    for(const id of away.summary.relicDrops)expect(r.items).toContainEqual(expect.objectContaining({kind:'relic',id,basis:'random'}));
    expect(inspectSettlement(after,after,{kind:'offline',summary:away.summary}).phase).toBe('invalid');
  });
  it('compares cap-refused and paid chapter to real Store write then blocks a second payment',async()=>{
    const q=STORY_CHAPTERS[0],request={kind:'chapter',id:'awakening',choice:'mercy'} as const;
    store.setState({mainQuest:Object.fromEntries(q.goals.map(id=>[id,'claimed'])),timeDew:119});
    let before=get();expect((await before.settleQuestReward(request)).ok).toBe(false);
    expect(inspectSettlement(before,get(),{kind:'chapter',request})).toMatchObject({phase:'no-award',items:[]});
    store.setState({timeDew:117});before=get();expect((await before.settleQuestReward(request)).ok).toBe(true);
    expect(inspectSettlement(before,get(),{kind:'chapter',request}).items).toContainEqual(expect.objectContaining({id:'timeDew',delta:3,basis:'fixed'}));
    before=get();expect((await before.settleQuestReward(request)).ok).toBe(false);
    expect(inspectSettlement(before,get(),{kind:'chapter',request})).toMatchObject({phase:'no-award',items:[]});
  });
  it('ten real Store draws: preserves order including duplicates and verifies exact price, pity and last capped conversion',()=>{
    const s=fresh(8);store.setState({...s,immortalSeekTokens:10});
    vi.spyOn(Math,'random').mockImplementation(()=>0);
    const b=get(), returned=b.drawTreasurePool(10,'token');expect(returned).toHaveLength(10);
    const a=get(),w={kind:'draw',currency:'token',items:returned} as const;
    const audit=inspectSettlement(b,a,w);expect(audit.issues).toEqual([]);
    expect(audit.detail.draw!.issuedOrder.map(x=>x.itemId)).toEqual(returned.map(x=>x.itemId));
    expect(audit.detail.draw!.paid).toEqual({wallet:'immortalSeekTokens',amount:10});expect(audit.detail.draw!.pityAfter.totalDraws).toBe(10);
    expect(audit.items).toContainEqual(expect.objectContaining({id:'immortalSeekTokens',basis:'cost',delta:-10}));
    expect(inspectSettlement(b,a,{...w,items:returned.slice().reverse()}).phase).toBe('invalid');
    expect(inspectSettlement(b,{...a,relicEssence:a.relicEssence+1},w).phase).toBe('invalid');
    expect(inspectSettlement(b,a).items.every(i=>i.basis==='unknown')).toBe(true);
  });
});

describe('witness strength and isolated RNG replays',()=>{
  it('requires the declared tape to reproduce the exact next head, not merely three known IDs; no live RNG reuse',()=>{
    const b=issue(issue(fresh())), optionId=b.pendingCuratedPick!.optionIds[0];
    const tape=[.11,.56,.87];let i=0;
    const paid={...b,...resolveCuratedPick(b,optionId,()=>tape[i++])};
    const rng=vi.spyOn(Math,'random').mockImplementation(()=>{throw Error('a read cannot draw')});
    const read=(rngTape:readonly number[])=>inspectSettlement(b,paid,{kind:'choice',optionId,rngTape});
    expect(read(tape).detail.choice!.nextRollProof).toBe('tape-replayed');
    for(const corrupt of [[...tape,.4],tape.slice(0,2),[.99,.999,.999],[NaN],[-.3],[1]])expect(read(corrupt).phase).toBe('invalid');
    expect(rng).not.toHaveBeenCalled();
  });
  it('replays a real ten-draw including an active targeted track; tampered pity/tape never passes for a refund or a restorable duplicate',()=>{
    const s=fresh(8);store.setState({...s,immortalSeekTokens:12,gacha:{...s.gacha,upRelicId:'relic_wooden_sword',upMissRelic:1}});
    const tape:number[]=[], source=seededRandom(888);
    const rng=vi.spyOn(Math,'random').mockImplementation(()=>{const n=source();tape.push(n);return n});
    const b=get(),items=b.drawTreasurePool(10,'token'),a=get(),w={kind:'draw',currency:'token',items,rngTape:tape.slice()} as const;
    const n=tape.length;expect(inspectSettlement(b,a,w).detail.draw?.randomEvidence).toBe('tape-replayed');
    expect(inspectSettlement(b,a,{...w,rngTape:w.rngTape.slice(1)}).phase).toBe('invalid');
    expect(inspectSettlement(b,{...a,gacha:{...a.gacha,upMissRelic:1-a.gacha.upMissRelic}},w).phase).toBe('invalid');
    expect(rng).toHaveBeenCalledTimes(n);
  });
  it('rejects a coalesced unrelated weapon purchase after arena, and refuses to credit a background frontier with a physical weapon',()=>{
    const b=get();b.recordMasterVictory('lu_qingsong');const good=get();
    const forged={...good,...collectRelics(good,['relic_iron_cleaver'])};
    expect(inspectSettlement(b,forged,{kind:'arena',masterId:'lu_qingsong'}).phase).toBe('invalid');
    expect(inspectSettlement(b,forged,{kind:'auto'}).phase).toBe('invalid');
  });
});

it('unknown JSON tags, malformed settlement/tape and impostor IDs never receive credit',()=>{
  const s=fresh();
  for(const raw of ['{"kind":"older-box-issued"}','{"kind":"chapter","request":{}}','{"kind":"arena","masterId":"unknown"}',
    '{"kind":"offline","summary":{}}','{"kind":"choice","optionId":"abc","rngTape":"hidden"}','{"kind":"draw","currency":"token","items":[null]}']){
    const r=inspectSettlement(s,s,JSON.parse(raw));
    expect(r).toMatchObject({phase:'invalid',source:'unknown',issues:['invalid-action-witness'],boxes:{issued:null,consumed:null}});
  }
});
