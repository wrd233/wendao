// Default is entirely read-only. --raw OUT --edges EDGES compares a fresh real replay to the
// pinned, compact observations. --negative intentionally fails on the EARLY timing, not the centre.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=fileURLToPath(new URL('.',import.meta.url)),args=process.argv.slice(2);
const arg=k=>args.includes(k)?args[args.indexOf(k)+1]:null;
const json=async p=>JSON.parse(await readFile(p));
const bits=f=>[f.status,f.tick,f.hp,f.enemyHp,f.hits,f.taken];
const totals=(xs,fn)=>xs.reduce((n,x)=>(n[fn(x)]=(n[fn(x)]??0)+1,n),{});
const ident=x=>JSON.stringify(x);
function pack(cases,edge){
 const rows=cases.map(c=>{
   const r=c.rows.find(x=>ident(c.primary)===ident(x.change)),m=r?.change;
   const cue=m&&m.cue?[m.cue.start,m.cue.end,m.tick]:null;
   return {id:[c.floor,c.seed],phase:c.phase,pref:c.requestedPreference,old:c.old?.kind??null,
     trained:m?.kind??null,kind:c.claim,maxHp:c.enemy.hp,damageBefore:bits(c.control),
     window:cue,cueInput:cue?m.input:null,mark:r?bits(r.segmentReference):null,
     trials:(r?.samples??[]).map(t=>[t.shift,t.verified,bits(t.terminal),bits(t.segment)]),
     live:c.live?bits(c.live):null,
     practice:c.practice?{start:c.practice.start,end:c.practice.end??null,old:bits(c.practice.unchanged),
       new:c.practice.tapped?bits(c.practice.tapped):null,lateImpact:c.practice.late?bits(c.practice.late.atImpact):null,
       lateInput:c.practice.late?.inputs.map(x=>[x.tick,x.input.type])??[]}:null,
     unsupported:!r?c.rows.length:null,assist:c.explicitAssist?bits(c.explicitAssist):null};
 });
 const f=edge.funded,h=edge.fullLimit;
 return {schema:1,base:'2aa5b7a2642f356beebad39e4a5ac1768a948130',units:['status','120Hz ticks','player HP','surviving enemy HP','actual contacts','HP damage after shielding'],
   cases:rows,edges:{paid:{before:bits(f.loss),after:bits(f.actual),price:f.paid,kind:f.quote.kind,original:f.quote.id},
   timeout:{original:bits(h.loss),claim:h.inspection.claim,action:h.inspection.primary?.kind??null,ticks:h.inspection.work.ticks,
     budget:h.budget,cancel:h.cancelled}}};
}
function improved(a,b,foe,local){
 if(b[0]==='win'&&a[0]!=='win')return true;
 const dt=b[1]-a[1],h=a[4]-b[4],hp=b[2]-a[2],removed=a[3]-b[3];
 return dt>=0 && removed>=-.001 && (h>0&&(!local||hp>=0)||removed>=Math.max(1,foe*.01)&&h>=0||dt>=60&&hp>=0);
}
function check(c){
 assert.equal(c.schema,1);assert.equal(c.base,'2aa5b7a2642f356beebad39e4a5ac1768a948130');
 assert.equal(c.cases.length,148,'battle25.cases');assert.equal(new Set(c.cases.map(x=>x.id.join('/'))).size,148,'battle25.identity');
 const old=c.cases.filter(r=>r.phase!=='new-holdout');assert.equal(old.length,130);assert.equal(old.filter(r=>r.phase==='old-holdout').length,28);
 assert.deepEqual(totals(old,r=>r.old??'none'),{assist:63,guard:2,none:62,wear:3},'battle25.original');
 assert.equal(c.cases.filter(r=>r.phase==='new-holdout').length,18);
 let clips=0,won=0,failedClips=0,native=0;
 for(const r of c.cases){
   assert(Number.isFinite(r.maxHp)&&r.maxHp>0);
   if(!r.trained){assert.equal(r.kind,null);assert(!r.live&&r.trials.length===0);continue;}
   const gestured=r.window!==null;
   assert.deepEqual(r.trials.map(t=>t[0]),gestured?[-9,0,9]:[0],'battle25.tolerance.samples');
   if(gestured){
     clips++;assert.equal(r.pref,'manual','battle25.no-hidden-assist');
     assert(r.window[2]-9-r.window[0]>=18,'battle25.visible-cue');assert(r.window[2]+9<r.window[1]);
     assert(r.practice?.start>=0);assert(r.practice?.end-r.practice?.start<=720,'battle25.short-clip');
     if(r.practice.lateInput.length){
       assert(r.practice.lateInput[0][0]>r.window[1],'battle25.late');
       if(r.practice.old[4]>r.practice.new[4]&&r.practice.lateImpact[4]>r.practice.new[4])failedClips++;
     }
   }
   for(const [shift,performed,terminal,segment] of r.trials){
     assert(performed,'battle25.observed-input');
     if(r.kind==='win')assert.equal(terminal[0],'win','battle25.tolerance.'+(shift<0?'early':shift?'late':'centre')+'.won');
     else if(r.kind==='terminal-improvement')assert(improved(r.damageBefore,terminal,r.maxHp,false),'battle25.terminal-improvement');
     else if(r.kind==='segment-improvement')assert(improved(r.mark,segment,r.maxHp,true),'battle25.segment-improvement');
     else assert.fail('battle25.claim');
   }
   const centre=r.trials.find(t=>t[0]===0);
   assert.deepEqual(r.live,centre[2],'battle25.actual-store-retry');native++;
   if(r.kind==='win')won++;
 }
 assert(failedClips>0,'battle25.at-least-one-too-late');assert(won>0&&native>won&&native<148&&clips>0);
 assert.deepEqual(c.edges.paid.price,12);assert.equal(c.edges.paid.after[0],'win');assert.equal(c.edges.paid.before[0],'lose');
 assert.equal(c.edges.timeout.original[0],'timeout');assert.equal(c.edges.timeout.original[1],14400);
 assert.equal(c.edges.timeout.claim,'segment-improvement');assert.equal(c.edges.timeout.budget.reason,'budget');assert.equal(c.edges.timeout.cancel.reason,'cancelled');
 return {accepted:c.cases.length,positive:native,manualWindows:clips,wins:won,tooLate:failedClips};
}
let data;
if(arg('--raw')){
 const cases=await json(join(arg('--raw'),'cases.json')),edge=await json(join(arg('--edges'),'edges.json'));
 data=pack(cases,edge);
 if(arg('--emit-outside')){
   const file=resolve(arg('--emit-outside'));assert(relative(process.cwd(),file).startsWith('..'),'no automatic in-tree expected updates');
   await writeFile(file,JSON.stringify(data)+'\n',{flag:'wx'});
 }else assert.deepEqual(data,await json(join(here,'battle-observations.json')),'battle25.fresh-raw-against-pin');
}else data=await json(join(here,'battle-observations.json'));
if(args.includes('--negative')){
 const row=data.cases.find(x=>x.kind==='win'&&x.window);assert(row);row.trials[0][2][0]='lose';
}
console.log(JSON.stringify(check(data)));


console.log(JSON.stringify(await (await import('./battle-controls.mjs')).checkBattleControls25()));
