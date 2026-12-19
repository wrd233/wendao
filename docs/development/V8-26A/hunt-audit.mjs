// Node 24. No automatic rewrites of expectations. All large outputs are new files outside the checkout.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,symlinkSync,existsSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,relative,isAbsolute,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {load,frames,sample,exercise,economicFaults,sites} from './hunt-probe.mjs';
import {economicChains,earlyHorizon} from './hunt-chains.mjs';
import {familyLedger,checkFamily} from './hunt-family.mjs';
import {loadNative,nativeActions} from '../V8-25A/economy-probe.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../..');
const BASE='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c', digest=b=>createHash('sha256').update(b).digest('hex');
const value=n=>{const i=process.argv.indexOf(n);if(i<0)return null;const v=process.argv[i+1];if(!v||v.startsWith('--'))throw Error(n+' requires path');return resolve(v);};
const full=process.argv.includes('--full'),check=value('--check'),negative=process.argv.includes('--negative');
const pretty=x=>JSON.stringify(x,null,2)+'\n';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const cmd=(args,opts={})=>{const r=spawnSync(args[0],args.slice(1),{cwd:root,encoding:'utf8',maxBuffer:5e6,...opts});
 if(r.error||r.status!==0)throw Error(args[0]+': '+(r.error??r.stderr?.slice(-2500)??r.status));return (r.stdout??'').trim();};
