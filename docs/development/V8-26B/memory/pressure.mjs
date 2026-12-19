// Anonymous controlled pressure, not a natural-time/paid-human playthrough.
// Only the native Store issues, debits, carries and redeems rights. Fixed gate and
// funded combat prerequisites and the explicitly selected redemption roll are controls.
// Run at the candidate root: --out /outside/pressure [--prestudy /outside/f5.json]
// [--old-reader /checkout/of/5fadb47]. Read-only verification: --verify /outside/pressure;
// add --negative to check a false rescue is rejected. --join --natural /outside/route-saves.json
// --rescue /outside/rescue.json --out /outside/join rereads actual natural/controlled source saves.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,isAbsolute,relative,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
const root=fileURLToPath(new URL('../../../../',import.meta.url)),args=process.argv.slice(2)
const opt=k=>args.includes(k)?args[args.indexOf(k)+1]:null
const dir=opt('--verify')??opt('--out')
assert(dir&&isAbsolute(dir)&&relative(root,dir).startsWith('..'),'use --out or --verify with an external absolute directory')
const source=opt('--old-reader'),startPath=opt('--prestudy')
const out=resolve(dir),N=1798471800000,uid='old:relic_wooden_sword',wood='relic_wooden_sword',silk='relic_silk_sword',method='silk-recall'
const sha=x=>createHash('sha256').update(x).digest('hex'),bytes=x=>Buffer.byteLength(x)
const write=(name,data)=>writeFileSync(join(out,name),typeof data==='string'?data:JSON.stringify(data,null,2)+'\n')
const read=name=>readFileSync(join(out,name),'utf8')
const load=async(base,entry)=>{const pack=await build({write:false,bundle:true,platform:'node',format:'esm',target:'node24',define:{'import.meta.env.DEV':'false'},stdin:{resolveDir:base,contents:entry}})
 return import('data:text/javascript;base64,'+Buffer.from(pack.outputFiles[0].contents).toString('base64'))}
