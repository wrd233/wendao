import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { arms, hash } from '../../V8-26B/matrix/cases.mjs';
import { stock, opening, get, E } from '../../V8-26B/matrix/stock.mjs';
import { runOpened } from '../../V8-26B/matrix/sim.mjs';

const args=process.argv.slice(2), where=resolve(args[0]??'');
assert(relative(process.cwd(),where).startsWith('..') && !existsSync(where),'supply a new outside output directory');
mkdirSync(where,{recursive:true});
const schedule=JSON.parse(readFileSync(new URL('../../V8-26B/matrix/schedule.json',import.meta.url),'utf8'));
assert.equal(hash(schedule.schedule),schedule.id);
const selected=arms.filter(b=>['studied','hybrid'].includes(b.tag)).sort((a,b)=>(a.key!=='iron-set')-(b.key!=='iron-set'));
const stocked=stock('final',selected); const sum={pairs:0,rescued:0,reversed:0,same:0,iron:{pairs:0,rescued:0,reversed:0},examples:{}};
const compact=r=>({outcome:r.z.reason,won:r.z.won,ticks:r.z.ticks,enemyHP:r.z.enemyHp,HP:r.z.hp,
  issued:r.row.play.used,extra:r.row.play.adapted,primaryTape:r.row.play.tape,usedTape:r.row.play.applied,
  hits:r.row.studied.hits,damage:r.row.studied.damage,pureTrace:r.row.physical,native:r.row.native});
for(const arm of selected){
 let local=0;
 for(const c of schedule.schedule)for(const split of ['validation','heldout']){
  const floor=c[split],from=stocked.get(arm.id),{setup,meta}=opening(from,floor,c.realm);
  for(let rep=0;rep<(args.includes('--smoke')?1:10);rep++){
    const a=runOpened(setup,meta,arm,split,rep,'fixed-adaptive'), b=runOpened(setup,meta,arm,split,rep,'adaptive');
    assert.equal(a.row.seed,b.row.seed);assert.equal(a.row.play.tape,b.row.play.tape);assert.equal(a.row.enemy,b.row.enemy);
    const change=a.z.won===b.z.won?'same':b.z.won?'rescued':'reversed';
    sum.pairs++;sum[change]++;if(arm.key==='iron-set'){sum.iron.pairs++;if(change!=='same')sum.iron[change]++}
    const row={id:arm.id,key:arm.key,context:c.context,realm:c.realm,floor,split,rep,seed:a.row.seed,enemy:meta.enemyDigest,change,fixed:compact(a),responsive:compact(b)};
    appendFileSync(join(where,'pairs.jsonl'),JSON.stringify(row)+'\n');
    const k=arm.key+'-'+change;
    if(change!=='same'&&!sum.examples[k]){
      const opened=opening(from,floor,c.realm), rerun=runOpened(opened.setup,opened.meta,arm,split,rep,'adaptive');
      assert.equal(rerun.row.native,b.row.native);
      assert(get().settleInk(opened.setup,rerun.z));assert.equal(get().settleInk(opened.setup,rerun.z),false);get().leaveInk(opened.setup);
      sum.examples[k]={id:row.id,rep,split,floor,realm:c.realm,seed:a.row.seed};
      writeFileSync(join(where,k+'.json'),JSON.stringify({row,fixedInputs:a.z.tape,extraPolicyInputs:b.z.tape,remaining:from.record.remaining,
        sourceBody:from.record.body,formalOutcome:rerun.z.won,replayRejected:true})+'\n');
    }
    local++;
  }
 }
 writeFileSync(join(where,'partial.json'),JSON.stringify(sum)+'\n'); console.log(arm.id,local,sum.pairs,sum.rescued,sum.reversed);
}
if(!args.includes('--smoke')){assert.equal(sum.pairs,1920,'paired worlds');assert.equal(sum.rescued,26,'fixed -> adaptive wins');assert.equal(sum.reversed,315,'fixed -> adaptive losses');assert.equal(sum.iron.rescued,0);assert.equal(sum.iron.reversed,182);}
writeFileSync(join(where,'summary.json'),JSON.stringify(sum,null,2)+'\n');