const Q=(rows,p)=>rows.slice().sort((x,y)=>x-y)[Math.ceil(rows.length*p)-1];
const qs=rows=>[Q(rows,.50),Q(rows,.90),Q(rows,.95)];
const wait=a=>{const i=a.findIndex(x=>x>0);return i<0?a.length:i;};
const longest=a=>{let n=0,m=0;for(const x of a){n=x?0:n+1;m=Math.max(n,m);}return m;};
const safeOutside=p=>{const r=relative(root,p);if(!(r==='..'||r.startsWith('..'+sep)||isAbsolute(r)))throw Error('external evidence directory required');return p;};
const put=(p,b)=>writeFileSync(p,b,{flag:'wx'});
function summarizePools(rows){
 const out={};assert.equal(rows.length,sites.length*12288,'hunt26.pool.count');
 sites.forEach(([floor,id],idx)=>{
   const group=rows.slice(idx*12288,(idx+1)*12288);
   group.forEach(([f,seed,a,b],i)=>{assert.equal(f,floor,'hunt26.pool.floor');assert.equal(seed,i,'hunt26.pool.row-order');
     assert.equal(a.length,8,'hunt26.pool.window');assert(a.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=6),'hunt26.pool.amount');
     assert.deepEqual(a,b,'hunt26.natural-pool.unchanged.'+floor+'.'+seed);});
   const stats=rr=>({samples:rr.length,startHit:rr.filter(r=>r[2][0]>0).length,firstAdditionalDoors:qs(rr.map(r=>wait(r[2]))),censored:rr.filter(r=>wait(r[2])===8).length,
      longestDryRun:qs(rr.map(r=>longest(r[2]))),multipleAtStart:rr.filter(r=>r[2][0]>1).length,repeatHits:rr.reduce((n,r)=>n+r[2].slice(1).filter((x,i)=>x>0&&r[2][i]>0).length,0)});
   out[floor]={material:id,all:stats(group),holdout:stats(group.slice(10000))};
 });
 return out;
}
function verifyActions(actions){
 const out={};
 for(const [side,rows] of Object.entries(actions)){
   const final=side==='candidate';assert.equal(rows.length,48,'hunt26.actions.count');const per={};
   for(const [floor,id] of sites){
     const f=rows.filter(x=>x.floor===floor);const fights=f.filter(x=>x.case==='patrol'),passive=f.filter(x=>x.case==='passive');
     assert.deepEqual(fights.map(x=>x.seed),[17,42,73],'hunt26.seed');assert.deepEqual(passive.map(x=>x.seed),[17,42,73],'hunt26.idle.seed');
     for(const [i,r] of fights.entries()){const p=passive[i],grant=Number(final&&r.won&&r.ticks<9000);
       assert.equal(r.id,id,'hunt26.target');assert.equal(r.delta,grant,'hunt26.amount');
       assert.equal(r.restored,r.postFightStock+r.delta,'hunt26.storage-chain');assert(r.receipt.battle&&r.bookSha.length===64);
       const earned=(225+r.ticks/120)%300;assert(Math.abs(r.remaining-earned+grant*225)<1e-7,'hunt26.time');
       assert.equal(p.full-p.idle,1,'hunt26.stable-income');assert.equal(p.idle,p.first,'hunt26.no-early-income');
       if(grant){assert.deepEqual(r.receipt.harvest.forgone,{stone:r.foregone.stone,dao:r.foregone.dao},'hunt26.opportunity');
          assert.equal(r.receipt.harvest.stockAfter-r.receipt.harvest.stockBefore,grant);assert.equal(r.receipt.harvest.secondsBefore-r.receipt.harvest.secondsAfter,225);}
       else assert.equal(r.receipt.harvest,null,'hunt26.no-harvest');
     }
     per[floor]={id,enemy:fights[0].enemy,won:fights.filter(x=>x.won).length,earlyPaid:fights.reduce((s,x)=>s+x.delta,0),ticks:fights.map(x=>x.ticks),
       firstSeconds:fights.map(x=>x.delta?225+x.ticks/120:300),forgone:[fights[0].foregone.stone,fights[0].foregone.dao]};
   }
   out[side]=per;
 }
 return out;
}
function validateFlow(e){
 const m=e.measures;assert.equal(m.locked.paid,0,'hunt26.market.no-paid-void');assert.equal(m.memoirs.paid,4,'hunt26.memoirs.cost');
 assert.equal(m.memoirs.lotus,0,'hunt26.memoirs.no-double-pack');assert.equal(m.memoirs.grass,2);
 assert.equal(e.catalog.length,301,'hunt26.catalog');const steps=e.flows.flatMap(x=>x.steps);
 assert(steps.length>=24&&steps.some(s=>s.lines.some(l=>l.cause==='production'))&&steps.some(s=>s.lines.some(l=>l.cause==='spend')),'hunt26.flow.count');
 for(const g of e.flows){let before=g.opening;for(const step of g.steps){assert.deepEqual(before,step.before,'hunt26.flow.chain.'+g.label);
   const grouped={};for(const l of step.lines){grouped[l.key]=(grouped[l.key]??0)+(['spend','surrender'].includes(l.cause)?-1:1)*l.amount;}
   for(const [k,n] of Object.entries(grouped)){const d=(step.after[k]??0)-(step.before[k]??0);assert(Math.abs(n-d)<1e-6,'hunt26.flow.line.'+k);}before=step.after;}}
 return {families:new Set(e.catalog.map(x=>x.kind)).size,catalog:e.catalog.length,nativeSteps:steps.length,oldFarmSecs:m.natural['wait-only'].readyAtVisitSec,
   chosenFarmSecs:m.natural['target-field'].readyAtVisitSec,memoirs:m.memoirs,unchangedShelfPaid:m.locked.paid};
}
function verifyChains(c){
 assert.equal(c.length,3,'hunt26.chains.count');const [h,p,m]=c;
 assert(h.ok&&h.secured===1&&h.iron.species==='relic_iron_cleaver'&&h.iron.cost.herbs.crimson_ginseng===2&&h.iron.cost.stones===80&&h.oldId!==h.iron.id&&h.nextOptions.restoreOld,'hunt26.chain.iron');
 assert(p.ok&&p.prePills>20&&p.kept===20&&p.bodyGain>0&&p.harvest.green_spirit_grass>0&&p.pillsMade.qi_gathering_pill>0&&p.setups[1]>p.setups[0]&&p.sameEnemy.length===2,'hunt26.chain.refine');
 assert(m.ok&&m.traveler>0&&m.memoirsPaid===4&&m.grass===2&&m.unchosenLotusDelta===0&&m.wood.cost.herbs.green_spirit_grass===2&&m.oldOriginalRetained,'hunt26.chain.wood');return c;
}
function verifyNatural(rows){
 assert.equal(rows.length,18,'hunt26.horizons.count');
 for(const seed of [17,42,73])for(const horizon of [900,1200]){
   const group=rows.filter(r=>r.seed===seed&&r.horizon===horizon), [idle,hold,target]=group;
   assert.deepEqual(group.map(r=>r.mode),['offline','hold','targeted'],'hunt26.horizons.modes');
   assert(group.every(r=>r.startingRealm===0&&r.clears.every(c=>c.won)&&Math.abs(r.actualWall-horizon)<1e-6&&
     r.restored===r.openingStock+r.herbDelta),'hunt26.horizons.native-init');
   assert.equal(idle.herbDelta,horizon/300,'hunt26.horizons.passive-cap');assert.equal(hold.herbDelta,idle.herbDelta,'hunt26.horizons.idle-equivalence');
   assert(target.paid>0&&target.foreground>0&&target.lostPatrolCoins===target.paid*7,'hunt26.horizons.earned');
   assert.equal(target.herbDelta,target.paid,'hunt26.horizons.chosen-count');
 }
 return rows;
}
function verifyRetained({base,candidate}){
 // The expanded read-only source quote is new; keep and compare EVERY previously observable field.
 const prior=x=>JSON.parse(JSON.stringify(x,(k,v)=>k==='optionalHunt'?undefined:v));
 assert.deepEqual(prior(candidate),base,'hunt26.retained.payouts');
 const names=candidate.map(x=>x.case);
 for(const name of ['fresh-through-six','controlled-field-and-replay','native-sweep-pity','earned-notice','arena-retained-choice','real-away-skip','field-to-directed-smith','lost-field']){
   assert(names.includes(name),'hunt26.retained.'+name);
 }
 const box=candidate.filter(x=>x.case==='arena-retained-choice');assert.equal(box.length,2);
 assert(box.every(x=>x.newBoxes===0&&x.box?.length>0),'hunt26.retained.choice');
 return {rowsPerSide:candidate.length,cases:[...new Set(names)],oldChoice:box.map(x=>({extra:x.detail,stones:x.stones,essence:x.essence,choices:x.box.length}))};
}
function verifyFaults(f){
 assert.deepEqual(f.map(r=>r.case),['settle-write','harvest-write','switch','cancel','forged'],'hunt26.faults.cover');
 for(const r of f){assert.equal(r.harvest,null,'hunt26.faults.no-harvest');assert.equal(r.diskStock,r.initial.stock,'hunt26.faults.disk');
   assert.equal(r.battle,r.case==='switch'||r.case==='harvest-write','hunt26.faults.battle');
   if(r.case.endsWith('write'))assert(r.denied>0&&r.status!=='ready'&&r.diskElapsed===225&&r.liveElapsed===225,'hunt26.faults.storage');}
 return f;
}
const neg=r=>{if(negative){const sample=r.candidate.find(x=>x.case==='patrol');sample.delta++;}};
function compareDir(dir){
 const raw=gunzipSync(readFileSync(join(dir,'hunt-pools.jsonl.gz')),{maxOutputLength:32*1024*1024}),rows=raw.toString().trimEnd().split('\n').map(JSON.parse);
 assert.equal(digest(raw),'0877e35d17dd5180fbca041582ab4f3cbe95e7079f26c99ed12ccaddb758da2d','hunt26.pinned-native-stream');
 const actions=json(join(dir,'hunt-actions.json'));neg(actions);
 const found={base:BASE,rawSha256:digest(raw),faults:verifyFaults(json(join(dir,'hunt-faults.json'))),pools:summarizePools(rows),actions:verifyActions(actions),flows:validateFlow(json(join(dir,'hunt-flows.json'))),
   chains:verifyChains(json(join(dir,'hunt-chains.json'))),horizons:verifyNatural(json(join(dir,'hunt-horizons.json'))),retained:verifyRetained(json(join(dir,'hunt-retained.json'))),family:checkFamily(json(join(dir,'hunt-family.json')))};
 assert.deepEqual(found,json(join(dir,'hunt-summary.json')),'hunt26.summary');
 const transport=json(join(dir,'hunt-transport.json'));
 const allowed=['hunt-pools.jsonl.gz','hunt-actions.json','hunt-chains.json','hunt-summary.json','hunt-family.json','hunt-retained.json','hunt-horizons.json','hunt-flows.json','hunt-faults.json'].sort();
 assert.deepEqual(Object.keys(transport).sort(),allowed,'hunt26.transport.exact-files');
 for(const [p,hash] of Object.entries(transport))assert.equal(digest(readFileSync(join(dir,p))),hash,'hunt26.transfer.'+p);
 return found;
}
if(check){compareDir(check);console.log('hunt26: public checks + native receipts + row recomputation OK');}
else if(!full){
 const m=await load(root,true),a={candidate:exercise(m)};neg(a);verifyActions(a);
 const chains=verifyChains(await economicChains(m));verifyFaults(economicFaults(m));verifyNatural(earlyHorizon(m));
 console.log(JSON.stringify({ok:true,mode:'native-smoke',cases:a.candidate.length,chains:chains.map(x=>x.case)}));
}else{
 const requested=value('--out'),out=requested?safeOutside(requested):mkdtempSync(join(tmpdir(),'wendao-hunt26-'));
 if(requested){mkdirSync(out,{recursive:true});assert(!readdirSync(out).length,'new empty output required');}
 const path=value('--base-checkout');let baseline=path;
 if(baseline){assert.equal(cmd(['git','-C',baseline,'rev-parse','HEAD']),BASE);assert.equal(cmd(['git','-C',baseline,'status','--porcelain','--untracked-files=no']),'');}
 else{baseline=join(out,'reference');mkdirSync(baseline);const tar=join(out,'reference.tar');
   cmd(['git','archive','-o',tar,BASE,'src']);cmd(['tar','-xf',tar,'-C',baseline]);symlinkSync(join(root,'node_modules'),join(baseline,'node_modules'));}
 const b=await load(baseline),c=await load(root,true),bf=frames(b),cf=frames(c),rows=[];
 for(let i=0;i<sites.length;i++)for(let seed=0;seed<12288;seed++)rows.push([sites[i][0],seed,sample(b,bf[i],seed),sample(c,cf[i],seed)]);
 const raw=Buffer.from(rows.map(r=>JSON.stringify(r)).join('\n')+'\n'),actions={base:exercise(b,false),candidate:exercise(c,true)};
 const cx=verifyChains(await economicChains(c)),faults=verifyFaults(economicFaults(c)),horizons=verifyNatural(earlyHorizon(c));
 const fixtures=join(out,'life-input'),flowDir=join(out,'material-replay');mkdirSync(fixtures);mkdirSync(flowDir);
 cmd([process.execPath,'docs/development/V8-23A/life/runner.mjs','active'],{env:{...process.env,JOURNEY_SOURCE:baseline,JOURNEY_OUTPUT:fixtures,JOURNEY_SEED:'17',JOURNEY_POLICY:'recommended',JOURNEY_RETURN_HOURS:'2'}});
 cmd([process.execPath,'docs/development/V8-24A/economy-probe.mjs',root,'candidate',flowDir,fixtures]);
 const flows={flows:json(join(flowDir,'material-transactions.json')),measures:json(join(flowDir,'candidate-metrics.json')),catalog:json(join(flowDir,'candidate-catalog.json'))};
 const family=checkFamily(familyLedger(c,json(join(fixtures,'checkpoint-30min.json'))));
 const rec={base:nativeActions(await loadNative(baseline,true),true),candidate:nativeActions(await loadNative(root,true),true)};
 const retained=verifyRetained(rec);
 const summary={base:BASE,rawSha256:digest(raw),faults,pools:summarizePools(rows),actions:verifyActions(actions),flows:validateFlow(flows),chains:cx,horizons,retained,family};
 put(join(out,'hunt-pools.jsonl.gz'),gzipSync(raw,{level:9}));put(join(out,'hunt-actions.json'),pretty(actions));put(join(out,'hunt-flows.json'),JSON.stringify(flows)+'\n');
 put(join(out,'hunt-family.json'),pretty(family));put(join(out,'hunt-retained.json'),JSON.stringify(rec)+'\n');put(join(out,'hunt-horizons.json'),pretty(horizons));put(join(out,'hunt-faults.json'),pretty(faults));put(join(out,'hunt-chains.json'),pretty(cx));put(join(out,'hunt-summary.json'),pretty(summary));
 put(join(out,'hunt-transport.json'),pretty(Object.fromEntries(readdirSync(out).filter(n=>n.startsWith('hunt-')).map(n=>[n,digest(readFileSync(join(out,n)))]))));
 compareDir(out);console.log(JSON.stringify({ok:true,evidence:out,pairs:rows.length,events:rows.length*8*2,raw:summary.rawSha256,flows:summary.flows}));
}
