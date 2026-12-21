import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {BASE} from './design.mjs';
import {code} from '../../V8-25A/lives/native-entry.mjs';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const bridge=[
 ["SAVE_KEY","engine/saveEngine"],["readLifetime","engine/natalCraft/lifetime/core"],
 ["makeHordeSetup","engine/towerFusion"],["readTraditionalProgress25","engine/natalCraft/growth/milestone"],
 ["deriveGrowthGoal25","engine/journeyGuidance/growthGoals25"],["readRealmChoice26","engine/journey26/guidance"],
 ["readMaterialRoutes25","engine/battleRewards/sources25"],["readStudy26","engine/natalCraft/research/study26"],
 ["readOriginalProtection27,readTreasureChoices27,tryTreasureChoice27","engine/treasures27/choice"],
 ["stocks,ore","data/natalCraft/lifetimeGrowth/templates"],["worldSeed27","engine/treasures27/aspect"]
];
export function targetMatches(bin,version){
 const d=JSON.parse(readFileSync(bin+'.json'));
 assert.equal(d.version,version);assert.equal(d.binary,hash(readFileSync(bin)));assert.equal(d.closure,hash(JSON.stringify(d.inputs)));assert.equal(d.worldHost,hash(readFileSync(bin+'.world.mjs')));
 const sourcePaths=[...new Set(d.inputs.map(([k])=>k.split('?')[0]))];
 const digests=new Map();for(const p of sourcePaths){
   assert(!p.startsWith('/')&&!p.includes('..')&&!p.includes('\n'),'invalid input path');
   if(version==='candidate'||!p.startsWith('src/'))digests.set(p,hash(readFileSync(join(root,p))));
 }
 if(version==='base'){
   const expected=sourcePaths.filter(p=>p.startsWith('src/'));
   const pack=execFileSync('git',['-C',root,'cat-file','--batch'],{input:expected.map(p=>BASE+':'+p+'\n').join(''),maxBuffer:80e6});let at=0;
   for(const p of expected){const line=pack.indexOf(10,at),head=pack.subarray(at,line).toString().split(' ');assert(line>=at&&head.length===3&&head[1]==='blob','missing frozen path '+p);const n=Number(head[2]);assert(Number.isSafeInteger(n)&&n>=0&&pack[line+1+n]===10,'invalid frozen blob '+p);digests.set(p,hash(pack.subarray(line+1,line+1+n)));at=line+n+2;}assert.equal(at,pack.length);}
 for(const [key,h] of d.inputs)assert.equal(digests.get(key.split('?')[0]),h,'target drift: '+key);
 return d
}
export async function prepare(version,out){
 assert(['base','candidate'].includes(version));out=resolve(out);mkdirSync(dirname(out),{recursive:true});
 if(existsSync(out+'.json')){
  if(!existsSync(out)||!existsSync(out+'.world.mjs')){
   // Recovery ZIPs may carry the small source manifest but omit the executable. Recompile without
   // trusting a renamed/historic binary; never overwrite a disagreeing surviving artifact.
   const archived=JSON.parse(readFileSync(out+'.json')),restore=mkdtempSync(join(dirname(out),'recover-'));
   const fresh=join(restore,version+'.mjs');await prepare(version,fresh);const regenerated=targetMatches(fresh,version);
   for(const key of ['version','closure','binary','worldHost'])assert.equal(archived[key],regenerated[key],'checkpoint differs from current '+key);
   assert.deepEqual(archived.inputs,regenerated.inputs);
   for(const suffix of ['','.world.mjs'])if(!existsSync(out+suffix))writeFileSync(out+suffix,readFileSync(fresh+suffix),{flag:'wx'});
  }targetMatches(out,version);return;
 }
 let src=root;
 if(version==='base'){
  // No checkout, branch change, symlink, or writes to either tree. Extract just the immutable build inputs.
  src=mkdtempSync(join(dirname(out),'base-source-'));
  const arc=execFileSync('git',['-C',root,'archive',BASE,'src','package.json','package-lock.json'],{maxBuffer:80*1024*1024});
  execFileSync('tar',['-x','-C',src],{input:arc});
  assert.equal(hash(readFileSync(join(src,'package-lock.json'))),hash(readFileSync(join(root,'package-lock.json'))),'different frozen dependencies');
  for(const dep of ['react','zustand'])cpSync(join(root,'node_modules',dep),join(src,'node_modules',dep),{recursive:true,dereference:true});
 }
 const exports=code+bridge.map(([keys,mod])=>"export {"+keys+"} from './src/"+mod+"'\n").join('')+(version==='candidate'?"export {create28 as forge28} from './src/store/natalCraft/forge28'\n":'');
 const {build}=createRequire(join(root,'package.json'))('esbuild');const result=await build({absWorkingDir:src,metafile:true,stdin:{resolveDir:src,contents:exports},outfile:out,bundle:true,format:'esm',platform:'node',target:'node24',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}});
 const inputs=Object.keys(result.metafile.inputs).filter(p=>p!=='<stdin>').sort().map(p=>[p,hash(readFileSync(join(src,p.split('?')[0])))]);
 // The historical host fixed birth time for every RNG seed. Independently vary the actual birth milliseconds
 // as preregistered in design.mjs; this changes real generated cave leylines and native world keys.
 const world=readFileSync(join(root,'docs/development/V8-26A/lives/world.mjs'),'utf8'),line='let t=1790000000000,stream=seed';
 assert.equal(world.split(line).length,2);const body=world.replace(line,'let t=1790000000000+seed*53000,stream=seed');
 writeFileSync(out+'.world.mjs',body);const meta={version,base:BASE,closure:hash(JSON.stringify(inputs)),binary:hash(readFileSync(out)),worldHost:hash(body),inputs};
 writeFileSync(out+'.json',JSON.stringify(meta)+'\n');return meta;
}
export async function verifyRebuild(recorded,version){
 const scratch=mkdtempSync(join(dirname(recorded),'independent-rebuild-'));
 const fresh=join(scratch,version+'.mjs');await prepare(version,fresh);
 const expected=targetMatches(fresh,version),actual=targetMatches(recorded,version);
 assert.deepEqual(actual.inputs,expected.inputs,'audited source graph must match fresh producer');
 assert.equal(actual.closure,expected.closure,'stale source graph');assert.equal(actual.binary,expected.binary,'recompiled-archive-mismatch');
 assert.equal(actual.worldHost,expected.worldHost,'different clock or host');
 return {productionInputs:actual.inputs.length,binary:actual.binary,closure:actual.closure};
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1]??'.')).href){
 const [v,out]=process.argv.slice(2);assert(v&&out,'node engine.mjs base|candidate /absolute/output.mjs');
 await prepare(v,out);const meta=targetMatches(resolve(out),v);
 console.log(JSON.stringify({v,inputs:meta.inputs.length,closure:meta.closure,binary:meta.binary}));
}
