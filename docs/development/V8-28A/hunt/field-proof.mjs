import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {E,get,reload,seedSave,row,routes,watch,fight,byteSave,clock,plan,setNow} from './native.mjs';
const ore=(s,k)=>s.herbs[E.ore[k]]??0,hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const compact=b=>({won:b.result.won,reason:b.result.reason,ticks:b.result.ticks,inputs:b.result.tape.length,
 skill:b.skill,injuries:b.incoming.length,defence:b.defence,enemy:b.name});
const scope='controlled-gates+actual-Store-bouts-and-V21-reloads',BAM='relic_wooden_sword',ARM='relic_jiuxiao_armor';
const report={scope,seeds:[1,2],kitLimits:{period:300,activeCost:225,repeatStockLimit:2},king:[],negative:[]};
function saved(){const s=E.parseSave(byteSave(),clock);assert(s&&!s.error);return s;}
function body(s,k){return E.readLifetime(s).items.find(o=>o.species===k&&o.phase==='body'&&o.owner==='self'&&o.holder==='self');}
function note(label,p){assert(p,label);report.negative.push(label);}
function allIds(k){const rs=routes(k);assert.equal(new Set(rs.rows.map(r=>r.id)).size,rs.rows.length);return rs;}
async function confirmed(k,stage){const c=await watch(k,stage,true);assert(c.ok,stage+':'+c.reason);return c.floor;}
function qtyAt(s,k){return ore(s,k);}
const neutral=seedSave(1,2,31,{herbs:{}});
for(const [mode,expected] of [['auto',0],['dodge',1],['guard',2]]){
 const arm=(tracked)=>async()=>{
  reload(neutral);const clue=row(BAM,'king-trail'),f=clue.floor;assert.equal(f,5);
  if(tracked)assert.equal(await confirmed(BAM,'king-trail'),f);const before=qtyAt(get(),BAM);
  const b=fight(f,{auto:mode==='auto',mode,repeat:true,fake:true});
  assert(b.result.won&&b.accepted);assert.equal(clue.facts.enemy,b.name);assert.equal(b.skill,expected);
  const end=saved(),delta=qtyAt(end,BAM)-before;
  return {mode,tracked,delta,...compact(b),bouts:end.towerInk.bouts,firstPaid:end.towerInk.conquered.includes(f),receipts:E.readLifetime(end).items.map(o=>[o.id,o.source])};
 };
 const ignored=await arm(false)(),chosen=await arm(true)();assert.equal(chosen.delta-ignored.delta,1+expected);
 assert.deepEqual(chosen.receipts,ignored.receipts);report.king.push({mode,ignored,chosen});
}
note('auto-even-if-clean-never-gets-manual-premium',report.king[0].chosen.injuries===0&&report.king[0].chosen.delta===1);
note('forged-duration-and-duplicate-rejected',report.king.every(x=>x.chosen.bouts===1));
// Native frontier loss, not an imported requested flag. Exact same fighter and enemy, only the input changes.
const beforeComeback=seedSave(1,1,4,{herbs:{}});
reload(beforeComeback);note('no-comeback-without-loss',!row(BAM,'countermarch').actions[0].enabled);
const failed=fight(5,{auto:false,mode:'idle'});assert(failed.accepted&&!failed.result.won&&get().towerInk.requested===5&&get().bestTowerWave===4);
const loss=byteSave();assert.equal(ore(get(),BAM),0);
async function retry(track,mode){reload(loss);const q=row(BAM,'countermarch');assert(q.actions[0].enabled);if(track)await confirmed(BAM,'countermarch');
 const b=fight(5,{auto:mode==='auto',mode,repeat:true});return {...compact(b),herbs:ore(saved(),BAM),stones:get().spiritStones,uid:body(get(),'relic_iron_cleaver')?.id??null,
 nextEligible:row(BAM,'countermarch').actions[0].enabled};}
