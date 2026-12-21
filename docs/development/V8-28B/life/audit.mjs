import assert from 'node:assert/strict';
import {readFileSync,existsSync,lstatSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {short,long,policies,daysFor,capSeeds,D,born,wood} from './design.mjs';
import {targetMatches} from './engine.mjs';import {stamp} from './stamp.mjs';
const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
function ok(condition,code){if(!condition)throw new Error('LIFE28:'+code);}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const raw=p=>{ok(existsSync(p)&&lstatSync(p).isFile(),'missing-file:'+p.split('/').at(-1));return gunzipSync(readFileSync(p));};
const json=p=>JSON.parse(raw(p));
const held=o=>o.phase==='body'&&o.owner==='self'&&o.holder==='self';
export async function native(dir,v){
 const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,t)=>db.set(k,t),removeItem:k=>db.delete(k)};
 globalThis.localStorage=storage;globalThis.window={localStorage:storage,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
 const bin=join(dir,'bin',v+'.mjs');ok(existsSync(join(dir,v,'inputs.json')),'target-missing');targetMatches(bin,v);
 stamp(bin,join(dir,v),v);const g=await import(pathToFileURL(bin));g.inkSynth.enabled=false;return g;
}
// Query actual terminal affordability without advancing time, clearing pending interactions or paying.
function quotesAtTerminal(g,rawBytes,time){
 const previous=Date.now;Date.now=()=>time;try{
 const storage=globalThis.localStorage;storage.setItem(g.SAVE_KEY,rawBytes.toString());const loaded=g.saveSession.load();ok(loaded.saveStatus==='ready','prospect-reopen');
 g.store.setState({...loaded.state,saveStatus:'ready',saveEpoch:g.store.getState().saveEpoch+1});
 const get=g.store.getState,pay=g.createOriginalApi23(get),before=g.serializeSave(get(),time),onDisk=storage.getItem(g.SAVE_KEY),facts={field:{},directed:{}};
 for(const species of Object.keys(g.stocks))for(const method of ['field','directed']){
  const req={type:'growth',action:{kind:'smith',species,method,keep:'all',...(method==='directed'?{target:g.stocks[species][1]}:{})}};
  const q=pay.previewOriginalAction23(req);facts[method][species]=q.ok?'available':q.reason;
 }
 ok(g.serializeSave(get(),time)===before&&storage.getItem(g.SAVE_KEY)===onDisk,'prospect-no-debit');return facts;
 }finally{Date.now=previous;}
}
export function trajectory(g,dir,v,seed,policy,{keep=false}={}){
 const r=json(join(dir,'events.json.gz'));ok(r.v===2&&r.version===v&&r.seed===seed&&r.policy===policy&&r.origin===born(seed),'row-identity');const days=daysFor(seed);
 ok(r.days===days&&r.steps.world===days*D&&r.steps.active>0&&r.steps.active<r.steps.world,'elapsed-world');
 const labels=days===30?['fresh','day-1','day-7','day-14','terminal']:['fresh','day-1','day-7','day-14','day-30','day-60','terminal'];
 ok(eq(r.snapshots.map(s=>s.label),labels),'checkpoint-coverage');const V={};const diskHashes=[];
 let fresh,terminal,terminalBytes;for(const f of r.snapshots){
  ok(f.file===f.label+'.v21.json.gz','wrong-path');const bytes=raw(join(dir,f.file));ok(hash(bytes)===f.sha&&bytes.length===f.bytes,'save-sha');
  const parsed=JSON.parse(bytes);ok(parsed.schemaVersion===21&&parsed.lastSavedAt===born(seed)+f.at,'v21-clock');
  const s=g.parseSave(bytes.toString(),parsed.lastSavedAt);ok(s,'v21-refused');const b=g.readLifetime(s),items=b.items;
  ok(new Set(items.map(i=>i.id)).size===items.length&&items.length===f.inventory&&items.filter(held).length===f.held,'owner-count');
  ok(hash(items.map(o=>[o.id,o.species,o.source,o.phase,o.holder,o.aspect27??0]))===f.hash,'originals');
  ok(f.stones===s.spiritStones&&f.essence===s.relicEssence&&eq(f.herbs,s.herbs),'snapshot-wallet');
  ok(f.life===s.reincarnationCount+1&&f.realm===s.realmIndex&&f.frontier===s.bestTowerWave,'snapshot-route');
  ok(f.ledgerBytes===Buffer.byteLength(JSON.stringify(parsed.relicLifetime??{})),'ledger-size');
  if(f.label==='fresh'){fresh=s;ok(f.at===0&&g.worldSeed27(s)===r.key&&eq(s.caveLeylines.slice(0,3).map(o=>[o.row,o.col,o.kind]),r.terrain),'world-signature');}
  if(f.label==='terminal'){terminal=s;terminalBytes=bytes;ok(f.at===days*D,'terminal-clock');}
  diskHashes.push(f.sha); if(keep)V[f.label]=s;
 }
 const end=g.readLifetime(terminal),o=end.items.find(x=>x.id===wood),rEnd=r.end;
 ok(rEnd.stones===terminal.spiritStones&&rEnd.essence===terminal.relicEssence&&eq(rEnd.herbs,terminal.herbs),'terminal-wallet');
 ok(rEnd.rows===end.items.length&&rEnd.held===end.items.filter(held).length&&rEnd.floor===terminal.bestTowerWave&&rEnd.life===terminal.reincarnationCount+1&&rEnd.upper===terminal.ascensionCount,'terminal-state');
 ok(eq(rEnd.old,o&&[o.id,o.phase,o.holder,o.used,o.stars,o.enhance??0])&&eq(rEnd.scars,o?.scars.map(s=>s.choice)??[]),'terminal-old');
 ok(Number.isInteger(r.peak)&&r.peak>=Math.max(...r.snapshots.map(s=>s.inventory)),'peak');
 const paid=r.smiths.filter(x=>x.paid);for(const x of paid)ok(x.duplicate===true&&x.from-x.to===x.paid&&x.beforeHerb-x.afterHerb===x.units&&x.paid===({directed:80,field:40})[x.method]&&x.units===x.paid/40,'smith-charge');
 // Paid forges, repurchased projections, and new native tower wins are distinct exposure classes.
 const towers=r.drops.filter(x=>!x.seenBefore&&x.source.startsWith('tower:')),wild=towers.filter(x=>x.aspect===2);
 for(const d of r.drops)ok(d.at>=0&&d.at<=days*D&&Number.isInteger(d.aspect)&&d.aspect>=0&&d.aspect<=2&&typeof d.id==='string','drop');
 const buysBack=r.transfers.filter(x=>x.kind==='recovered-same-uid'&&x.id===wood);
 for(const x of buysBack)ok(x.from==='projection'&&x.to==='body'&&r.drops.some(d=>d.at===x.at&&d.id===wood&&d.prior==='projection'&&d.seenBefore),'return-receipt');
 const firstWild=wild[0]?.at??null,times=[0,...wild.map(x=>x.at),days*D],dry=Math.max(...times.slice(1).map((x,i)=>x-times[i]));
 const any=towers.filter(x=>x.aspect>0),firstAny=any[0]?.at??null,paidFirst=paid.filter(x=>x.aspect>0)[0]?.at??null;
 const opportunities=r.transfers.filter(x=>x.kind==='old-phase'&&x.to==='projection'&&x.id===wood),draws=r.ledger.filter(x=>x[2]==='seek-old-original'&&x[3]===true);
 const bought=buysBack.map(x=>{const d=draws.filter(z=>z[1]===x.life&&z[0]<=x.at),prior=opportunities.filter(z=>z.life===x.life&&z.at<=x.at).at(-1);
  ok(prior&&d.some(z=>z[0]===x.at&&z[5]==='native-drawTreasurePool'&&z[4].stones===-3000),'old-buyback-cost');
  return {life:x.life,at:x.at,id:x.id,paid:d.filter(z=>z[0]>=prior.at).reduce((n,z)=>n-(z[4].stones??0),0),retrained:r.oldUses.some(z=>z[0]>=x.at&&z[1]===x.life)};
 });
 const prospects=quotesAtTerminal(g,terminalBytes,terminal.lastSavedAt);
 const progress={};for(const [at,life,realm] of r.stages)if(life===1&&progress[realm]===undefined)progress[realm]=at;
 const active=r.trials.filter(x=>Array.isArray(x.before)),shown=active.filter(x=>x.equipped);
 for(const x of shown)ok(x.real===true&&x.gain===true,'same-opponent-accept');
 return {record:keep?r:undefined,V:keep?V:undefined,prospects,green:terminal.herbs.green_spirit_grass??0,herbWalletSHA:hash(Object.entries(terminal.herbs).sort(([a],[b])=>a.localeCompare(b,'en'))),seed,policy,days,key:r.key,terrain:hash(r.terrain),encounterOrder:hash(r.fightRows.map(x=>[x[0],x[7]])),events:hash([r.fightRows.map(x=>x.slice(0,7)),r.drops.map(x=>[x.life,x.species,x.source,x.aspect])]),v21:diskHashes.length,archive:hash(diskHashes),firstAny,firstPaidMark:paidFirst,firstWild,dry,naturalMarked:any.length,openScars:rEnd.scars.filter(v=>v==='open').length,oldProjected:opportunities.length,oldDraws:draws.length,oldDrawStones:draws.reduce((n,z)=>n-(z[4].stones??0),0),bought,falls:towers.length,wild:wild.length,field:paid.filter(x=>x.method==='field').length,directed:paid.filter(x=>x.method==='directed').length,smithRare:paid.filter(x=>x.aspect===2).length,refused:r.smiths.length-paid.length,peak:r.peak,terminalRows:rEnd.rows,stones:rEnd.stones,essence:rEnd.essence,ledgerBytes:rEnd.ledgerBytes,bestFloor:rEnd.floor,oldEnd:o?.phase??'missing',oldUses:o?.used??0,oldBack:buysBack.length,oldReused:r.oldUses.filter(x=>x[3]).length,histReactivations:r.transfers.filter(x=>x.kind==='weapon-seat'&&x.to===wood).length,seenOpponent:active.length,confirmed:shown.length,turnWin:active.filter(x=>!x.before[0]&&x.after[0]).length,turnLoss:active.filter(x=>x.before[0]&&!x.after[0]).length,progress,life:rEnd.life,activeMs:r.steps.active,worldDays:days};
}
function ledger(s,g){const b=g.readLifetime(s);return [s.spiritStones,s.herbs.green_spirit_grass,s.relicEssence,b.items.length,b.smith?.n??0]}
export function checkPressure(g,dir,root,v,seed){
 const r=json(join(dir,'pressure.json.gz')),base=raw(join(root,v,seed+'-old','day-1.v21.json.gz'));ok(r.version===v&&r.seed===seed&&r.from===hash(base)&&r.classification==='pressure-fork-grown-from-day1-old-not-natural-incidence','pressure-source');
 const parse=b=>{const s=JSON.parse(b);return g.parseSave(b.toString(),s.lastSavedAt)};
 const home=parse(base);ok(!!home&&eq(ledger(home,g),r.start),'pressure-initial');
 const full=raw(join(dir,'full.v21.json.gz')),s=parse(full);ok(s&&hash(full)===r.atCapSHA&&eq(ledger(s,g),r.atCap)&&r.atCap[3]===384,'pressure-cap');
 const book=g.readLifetime(s),items=book.items,known=new Set(g.readLifetime(home).items.map(x=>x.id));let prev=r.start;
 const n=384-r.start[3],candidate=v==='candidate';ok(r.records.length===n+(candidate?1:0),'pressure-count');
 for(const rec of r.records.slice(0,n)){const [id,origin,innate,aspect,old,fresh]=rec;ok(eq(old,prev)&&eq(fresh,[old[0]-40,old[1]-1,old[2],old[3]+1,old[4]+1]),'pressure-debit');const obj=items.find(o=>o.id===id);
  ok(!known.has(id)&&origin==='smith:field:'+fresh[4]&&obj?.source===origin&&obj.innate===innate&&(obj.aspect27??0)===aspect,'pressure-original');known.add(id);prev=fresh;}
 ok(eq(prev,r.atCap)&&r.locked==='collection-full','pressure-end');const a=r.outcome,o=items.find(x=>x.id===a.selected),sib=items.find(x=>x.id===a.other);const identity=z=>[z.species,z.form,z.aspect27??0,z.innate].join('/');
 ok(o&&sib&&o.id!==sib.id&&a.selected!==wood&&identity(o)===identity(sib)&&a.identity===identity(o),'pressure-sibling');
 if(candidate){const after=raw(join(dir,'restored.v21.json.gz')),state=parse(after),last=r.records.at(-1),x=r.atCap;ok(state&&a.release&&a.regain&&hash(after)===a.endSHA&&a.rebate===2,'pressure-recovered');
 const f=g.readLifetime(state).items;ok(!f.some(z=>z.id===o.id)&&f.some(z=>z.id===sib.id)&&f.some(z=>z.id===a.newId)&&!known.has(a.newId)&&last[0]===a.newId,'pressure-owner');
 ok(eq(last[4],[x[0],x[1],x[2]+2,383,x[4]])&&eq(a.after,[x[0]-40,x[1]-1,x[2]+2,384,x[4]+1])&&eq(last[5],a.after)&&eq(ledger(state,g),a.after),'pressure-final-wallet');
 }else ok(!a.regain&&!a.release&&a.legacyAllows===false&&eq(a.after,r.atCap),'baseline-safe-refusal');
 return {seed,receipts:r.records.length,released:a.release,capBytes:full.length,rareAtCap:items.filter(z=>(z.aspect27??0)===2).length,selected:a.selected,other:a.other,replacement:a.newId??null,pressureOnly:true};
}
export function checkStance(g,dir,root,v,seed,policy){
 const r=json(join(dir,seed+'-'+policy+'.json.gz')),bytes=raw(join(root,v,seed+'-'+policy,'day-7.v21.json.gz'));ok(r.seed===seed&&r.v===v&&r.policy===policy&&r.source===hash(bytes),'stance-source');
 const s=JSON.parse(bytes),state=g.parseSave(bytes.toString(),s.lastSavedAt),book=g.readLifetime(state),seats=new Set(Object.values(book.slots)),seen=new Set(),ids=book.items.filter(o=>{const k=o.species+'/'+(o.aspect27??0);if(!held(o)||!o.aspect27||seats.has(o.id)||seen.has(k))return false;seen.add(k);return true}).map(x=>x.id);
 ok(eq(ids,r.eligible)&&r.floor===Math.min(100,state.bestTowerWave+1)&&r.rows.length===2*ids.length,'stance-domain');
 for(let i=0;i<r.rows.length;i++){const x=r.rows[i];ok(x.id===ids[Math.floor(i/2)]&&x.stance===(i%2?'B':'A'),'stance-slot');if(!x.blocked)ok(x.live.length===2&&x.live.every((z,j)=>z.accepted&&z.won===[x.before,x.after][j][0]&&z.ticks===[x.before,x.after][j][1]&&z.remainingHp===[x.before,x.after][j][2]&&z.enemyHp===[x.before,x.after][j][3]),'stance-store');}
 const arms=r.rows.filter(x=>!x.blocked);return {seed,policy,offered:r.rows.length,settlements:2*arms.length,blocked:r.rows.filter(x=>x.blocked).length,lossToWin:arms.filter(x=>!x.before[0]&&x.after[0]).length,winToLoss:arms.filter(x=>x.before[0]&&!x.after[0]).length};
}
const q=(a,p)=>{const s=[...a].sort((l,r)=>l-r);return s.length?s[Math.floor((s.length-1)*p)]:null},qs=a=>({p10:q(a,.1),p50:q(a,.5),p90:q(a,.9),min:q(a,0),max:q(a,1)}),sum=(rows,k)=>rows.reduce((x,r)=>x+r[k],0);
export function summarize(rows){
 const out={};for(const policy of policies)for(const d of [30,90]){
  const R=rows.filter(r=>r.policy===policy&&r.days===d);if(!R.length)continue;
  const worstDry=R.reduce((a,b)=>a.dry>=b.dry?a:b),low=R.reduce((a,b)=>a.stones<=b.stones?a:b);
  out[policy+'-'+d]={routes:R.length,actualEventSignatures:new Set(R.map(r=>r.events)).size,actualEncounterOrders:new Set(R.map(r=>r.encounterOrder)).size,firstNaturalMarkSeen:R.filter(r=>r.firstAny!==null).length,firstNaturalMarkDaysConditional:qs(R.filter(r=>r.firstAny!==null).map(r=>r.firstAny/D)),initialPaidMarkSeen:R.filter(r=>r.firstPaidMark!==null).length,firstPaidMarkDaysConditional:qs(R.filter(r=>r.firstPaidMark!==null).map(r=>r.firstPaidMark/D)),totalFirstNaturalMarked:sum(R,'naturalMarked'),firstWildSeen:R.filter(r=>r.firstWild!==null).length,firstWildDaysConditional:qs(R.filter(r=>r.firstWild!==null).map(r=>r.firstWild/D)),dryIncludingCensorDays:qs(R.map(r=>r.dry/D)),towerFirsts:sum(R,'falls'),towerRare:sum(R,'wild'),paidField:sum(R,'field'),paidDirected:sum(R,'directed'),paidRare:sum(R,'smithRare'),blockedPlans:sum(R,'refused'),wealthStones:qs(R.map(r=>r.stones)),greenSpiritGrass:qs(R.map(r=>r.green)),terminalWoodMaterialNotCash:R.filter(r=>r.stones>=40&&r.prospects.field.relic_wooden_sword==='materials').length,terminalAnyAlternativeWhenWoodDry:R.filter(r=>r.stones>=40&&r.prospects.field.relic_wooden_sword==='materials'&&Object.values(r.prospects.field).includes('available')).length,terminalAllFieldUnavailable:R.filter(r=>!Object.values(r.prospects.field).includes('available')).length,fieldPreviewReasons:R.flatMap(r=>Object.values(r.prospects.field)).reduce((m,reason)=>(m[reason]=(m[reason]??0)+1,m),{}),essence:qs(R.map(r=>r.essence)),natPeak:qs(R.map(r=>r.peak)),naturalAt384:R.filter(r=>r.peak>=384).length,ledgerBytes:qs(R.map(r=>r.ledgerBytes)),projectedOldOpportunities:sum(R,'oldProjected'),oldBack:sum(R,'oldBack'),oldActuallyUsedFollowingBuyback:R.flatMap(r=>r.bought).filter(b=>b.retrained).length,oldSearchPaidDraws:sum(R,'oldDraws'),oldSearchCosts:sum(R,'oldDrawStones'),oldBuybackPaidConditional:qs(R.flatMap(r=>r.bought).map(b=>b.paid)),oldReturnedUseEvents:sum(R,'oldReused'),endOldHeld:R.filter(r=>r.oldEnd==='body').length,orderedAppraisals:sum(R,'seenOpponent'),realEquipFights:sum(R,'confirmed'),lossToWin:sum(R,'turnWin'),wrongToLoss:sum(R,'turnLoss'),lives:qs(R.map(r=>r.life)),activeMinutes:qs(R.map(r=>r.activeMs/60000)),worstDry:{seed:worstDry.seed,days:worstDry.dry/D},poorest:{seed:low.seed,stones:low.stones}};
 }return out;
}
export async function check(root,{sample=false,support=true}={}){
 const group={},supports={};for(const v of ['base','candidate']){
  const g=await native(root,v),rows=[];for(const seed of sample?[short[0]]:[...short,...long])for(const policy of sample?['old']:policies)rows.push(trajectory(g,join(root,v,seed+'-'+policy),v,seed,policy));
  const keys=new Map(),terr=new Map();for(const row of rows){if(keys.has(row.seed))ok(keys.get(row.seed)===row.key&&terr.get(row.seed)===row.terrain,'world-policy-crossing');keys.set(row.seed,row.key);terr.set(row.seed,row.terrain);}
  ok(new Set(keys.values()).size===keys.size&&new Set(terr.values()).size===terr.size,'world-collision');group[v]=rows;
  if(support){const aux={pressure:[],stance:[]};for(const s of sample?[capSeeds[0]]:capSeeds)aux.pressure.push(checkPressure(g,join(root,'pressure',v,''+s),root,v,s));for(const s of sample?[short[0]]:[...short,...long])for(const p of sample?[]:['balance','hunt'])aux.stance.push(checkStance(g,join(root,'stance',v),root,v,s,p));supports[v]=aux;}
 }
 const delays={};for(let i=0;i<group.base.length;i++){const a=group.base[i],b=group.candidate[i];ok(a.seed===b.seed&&a.key===b.key&&a.terrain===b.terrain&&a.policy===b.policy,'paired-world');for(const stage of Object.keys(a.progress)){const k=a.policy+':'+a.days+':'+stage;const v=b.progress[stage];const e=delays[k]??={ms:[],missing:0};if(v===undefined){e.missing++;continue}e.ms.push(v-a.progress[stage]);}}
 const result={classification:sample?'smoke-one-world-not-cohort':'native-policy-pair-all-prespecified',baselineAndCandidate:Object.fromEntries(Object.entries(group).map(([v,r])=>[v,{routes:r.length,worlds:new Set(r.map(x=>x.key)).size,archives:sum(r,'v21'),sourceClosure:JSON.parse(readFileSync(join(root,v,'inputs.json'))).closure,groups:summarize(r)}])),pairedRealmTimeChanges:Object.fromEntries(Object.entries(delays).map(([k,e])=>[k,{paired:e.ms.length,missing:e.missing,deltaMs:qs(e.ms)}])),supports,individual:group};return result;
}
