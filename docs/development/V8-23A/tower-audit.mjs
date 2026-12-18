// Native store and combat traces; no fabricated threshold replay. Optionally run the exact
// same frozen driver against the specified, independently installed baseline checkout.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readFileSync,writeFileSync,mkdirSync,mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
const args=process.argv.slice(2),other=args.find(a=>!a.startsWith('--')),base='ba7ad3c705db2a4af04114c78490096149667cf3', src=resolve('.');
const out=mkdtempSync(join(tmpdir(),'wendao-v823-tower-'));
console.log('Evidence:',out);
const imports={'src/engine/battleRewards/towerSources':'readTowerSourceIndex','src/engine/battleRewards/tower':'towerHallTarget,towerFrontierLoot,excludedTowerRelics',
 'src/engine/saveEngine':'createInitialState','src/utils/random':'seededRandom','src/data/relicsAndTechniques':'RELIC_MAP'};
const outfile=join(out,'source-reader.cjs');
await build({stdin:{contents:Object.entries(imports).map(([p,n])=>'export {'+n+'} from "./'+p+'";').join('\n'),resolveDir:src},
 bundle:true,platform:'node',format:'cjs',outfile,target:'node24',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
const e=(await import(outfile)).default;const index=e.readTowerSourceIndex();const relic=index.filter(x=>x.kind==='relic');
assert.equal(index.length,569,'identity.total');assert.equal(relic.length,49,'identity.relics');assert(relic.every(x=>x.sources.length>0));
const rows=(name,obj)=>writeFileSync(join(out,name),JSON.stringify(obj)+'\n',{flag:'wx'});rows('source-569.json',index);rows('tower-49.json',relic);
const initial=e.createInitialState(1790000000000,e.seededRandom(17)),early=[],payout=[],lotSamples=[];
for(let floor=1;floor<=150;floor++){
 const state={...initial,ascensionCount:floor>100?1:0,bestTowerWave:floor-1};
 const r=e.towerFrontierLoot(state,floor,e.excludedTowerRelics(state));payout.push({floor,...r,upper:floor>100});
 if(floor<=19)early.push(...r.items);
}
for(let life=0;life<100;life++)lotSamples.push({life,index:e.towerHallTarget({...initial,reincarnationCount:life},23)??null});
rows('qualified-frontiers.json',payout);rows('hall-lots.json',lotSamples);
assert.equal(early.length,args.includes('--negative')?17:5,'tower.first19.total');
assert(lotSamples.some(x=>x.index)&&lotSamples.some(x=>!x.index),'both rare and empty');
const summary=[];
const packs=[{label:'candidate',path:src}];
if(other){
 const baseDir=resolve(other);const rev=spawnSync('git',['-C',baseDir,'rev-parse','HEAD'],{encoding:'utf8'});
 assert.equal(rev.stdout.trim(),base,'baseline must be the pinned checkout');packs.unshift({label:'baseline',path:baseDir});
}
for(const {label,path} of packs){
 for(const role of ['active','tower']){
  const dir=join(out,label,role);mkdirSync(dir,{recursive:true});
  const script='docs/development/V8-22A/journey-audit.mjs';
  const r=spawnSync(process.execPath,[script,role],{cwd:path,env:{...process.env,JOURNEY_SEED:'17',JOURNEY_OUTPUT:dir},encoding:'utf8',maxBuffer:24*1024*1024});
  if(r.status!==0)throw Error(r.stderr+' '+r.status);
  const trace=JSON.parse(readFileSync(join(dir,'journey-'+role+'-trace.json'),'utf8')), life=JSON.parse(readFileSync(join(dir,'journey-'+role+'.json'),'utf8'));
  const bouts=trace.filter(x=>x.action==='bout'), comp=trace.find(x=>x.action==='compare');assert(comp,'real inspection');
  const paid=xx=>[...new Set(xx.flatMap(x=>x.newIds??[]))];const through19=paid(bouts.filter(x=>x.floor<=19)),toCompare=paid(bouts.filter(x=>x.atMs<=comp.atMs));
  const weapons=x=>x.filter(id=>e.RELIC_MAP[id].slot==='weapon');
  const loss=bouts.find(x=>!x.win),retry=loss?bouts.find(x=>x.win&&x.floor===loss.floor&&x.atMs>loss.atMs):null;
  const frames=life.frames.filter(x=>/^[0-9]+min$/.test(x.label)).map(f=>({sec:f.t,floor:f.floor,new:paid(bouts.filter(x=>x.t<=f.t)).length,equipped:f.gear}));
  if(label==='candidate'){assert.equal(through19.length,5);assert(weapons(toCompare).length>0&&weapons(toCompare).length<=2);if(role==='tower')assert(retry&&loss.newIds.length===0);}
  summary.push({label,role,seed:17,toCompare,comparisonMs:comp.atMs,first19:through19,newWeapons19:weapons(through19),frames,
   loss:loss??null,retry:retry??null,firstMajor:life.frames.find(x=>x.label==='first-major')?.t??null});
 }
}
rows('summary.json',{base,summary});console.log(JSON.stringify({out,size:index.length,relics:relic.length,changes:relic.filter(x=>x.sourceGate.towerWave!==x.oldSourceGate.towerWave).length,
 hallLots:lotSamples.filter(x=>x.index).length,summary}));
