// Node 24. Normal execution writes a fresh evidence directory outside the repository, never updates expectations.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {loadNative,poolFrames,poolProbe,nativeActions} from './economy-probe.mjs';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../../..'),base='2aa5b7a2642f356beebad39e4a5ac1768a948130';
const arg=(name)=>{const i=process.argv.indexOf(name);if(i<0)return null;if(!process.argv[i+1])throw Error(name+': missing value');return process.argv[i+1]};
const checkOnly=arg('--check'),neg=process.argv.includes('--negative'),dir=arg('--out-parent')??tmpdir();
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim();
const hash=b=>createHash('sha256').update(b).digest('hex');
const target={6:'crimson_ginseng',26:'scorpion_grass'},total=x=>Object.values(x).reduce((n,k)=>n+k,0);
const percentile=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]:null;
const dry=a=>{const i=a.findIndex(n=>n>0);return i<0?a.length:i;};
const worst=a=>{let curr=0,max=0;for(const x of a){curr=x===0?curr+1:0;max=Math.max(curr,max)}return max;};
const quant=a=>({p50:percentile(a,.5),p95:percentile(a,.95)});
function summarize(rows) {
  return Object.fromEntries([6,26].map(floor=>[floor,Object.fromEntries([['all',()=>true],['design',s=>s<10000],['holdout',s=>s>=10000]].map(([label,ok])=>{
    const group=rows.filter(x=>x.f===floor&&ok(x.s)),id=target[floor];
    const output=key=>{const runs=group.map(x=>x[key==='base'?'ba':'ca']),dryStart=runs.map(dry);
      return {effectiveAtSite:runs.filter(x=>x[0]).length,unitsAtSite:runs.reduce((a,x)=>a+x[0],0),firstWaitAdditionalFrontiers:quant(dryStart),
        censoredAtEight:dryStart.filter(x=>x===8).length,longestEmptyInEight:quant(runs.map(worst))}};
    return [label,{samples:group.length,id,base:output('base'),final:output('final'),
      greenRedirected:group.reduce((a,x)=>a+((x.b.green_spirit_grass??0)-(x.c.green_spirit_grass??0)),0),
      unitsAdded:group.reduce((a,x)=>a+total(x.c)-total(x.b),0)}];
  }))]));
}
function verify(rows,acts) {
  assert.equal(rows.length,24576,'economy.raw.row-count');
  for(const f of [6,26]){
    const set=rows.filter(x=>x.f===f),seen=new Set(set.map(x=>x.s));
    assert.equal(seen.size,12288,'economy.distinct-seeds.'+f);
    for(let s=0;s<12288;s++)assert(seen.has(s),'economy.seed-missing.'+f+'.'+s);
    const id=target[f];
    for(const r of set){
      assert.deepEqual(r.raw,r.b,'economy.base.raw.'+f+'.'+r.s);
      assert((r.c[id]??0)>=1,'economy.field-guarantee.'+f+'.'+r.s);
      assert.equal(r.ba[0],r.b[id]??0);assert.equal(r.ca[0],r.c[id]);
      assert.equal(r.ba.length,8);assert.equal(r.ca.length,8);assert.deepEqual(r.ba.slice(1),r.ca.slice(1),'adjacent-native-pools');
      for(const k of new Set([...Object.keys(r.b),...Object.keys(r.c)])){
        if(k!==id&&k!=='green_spirit_grass')assert.equal(r.b[k]??0,r.c[k]??0,'economy.rare-preserved.'+f+'.'+r.s);
      }
      const hadTarget=!!r.raw[id],hadGreen=!!r.raw.green_spirit_grass;
      assert.equal((r.c[id]??0)-(r.b[id]??0),hadTarget?0:1);
      assert.equal((r.b.green_spirit_grass??0)-(r.c.green_spirit_grass??0),!hadTarget&&hadGreen?1:0);
      assert.equal(total(r.c)-total(r.b),!hadTarget&&!hadGreen?1:0);
    }
  }
  for(const [side,a] of Object.entries(acts)){
    const candidate=side==='final';
    const key=r=>[r.case,r.floor??'-',r.seed??'-',r.iteration??'-',r.owned??'-'].join('/');
    const expected=[...([17,42,73].map(seed=>({case:'fresh-through-six',seed}))),
      ...[6,26].flatMap(floor=>[17,42,73].flatMap(seed=>
        ['controlled-field-and-replay','real-away-skip',...(candidate?['patrol-paired']:[])].map(k=>({case:k,seed,floor})))),
      ...[0,1].map(iteration=>({case:'arena-retained-choice',iteration})),
      ...[false,true].map(owned=>({case:'native-sweep-pity',owned})),
      {case:'earned-notice'},{case:'field-to-directed-smith',seed:17},{case:'lost-field',floor:26,seed:42}];
    assert.deepEqual(a.map(key).sort(),expected.map(key).sort(),'economy.real-case-set.'+side);
    for(const r of a.filter(r=>r.case==='fresh-through-six')){
      assert.deepEqual(r.five.herbs,{green_spirit_grass:8,corrosive_vine:4},'economy.combined-fifth.herbs');
      assert.deepEqual(r.five.objects.filter(i=>i.id==='r1'||i.id==='r2').map(i=>i.species),['relic_silk_sword','relic_iron_cleaver']);
      assert(r.five.box===null);assert.deepEqual(r.again.objects,[]);assert.deepEqual(r.again.receipts,[]);
      assert.equal(r.sixth.won,true);assert.equal(r.afterSix.best,6);
      if(candidate)assert((r.afterSix.herbs.crimson_ginseng??0)>0,'economy.real-fresh.field-six');
    }
    for(const r of a.filter(r=>r.case==='controlled-field-and-replay')){
      assert(r.earned.won&&r.paid.best===r.floor);if(candidate)assert(r.paid.herbs[r.target]>=1);
      assert.deepEqual(r.old.herbs,r.end.herbs);assert.equal(r.old.stones,r.end.stones);
      assert.equal(r.old.essence,r.end.essence);assert.deepEqual(r.old.objects,r.end.objects);
      assert(r.initial.box?.length);assert.deepEqual(r.end.box,r.initial.box);
      assert.deepEqual(r.repeats.map(x=>[x.won,x.objects,x.receipts]),Array.from({length:3},()=>[true,[],[]]));
    }
    for(const r of a.filter(r=>r.case==='real-away-skip')){
      assert(r.awayFrontier>=r.floor);assert.deepEqual(r.herbsBefore,r.herbsAfter);assert(r.back.won);
      if(candidate){assert.deepEqual(r.route.ifWonNow,{min:0,max:0});assert.equal(r.patrol.floor,r.floor===6?10:15);}
    }
    for(const r of a.filter(r=>r.case==='patrol-paired')){
      assert.equal(r.with-r.without,1,'economy.actual-patrol.'+r.floor);assert.equal(r.clock,300);assert.equal(r.source,r.floor===6?10:15);
    }
    const loss=a.find(r=>r.case==='lost-field');assert.equal(loss.loss.won,false);assert.equal(loss.again.won,false);
    assert.equal(loss.end.best,25);for(const key of ['herbs','stones','objects','box'])assert.deepEqual(loss.opening[key],loss.end[key],'economy.loss.'+key);
    const arena=a.filter(r=>r.case==='arena-retained-choice').sort((l,r)=>l.iteration-r.iteration);
    assert.deepEqual(arena.map(x=>[x.stones,x.essence,x.newBoxes]),[[520,16,0],[0,0,0]]);
    assert(arena[0].box?.length);assert.deepEqual(arena[0].box,arena[1].box);
    for(const r of a.filter(r=>r.case==='native-sweep-pity')){
      const [x,y]=r.sweep;assert.equal(x.serial,119);assert.equal(y.serial,120);assert.deepEqual(x.drops,[]);assert.equal(x.remnants,0);
      assert.deepEqual([y.drops,y.remnants,y.essence,y.forgeStones],r.owned?[[],1,26,1]:[['relic_moon_bell'],0,0,0]);
    }
    const l=a.find(r=>r.case==='earned-notice');assert.equal(l.notice.eventId,'robber_pass');
    assert.deepEqual([l.stoneDelta,l.snowbellDelta,l.replayed],[-260,3,false]);
    const pay=a.find(r=>r.case==='field-to-directed-smith');
    assert.deepEqual(pay.fromNaturalFive,{stones:371,cleaver:true});assert.equal(pay.initially,'materials');
    assert.equal(pay.result,candidate?'paid':'materials','economy.actual-pricing.'+side);
    if(candidate){assert.deepEqual(pay.bill,{stones:80,essence:0,herbs:{crimson_ginseng:2}});
      assert.equal(pay.after.stones,pay.afterSite.stones-80);assert.equal(pay.after.herbs.crimson_ginseng,pay.afterSite.herbs.crimson_ginseng-2);
      assert(pay.after.objects.find(i=>i.id===pay.object&&i.species==='relic_iron_cleaver'));}
  }
  const sums=summarize(rows);for(const f of [6,26]){assert(sums[f].all.base.effectiveAtSite<sums[f].all.samples);assert.equal(sums[f].all.final.effectiveAtSite,12288);}
  return sums;
}
if(checkOnly){
  const source=resolve(checkOnly),raw=readFileSync(join(source,'paired.jsonl.gz')),tx=readFileSync(join(source,'transactions.json'));
  const summary=JSON.parse(readFileSync(join(source,'summary.json'))),expected=JSON.parse(readFileSync(join(here,'economy-results.json')));
  assert.equal(summary.base,base,'economy.fixed-base');assert.equal(hash(raw),summary.hash,'economy.raw.hash');
  assert.equal(hash(raw),expected.hash,'economy.fixed.raw-hash');assert.equal(hash(tx),summary.transactionHash,'economy.transactions.hash');
  const rows=gunzipSync(raw).toString().trim().split('\n').map(JSON.parse),acts=JSON.parse(tx);
  assert.deepEqual(Object.keys(acts).sort(),['base','final']);
  assert.deepEqual(Object.fromEntries(Object.entries(acts).map(([side,a])=>[side,a.length])),summary.fullStoreCases);
  if(neg)rows.find(r=>r.f===6&&r.s===17).c.crimson_ginseng=0;
  if(process.argv.includes('--negative-case'))acts.final=acts.final.filter(r=>r.case!=='lost-field');
  const sums=verify(rows,acts);assert.deepEqual(sums,summary.pools,'economy.published-summary');assert.deepEqual(sums,expected.pools,'economy.fixed.pools');assert.deepEqual(summary,expected,'economy.fixed.evidence');
  console.log('economy.raw.recomputed',rows.length);process.exit(0);
}
const relativeDir=relative(root,resolve(dir));if(!relativeDir.startsWith('..'+sep)&&relativeDir!=='..')throw Error('out-parent must be outside checkout');
mkdirSync(dir,{recursive:true});
const out=mkdtempSync(join(resolve(dir),'V825-field-'));console.log('EVIDENCE='+out);
let frozen=arg('--base-checkout')??process.env.V825_BASE_CHECKOUT;
if(frozen){frozen=resolve(frozen);assert.equal(git('-C',frozen,'rev-parse','HEAD'),base);
  assert.equal(git('-C',frozen,'status','--short','--untracked-files=no'),'');}
