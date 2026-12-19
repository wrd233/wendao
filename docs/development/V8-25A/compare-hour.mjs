/** Paired, equal wall-hour comparison, entirely through real Store calls. */
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=resolve(fileURLToPath(new URL('../../..',import.meta.url)))
const [base,proofDir]=process.argv.slice(2)
if(base==='--check' || base==='--negative') {
  assert(proofDir,'compare-hour.mjs --check <evidence-dir>')
  const [baseline,candidate]=await Promise.all(['base','candidate'].map(v=>
    readFile(join(proofDir,v+'.json'),'utf8').then(JSON.parse)))
  if(base==='--negative') candidate[1].tape.find(x=>x.event==='fight'&&x.floor===6).changes=[]
  console.log(JSON.stringify(verify(baseline,candidate)))
  process.exit()
}
assert(base, 'node compare-hour.mjs <pinned-base-checkout>')
const dest=await mkdtemp(join(tmpdir(),'v825-paired-hour-'))
const src=`
import assert from 'node:assert/strict';
import { createInitialState, serializeSave, parseSave } from './src/engine/saveEngine';
import { saveSession } from './src/store/saveSession';
import { useGameStore as store } from './src/store/useGameStore';
import { inkSynth } from './src/audio/inkSynth';
import { seededRandom } from './src/utils/random';
import { runInkDuel } from './src/engine/towerInk';
import { TowerRun } from './src/components/panels/tower/towerRun';
import { readTowerSettlement } from './src/engine/lootReceipt';
const t=1800000000000, ram=new Map(); let now=t, gen=0;
globalThis.window={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
globalThis.localStorage={getItem:k=>ram.get(k)??null,setItem:(k,v)=>ram.set(k,v),removeItem:k=>ram.delete(k)};
Date.now=()=>now; inkSynth.enabled=false;
const get=store.getState;
function snapshot() {
  const s=get();
  return {atMs:now-t,realm:s.realmIndex,stage:s.realmSubStage,floor:s.bestTowerWave,stones:s.spiritStones,
    essence:s.relicEssence,qi:s.qi,spirit:s.spirit,herbs:s.herbs,owned:s.ownedRelics,
    sweeps:s.sweepSerial,meridians:s.unlockedMeridians,gear:s.equippedBySlot.weapon,
    synthesis:!!s.pendingOfflineSummary,auto:s.towerAuto.enabled,target:s.towerInk.suppression};
}
function route(seed,mode){
  ram.clear(); now=t; saveSession.load(); Math.random=seededRandom(seed);
  store.setState({...createInitialState(t,seededRandom(seed)),saveEpoch:++gen,saveStatus:'ready',soundEnabled:false});
  const tape=[];let actions=0, foregroundMs=0, awayMs=0;
  function advance(ms,away=false) {
    if(away){
      const prior=now; now+=ms;awayMs+=ms;get().resumeFromBackground(prior);
      tape.push({event:'return',...snapshot()});if(get().pendingOfflineSummary)get().dismissOfflineSummary();
    } else {
      for(let left=ms;left>0;){
        const dt=Math.min(left,1000);now+=dt;left-=dt;get().tick(dt/1000);
      }
      foregroundMs+=ms;
    }
  }
  function use(event,fn){
    actions++; const a=snapshot(),r=fn(),b=snapshot();tape.push({event,before:a,after:b,accepted:r!==false});
    return r;
  }
  function fight(floor,swordMove=false){
    actions++;
    const run=new TowerRun(get),step=run.enter({form:'sword',stance:'A',auto:true},floor);
    if(!step||!run.launch(step)){run.leave();tape.push({event:'fight-refused',floor,atMs:now-t});return false;}
    const a=get();
    const inputs=swordMove?[{tick:12,input:{type:'q'}},{tick:13,input:{type:'mode',mode:'auto'}}]:undefined;
    const r=runInkDuel(step.setup,inputs);advance(Math.round(r.ticks*1000/120));
    const b=get(),stopped=run.settle(step,r,{auto:true,hold:false});assert(stopped&&stopped.phase!=='blocked','paired native settlement');
    const receipt=readTowerSettlement(b,get(),{won:r.won,floor})?.receipt;
    assert(receipt,'paired native receipt');run.leave(stopped);
    tape.push({event:'fight',floor,atMs:now-t,won:r.won,manual:r.manual,downtime:r.ticks/120,
      ownsBefore:a.ownedRelics,ownsAfter:get().ownedRelics,
      changes:receipt.amounts.filter(x=>x.delta!==0),newObjects:receipt.newRelicIds});
    return r.won;
  }
  use('first-breath',()=>get().manualMeditate());
  advance(5000);
  const entry=get().unlockedMeridians.length;
  for(let i=0;i<12&&get().unlockedMeridians.length===entry;i++){
    use('open-qi1',()=>get().unlockMeridian('qi_1'));
    if(get().unlockedMeridians.length===entry)use('breath',()=>get().manualMeditate());
  }
  for(let i=1;i<=5;i++)assert(fight(i),'paired shared opening floor '+i);
  use('imprint',()=>get().imprintBestWave());
  use('schedule-floor5-suppression',()=>get().setSuppression(5));
  if(!get().towerAuto.enabled)use('allow-background-climb',()=>get().toggleTowerAuto());
  const opening=snapshot();
  const enterAt=3600000;
  if(mode==='idle') advance(enterAt-(now-t),true);
  if(mode==='active'){
    fight(get().bestTowerWave+1,true);
    for(let j=0;j<3;j++){
      const f=get().bestTowerWave+1;if(f>10||!fight(f,true))break;
    }
    advance(enterAt-(now-t));
  }
  if(mode==='mixed'){
    advance(1800000-(now-t),true);
    fight(get().bestTowerWave+1,true);
    if(get().bestTowerWave>=10)use('choose-floor10-suppression',()=>get().setSuppression(10));
    advance(enterAt-(now-t),true);
  }
  const final=snapshot();
  assert.equal(final.atMs,enterAt);
  assert.equal(foregroundMs+awayMs,enterAt);
  assert(parseSave(serializeSave(get(),now),now), 'paired valid save');
  return {seed,mode,foregroundMs,awayMs,actions,opening,final,tape};
}
export const getRows=()=>[17,42,73].flatMap(seed=>['idle','active','mixed'].map(mode=>route(seed,mode)));
`
async function run(path,tag) {
  const here=resolve(path)
  const require=createRequire(join(here,'package.json'))
  const result=await require('esbuild').build({stdin:{contents:src,resolveDir:here,loader:'ts'},
    bundle:true,format:'esm',platform:'node',target:'node24',write:false,define:{'import.meta.env.DEV':'false'}})
  const {getRows}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64')+'#'+tag)
  const rows=getRows()
  for(let i=0;i<rows.length;i+=3){
    assert.deepEqual(rows[i].opening,rows[i+1].opening,'pair physical initial state')
    assert.deepEqual(rows[i].opening,rows[i+2].opening,'pair physical initial state')
    assert(rows[i].final.stones>rows[i].opening.stones,'idle stable stones')
    assert(rows[i].final.sweeps>rows[i].opening.sweeps,'idle consented sweep progress')
  }
  await writeFile(join(dest,tag+'.json'),JSON.stringify(rows,null,2)+'\n',{flag:'wx'})
  return rows
}
function verify(baseline,candidate){
  const h=3600000, summary=[]
  assert.equal(baseline.length,9,'hour.baseline.rows')
  assert.equal(candidate.length,9,'hour.candidate.rows')
  for(let i=0;i<9;i++){
    const a=baseline[i],b=candidate[i],{seed,mode}=a
    assert.deepEqual([seed,mode],[[17,42,73][Math.floor(i/3)],['idle','active','mixed'][i%3]],'hour.identity')
    assert.deepEqual([seed,mode],[b.seed,b.mode],'hour.pair')
    for(const x of [a,b]){
      assert.equal(x.foregroundMs+x.awayMs,h,'hour.budget')
      assert.equal(x.final.atMs,h,'hour.wall')
      assert(x.final.stones>x.opening.stones&&x.final.sweeps>x.opening.sweeps,'hour.positive')
    }
    const record=x=>({foregroundMs:x.foregroundMs,awayMs:x.awayMs,commands:x.actions,floor:x.final.floor,
      stones:x.final.stones,sweeps:x.final.sweeps,crimson:x.final.herbs.crimson_ginseng??0})
    if(mode==='active'){
      const got=x=>x.tape.find(r=>r.event==='fight'&&r.floor===6&&r.won)?.changes
        ?.find(r=>r.kind==='herb'&&r.id==='crimson_ginseng')?.delta??0
      assert(got(b)>=1,'hour.active.floor6.crimson_ginseng')
      assert(got(b)>=got(a),'hour.active.floor6.target-regression')
    }
    if(mode==='idle'){
      for(const x of [a,b]) assert(x.tape.at(-1)?.event==='return'&&
        x.tape.filter(r=>r.event==='fight').length===5,'hour.idle.no-unrequested-fight')
      assert(b.final.stones>=a.final.stones&&b.final.sweeps>=a.final.sweeps,'hour.idle.resource-regression')
    }
    summary.push({seed,mode,before:record(a),after:record(b)})
  }
  return summary
}
const baseline=await run(base,'base')
const candidate=await run(root,'candidate')
console.log(JSON.stringify({dest,summary:verify(baseline,candidate)}))
