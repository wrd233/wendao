// Takes one or more unmodified browser-run directories per power mode. Exits nonzero on drift.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
const dirs=process.argv.slice(2);assert(dirs.length>=3,'requires rich/eco/still browser runs');
const rows=[];const results=new Map();
for(const dir of dirs){const report=JSON.parse(await readFile(resolve(dir,'run.json'),'utf8'));assert.equal(report.complete,true);assert.equal(report.errors.length,0);
  for(const p of report.profiles){assert.equal(p.pass,true);const mode=p.power;assert(['rich','eco','still'].includes(mode));
    for(const e of p.steps.filter(s=>['real-defeat','real-frontier','same-loot-same-foe'].includes(s.id))){
      assert(Number.isSafeInteger(Number(e.battle?.ticks))&&Number(e.battle.ticks)>=1);const key=p.label+':'+e.id;
      const map=results.get(key)||new Map();assert(!map.has(mode),'duplicate '+mode+' '+key);map.set(mode,e);results.set(key,map);
    }
  }
}
for(const device of ['phone','desktop'])for(const step of [['tower-45','real-defeat'],['tower-five','real-frontier'],['tower-five','same-loot-same-foe']]){
 const key=device+'-'+step[0]+':'+step[1],m=results.get(key);assert(m,key);assert.equal(m.size,3,key);
 const d=m.get('rich');assert.deepEqual(m.get('eco'),d,key+' eco');assert.deepEqual(m.get('still'),d,key+' still');
 rows.push({key,profiles:['rich','eco','still'],battle:d.battle,sha256:createHash('sha256').update(JSON.stringify(d)).digest('hex')});
}
console.log(JSON.stringify({pass:true,rows},null,2));
