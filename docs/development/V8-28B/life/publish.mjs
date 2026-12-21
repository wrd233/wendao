/** Produce a compact, source-bound ledger after full checks; optional golden comparison is read-only. */
import assert from 'node:assert/strict';import {readFileSync,writeFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {createHash} from 'node:crypto';
const [mode,abs,golden]=process.argv.slice(2);assert(['--emit','--compare'].includes(mode)&&abs);
const root=resolve(abs),load=p=>JSON.parse(readFileSync(join(root,p))),h=b=>createHash('sha256').update(b).digest('hex'),full=load('life-summary.json'),negative=load('negative.json'),repeat=load('repeat.json');
const add=(r,k)=>r.reduce((s,x)=>s+x[k],0);
assert.equal(full.classification,'native-policy-pair-all-prespecified');assert.equal(negative.accepted.length,9);assert.equal(repeat.routes,4);assert.equal(repeat.savePairs,20);
const sides={},pairs={};assert.equal(repeat.closure,full.independentBuilds.candidate.closure);assert.equal(negative.sourceClosure,full.independentBuilds.candidate.closure);
for(const v of ['base','candidate']){
 const s=full.baselineAndCandidate[v],raw=full.individual[v],proof=full.independentBuilds[v];assert.equal(s.routes,176);assert.equal(s.worlds,44);assert.equal(s.archives,976);assert.equal(raw.length,176);assert.equal(new Set(raw.map(r=>r.seed)).size,44);assert.equal(proof.closure,s.sourceClosure);
 const support=full.supports[v],p=support.pressure,t=support.stance;assert.equal(p.length,12);assert.equal(t.length,88);
 sides[v]={routes:s.routes,worlds:s.worlds,gameDays:add(raw,'days'),nativeV21:s.archives,production:proof,
  individualSHA256:h(JSON.stringify(raw)),groups:s.groups,
  pressure:{classification:'twelve-deliberately-pressured-not-natural-incidence',n:p.length,paid: add(p,'receipts'),safeRecovery:p.filter(i=>i.released).length,minMarked2:Math.min(...p.map(i=>i.rareAtCap)),maxMarked2:Math.max(...p.map(i=>i.rareAtCap)),maxV21Bytes:Math.max(...p.map(i=>i.capBytes))},
  day7:{presavedBranches:t.length,options:add(t,'offered'),blocked:add(t,'blocked'),formalBouts:add(t,'settlements'),rescues:add(t,'lossToWin'),wrongWinsLost:add(t,'winToLoss')},
  day90Cap:full.horizonProbe.pairs[v].map(r=>({seed:r.seed,policy:r.policy,source:r.source,realAge:90,eligible:r.eligible,primaryLives:r.life,rejected116:r.next?.accepted===false&&r.rejectedUnchanged,thirdWithPriorFight:r.choices.find(a=>a.arm==='real-highest-then-return')?.nextLife??null,thirdDirect:r.choices.find(a=>a.arm==='direct-rebirth')?.nextLife??null})),
  day30Material:{source:full.supplyCounterfactual[v].source,wrongCheapAdviceAvoided:full.supplyCounterfactual[v].control.waitPurchase?.id!==undefined,receipt:full.supplyCounterfactual[v]}
 };
}
for(const policy of ['old','swap','hunt','balance'])for(const days of [30,90]){const A=full.individual.base.filter(x=>x.policy===policy&&x.days===days),B=full.individual.candidate.filter(x=>x.policy===policy&&x.days===days),by=new Map(B.map(b=>[b.seed,b]));
 const tally=f=>A.filter(a=>{const b=by.get(a.seed);assert(b&&b.key===a.key);return f(a,b)}).length;
 pairs[policy+'-'+days]={n:A.length,actualBehaviorChanged:tally((a,b)=>a.events!==b.events),encounterOrderChanged:tally((a,b)=>a.encounterOrder!==b.encounterOrder),terminalWalletChanged:tally((a,b)=>a.stones!==b.stones||a.essence!==b.essence||a.herbWalletSHA!==b.herbWalletSHA),naturalRareEverChanged:tally((a,b)=>(a.firstWild!==null)!==(b.firstWild!==null)),oldReacquiredChanged:tally((a,b)=>a.oldBack!==b.oldBack),terminalOriginalCountChanged:tally((a,b)=>a.terminalRows!==b.terminalRows),anyFirstLifeRealmTimeChanged:tally((a,b)=>JSON.stringify(a.progress)!==JSON.stringify(b.progress))};}
const out={protocol:'B28-native-life-v2',frozenBase:'7b56af1abd1c46eb0532b5cd1229b96af355169a',auditedCandidateSourceCommit:'9692d65b96f17d4a8ea9d5a433141ac6adf3ec4b',auditedCandidateGitSrcTree:'6c815b53a5c89aeac9ff2bd1f8ab7c755493ec24',classification:'native-fixed-policy-cohorts-not-human-adoption-or-all-loot',versionPairs:pairs,sides,pairedRealmTimeChanges:full.pairedRealmTimeChanges,repeatRefund:full.pressureRepeat,negativeControls:negative.accepted,byteReplays:{routes:repeat.routes,V21Pairs:repeat.savePairs},fullSummarySHA256:h(readFileSync(join(root,'life-summary.json'))),negativeSHA256:h(readFileSync(join(root,'negative.json'))),repeatSHA256:h(readFileSync(join(root,'repeat.json')))};
if(mode==='--emit'){writeFileSync(join(root,'LIFE_ACCEPTANCE.json'),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({n:176,worlds:44,archivedV21Each:976,sha256:h(readFileSync(join(root,'LIFE_ACCEPTANCE.json')))}));}
else {assert(golden,'pass the expected compact JSON path');assert.deepEqual(out,JSON.parse(readFileSync(resolve(golden))));console.log('GOLDEN MATCH');}
