// The terminal quote is a refusal, not proof that a wealthy bamboo collector is permanently stuck.
// Take one preregistered original V21 (first world, old policy), no grants, no player profiles.
import assert from 'node:assert/strict';import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';import {join,resolve} from 'node:path';import {gunzipSync,gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';import {native} from './audit.mjs';import {wood} from './design.mjs';
const [mode,rootRaw,v]=process.argv.slice(2),root=resolve(rootRaw);assert(['--full','--check'].includes(mode)&&['base','candidate'].includes(v));
const folder=join(root,'supply',v),tar=join(folder,'proof.json');mkdirSync(folder,{recursive:true});const g=await native(root,v),raw=gunzipSync(readFileSync(join(root,v,'17-old','terminal.v21.json.gz'))).toString(),s0=JSON.parse(raw);const H=b=>createHash('sha256').update(b).digest('hex'),id='green_spirit_grass';
const events=JSON.parse(gunzipSync(readFileSync(join(root,v,'17-old','events.json.gz'))));assert.equal(events.snapshots.at(-1).sha,H(raw));
const get=g.store.getState,green=()=>get().herbs[id]??0,api=g.createOriginalApi23(get),request={type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:'field',keep:'all'}},quote=()=>api.previewOriginalAction23(request);
let time,stream;Date.now=()=>time;Math.random=()=>((stream=(Math.imul(stream,1664525)+1013904223)>>>0)/4294967296);
function start(){time=s0.lastSavedAt;stream=17;globalThis.localStorage.setItem(g.SAVE_KEY,raw);const s=g.saveSession.load();assert.equal(s.saveStatus,'ready');g.store.setState({...s.state,saveStatus:'ready',saveEpoch:get().saveEpoch+1});stream=17;return get();}
function tick(){time+=1000;get().tick(1);}
if(mode==='--full'){
 start();const initial={stones:get().spiritStones,grass:green(),uid:g.readLifetime(get()).slots.weapon};assert.equal(initial.uid,wood);assert.equal(initial.grass,0);const no=quote();assert(!no.ok&&no.reason==='materials');
 const alternatives=Object.keys(g.stocks).filter(species=>api.previewOriginalAction23({...request,action:{...request.action,species}}).ok);
 const source=g.readMaterialRoutes25(get(),id);let pos=null,oldPrice=get().spiritStones;
 outer:for(const [ri,row] of get().caveGrid.entries())for(const [ci,c] of row.entries())if(!c.buildingId&&get().placeCaveBuilding(ri,ci,'herb_plot')){pos=[ri,ci];break outer;}
 assert(pos,'free legal plot required (no replacement)');const growPlotCost=oldPrice-get().spiritStones;oldPrice=get().spiritStones;get().selectBuilding('herb_plot');get().selectSeed(id);get().clickCaveCell(...pos);
 assert.equal(get().caveGrid[pos[0]][pos[1]].farm?.herbId,id);const seedCost=oldPrice-get().spiritStones;let seconds=0;
 for(;seconds<1800&&green()===0;seconds++){tick();if(get().caveCare?.autoGather===false)get().tendCave({type:'gather'});}
 assert(green()>0);const atReady={stones:get().spiritStones,grass:green()};const ticket=quote();assert(ticket.ok);
 const res=api.commitOriginalAction23(ticket.ticket,{deliberate:true});assert(res.ok);const uid=res.receipt.target,book=g.readLifetime(get());assert(book.items.some(o=>o.id===uid&&o.species==='relic_wooden_sword'&&o.source==='smith:field:'+book.smith.n));assert(book.items.some(o=>o.id===wood));
 const end={stones:get().spiritStones,grass:green(),originals:book.items.length,id:uid};assert.equal(atReady.stones-end.stones,40);assert.equal(atReady.grass-end.grass,1);
 const replayBefore=g.serializeSave(get(),time),again=api.commitOriginalAction23(ticket.ticket,{deliberate:true});assert(again.ok&&again.duplicate);assert.equal(g.serializeSave(get(),time),replayBefore);
 const after=g.parseSave(replayBefore,time);assert(after&&g.readLifetime(after).items.some(o=>o.id===uid));writeFileSync(join(folder,'successful.v21.json.gz'),gzipSync(replayBefore));
 const firstGrassFarmProgress=get().caveGrid[pos[0]][pos[1]].farm.progressSec,firstSweepFrom=s0.sweepSerial,firstSweepTo=get().sweepSerial;
 start();for(let i=0;i<seconds;i++)tick();const waitOnly=quote(),controlGrass=green(),control=g.serializeSave(get(),time);writeFileSync(join(folder,'no-plot.v21.json.gz'),gzipSync(control));
 let waitPurchase=null;if(waitOnly.ok){const b=get().spiritStones,gr=green();const accepted=api.commitOriginalAction23(waitOnly.ticket,{deliberate:true});assert(accepted.ok&&g.readLifetime(get()).items.some(o=>o.id===accepted.receipt.target));assert.equal(get().spiritStones,b-40);assert.equal(green(),gr-1);
  const post=g.serializeSave(get(),time);writeFileSync(join(folder,'no-plot-purchase.v21.json.gz'),gzipSync(post));waitPurchase={id:accepted.receipt.target,stones:get().spiritStones,grass:green(),sha:H(post)};}
 // Fixed ten-minute opportunity, chosen before inspecting its outcome. Track actual completed garden work,
 // not the first herb from any cause. Other idle systems remain on in BOTH branches.
 const timely=[];for(const plant of [false,true]){start();if(plant){assert(get().placeCaveBuilding(...pos,'herb_plot'));get().selectBuilding('herb_plot');get().selectSeed(id);get().clickCaveCell(...pos);}
 let pr=0;const wraps=[];for(let i=1;i<=600;i++){tick();if(plant){const next=get().caveGrid[pos[0]][pos[1]].farm.progressSec;
  if(next<pr)wraps.push(i);pr=next;} }const t=g.serializeSave(get(),time);const arm=plant?'garden':'no-garden';writeFileSync(join(folder,arm+'-600s.v21.json.gz'),gzipSync(t));timely.push({arm,seconds:600,grass:green(),lastSweep:get().sweepSerial,wraps,sha:H(t)});}
 const data={classification:'one-native-endgame-input-shortage-not-incidence',seed:17,v,source:H(raw),start:{stones:initial.stones,grass:initial.grass,id:initial.uid,woodRefusal:no.reason},alternatives,terrain:{pos,growPlotCost,seedCost,nominalWork:source.crop.growthWork,observedFirstAnyGrassSeconds:seconds,firstGrassFarmProgress,firstSweepFrom,firstSweepTo},atReady,end,endSHA:H(replayBefore),control:{sameSeconds:seconds,grass:controlGrass,quote:waitOnly.ok?'available':waitOnly.reason,sha:H(control),waitPurchase},timely,duplicate:true};
 writeFileSync(tar,JSON.stringify(data)+'\n');
}
const r=JSON.parse(readFileSync(tar)),s=gunzipSync(readFileSync(join(folder,'successful.v21.json.gz'))),c=gunzipSync(readFileSync(join(folder,'no-plot.v21.json.gz')));assert.equal(r.source,H(raw));assert.equal(r.v,v);assert.equal(r.seed,17);assert.equal(r.endSHA,H(s));assert.equal(r.control.sha,H(c));const ss=JSON.parse(s),cc=JSON.parse(c);assert.equal(ss.lastSavedAt,cc.lastSavedAt);assert.equal(ss.lastSavedAt,s0.lastSavedAt+r.terrain.observedFirstAnyGrassSeconds*1000);assert.equal(r.start.grass,0);assert.equal(r.start.woodRefusal,'materials');assert.equal(r.end.stones,ss.spiritStones);assert.equal(r.end.grass,ss.herbs[id]??0);assert.equal(r.control.grass,cc.herbs[id]??0);assert.equal(r.end.stones+40,r.atReady.stones);assert.equal(r.end.grass+1,r.atReady.grass);
if(r.control.waitPurchase){const p=gunzipSync(readFileSync(join(folder,'no-plot-purchase.v21.json.gz'))),q=JSON.parse(p);assert.equal(H(p),r.control.waitPurchase.sha);assert.equal(q.lastSavedAt,cc.lastSavedAt);assert.equal(q.spiritStones,cc.spiritStones-40);assert.equal(q.herbs[id]??0,(cc.herbs[id]??0)-1);assert(g.readLifetime(g.parseSave(p.toString(),q.lastSavedAt)).items.some(o=>o.id===r.control.waitPurchase.id));}
 for(const t of r.timely){const b=gunzipSync(readFileSync(join(folder,t.arm+'-600s.v21.json.gz'))),q=JSON.parse(b);assert.equal(H(b),t.sha);assert.equal(q.lastSavedAt,s0.lastSavedAt+600000);assert.equal(q.herbs[id]??0,t.grass);assert(g.parseSave(b.toString(),q.lastSavedAt));}
 assert(g.readLifetime(g.parseSave(s.toString(),ss.lastSavedAt)).items.some(o=>o.id===r.end.id));console.log(JSON.stringify(r));