else{frozen=join(out,'baseline-src');mkdirSync(frozen);const archive=join(out,'baseline-src.tar');
  git('archive','-o',archive,base,'src');execFileSync('tar',['-xf',archive,'-C',frozen]);symlinkSync(join(root,'node_modules'),join(frozen,'node_modules'));}
const B=await loadNative(frozen,false),C=await loadNative(root,true);
const b=poolFrames(B),c=poolFrames(C),rows=[];
for(let seed=0;seed<12288;seed++){
 const baseRoll=poolProbe(B,b,seed),newRoll=poolProbe(C,c,seed);
 for(let i=0;i<2;i++){const x=baseRoll[i],y=newRoll[i];assert.deepEqual(x.raw,y.raw,'changed upstream lottery');
  rows.push({s:seed,f:x.field,raw:x.raw,b:x.paid,c:y.paid,ba:x.trail,ca:y.trail});}
}
const raw=gzipSync(rows.map(x=>JSON.stringify(x)).join('\n')+'\n',{level:9});
writeFileSync(join(out,'paired.jsonl.gz'),raw,{flag:'wx'});
const acts={base:nativeActions(B,false),final:nativeActions(C,true)};
writeFileSync(join(out,'transactions.json'),JSON.stringify(acts,null,1)+'\n',{flag:'wx'});
if(neg)rows.find(r=>r.f===6&&r.s===17).c.crimson_ginseng=0;
const pools=verify(rows,acts);
const summary={base,method:'12288 official life serial inputs per pool; 8 consecutive eligible frontiers; censor 8 = at least eight missed. Holdout 10000..12287.',
  hash:hash(raw),transactionHash:hash(readFileSync(join(out,'transactions.json'))),pools,fullStoreCases:{base:acts.base.length,final:acts.final.length}};
writeFileSync(join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n',{flag:'wx'});
assert.deepEqual(summary,JSON.parse(readFileSync(join(here,'economy-results.json'))),'economy.fixed.evidence');
console.log(JSON.stringify(summary,null,1));
