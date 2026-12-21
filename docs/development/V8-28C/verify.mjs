import fs from 'node:fs';
import assert from 'node:assert/strict';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {evidence} from './audit.mjs';
import {check,negative,verifyFinal,verifySuites,extras} from './checks.mjs';
import {regress,run} from './runs.mjs';

const [mode='quick',dist='dist',base]=process.argv.slice(2);
assert(['quick','--full','--check','--negative','--combined'].includes(mode));
const folder=()=>fs.mkdtempSync(join(tmpdir(),'wendao-28c-'));
if(mode==='--check')check(evidence);
else if(mode==='--negative')negative(evidence);
else{
 const out=folder();console.log('Output',out);
 run('contract.mjs',mode==='--combined'?['--combined']:[]);
 assert(fs.existsSync(dist+'/index.html'),'npm run build first');
 if(mode==='--combined'){
  run('cases.mjs',[out]);
  run('combined.mjs',[resolve(dist),out]);
 }else if(mode==='quick'){
  run('cases.mjs',[out]);
  run('explore.mjs',[resolve(dist),out+'/quick','breath','contract','keyboard']);
  run('special.mjs',[resolve(dist),out+'/originals',out,'arms']);
 }else{
  assert(base||process.env.BASE_DIST,'--full dist BASE_DIST');
  run('cold.mjs',[resolve(base||process.env.BASE_DIST),resolve(dist),out+'/cold.json']);
  run('art.mjs',[out]);
  regress(resolve(dist),out,['play','extra','tour','lesson','forge','background','power']);
  verifyFinal(out+'/round2');
  extras(out,true);verifySuites(out,true);
  check(evidence);
 }
}
console.log('PASS',mode);