const E=await load(root,`
 export {useGameStore as store} from './src/store/useGameStore'
 export {saveSession} from './src/store/saveSession'
 export {previewOriginalAction23,commitOriginalAction23} from './src/store/natalCraft'
 export {createInitialState,serializeSave,parseSave,SAVE_KEY} from './src/engine/saveEngine'
 export {grantTreasure} from './src/engine/gachaEngine'
 export {canReincarnate} from './src/engine/prestigeEngine'
 export {actLives,readLives} from './src/engine/chronicle/lives'
 export {prepareWorld} from './docs/development/V8-22B/identity/rites'
 export {readLifetime} from './src/engine/natalCraft/lifetime/core'
 export {readStudy26,applyStudy26} from './src/engine/natalCraft/research/study26'
 export {makeHordeSetup} from './src/engine/towerFusion'
 export {readOriginalJourney24} from './src/engine/natalCraft/lifetime/journey'
 export {recordBattleUse} from './src/engine/natalCraft/lifetime/battle'
 export {runInkDuel} from './src/engine/towerInk'
 export {seededRandom} from './src/utils/random'
`)
const encode=s=>E.serializeSave(s,N),decode=raw=>{const s=E.parseSave(raw,N);assert(s,'invalid V21');return s}
const item=(s,id=uid)=>E.readLifetime(s).items.find(o=>o.id===id),J=(s,id=uid)=>E.readOriginalJourney24(s,id),S=(s,id=uid)=>E.readStudy26(s,id)
function verify(taint=false){
 const book=JSON.parse(read('pressure.json')),matrix=JSON.parse(read('rights-512.json'));assert.equal(book.mode,'funded-pressure')
 assert.equal(matrix.length,512);assert.equal(new Set(matrix.map(m=>m.mask)).size,512);assert.equal(book.reincarnations,99)
 for(const row of book.samples){
  const raw=read(row.path);assert.equal(sha(raw),row.sha);assert.equal(bytes(raw),row.bytes)
  const s=decode(raw),v=J(s),q=S(s);assert.equal(v.id,uid);assert.equal(v.encounterFacts.count,row.life)
  assert.deepEqual(row.rights,v.rights);assert.deepEqual(row.study,q);assert.equal(item(s,row.source).id,row.source)
  assert.equal(q.active.recipientId,uid);assert.equal(q.active.originId,row.source)
  assert.equal(row.ledgerBytes,bytes(JSON.stringify(s.relicLifetime)));assert(row.parseMs.p95>=row.parseMs.median)
  const purported=taint&&row.life===3?{life:1,epoch:0,floor:1,reason:'other-player-team-win'}:row.firstRescue
  assert.deepEqual(purported,v.firstRescue,'unwitnessed-rescue-or-wrong-original')
 }
 assert.deepEqual(book.samples.map(a=>a.life),[1,3,10,50,100])
 for(const r of matrix){const n=r.mask.toString(2).replaceAll('0','').length;assert.equal(r.taken,n);assert.equal(r.stones,n*2);assert.equal(r.essence,n);assert.equal(r.fitted,method)}
 for(const v of book.moments){const raw=read(v.path);assert.equal(v.sha,sha(raw));const s=decode(raw);assert.deepEqual(v.facts,J(s));assert.deepEqual(v.study,S(s))}
 assert(book.moments.length>=8);assert.equal(book.sameKind.newBodyStudy.learned.length,0);assert.equal(book.loaned.sourceStudy.reason,'source-not-held')
 console.log(JSON.stringify({samples:book.samples.map(r=>[r.life,r.bytes,r.ledgerBytes,r.studyBytes]),traces:book.moments.length,choices:matrix.length,verified:true}))
}
// Join two independent evidence sources without treating a curated rescue as a natural-life event.
// Replays the same real floor and reads full V21 files. Nothing is awarded by an observation.
function joinFacts(){
 const a=opt('--natural'),b=opt('--rescue');assert(a&&b,'--join requires --natural <route-saves.json> --rescue <rescue.json>')
 const natural=JSON.parse(readFileSync(a,'utf8')),rescue=JSON.parse(readFileSync(b,'utf8'))
 const rows=[],trace=(state,label,from)=>{
  const v=J(state),q=S(state);return {label,from,sha:sha(E.serializeSave(state,state.lastSavedAt)),id:v.id,life:state.reincarnationCount+1,epoch:state.ascensionCount,
   phase:v.phase,source:v.source,study:q,rights:v.rights,firstKill:v.firstKill,firstRescue:v.firstRescue,firstHandForge:v.firstHandForge,firstVoluntaryRefinement:v.firstVoluntaryRefinement,
   firstCarriedAscent:v.firstCarriedAscent,firstParting:v.firstParting,unknown:v.rescueUnknown}}
 const restore=x=>{const raw=typeof x==='string'?x:JSON.stringify(x),o=JSON.parse(raw),s=E.parseSave(raw,o.lastSavedAt);assert(s,'unreadable joined evidence');return s}
 for(const key of ['first-study','three-thunder-personal-shape','realm-8','realm-10','ascension','reentry','reunited-same-original']){
  const row=natural[key];assert(row?.bytes,'missing '+key);const s=restore(row.bytes);const z=trace(s,key,'natural-free-17')
  assert.equal(z.id,uid);assert(z.study.learned.length>0);rows.push(z)}
 const before=rows.find(x=>x.label==='realm-10'),after=rows.find(x=>x.label==='ascension'),shadow=rows.find(x=>x.label==='reentry'),back=rows.at(-1)
 assert.equal(before.firstCarriedAscent,null);assert.equal(after.epoch,before.epoch+1);assert.deepEqual(after.firstCarriedAscent,{life:before.life,epoch:before.epoch,toEpoch:after.epoch})
 assert.equal(shadow.phase,'projection');assert.equal(shadow.study.active,null);assert.equal(shadow.firstParting.kind,'projection');assert.equal(back.phase,'body')
 assert.deepEqual(back.study.learned,after.study.learned);assert.deepEqual(back.firstCarriedAscent,after.firstCarriedAscent);assert.equal(back.study.active?.recipientId,uid)
 const pre=restore(rescue.before),post=restore(rescue.after),w=rescue.witness,p=rescue.p
 assert.equal(J(pre).firstRescue,null);assert.equal(S(pre).active?.key,'mirror-turn')
 const setup=E.makeHordeSetup(pre,p,rescue.floor);let caught,missed,removed
 const saved=E.runInkDuel(setup,rescue.tape,v=>{caught=v.rescue26}),idle=E.runInkDuel(setup,[],v=>{missed=v.log.find(h=>h.tick===w.tick&&h.kind==='来'&&h.hp===0)})
 assert.deepEqual(caught,w);assert.equal(missed?.actual,w.wouldDebit);assert.equal(missed.source,w.enemy)
 const without=E.applyStudy26(pre,{kind:'unfit',objectId:uid});assert(without.ok);const off={...pre,...without.patch}
 const ordinary=E.runInkDuel(E.makeHordeSetup(off,p,rescue.floor),rescue.tape,v=>{removed=v.rescue26})
 assert.equal(removed,undefined);const f=J(post).firstRescue
 assert(f&&f.life===pre.reincarnationCount+1&&f.floor===rescue.floor&&f.tick===w.tick&&f.originId===w.originId&&f.wouldDebit===w.wouldDebit)
 assert.equal(J(post,w.originId).firstRescue,null,'the teacher is not the bearer')
 // Removing a lethal hazard is not proof of a match win or personal kill.
 const combat={floor:rescue.floor,tape:rescue.tape,pre:trace(pre,'before','controlled-paired-rescue'),post:trace(post,'after','controlled-paired-rescue'),
  witness:w,withoutTimedInput:{event:missed,result:{won:idle.won,ticks:idle.ticks}},withoutLearnedMove:{result:{won:ordinary.won,ticks:ordinary.ticks},evidence:removed??null},
  saved:{won:saved.won,ticks:saved.ticks},sourceNotCredited:true}
 mkdirSync(out,{recursive:true});write('cross-checked-facts.json',{natural:rows,combat,independentRoutes:true});console.log(JSON.stringify({checked:rows.length+2,ascent:after.firstCarriedAscent,parting:shadow.firstParting,rescue:f,control:missed.actual}))
}
if(args.includes('--join')){joinFacts();process.exit(0)}
if(opt('--verify')){verify(args.includes('--negative'));process.exit(0)}
mkdirSync(join(out,'moments'),{recursive:true})
const base='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c'
if(source){assert.equal(execFileSync('git',['-C',resolve(source),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),base,'incorrect old reader commit');assert.equal(execFileSync('git',['-C',resolve(source),'status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'','modified old reader')}
const old=source?await load(resolve(source),"export {serializeSave,parseSave} from './src/engine/saveEngine'"):null
const mem=new Map(),mock={getItem:key=>mem.get(key)??null,setItem:(key,v)=>mem.set(key,v)}
globalThis.window={localStorage:mock,matchMedia:()=>({matches:false})};globalThis.localStorage=mock
Date.now=()=>N;Math.random=E.seededRandom(17)
const get=E.store.getState,init=get(),yes={deliberate:true};let serial=0
const report={mode:'funded-pressure',clock:N,recipient:uid,controls:['seed17 acquired F4 silk by accepted tower rewards, non-identity starting gates/wallet declared','per-life funded gate, fixed explicit next-life redemption roll; not natural growth or drop rates','nine-choice branch uses real frozen world from life 9, not 512 independent natural lives','2,000 repeated settlement reducer calls are pressure, not played battles'],moments:[],samples:[],rites:[],payments:[],measurements:[],reincarnations:0}
const mount=s=>{mem.set(E.SAVE_KEY,encode(s));const g=E.saveSession.load();assert.equal(g.saveStatus,'ready');E.store.setState({...init,...g.state,saveEpoch:++serial,saveStatus:'ready',soundEnabled:false},true);return get()}
function tx(request){const before=get(),wallet=[before.spiritStones,before.relicEssence],q=E.previewOriginalAction23(request)
 assert(q.ok,JSON.stringify([request,q]));const done=E.commitOriginalAction23(q.ticket,yes);assert(done.ok&&!done.duplicate,JSON.stringify([request,done]))
 const written=mem.get(E.SAVE_KEY),snap=decode(written);assert.deepEqual(snap.relicLifetime,JSON.parse(JSON.stringify(get().relicLifetime)))
 assert(E.commitOriginalAction23(q.ticket,yes).duplicate);assert.equal(written,mem.get(E.SAVE_KEY))
 return {request,delta:[get().spiritStones-wallet[0],get().relicEssence-wallet[1]],receipt:done.receipt??null}}
const life=(kind,id=uid,x={})=>({type:'life',action:{kind,id,...x}}),study=(kind,extra={})=>({type:'study',action:{kind,objectId:uid,...extra}})
function takeMoment(label){const path='moments/'+label+'.v21.json',raw=encode(get()),s=decode(raw);write(path,raw);report.moments.push({label,path,sha:sha(raw),facts:J(s),study:S(s)})}
const times=(n,f)=>{const vals=[];for(let i=0;i<n;i++){const start=process.hrtime.bigint();f();vals.push(Number(process.hrtime.bigint()-start)/1e6)}vals.sort((a,b)=>a-b);return {n,median:vals[Math.floor(n/2)],p95:vals[Math.ceil(n*.95)-1]}}
const assertFit=(s,expected)=>{const x=S(s);assert.equal(x.fitted,method);assert.equal(x.learned.length,1);assert.equal(x.learned[0].recipientId,uid)
 if(expected){assert.equal(x.active?.key,method,'named body should be effective');assert.equal(x.active.recipientId,uid)}else assert.equal(x.active,null,'shadow or missing body claimed study');return x}
function bout(floor){const snap=J(get()),p=get().beginInk({form:'sword',stance:'A',auto:true},floor);assert(p&&get().launchInk(p),'tower entry '+floor)
 const r=E.runInkDuel(p);assert(get().settleInk(p,r),'tower settlement '+floor);assert(!get().settleInk(p,r),'duplicate settlement')
 return {floor,won:r.won,ticks:r.ticks,lastHit:r.lastHit,attended:J(get()).uses-snap.uses,opening:p.fingerprint}}
let s0
if(startPath){s0=decode(readFileSync(startPath,'utf8'));report.start={kind:'sealed earlier anonymous F5',sha:sha(encode(s0)),controlled:['realm=2','2000 starting stones','100 starting essence','combat accessible']};mount(s0)}
else{const s=E.createInitialState(N,E.seededRandom(17))
 mount({...s,realmIndex:2,bestTowerWave:0,towerPeakWave:0,spiritStones:2000,relicEssence:100,unlockedSystems:[...new Set([...s.unlockedSystems,'combat'])]})
 const turns=[];for(let f=1;f<=5;f++){turns.push(bout(f));assert(turns.at(-1).won)}
 if(E.readLifetime(get()).contract!==uid)tx(life('bind'));s0=decode(encode(get()))
 report.start={kind:'native seeded new original, controlled gates/wallet only',turns,sha:sha(encode(s0))}}
const src=E.readLifetime(get()).items.find(o=>o.species===silk&&o.phase==='body')
assert(src&&src.id!==uid&&!item(get()).study26&&J(get()).uses>=5,'F5 did not yield a real eligible pair')
takeMoment('00-before-study');const noStudy=S(get())
const learn=tx(study('learn',{sourceId:src.id,fit:false}));assert.deepEqual(learn.delta,[-48,-4]);assert.equal(S(get()).active,null);report.payments.push(learn);takeMoment('01-paid-learn')
assert.equal(E.previewOriginalAction23(study('learn',{sourceId:src.id})).ok,false)
report.payments.push(tx(study('fit',{key:method})));assertFit(get(),true);takeMoment('02-fitted')
report.officialRematch=bout(5);assert(report.officialRematch.attended===1);takeMoment('03-same-floor-return')
const craft=tx({type:'forge',id:uid,shape:{payload:'native',trigger:'return',aim:'origin',branches:1,hold:0,tether:false}});report.payments.push(craft);takeMoment('04-own-forge')
const armor=encode(get());const twin=tx({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}}).receipt.target
assert(twin&&twin!==uid);tx(life('equip',twin));assertFit(get(),false);assert.equal(S(get(),twin).learned.length,0)
const denial=E.previewOriginalAction23({type:'study',action:{kind:'fit',objectId:twin,key:method}});assert(!denial.ok)
report.twin={id:twin,wrongFit:denial.reason,named:S(get()),other:S(get(),twin)};mount(decode(armor))
// Loan the actual source in a disposable branch. The student keeps its own UID; the already-paid bearer keeps a lesson, not a second body.
const student=E.readLives(get()).candidates[0];assert(student&&get().chronicleAction(state=>E.actLives(state,{type:'admit',id:student.id})),'admit student')
tx(life('lend',src.id,{to:student.id}));const unavailable=E.readStudy26(get(),uid,src.id);assert.equal(unavailable.source.reason,'source-not-held');assertFit(get(),true)
report.loaned={to:student.id,sourceId:src.id,body:item(get(),src.id).holder,sourceStudy:unavailable.source,recipient:S(get())}
tx(life('return',src.id));assert.equal(item(get(),src.id).holder,'self');mount(decode(armor))
if(old){const raw=encode(get()),p=old.parseSave(raw,N);assert(p,'old reader could not read paid V21');const saved=old.serializeSave(p,N)
 assert.deepEqual(S(decode(saved)),S(get()));report.oldRoundTrip={oldBase:base,original:sha(raw),oldWritten:sha(saved),preserved:true}}
report.noStudyBefore=noStudy
function ordinaryMenus(){if(get().tribulationResult)get().dismissTribulationResult();if(get().realmCelebration)get().dismissRealmCelebration()
 if(get().pendingDestinyChoices?.length)get().chooseDestiny(get().pendingDestinyChoices[0])}
function rite(n){const gate=n===1?3:1;mount(E.prepareWorld(get(),'breakthrough',gate));ordinaryMenus()
 const response=get().attemptBreakthrough();assert(response!=='blocked');let duelTicks=null
 if(response==='mirror'){const rng=Math.random;Math.random=E.seededRandom(22000+gate);try{const duel=get().createCultivationDuel('mirror');assert(duel);let t=0;for(;t<22000&&!duel.getHud().result;t++){
  const a=t/117;duel.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)});if(t%48===0){duel.castUltimate();duel.triggerDash()}if(t%63===0)duel.castStyleSkill();if(t%39===0)duel.triggerParry();duel.step()}
  assert.equal(duel.getHud().result,'victory');duelTicks=t}finally{Math.random=rng}}
 const start=get().tribulation?.companion23;assert(start?.objects.includes(uid),'no actual witness '+n)
 let guards=0;while(get().tribulation&&guards<25){const a=get().tribulation;get().tick(Math.max(0,a.strikeTimeLeft-.39));get().guardTribulation('spirit')
  assert.equal(get().tribulation.guard,'spirit');get().tick(get().tribulation.strikeTimeLeft+.000001);guards++}
 assert(!get().tribulation);ordinaryMenus();assert.equal(J(get()).encounterFacts.count,n);assert.equal(J(get()).rights.issued,Math.min(9,n))
 report.rites.push({life:n,id:start.id,guards,duelTicks,objects:start.objects,slots:E.readLifetime(get()).slots,registered:J(get()).rights.issued})}
const budget=(s)=>({...s,realmIndex:Math.max(s.realmIndex,5),pendingDestinyChoices:[],tribulationResult:null,realmCelebration:null})
const redeem=()=>{const g=get(),res=E.grantTreasure(g,{kind:'relic',itemId:wood,rarity:'rare'});assert(get().chronicleAction(()=>res.nextState));return res.result}
function noReservation(){const before=encode(get());mount(budget(get()));assert(!get().inheritedRelicIds.includes(wood));assert(E.canReincarnate(get())&&get().performReincarnation(null,0));ordinaryMenus()
 assert(!S(get()).active);const oldBody=item(get()),r=redeem(),named=E.readLifetime(get()).items.find(i=>i.species===wood&&i.phase==='body'&&i.owner==='self'&&i.holder==='self');assert(named&&named.id!==uid)
 const other=S(get(),named.id);assert.equal(other.learned.length,0);assert.equal(J(get(),named.id).rights.issued,0)
 report.sameKind={previous:uid,phase:oldBody.phase,id:named.id,newBodyStudy:other,newBodyRights:J(get(),named.id).rights,drop:r}
 mount(decode(before))}
let frozen
for(let n=1;n<=100;n++){
 assert.equal(get().reincarnationCount+1,n);assertFit(get(),true);rite(n)
 const named=J(get());if(n===1){takeMoment('05-first-completed-rite');report.payments.push(tx(life('defer',uid,{rite:named.rites[0].id})));takeMoment('06-deferred-not-taken');noReservation()}
 if(n===9)frozen=encode(get())
 if(n===10){assert.equal(named.rights.deferred,1);report.payments.push(tx(life('take',uid,{rite:named.rites[0].id})));assert.equal(J(get()).firstVoluntaryRefinement?.rite,named.rites[0].id);takeMoment('09-tenth-life-first-voluntary')}
 if([1,3,10,50,100].includes(n)){
  const raw=encode(get()),state=decode(raw),path='life-'+n+'.v21.json';write(path,raw);const v=J(state),stud=S(state)
  if(n===1)assert(v.firstParting===null);else assert.deepEqual(v.firstParting,{life:1,epoch:0,kind:'projection'});assert(v.firstHandForge,'missing paid personal forge');
  assert.equal(v.rights.taken,n<10?0:1);assertFit(state,true);assert.equal(E.readLifetime(state).contract,uid)
  let p=state;for(let i=0;i<2000;i++)p={...p,...E.recordBattleUse(p,p,[uid],1)}
  const p2=decode(encode(p));assert.equal(J(p2).uses-v.uses,2000);assert.deepEqual(J(p2).rights,v.rights);assert.deepEqual(S(p2),stud)
  assert.equal(J(p2).firstRescue?.tick??null,v.firstRescue?.tick??null)
  assert(J(p2).events.length<=12);report.samples.push({life:n,path,sha:sha(raw),bytes:bytes(raw),ledgerBytes:bytes(JSON.stringify(state.relicLifetime)),studyBytes:bytes(JSON.stringify(item(state).study26)),source:src.id,
   rights:v.rights,study:stud,firstRescue:v.firstRescue,uses:v.uses,reader:'fresh V21 parse, real original projection on demand',parseMs:times(25,()=>E.parseSave(raw,N)),queryMs:times(101,()=>[J(state),S(state)]),
   stress:{nativeReducerCalls:2000,byteDelta:bytes(encode(p2))-bytes(raw),oldUses:v.uses,newUses:J(p2).uses,journal:J(p2).events.length}})}
 if(n===100)break
 mount(budget(get()));if(E.readLifetime(get()).carry?.[wood]!==uid)tx(life('carry'))
 assert(get().performReincarnation(null,0));report.reincarnations++;ordinaryMenus();assert.equal(item(get()).phase,'projection')
 assertFit(get(),false);if(n===1)takeMoment('07-crossed-as-projection')
 const beforeRights=J(get()).rights,drop=redeem();assert(drop.brokePhantom);assert.equal(item(get()).phase,'body');assert.deepEqual(J(get()).rights,beforeRights)
 if(E.readLifetime(get()).slots.weapon!==uid)tx(life('equip'));if(E.readLifetime(get()).contract!==uid){mount({...get(),realmIndex:2});tx(life('renew'))}
 assertFit(get(),true);if(n===1)takeMoment('08-actual-redemption');assert.equal(item(get(),src.id).holder,null,'donor should not have travelled with recipient')}
assert(frozen);const matrix=[]
// Nine real, distinct opportunities spanning nine lives on this exact studied original.
// Each mask is a counterfactual of the same paid history, and uses the production writer.
for(let mask=0;mask<512;mask++){
 mount(decode(frozen));const before=[get().spiritStones,get().relicEssence],offered=J(get()).rites;assert.equal(offered.length,9)
 for(let k=0;k<9;k++){const i=(5*k+mask)%9;tx(life(mask&(1<<i)?'take':'decline',uid,{rite:offered[i].id}))
  assert.equal(E.previewOriginalAction23(life('take',uid,{rite:offered[i].id})).ok,false)}
 const s=decode(mem.get(E.SAVE_KEY)),v=J(s);assert.equal(v.rights.issued,9);assert.equal(v.rights.open+v.rights.deferred,0);assertFit(s,true)
 const bad=E.previewOriginalAction23(life('take',src.id,{rite:offered[0].id}));assert(!bad.ok);matrix.push({mask,taken:v.rights.taken,
  stones:before[0]-s.spiritStones,essence:before[1]-s.relicEssence,duplicateConfirms:9,closedRefusals:9,wrongBody:bad.reason,fitted:S(s).fitted,sha:sha(encode(s))})}
write('rights-512.json',matrix);write('pressure.json',report);verify(args.includes('--negative'))
