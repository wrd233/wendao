import assert from 'node:assert/strict';import {copyFileSync,cpSync,readFileSync,existsSync,mkdirSync,mkdtempSync,renameSync,readdirSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve,isAbsolute,relative,sep} from 'node:path';import {spawnSync} from 'node:child_process';
import {E,root,read,put,hash,wood,item,held,plan,play,roster,mount,get,engineHash,families} from './engine.mjs';
import {stock,arms} from './stock.mjs';import {harvest,historical} from './archive.mjs';import {grid} from './grid.mjs';import {occupied} from './occupied.mjs';import {cause} from './cause.mjs';import {intercepts} from './intercepts.mjs';import {pick,live} from './natural.mjs';import {frontier} from './frontier.mjs';import {strictPick,strictLive} from './strict.mjs';import {late} from './late.mjs';import {audit,here,seal,negative} from './audit.mjs';
const [mode='--quick',given]=process.argv.slice(2);assert(['--quick','--check','--full','--negative'].includes(mode));const out=given?resolve(given):null;
function command(args){const p=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8',maxBuffer:20e6});if(p.status!==0)throw Error((p.stderr??'').replace(/data:text\/javascript;base64,[\w+/=]+/g,'<compiled>').slice(-2200));}
if(mode==='--quick'){
 const raw=JSON.stringify(read(join(here,'quick.v21.json.gz'))),at=E.parseSave(raw,JSON.parse(raw).lastSavedAt),target=E.readLifetime(at).items.find(o=>o.species==='relic_venom_gourd'&&held(o));assert(target&&target.aspect27===2&&at.bestTowerWave===39);
 const q=arms(raw,target.id,373);const rows=[];for(const [i,a] of q.raw.entries()){
 const disk=mount(a,373),s=get().beginInk(plan(4),40,'chosen');assert(s&&get().launchInk(s));const {sample,final}=play(s,[],i===1?target.id:wood);assert(get().settleInk(s,final));assert(!get().settleInk(s,final));rows.push({roster:roster(s),status:sample.reason,ticks:sample.ticks,after:hash(disk())});}
 assert.equal(new Set(rows.map(r=>r.roster)).size,1);console.log(JSON.stringify({engine:engineHash,target:[target.id,target.source],shape:q.forge.debit?.changes,official:rows}));
}else if(mode==='--full'){
 assert(out&&isAbsolute(given)&&relative(root,out).startsWith('..'+sep),'use empty absolute external output');mkdirSync(out,{recursive:true});assert.equal(readdirSync(out).length,0,'do not overwrite or mix old experiments');
 const sources=process.env.V828B_COMBAT_INPUT;let old=process.env.V828B_27_ROUTES,econ=process.env.V828B_DAY7;const work=mkdtempSync(join(tmpdir(),'wendao-combat28-'));
 if(sources){for(const leaf of ['input','history.json.gz','cohort.json','late-input'])cpSync(join(resolve(sources),leaf),join(out,leaf),{recursive:true});}
 else{
  if(!old){old=join(work,'27-natural');command([join(root,'docs/development/V8-27B/life/batch.mjs'),'--full',old,'--jobs','2']);}
  harvest(old,out);
  if(!econ){econ=join(work,'28-natural');const bin=join(work,'28-candidate.mjs');command([join(here,'../life/engine.mjs'),'candidate',bin]);for(const seed of [17,42,73])command([join(here,'../life/route.mjs'),bin,join(econ,seed+'-old'),String(seed),'old','candidate']);}
 }
 stock(out);historical(out);
 for(const f of families)grid(out,f);occupied(out);intercepts(out);
 pick(out,320,'cohort');mkdirSync(join(out,'r1-easy'));for(const f of ['near-lock.json.gz','near-protocol.json'])renameSync(join(out,f),join(out,'r1-easy',f));put(join(out,'r1-easy','empty-settlements.json.gz'),[]);
 frontier(out);pick(out,320,'upper');live(out);strictPick(out);strictLive(out);cause(out);late(out,econ);
 seal(out);const sum=audit(out);put(join(out,'summary.json'),sum);console.log(JSON.stringify(sum));
}else{assert(out,'external evidence directory required');if(mode==='--check')console.log(JSON.stringify(audit(out)));else console.log(JSON.stringify(negative(out)));}
