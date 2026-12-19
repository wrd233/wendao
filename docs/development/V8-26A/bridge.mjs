// Run this same file from a checkout of the agreed base, first fix, or candidate.
// JSONL on stdout. No input, expected result, game state, or save is rewritten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const argv=process.argv.slice(2);
const value=k=>argv.includes(k)?argv[argv.indexOf(k)+1]:null;
const repo=resolve(value('--repo')??'.');
const {build}=createRequire(resolve(repo,'package.json'))('esbuild');
const bundle=await build({stdin:{resolveDir:repo,loader:'ts',contents:`
  export {createInitialState} from './src/engine/saveEngine';
  export {deriveGrowthGoal25} from './src/engine/journeyGuidance/growthGoals25';
  export {readTraditionalProgress25} from './src/engine/natalCraft/growth/milestone';
  export {applyGrowth} from './src/engine/natalCraft/growth';
  export {createArena,stepArena} from './src/engine/towerInk';
  export {makeHordeSetup} from './src/engine/towerFusion';
  export {newOriginal,readLifetime,projectLifetime} from './src/engine/natalCraft/lifetime/core';
  export {RELICS} from './src/data/relicsAndTechniques';`},platform:'node',bundle:true,format:'esm',write:false,
  define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'}});
const E=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const base=argv.includes('--baseline'),rows=[],wood='old:relic_wooden_sword';
const fresh=()=>({...E.createInitialState(1024,()=>.35),realmIndex:6,bestTowerWave:60,spiritStones:50000,relicEssence:3000,saveEpoch:1,saveStatus:'ready'});
const up=(s,objectId,kind)=>{const x=E.applyGrowth(s,{kind,objectId});assert(x.ok,x.reason);return {...s,...x.patch}};
function add(s,species,slot){
  const b=E.readLifetime(s),o=E.newOriginal(b,species,'fixture:bridge26');b.seq++;b.items.push(o);
  if(slot)b.slots[slot]=o.id;
  return [{...s,...E.projectLifetime(s,b)},o.id];
}
function training(s,id,method,n){while(n-->0)s=up(s,id,method);return s}
function woodCase(){
  let [s,donor]=add(fresh(),'relic_silk_sword');
  s=training(training(s,donor,'star',4),donor,'refine',10);return training(s,wood,'enhance',5);
}
function observed(s,floor,channel){
  const setup=E.makeHordeSetup(s,s.towerInk,floor);
  const hit=E.stepArena(E.createArena(setup),2400).log.find(e=>e.kind===(channel==='opening-echo'?'剑影':'反震')&&e.actual>0);
  return {coef:setup.gear?.[channel==='opening-echo'?'openingEcho':'retaliation']??0,amount:hit?.actual??null};
}
function testRow(caseId,s,id,method,level,floor,channel,rule,valuation=s){
  const raw=JSON.stringify(s),r=E.deriveGrowthGoal25(s,{kind:'train',objectId:id,method,targetLevel:level,floor});
  const a=observed(valuation,floor,channel),after=up(valuation,id,method),b=observed(after,floor,channel);
  const v=r.primary,reason=r.reason??v.evidence.kind;
  assert.equal(JSON.stringify(s),raw,caseId+'.read-only');
  const row={caseId,objectId:id,floor,channel,before:a.coef,after:b.coef,observedBefore:a.amount,observedAfter:b.amount,reason};
  const impact=v?.evidence.impact;
  if(rule==='wood'||rule==='armor'||rule==='unfunded'){
    assert(b.coef>a.coef&&b.amount>0&&b.amount>(a.amount??0),caseId+'.actual');
    if(!base){
      assert.equal(impact?.channel,channel,caseId+'.recommendation');
      assert.equal(impact.observedAfter,b.amount);assert.equal(impact.observedBefore,a.amount);
      assert.equal(impact.objectId,id);assert.equal(impact.after,b.coef);assert.equal(impact.before,a.coef);
      if(rule==='unfunded')assert(v.gap.stones>0&&v.action.kind!=='preview-training',caseId+'.no-spend');
      else assert.equal(v.action.kind,'preview-training',caseId+'.ability');
    }else if(rule==='wood')assert.equal(reason,'no-measurable-change',caseId+'.original-defect');
  }
  if(rule==='unworn'){assert.equal(v,null);assert.equal(a.coef,b.coef);assert.equal(a.amount,b.amount)}
  if(rule==='saturated'){assert.equal(a.amount,null);assert.equal(b.amount,null);assert.equal(impact,undefined)}
  if(rule==='masked'){assert.equal(a.coef,b.coef);assert.equal(a.amount,b.amount);assert.equal(impact,undefined);assert.equal(v,null)}
  rows.push(row);return after;
}
let s=woodCase();
for(let n=2;n<=5;n++)s=testRow('wood-55-star-'+n,s,wood,'star',n,55,'opening-echo','wood');
s=woodCase();testRow('unaffordable-stones',{...s,spiritStones:0},wood,'star',2,55,'opening-echo','unfunded',s);
testRow('one-shot',s,wood,'star',2,1,'opening-echo','saturated');
const mask=E.RELICS.find(r=>r.slot==='armor'&&r.legendaryEffect==='sword_echo');
const [masked]=add(s,mask.id,'armor');testRow('echo-masked-by-other-gear',masked,wood,'star',2,55,'opening-echo','masked');
let [spare,spareId]=add(s,'relic_wooden_sword');spare=training(spare,spareId,'enhance',5);
testRow('same-species-unworn',spare,spareId,'star',2,55,'opening-echo','unworn');
let shield=E.RELICS.find(r=>r.slot==='armor'&&!r.legendaryEffect);
let [a,aid]=add(fresh(),shield.id,'armor');a={...a,towerInk:{...a.towerInk,auto:false}};a=training(a,aid,'enhance',2);
testRow('armor-55-return',a,aid,'enhance',3,55,'on-hit-answer','armor');
const check=value('--check')??(argv.includes('--negative')?new URL(base?'./bridge-base.jsonl':'./bridge-fix.jsonl',import.meta.url):null);
if(check){
  const input=fs.readFileSync(check,'utf8').trim().split('\n').map(line=>JSON.parse(line));
  if(argv.includes('--negative'))input[0].observedAfter+=1;
  assert.equal(input.length,rows.length,'bridge.length');
  rows.forEach((r,i)=>{assert.deepEqual(Object.keys(input[i]).sort(),Object.keys(r).sort(),'bridge.keys');for(const [k,v] of Object.entries(r))assert.deepEqual(input[i][k],v,'bridge.'+r.caseId+'.'+k)});
}
for(const row of rows)console.log(JSON.stringify(row));
