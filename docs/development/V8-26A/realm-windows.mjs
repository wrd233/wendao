// Purely derived, not an alternate simulator: pair actual time-stamped Store/duel decisions.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url));
const [baseRoot,finalRoot]=process.argv.slice(2);
assert(baseRoot&&finalRoot,'usage: realm-windows.mjs <routes-base directory> <routes-adopt directory>');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
function arm(dir){
  const manifest=read(join(dir,'manifest.json')), sources=new Map(), byRealm=new Map();
  assert.equal(manifest.mode,'route');assert.equal(manifest.rows.length,18,'guidance.windows-route-count');
  for(const {route,seed} of manifest.rows){
    assert(['traditional','free','adaptive'].includes(route)&&Number.isSafeInteger(seed),'guidance.windows-route-input');
    const id=route+'-'+seed;assert(!sources.has(id),'guidance.windows-duplicate-route');
    const trace=resolve(dir,id,'route.jsonl');
    const data=JSON.parse(execFileSync(process.execPath,[join(here,'guidance-windows.mjs'),trace],{encoding:'utf8'}));
    assert.equal(data.seed,seed);assert.equal(data.route,route);sources.set(id,data);
    for(const fact of data.facts){
      assert(fact.maxClockGapMs>=0&&fact.maxActiveGapMs>=0&&fact.maxActiveGapMs<=fact.maxClockGapMs,'guidance.windows-units');
      let prev=byRealm.get(fact.lifeRealm);
      if(!prev){prev={visits:0,noLoggedDecision:0,maxWorldGap:null,maxActiveGap:null};byRealm.set(fact.lifeRealm,prev);}
      prev.visits++;if(fact.firstAction==null)prev.noLoggedDecision++;
      for(const [k,n] of [['maxWorldGap','maxClockGapMs'],['maxActiveGap','maxActiveGapMs']]){
        if(prev[k]==null||fact[n]>prev[k].ms)prev[k]={ms:fact[n],route,seed};
      }
    }
  }
  for(const choice of ['traditional','free','adaptive'])assert.equal([...sources.values()].filter(x=>x.route===choice).length,6);
  return {byRoute:Object.fromEntries(sources),byLifeRealm:Object.fromEntries(byRealm)};
}
const base=arm(baseRoot),adopt=arm(finalRoot);
assert.deepEqual(Object.keys(base.byRoute).sort(),Object.keys(adopt.byRoute).sort(),'guidance.windows-paired-input');
console.log(JSON.stringify({unit:'integer milliseconds; first decision and maximum gaps between observed native actions, not human attention or arbitrary waiting',paired:18,base,adopt}));
