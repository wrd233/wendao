// Only a synthetic start, all charges, transfers, previews, fights and fail/retry outcomes use public actions.
import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {resolve,relative} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'.');if(!relative(process.cwd(),out).startsWith('..'))throw Error('external fixture directory required')
process.on('uncaughtException',e=>{console.error(e.message,(e.stack??'').split('\n').filter(l=>l.includes('objects.mjs')).slice(0,4).join('\n'));process.exit(1)})
const {engine}=await import(pathToFileURL(resolve('docs/development/V8-22B/combat/api.mjs')))
const E=await engine(`
export * from './src/engine/chronicle/lives'
export * from './src/engine/natalCraft/lifetime/journey'
export * from './src/engine/natalCraft/lifetime/core'
export * from './src/engine/natalCraft/lifetime/rites'
export * from './src/engine/natalCraft/lifetime/actions'
export * from './src/data/natalCraft/lifetimeGrowth/templates'
export * from './docs/development/V8-22B/identity/rites'
export * from './src/store/natalCraft/index'
export * from './src/store/saveSession'
export {useGameStore as store} from './src/store/useGameStore'
export {SAVE_KEY} from './src/engine/saveEngine'
`)
const now=1798471800000;Date.now=()=>now;Math.random=E.seededRandom(42424)
const {game:fail,ledger,objectId}=E.makeRiteFixture(E.wood,'breakthrough',{fail:true,withReload:true})
const old='old:'+E.wood;assert.equal(E.readOriginalJourney24(fail,old).rights.issued,0)
const retry=E.performRite(E.prepareWorld(fail,'breakthrough',3),ledger,objectId,E.wood,'success-after-failure',{kind:'breakthrough',guard:'manual',withReload:true})
assert.equal(E.readOriginalJourney24(retry.game,old).rights.issued,1)
const report={source:'controlled public Store: declared late gate and materials, no invented combat, identity or witness',failedRetry:{failure:E.readOriginalJourney24(fail,old),success:E.readOriginalJourney24(retry.game,old),inputs:retry.rows},transactions:[],attempts:[],destruction:[],shadows:[]}
const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem(k,v){if(storage.fail&&k===E.SAVE_KEY)throw Error('test disk');m.set(k,v)}}
globalThis.window={localStorage:storage,matchMedia:()=>({matches:false})};globalThis.localStorage=storage
const get=E.store.getState,initial=get(),raw=s=>E.serializeSave(s,now),parse=s=>{const g=E.parseSave(s,now);assert(g);return g}
const mount=s=>{m.set(E.SAVE_KEY,raw(s));const saved=E.saveSession.load();E.store.setState({...initial,...saved.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready',soundEnabled:false},true)}
const file=name=>parse(readFileSync(resolve(out,name),'utf8'))
const right=file('rights-mask-73.json'),trees=E.readLifetime(right),fund={...right,realmIndex:6,tribulationResult:null,refiningResult:null,ascensionResult:null,bestTowerWave:65,towerPeakWave:65,
 spiritStones:50000,relicEssence:300,herbs:{...right.herbs,green_spirit_grass:99,corrosive_vine:99}}
mount(fund)
const yes={deliberate:true},req=(kind,id,more={})=>({type:'life',action:{kind,id,...more}}),growth=(kind,objectId,x={})=>({type:'growth',action:{kind,objectId,...x}})
function tx(action){
 const before=m.get(E.SAVE_KEY);const q=E.previewOriginalAction23(action);assert(q.ok,JSON.stringify([action,q]));const r=E.commitOriginalAction23(q.ticket,yes);assert(r.ok&&!r.duplicate,JSON.stringify([action,r]))
 const after=m.get(E.SAVE_KEY);assert.notEqual(before,after);const dup=E.commitOriginalAction23(q.ticket,yes);assert(dup.duplicate);assert.equal(m.get(E.SAVE_KEY),after)
 report.transactions.push({action,receipt:r.receipt??null,balances:[get().spiritStones,get().relicEssence],object:get().relicLifetime.seq});return r
}
function reject(a,label){const r=E.previewOriginalAction23(a);assert(!r.ok,label);report.destruction.push({label,reason:r.reason});return r.reason}
const smith=(method,target)=>tx({type:'growth',action:{kind:'smith',species:E.wood,method,keep:'all',...(target&&{target})}}).receipt.target
const plain=smith('plain'),spare=smith('plain');assert.notEqual(plain,spare)
const spent=report.transactions.at(-1).receipt.cost
if(get().inheritedRelicIds.includes(E.wood)){
 reject(growth('reclaim',spare),'old un-named species reservation protects all');
 tx(req('uncarry',old));tx(req('carry',old));assert.equal(get().relicLifetime.carry[E.wood],old)
}
const free={stones:get().spiritStones,essence:get().relicEssence,herb:get().herbs.green_spirit_grass}
const reclaim=growth('reclaim',spare),q=E.previewOriginalAction23(reclaim);assert(q.ok);assert(E.cancelOriginalAction23(q.ticket));const undone=E.commitOriginalAction23(q.ticket,yes);assert(!undone.ok)
assert.equal(get().spiritStones,free.stones);assert.equal(get().relicEssence,free.essence)
tx(reclaim);assert.equal(get().relicEssence,free.essence+2);assert.equal(get().spiritStones,free.stones);assert.equal(get().herbs.green_spirit_grass,free.herb)
assert(!E.readLifetime(get()).items.some(o=>o.id===spare));report.recycle={smith:spent,returnedEssence:2,coinsReturned:0,herbReturned:0,cancel:undone.reason}
reject(reclaim,'destroy twice');reject(growth('reclaim',old),'unique invested original')
const pupil=E.readLives(get()).candidates[0];assert(pupil&&get().chronicleAction(s=>E.actLives(s,{type:'admit',id:pupil.id})))
tx(req('lend',plain,{to:pupil.id}));reject(growth('reclaim',plain),'borrower holds body')
tx(req('return',plain));tx(growth('enhance',plain));reject(growth('reclaim',plain),'invested spare')
tx(req('rename',old,{name:'松涛'}));const tales=E.readOriginalJourney24(get(),old);assert.equal(tales.rights.taken,3);assert.equal(E.readOriginalJourney24(get(),plain).rights.issued,0)
const accidental=req('take',plain,{rite:tales.rites[0].id});const no=E.previewOriginalAction23(accidental);assert(!no.ok&&no.reason==='no-witness')
report.unearned={old:old,other:plain,reason:no.reason}
let twin=null
for(let i=0;i<12&&!twin;i++){const id=smith('directed','twin'),v=E.readLifetime(get()).items.find(o=>o.id===id);if(v.innate==='twin')twin=id}
assert(twin);tx(req('equip',twin));const plan={form:'sword',stance:'A',auto:true}
const beforeJ=E.readOriginalJourney24(get(),twin)
let chosen=null
for(let floor=1;floor<=65;floor++){
 const setup=E.makeHordeSetup(get(),plan,floor);let kills=[]
 const r=E.runInkDuel(setup,[],a=>{kills=a.living?.filter(x=>x.spec.objectId===twin&&x.channel.firstKill25).map(x=>x.channel.firstKill25)??[]})
 report.attempts.push({floor,ticks:r.ticks,won:r.won,eligible:kills});if(kills.length){chosen=report.attempts.at(-1);break}
}
assert(chosen,'no attributable lethal contact in scanned floors')
assert.deepEqual(E.readOriginalJourney24(get(),twin),beforeJ,'preview wrote live biography')
const opening=get().beginInk(plan,chosen.floor);assert(opening&&get().launchInk(opening))
const genuine=E.runInkDuel(opening);assert(!get().settleInk(opening,{...genuine,hp:genuine.hp+1}),'fabricated result accepted')
assert.deepEqual(E.readOriginalJourney24(get(),twin),beforeJ);assert(get().settleInk(opening,genuine));assert(!get().settleInk(opening,genuine))
const observed=E.readOriginalJourney24(parse(m.get(E.SAVE_KEY)),twin),k=chosen.eligible.sort((a,b)=>a[0]-b[0])[0]
assert.deepEqual(observed.firstKill,{life:get().reincarnationCount+1,epoch:get().ascensionCount,floor:chosen.floor,tick:k[0],target:k[1]})
assert.equal(E.readOriginalJourney24(get(),plain).firstKill,null);assert.equal(E.readOriginalJourney24(get(),old).firstKill,null)
report.realPersonalKill={twin,opening:opening.fingerprint,input:genuine.tape,won:genuine.won,lastHit:genuine.lastHit,uses:[beforeJ.uses,observed.uses],fact:observed.firstKill,partyFirstWin:observed.events.find(r=>r.kind==='win')??null}
const p=parse(m.get(E.SAVE_KEY));const stored=raw(p);writeFileSync(resolve(out,'original-with-first-kill-v21.json'),stored)
report.saveSha=createHash('sha256').update(stored).digest('hex')
writeFileSync(resolve(out,'objects.json'),JSON.stringify(report,null,2)+'\n');console.log(report.realPersonalKill,report.recycle,report.unearned,report.attempts.length+' floors tested')
