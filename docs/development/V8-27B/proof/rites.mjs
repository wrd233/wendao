import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {resolve,join,relative} from 'node:path'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
const E=await engine(`
export * from './src/store/natalCraft'
export {readLifetime} from './src/engine/natalCraft/lifetime/core'
export {readOriginalJourney24} from './src/engine/natalCraft/lifetime/journey'
export {prepareWorld} from './docs/development/V8-22B/identity/rites'
export {applyLifetime} from './src/engine/natalCraft/lifetime/actions'
export {useGameStore as store} from './src/store/useGameStore'
export {saveSession} from './src/store/saveSession'
export {SAVE_KEY} from './src/engine/saveEngine'`)
const X=E,clock=1798471800000,plan={form:'sword',stance:'A',auto:true},get=E.store.getState
function mount(raw){
 const map=new Map([[E.SAVE_KEY,raw]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
 globalThis.localStorage=storage;globalThis.window={localStorage:storage}
 const l=E.saveSession.load();assert.equal(l.saveStatus,'ready');E.store.setState({...l.state,saveStatus:'ready',saveEpoch:(get().saveEpoch??0)+1,soundEnabled:false});return {raw:()=>map.get(E.SAVE_KEY)}
}
function tx(op){const q=E.previewOriginalAction23(op);assert(q.ok,JSON.stringify([op,q]));const r=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(r.ok);return E.readOriginalDebit24(q.ticket)}
process.on('uncaughtException',e=>{console.error(e.message,...String(e.stack).split('\n').filter(x=>x.includes('/proof/rites.mjs')&&x.length<800));process.exit(1)})
const [mode,dir0]=process.argv.slice(2),dir=resolve(dir0??'.'),pw=process.argv.includes('--pilot'),n=pw?2:10
assert(['--full','--check','--negative'].includes(mode)&&dir0?.startsWith('/')&&relative(process.cwd(),dir).startsWith('..'),'isolated evidence')
const write=(s,v)=>{const data=typeof v==='string'?v:JSON.stringify(v)+'\n',f=join(dir,s);if(mode==='--check')assert.equal(data,readFileSync(f,'utf8'),s);else writeFileSync(f,data)}
const K='relic_jiuxiao_armor',sha=x=>createHash('sha256').update(x).digest('hex')
const round=s=>{const r=E.parseSave(E.serializeSave(s,clock),clock);assert(r,'V21 refused');return r}, item=(s,id)=>E.readLifetime(s).items.find(o=>o.id===id)
const attach=s=>mount(E.serializeSave(s,clock)),life=(kind,id,rite)=>({type:'life',action:{kind,id,...(rite&&{rite})}})
function bout(floor){const s=get().beginInk(plan,floor,'chosen');assert(s&&get().launchInk(s));const r=E.runInkDuel(s);assert(r.won&&get().settleInk(s,r),'native frontier should issue');return {floor,ticks:r.ticks,won:r.won,lastHit:r.lastHit,realm:get().realmIndex}}
if(mode==='--negative'){
 const b=JSON.parse(readFileSync(join(dir,'summary.json'))),wrong={...b,twinId:b.id}
 assert.notEqual(wrong.id,wrong.twinId,'same-name-is-not-the-carried-original');process.exit(0)
}
if(mode==='--full'){assert(!existsSync(join(dir,'summary.json')),'existing evidence');mkdirSync(dir,{recursive:true})}
Date.now=()=>clock;Math.random=E.seededRandom(8)
const load0=E.createInitialState(clock,E.seededRandom(8));let s=load0,id=null,twinId=null,origin=null;const history=[]
for(let lifeNo=1;lifeNo<=n;lifeNo++){
 // Gate/funds only; no injection of a relic, its mark, its rights or a tower award.
 const gate={...s,realmIndex:4,realmSubStage:2,spiritStones:20000,relicEssence:160,herbs:{...s.herbs,crimson_ginseng:20},unlockedSystems:[...new Set([...s.unlockedSystems,'combat'])]}
 const d=attach(gate),frontier=[]
 if(lifeNo>1)assert.equal(item(get(),id).phase,'projection')
 for(let f=1;f<=29;f++){if(f===29&&lifeNo>1)assert.equal(item(get(),id).phase,'projection');frontier.push(bout(f))}
 const found=E.readLifetime(get()).items.find(o=>o.species===K&&o.phase==='body'&&o.holder==='self');assert(found,'F29 body')
 if(!id){id=found.id;origin=found.source;assert.equal(found.aspect27,2);assert.equal(found.scars.length,0)
   const p=tx({type:'growth',action:{kind:'smith',species:K,method:'plain',keep:'all'}});twinId=p.objectId
   assert.notEqual(twinId,id);assert.equal(item(get(),twinId).aspect27??0,0)
 }else assert.equal(found.id,id,'another namesake is not redemption')
 const preJourney=E.readOriginalJourney24(get(),id);assert.equal(preJourney.encounterFacts.count,lifeNo-1)
 if(E.readLifetime(get()).slots.armor!==id)tx(life('equip',id))
 let trialStart=X.prepareWorld(round(get()),'breakthrough',4);attach(trialStart)
 const before=E.readOriginalJourney24(get(),id),route=get().attemptBreakthrough();let mirror=null
 if(route==='mirror'){
  const saved=Math.random;Math.random=E.seededRandom(22004)
  const duel=get().createCultivationDuel('mirror');assert(duel);let t=0
  for(;t<22000&&!duel.getHud().result;t++){const a=t/117;duel.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)});if(t%48===0){duel.castUltimate();duel.triggerDash()}if(t%63===0)duel.castStyleSkill();if(t%39===0)duel.triggerParry();duel.step()}
  mirror={ticks:t,won:duel.getHud().result==='victory',enemy:duel.challenger.id,seed:22004,policy:'pointer circle t/117; ultimate and dash /48; skill /63; parry /39'};Math.random=saved;assert(mirror.won,'real mirror not defeated')
 }
 const w=get().tribulation?.companion23;assert(w?.objects.includes(id),'named armor did not witness; route='+route);assert(!w.objects.includes(twinId))
 const strikes=[]
 while(get().tribulation){const t=get().tribulation;get().tick(Math.max(0,t.strikeTimeLeft-.39));get().guardTribulation('spirit');const z=get().tribulation;assert(z.guard==='spirit');strikes.push([z.strike,z.hp,z.strikeTimeLeft,z.guard]);get().tick(z.strikeTimeLeft+.000001);assert(strikes.length<=24)}
 s=round(get());const after=E.readOriginalJourney24(s,id);assert.equal(after.encounterFacts.count,lifeNo);assert.equal(after.rights.issued,Math.min(lifeNo,9));assert.equal(after.rights.taken,0);assert.equal(item(s,id).aspect27,2)
 assert.equal(E.readOriginalJourney24(s,twinId).rights.issued,0)
 let redeemed=found.journal?.filter(r=>r[0]==='redeem').at(-1)??null
 if(lifeNo>1)assert(redeemed&&redeemed[3].startsWith('tower:29:'),'other source cannot stand in for F29')
 history.push({lifeNo,id,origin,redeemed,twin:twinId,frontier,mirror,w,strikes,rights:after.rights,encounters:after.encounterFacts,twinRights:E.readOriginalJourney24(s,twinId).rights.issued})
 if(lifeNo===n)break
 attach({...s,realmIndex:5,pendingDestinyChoices:[],tribulationResult:null,realmCelebration:null});tx(life('carry',id));assert(get().performReincarnation(),'native carry denied')
 if(get().pendingDestinyChoices.length)get().chooseDestiny(get().pendingDestinyChoices[0])
 s=round(get());assert.equal(s.reincarnationCount,lifeNo);assert.equal(item(s,id).phase,'projection');assert.equal(item(s,id).id,id)
}
if(pw){console.log(JSON.stringify(history.map(h=>[h.id,h.w.id,h.rights,h.redeemed])));process.exit(0)}
write('trajectory.json',history);const raw=E.serializeSave(s,clock);write('original-v21.json',raw)
const all=E.readOriginalJourney24(s,id);assert.equal(all.rites.length,9)
const results=[],held=[]
for(let mask=0;mask<512;mask++){
 let g=round(s),stones=g.spiritStones,ess=g.relicEssence
 // Direct official reducer for all forks; four named samples additionally go through the public disk Store below.
 for(const [i,r] of all.rites.entries()){
  const op=mask&(1<<i)?'take':'decline',a={kind:op,id,rite:r.id},x=X.applyLifetime(g,a);assert(x.ok,x.reason);g={...g,...x.patch}
  assert.equal(X.applyLifetime(g,a).reason,'closed-choice');assert.equal(X.applyLifetime(g,{kind:'take',id:twinId,rite:r.id}).ok,false)
 }
 const end=round(g),v=E.readOriginalJourney24(end,id),paid=all.rites.filter((_,i)=>mask&(1<<i)).length
 assert.equal(v.rights.taken,paid);assert.equal(v.rights.installed,0);assert.equal(v.encounterFacts.count,10);assert.deepEqual([stones-end.spiritStones,ess-end.relicEssence],[2*paid,paid])
 assert.equal(X.applyLifetime(end,{kind:'take',id,rite:history.at(-1).w.id}).reason,'no-witness')
 const row={mask,stones:2*paid,essence:paid,taken:paid,installed:v.rights.installed,source:id,sourceMark:item(end,id).aspect27,flags:v.rites.map(a=>a.choice),sha:sha(E.serializeSave(end,clock))};results.push(row)
 if([0,7,73,511].includes(mask)){
  const disk=mount(raw);for(const [i,r] of all.rites.entries()){const q=E.previewOriginalAction23(life(mask&(1<<i)?'take':'decline',id,r.id));assert(q.ok);const ok=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(ok.ok&&!ok.duplicate);assert.deepEqual(E.commitOriginalAction23(q.ticket,{deliberate:true}),{ok:true,duplicate:true})}
  const ds=E.parseSave(disk.raw(),clock);assert.deepEqual(E.readOriginalJourney24(ds,id).rights,v.rights);held.push({mask,rights:v.rights,balance:[ds.spiritStones,ds.relicEssence]});write('named-mask-'+mask+'.json',disk.raw())
 }
}
write('forks.json',results);const summary={id,twinId,origin,seed:8,aspect:2,rights:all.rights,encounters:all.encounterFacts,lives:n,redeems:n-1,frontierWins:history.reduce((a,h)=>a+h.frontier.length,0),mirrors:history.filter(h=>h.mirror).length,strikes:history.reduce((a,h)=>a+h.strikes.length,0),forks:results.length,named:held,aggregate:sha(JSON.stringify([history,results]))};write('summary.json',summary);console.log(JSON.stringify(summary))