const failAgain=await retry(true,'idle'),control=await retry(false,'guard'),rescued=await retry(true,'guard');
assert(!failAgain.won&&failAgain.herbs===0);assert(rescued.won&&control.won&&rescued.uid===control.uid);assert.equal(rescued.herbs-control.herbs,1+rescued.skill);assert(!rescued.nextEligible);
report.comeback={failed:compact(failed),failAgain,control,rescued};note('repeated-loss-earns-no-material',failAgain.herbs===0);
reload(seedSave(1,10,31,{herbs:{}}));
note('old-best-is-not-ownership-evidence',!row(ARM,'reunion').actions[0].enabled);
fight(1);const witness=byteSave();
async function reunite(track){reload(witness);const q=row(ARM,'reunion');assert(q.actions[0].enabled);if(track)await confirmed(ARM,'reunion');const b=fight(q.floor,{repeat:true});
 const end=saved(),o=body(end,ARM);assert(o&&o.source.includes(':recover27-'+ARM+':'));return {battle:compact(b),id:o.id,origin:o.source,aspect:o.aspect27??0,
 material:ore(end,ARM),f:q.floor,again:row(ARM,'reunion').facts.reason};}
const ordinary=await reunite(false),optional=await reunite(true);assert.equal(ordinary.id,optional.id);assert.equal(ordinary.origin,optional.origin);assert.equal(ordinary.aspect,optional.aspect);assert.equal(optional.material-ordinary.material,1);
report.reunion={ordinary,optional};note('no-second-original-on-repeat',!row(ARM,'reunion').actions[0].enabled);
const recovered=byteSave(),version=routes(ARM).revision;
const craft=E.createOriginalApi23(get),order={type:'growth',action:{kind:'smith',species:ARM,method:'field',keep:'all'}};
const preview=craft.previewOriginalAction23(order);assert(preview.ok&&preview.preview.reveal==='on-commit');
assert.equal(preview.preview.wallet.stones,-40);assert.deepEqual(preview.preview.wallet.herbs,[['crimson_ginseng',-1]]);
const p=get().spiritStones,herb=ore(get(),ARM),smith=craft.commitOriginalAction23(preview.ticket,{deliberate:true});assert(smith.ok,smith.reason);
const produced=saved().relicLifetime.items.find(o=>o.source.startsWith('smith:field:'));assert(produced?.species===ARM&&produced.id!==optional.id);
assert.equal(ore(saved(),ARM),herb-1);assert.equal(get().spiritStones,p-40);
report.nativeForge={species:ARM,id:produced.id,origin:produced.source,aspect:produced.aspect27??0,stonesDelta:-40,material:'crimson_ginseng',units:-1,priorBody:optional.id};
// Verify old reliable click-through as well: encounter + before-confirmation resource substitution.
reload(recovered);const h=E.createHuntJourney27(get,{signal:new AbortController().signal,subscribe:E.host.subscribe});assert(h.track(ARM,'encounter'));
const b=h.begin(plan);assert(b&&b.launch());assert(b.settle(E.runInkDuel(b.setup)));const quote=h.previewForge();assert(quote.ok,quote.reason);
const pre=allIds(ARM),rstock={...get().herbs,crimson_ginseng:0,jade_dew_orchid:ore(get(),ARM)};E.host.setState({herbs:rstock});
assert.notEqual(routes(ARM).revision,pre.revision);const stale=quote.confirm(true);note('equal-count-substitute-invalidates-native-armor-quote',!stale.ok&&stale.reason==='price-or-owner-changed');h.close();
assert.notEqual(version,routes(ARM).revision);assert(!row(ARM,'smith-field').actions[0].enabled);
// Earned-patrol is one reallocation per actual patrol cycle while understocked, not a refresh-based reroll.
reload(neutral);assert.equal(await confirmed(BAM,'king-trail'),5);fight(5);assert.equal(ore(get(),BAM),1);
assert(get().setSuppression(5));get().tick(224);note('insufficient-earned-time',row(BAM,'king-trail').facts.reason==='patrol-still-working');
get().tick(1);assert.equal(get().towerInk.suppressionSeconds,225);assert(!((await watch(BAM,'king-trail',false)).ok));
get().saveNow();const beforePatrol=byteSave();assert.equal(saved().towerInk.suppressionSeconds,225);assert.equal(await confirmed(BAM,'king-trail'),5);const p2=fight(5,{repeat:true});
assert.equal(get().towerInk.suppressionSeconds,0);assert.equal(ore(saved(),BAM),2);const afterPatrol=byteSave();reload(afterPatrol);
get().tick(225);note('paid-patrol-does-not-repeat-at-capacity',!row(BAM,'king-trail').actions[0].enabled);
get().saveNow();
report.patrol={battle:compact(p2),before:225,remaining:0,stockBefore:1,stockAfter:2,again:row(BAM,'king-trail').facts.reason};
reload(beforePatrol);await confirmed(BAM,'king-trail');setNow(clock+76000);const exp=fight(5);assert(exp.result.won);assert.equal(ore(get(),BAM),1);note('expired-patrol-consent-is-not-rolled-forward',get().towerInk.suppressionSeconds===225);setNow(clock);
reload(beforePatrol);await confirmed(BAM,'king-trail');get().tick(300);assert.equal(get().towerInk.suppressionSeconds,225);
// The native passive clock also gathered one grass. Pay the real bamboo recipe to restore
// the pre-quote count: visible stock, timer and active target now match, but this is a later cycle.
if(ore(get(),BAM)===2){const forge=E.createOriginalApi23(get);const q=forge.previewOriginalAction23({type:'growth',action:{kind:'smith',species:BAM,method:'field',keep:'all'}});assert(q.ok&&forge.commitOriginalAction23(q.ticket,{deliberate:true}).ok);}
assert.equal(ore(get(),BAM),1);fight(5);
note('advanced-world-cycle-cannot-reuse-consent-on-same-visible-timer',ore(get(),BAM)===1&&get().towerInk.suppressionSeconds===225);
reload(neutral);await confirmed(BAM,'king-trail');const interrupted=fight(5,{abort:true});note('abandon-no-settlement-no-parcel',!interrupted.accepted&&ore(get(),BAM)===0);
reload(neutral);await confirmed(BAM,'king-trail');const bad=fight(5,{quota:true});note('failed-write-keeps-launch-receipt-and-stock',!bad.accepted&&ore(get(),BAM)===0&&ore(saved(),BAM)===0);
reload(neutral);await confirmed(BAM,'king-trail');reload(neutral);fight(5);note('archive-epoch-invalidation-no-parcel',ore(get(),BAM)===0);
reload(neutral);await confirmed(BAM,'king-trail');fight(1);fight(5);note('other-floor-consumes-no-opportunity',ore(get(),BAM)===0);
const species=Object.keys(E.ore),families=species.map(k=>{const rs=allIds(k);return {species:k,blank:rs.rows[0].facts.blank,rows:rs.rows.length,
 channels:[...new Set(rs.rows.map(r=>r.facts.source))],legal:rs.rows.filter(r=>r.actions[0].enabled).length};});
assert.equal(new Set(families.map(x=>x.blank)).size,6);assert.equal(families.length,7);
for(const mat of new Set(Object.values(E.ore)))assert(allIds(mat).rows.length);
report.sources={families,materialQueries:[...new Set(Object.values(E.ore))],availableIsNotDropProbability:true};
console.log(JSON.stringify({scope,king:report.king.map(x=>[x.mode,x.chosen.delta-x.ignored.delta]),comeback:rescued.herbs-control.herbs,reunion:optional.origin,
 nativeForge:produced.source,negatives:report.negative.length,digest:hash(report)}));
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,1)+'\n');
