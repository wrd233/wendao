// Exact common-baseline V21 reader/writer, including a real old-client transaction on each marked original.
import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';import {resolve,join,relative} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {gzipSync,gunzipSync} from 'node:zlib'
import {engine} from '../../V8-22B/combat/api.mjs'
const [mode,dir0,atlas0,base0]=process.argv.slice(2),dir=resolve(dir0??'.'),base=resolve(base0??'.')
assert(['--full','--check'].includes(mode)&&dir0?.startsWith('/')&&atlas0?.startsWith('/')&&base0?.startsWith('/')&&relative(process.cwd(),dir).startsWith('..'))
const rev='4bf127b3cf09f86664a554ac1fdfc987b624c88b',git=(...a)=>execFileSync('git',['-C',base,...a],{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),rev);assert.equal(git('diff',rev,'--name-only','--','src'),'','baseline production modified')
const {engine:oldEngine}=await import(pathToFileURL(join(base,'docs/development/V8-22B/combat/api.mjs')))
const out=()=>new Date().toISOString(),module="export {applyGrowth} from './src/engine/natalCraft/growth';export {forgeRoll,currentSmith} from './src/engine/natalCraft/growth/smith';export {readLifetime} from './src/engine/natalCraft/lifetime/core';export {stocks} from './src/data/natalCraft/lifetimeGrowth/templates'"
const [B,N]=await Promise.all([oldEngine(module),engine(module)]),when=1798471800000,stock=Object.keys(B.stocks);assert.equal(stock.length,6)
const sum=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
const names=['wooden_sword','silk_sword','iron_cleaver','venom_gourd','earth_seal','jiuxiao_armor','water_mirror'],specimens=[]
for(const family of names)for(const facet of [1,2]){
 const cfg=JSON.parse(readFileSync(join(atlas0,'stock-'+family+'-'+facet+'.json'))),n=N.parseSave(cfg.save,when),key=n.relicLifetime.worldSeed27
 let bytes=cfg.save;for(let k=0;k<2;k++){const s=B.parseSave(bytes,when+k);assert(s,'older V21 reader rejects '+family);bytes=B.serializeSave(s,when+k)}
 const before=B.parseSave(bytes,when),original=before.relicLifetime.items.find(o=>o.id===cfg.uid);assert.equal(original.aspect27,facet)
 const v=B.applyGrowth(before,{kind:'enhance',objectId:cfg.uid});assert(v.ok,v.reason)
 const written=B.serializeSave({...before,...v.patch},when),after=N.parseSave(written,when);assert(after,'returning marked save refused')
 const o=after.relicLifetime.items.find(o=>o.id===cfg.uid);assert.equal(o.aspect27,facet);assert.equal(o.source,original.source);assert.equal(o.enhance,(original.enhance??0)+1);assert.equal(after.relicLifetime.worldSeed27,key)
 specimens.push({family,facet,id:o.id,origin:o.source,seed:key,charge:before.spiritStones-after.spiritStones,oldEnhance:original.enhance??0,nowEnhance:o.enhance,writtenSha:sum(written)})
}
const cases=12000,proof=[],methods=['plain','field','directed','directed','field','directed','directed','field','plain','field'];let compares=0
for(let i=0;i<cases;i++){
 const seed=(Math.imul(i,2654435761)+1)>>>0,s=N.createInitialState(when,N.seededRandom(seed)),f=N.currentSmith(s,N.readLifetime(s)),old=B.currentSmith(s,B.readLifetime(s))
 assert.deepEqual(old,f);const rows=[]
 for(const k of stock){
  let a=old,b=f;const c=[]
  for(const [j,m] of methods.entries()){
   const goal=m==='directed'?B.stocks[k][j<5?0:1]:undefined;const p=B.forgeRoll(a,k,m,goal),q=N.forgeRoll(b,k,m,goal)
   assert.deepEqual(p,q,'legacy-six-stock-sequence-drift '+[i,k,m,goal]);a=p.state;b=q.state;c.push([p.trait,p.state.target??null,p.state.misses??0]);compares++
  }rows.push(c)
 }proof.push([seed,f.seed,sum(rows)])
}
const all=Buffer.from(proof.map(x=>JSON.stringify(x)).join('\n')+'\n'),summary={base:rev,cases,stock:stock.length,perSpecies:methods.length,comparing:compares,sha:sum(all.toString()),keptPhysical:specimens}
if(mode==='--full'){assert(!existsSync(join(dir,'summary.json')));mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'per-world.jsonl.gz'),gzipSync(all));writeFileSync(join(dir,'summary.json'),JSON.stringify(summary)+'\n')}
else {assert.deepEqual(all,gunzipSync(readFileSync(join(dir,'per-world.jsonl.gz'))));assert.deepEqual(summary,JSON.parse(readFileSync(join(dir,'summary.json'))))}
console.log(JSON.stringify({legacy:compares,worlds:cases,specimens:specimens.length,sha:summary.sha}))
