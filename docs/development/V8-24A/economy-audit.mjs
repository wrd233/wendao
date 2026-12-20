// Node 24; default never rewrites repository expectations. The --base-checkout override must match the pinned commit.
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,symlinkSync,existsSync} from 'node:fs';
import {join,resolve,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {sourceMap} from './economy-map.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url)),base='4ca73f8ef74a70dbdc642601342ebc9c16c48a4a';
const value=(key)=>{const i=process.argv.indexOf(key);return i<0?null:process.argv[i+1]};
const baseOut=value('--out-parent')?resolve(value('--out-parent')):tmpdir();
const rel=relative(root,baseOut);if(rel!== '..'&&!rel.startsWith('..'+'/')&&!isAbsolute(rel))throw Error('outside checkout required');
mkdirSync(baseOut,{recursive:true});const out=mkdtempSync(join(baseOut,'V8-24A-economy-'));console.log('Evidence: '+out);
function cmd(file,args,options={}){const res=spawnSync(file,args,{cwd:root,encoding:'utf8',maxBuffer:12*1024*1024,...options});if(res.status!==0){
 console.error(String(res.stderr??'').split('\n').map(s=>s.slice(0,300)).slice(0,12).join('\n'));throw Error('failed:'+file+' '+(args[0]??''));}return res.stdout}
let baseline=value('--base-checkout')??process.env.V824_BASE_CHECKOUT;
if(baseline){baseline=resolve(baseline);assert.equal(cmd('git',['-C',baseline,'rev-parse','HEAD']).trim(),base);assert.equal(cmd('git',['-C',baseline,'status','--porcelain','--untracked-files=no']).trim(),'');}
else{baseline=join(out,'frozen-base');mkdirSync(baseline);const bundle=join(out,'base-src.tar');cmd('git',['archive','-o',bundle,base,'src']);cmd('tar',['-xf',bundle,'-C',baseline]);symlinkSync(join(root,'node_modules'),join(baseline,'node_modules'));}
const fixtures=join(out,'checkpoint-source');mkdirSync(fixtures);
cmd(process.execPath,['docs/development/V8-23A/life/runner.mjs','active'],{env:{...process.env,JOURNEY_SOURCE:baseline,JOURNEY_OUTPUT:fixtures,JOURNEY_SEED:'17',JOURNEY_POLICY:'recommended',JOURNEY_RETURN_HOURS:'2'}});
const run=(path,mode)=>cmd(process.execPath,['docs/development/V8-24A/economy-probe.mjs',path,mode,out,fixtures]);
run(baseline,'base');run(root,'candidate');
const read=name=>JSON.parse(readFileSync(join(out,name),'utf8')),b=read('base-metrics.json'),c=read('candidate-metrics.json');
// Negative mutates the observed case, then goes through the same validator as every normal run.
if(process.argv.includes('--negative'))c.memoirs.lotus=2;
assert.equal(b.locked.paid,18_000);assert.equal(c.locked.paid,0);assert.equal(c.locked.accepted,0);assert.equal(c.memoirs.grass,2);assert.equal(c.memoirs.lotus,0,'material.memoirs.double-award');
assert.equal(c.memoirs.paid,b.memoirs.paid);assert.equal(b.memoirs.ready,false);assert.equal(c.memoirs.ready,true);
assert.deepEqual(c.samples.map(x=>x.waitingSec),[0,0,0]);assert.equal(c.natural['wait-only'].readyAtVisitSec,null);
assert(c.natural['target-field'].readyAtVisitSec!==null);assert(c.natural['target-field'].readyAtVisitSec<=4*3600);
assert.equal(b.natural['target-field'].readyAtVisitSec,c.natural['target-field'].readyAtVisitSec);
const catalog=read('candidate-catalog.json'),map=sourceMap(root,catalog);writeFileSync(join(out,'resource-sources-and-uses.json'),JSON.stringify(map)+'\n',{flag:'wx'});
function snapshot(met){return {locked:met.locked,memoirs:met.memoirs,firstUse:met.samples,natural:Object.fromEntries(Object.entries(met.natural).map(([k,p])=>[k,{seed:p.seed,fork:p.checkpoint,spentPrior:p.priorPaidCrafts,firstAffordableSec:p.readyAtVisitSec,cutoffSec:p.cutoffSec,herb:p.totals?.find(x=>x.key==='herb:crimson_ginseng')??null}]))};}
const result={base,format:1,baseObserved:snapshot(b),observed:snapshot(c),families:map.materialFamilies,ownedBalanceFamilies:map.fields.length,
 transactions:read('material-transactions.json').reduce((n,x)=>n+x.steps.length,0),preExistingSalesAreNotFarmProduction:true};
writeFileSync(join(out,'SUMMARY.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
for(const f of ['SUMMARY.json','material-transactions.json','resource-sources-and-uses.json','candidate-metrics.json','base-metrics.json','candidate-two-earned-irons.json']){
 assert(existsSync(join(out,f)));console.log(createHash('sha256').update(readFileSync(join(out,f))).digest('hex'),f);
}
console.log(JSON.stringify({ok:true,families:map.fields.length,transactions:result.transactions,firstAffordableSec:c.natural['target-field'].readyAtVisitSec,paidForUnchangedShelf:c.locked.paid}));
