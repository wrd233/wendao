import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,readdir,writeFile} from 'node:fs/promises';
import {join,resolve,isAbsolute,relative} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {evaluate,native26,fixture,planOf,hash,heldSeeds,brief,tick} from './battle-probe.mjs';
import {edges26,verifyEdges26} from './battle-edges.mjs';
const args=process.argv.slice(2),param=k=>args.includes(k)?args[args.indexOf(k)+1]:null;
const full=args.includes('--full'),negative=args.includes('--negative'),check=args.includes('--check'),base=param('--baseline')??process.cwd();
const data=async p=>JSON.parse(await readFile(p,'utf8')), write=(p,x)=>writeFile(p,JSON.stringify(x)+'\n',{flag:'wx'});
const n=await native26(),{e}=n;
// Match the published JSON contract: an optional property set to undefined is not stored.
const wire=x=>JSON.parse(JSON.stringify(x));
function validateOne(c){
 const duel=(role,v)=>{
   const actual=e.runInkDuel(v.setup,v.result.tape);
   assert.equal(v.result.enemyHp,actual.enemyHp,'battle26.'+role+'.enemyHp');
   assert.deepEqual(v.result,actual,'battle26.'+role+'.result');
   assert.equal(v.setup.floor,c.floor,'battle26.'+role+'.floor');
 };
 // Re-import the source save and play the opening through the actual Store. A consistent
 // tape for an invented setup is not a witness for this player, this frontier or this seed.
 n.install(c.input,c.seed);
 const before=n.play(c.floor,planOf(c.original.setup),c.original.result.tape??[]);
 assert.deepEqual(wire(before.setup),wire(c.original.setup),'battle26.source-setup');
 assert.deepEqual(before.result,c.original.result,'battle26.source-result');
 duel('loss',c.original);
 if(c.startingWin){assert(c.original.result.won);return;}
 assert.equal(hash(n.bytes()),c.postHash,'battle26.source-v21');
 assert.equal(c.original.result.won,false);
 assert.equal(hash(c.input),c.inputHash,'battle26.entry.v21');
 for(const role of ['adopt','ignore','random','prior']){
   const b=c.controls[role];duel(role,b);assert.deepEqual(b.setup.enemy,c.original.setup.enemy,'battle26.'+role+'.opponent');
   assert(b.settled.accepted,'battle26.'+role+'.native');
 }
 const a=c.controls.adopt, seal=a.settled;
 assert(seal.reviewed&&seal.receipt===seal.bout);
 assert.equal(seal.actual.enemyHp,a.result.enemyHp);assert.equal(seal.actual.won,a.result.won);
 if(c.primary?.claim==='win')assert(a.result.won,'battle26.all-timing-win');
 if(c.primary?.change.kind==='read-tell'){
   assert.equal(c.samples.length,3,'battle26.early-middle-late');assert.equal(seal.relation,'sample-reproduced');
   for(const row of c.samples){
     duel('rehearsal',{setup:a.setup,result:row.result});
     if(c.primary.claim==='win')assert(row.result.won,'battle26.all-timing-win');
     assert(row.responses.length>0&&row.responses.length<=8);
     assert(row.responses.every((r,i)=>r.visibleTicks>=18&&r.tick<=r.cue.end&&(!i||r.tick-row.responses[i-1].tick>=24)),'battle26.visible-no-future');
   }
 }
 if(c.rehearsal){
   assert(c.rehearsal.acted&&c.rehearsal.ignored,'battle26.real-short-interval');
   assert.equal(c.rehearsal.acceptedInputs.length,1);assert.equal(c.rehearsal.unassistedInputs.length,0);
 }
 assert(c.work.ticks<=c.work.cap,'battle26.work');
}
const tally=(rows,fn)=>rows.reduce((a,r)=>{const k=String(fn(r));a[k]=(a[k]??0)+1;return a},{});
function summarize(rows,transfer){
 const defeats=rows.filter(x=>!x.startingWin),previous=defeats.filter(r=>!r.phase.startsWith('fresh')),fresh=defeats.filter(r=>r.phase.startsWith('fresh'));
 const columns=xs=>({total:xs.length,old:tally(xs,r=>r.old?.claim??'silent'),candidate:tally(xs,r=>r.primary?.claim??'silent'),
  actions:tally(xs,r=>r.primary?.change.kind??'silent'),byPolicy:Object.fromEntries(['ignore','prior','random','adopt'].map(k=>[k,{
   actualWins:xs.filter(r=>r.controls[k].result.won).length,improvedEnemyHp:xs.filter(r=>r.controls[k].result.enemyHp<r.reference.enemyHp).length,
   earlierDeaths:xs.filter(r=>!r.controls[k].result.won&&r.controls[k].result.ticks<r.reference.tick).length
  }]))});
 return {recorded:rows.length,uniqueSeeds:new Set(rows.map(r=>r.seed)).size,distinctOpenings:new Set(rows.map(r=>hash([r.original.setup,r.original.result.tape]))).size,
  original:columns(previous),floor10:columns(previous.filter(r=>r.floor===10)),frozen:columns(fresh),startsWon:rows.filter(r=>r.startingWin).map(r=>r.id).sort(),
  near:columns(defeats.filter(r=>r.original.result.enemyHp/r.original.setup.enemy.hp<=.2)),
  crushed:columns(defeats.filter(r=>r.original.result.enemyHp/r.original.setup.enemy.hp>=.8)),
  proof:tally(defeats,r=>r.controls.adopt.settled.relation),practiced:defeats.filter(r=>r.rehearsal).length,
  transfer:Object.fromEntries([9,10,11,14,15,16].map(f=>{const cases=transfer.filter(x=>x.floor===f);return [f,{pairs:cases.length,
   controlWins:cases.filter(c=>c.control.result.won).length,sameRuleWins:cases.filter(c=>c.adopted.result.won).length,
   turns:cases.filter(c=>!c.control.result.won&&c.adopted.result.won).length,regressed:cases.filter(c=>c.control.result.won&&!c.adopted.result.won).length,
   moreEnemyHp:cases.filter(c=>c.adopted.result.enemyHp>c.control.result.enemyHp).length,
   moreSurvivingHp:cases.filter(c=>c.adopted.result.hp>c.control.result.hp).length,
   slowerWin:cases.filter(c=>c.control.result.won&&c.adopted.result.won&&c.adopted.result.ticks>c.control.result.ticks).length}]}))};
}
function validateAll(rows,transfer,summary,fullMode){
 if(negative){
   const victim=rows.find(r=>!r.startingWin);assert(victim);victim.controls.adopt.result.enemyHp+=1;
 }
 for(const c of rows)validateOne(c);
 for(const r of transfer){
   for(const b of [r.control,r.adopted]){
     assert(b.settled.accepted,'battle26.transfer.native');assert.deepEqual(b.result,e.runInkDuel(b.setup,b.result.tape),'battle26.transfer.replay');
   }
   assert.deepEqual(r.control.setup.enemy,r.adopted.setup.enemy);
 }
 const actual=summarize(rows,transfer);if(summary)assert.deepEqual(actual,summary,'battle26.counts');
 if(fullMode){
   assert.equal(actual.original.total,148);assert.deepEqual(actual.original.old,{win:11,'terminal-improvement':104,silent:33});
   assert.equal(actual.floor10.total,30);assert.equal(actual.floor10.old.win??0,0);
   assert(actual.floor10.byPolicy.adopt.actualWins>0);
   assert.deepEqual(transfer.map(r=>r.seed+':'+r.floor).sort(),
    heldSeeds.flatMap(s=>[9,10,11,14,15,16].map(f=>s+':'+f)).sort(),'battle26.adjacent-panel');
   assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
   assert.deepEqual(rows.filter(r=>r.phase.startsWith('fresh')).map(r=>r.seed+':'+r.floor).sort(),
    heldSeeds.flatMap(s=>[5,10,60].map(f=>s+':'+f)).sort(),'battle26.frozen-panel');
   assert.equal(actual.frozen.total+actual.startsWon.length,heldSeeds.length*3);
   assert(freshlyProved('win')&&freshlyProved('terminal-improvement'),'battle26.untuned-win-and-still-loss');
   function freshlyProved(k){return rows.some(r=>r.phase.startsWith('fresh')&&r.primary?.claim===k&&r.controls.adopt.result.won===(k==='win'));}
 }
 return actual;
}
async function generatePrevious(src,out){
 for(const [script,params] of [['V8-24A/battle-audit.mjs',['--recovery-only','--out',join(out,'originals')]],
    ['V8-25A/battle-audit.mjs',['--originals',join(out,'originals'),'--out',join(out,'previous')]]]){
  const run=spawnSync(process.execPath,['docs/development/'+script,...params],{cwd:src,encoding:'utf8',maxBuffer:8e6});
  if(run.status!==0)throw Error('battle26.baseline.'+script+'\n'+(run.stderr+run.stdout).slice(-2000));
 }
}
async function transfer(n){
 const rows=[];for(const seed of heldSeeds)for(const floor of [9,10,11,14,15,16]){
   const s=fixture(e,floor,seed,'transfer');n.install(s.input,seed);const control=n.play(floor,s.plan,s.inputs);
   const replay=await e.readDrill26(control.setup,s.inputs,0,tick);
   n.install(s.input,seed);const adopted=n.play(floor,s.plan,replay.result.tape??[]);
   assert.deepEqual(adopted.result,replay.result,'battle26.transfer.formal');
   rows.push({seed,floor,inputHash:hash(s.input),control:brief(control),adopted:brief(adopted),responses:replay.responses});
 }return rows;
}
if(check||negative&&param('--negative')&&!param('--negative').startsWith('--')){
 const where=resolve(param(check?'--check':'--negative'));
 const names=(await readdir(join(where,'cases'))).filter(n=>n.endsWith('.json')).sort(),rows=[];
 for(const name of names)rows.push(await data(join(where,'cases',name)));
 const summary=validateAll(rows,await data(join(where,'transfer.json')),await data(join(where,'summary.json')),true);
 const edges=await data(join(where,'edges.json'));verifyEdges26(e,edges);
 const {choice}=edges;
 assert.deepEqual(wire(await edges26(n,{input:choice.input,seed:choice.seed,floor:choice.floor,episode:choice.opening,inputs:choice.opening.result.tape})),edges,'battle26.source-prices-and-choices');
 console.log(JSON.stringify(summary));
}else if(full){
 const target=param('--full');
 if(target&&!target.startsWith('--'))assert(isAbsolute(target)&&relative(process.cwd(),target).startsWith('..'),'battle26.outside-checkout');
 const out=target&&!target.startsWith('--')?await mkdir(target).then(()=>target):await mkdtemp(join(tmpdir(),'wendao-battle26-'));
 await mkdir(join(out,'cases'));
 const existing=param('--originals');if(!existing)await generatePrevious(base,out);
 const old=existing??join(out,'originals'),prior=existing?param('--previous')??join(resolve(old,'..'),'previous'):join(out,'previous');
 const reports=(await data(join(old,'recovery.json'))).reports, archived=await data(join(prior,'cases.json'));
 assert.equal(archived.length,148,'battle26.real-legacy-148');const inputs=[];
 for(const r of reports){const x=await data(join(old,'loss-'+r.floor+'-'+r.seed+'.json'));
  inputs.push({seed:r.seed,floor:r.floor,input:x.input,inputs:x.inputs,plan:planOf(x.episode.setup),phase:r.holdout?'old-held':'old-development'});}
 for(const seed of [1709,2027,2467,3109,5323,6959])for(const floor of [5,20,60])inputs.push(fixture(e,floor,seed,'additional'));
 for(const seed of heldSeeds)for(const floor of [5,10,60])inputs.push({...fixture(e,floor,seed),phase:'fresh-held'});
 const rows=[];for(const spec of inputs){
  const row=await evaluate(n,spec);const oldRow=archived.find(x=>x.seed===row.seed&&x.floor===row.floor);
  if(oldRow){
   assert.equal(oldRow.claim,row.old?.claim??null,'battle26.same-old-classification');
   assert.equal(oldRow.control.tick,row.reference.tick,'battle26.same-old-duration');
  }
  await write(join(out,'cases',row.id.replaceAll(':','-')+'.json'),row);rows.push(row);
 }
 const cross=await transfer(n),summary=validateAll(rows,cross,null,true);
 const edge=await edges26(n,await data(join(old,'loss-20-163.json')));verifyEdges26(e,edge);await write(join(out,'edges.json'),edge);
 await write(join(out,'transfer.json'),cross);await write(join(out,'summary.json'),summary);
 console.log(out);console.log(JSON.stringify(summary));
}else{
 const spec=fixture(e,10,heldSeeds[0]),row=await evaluate(n,spec);
 assert(!row.startingWin);const s=validateAll([row],[],null,false);
 console.log(JSON.stringify({check:row.id,source:'fresh native issue + accepted retry',actual:s.frozen.byPolicy?.adopt??s.original.byPolicy.adopt}));
}
