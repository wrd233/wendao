// Check real early-journey source, actual zero-byte cut, observed reachability and intact wallets.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const hash=v=>createHash('sha256').update(v).digest('hex'), file=p=>fs.readFileSync(p),read=p=>JSON.parse(file(p)),eq=assert.deepStrictEqual;
export function verifyEarly27(root,phase){
 const base=path.join(root,phase+'-first-entry'),data=file(path.join(base,'early.v21.json')),actual=file(path.join(root,'base','desktop-17','04-return.v21.json'));eq(hash(data),hash(actual),'not the same early-room checkpoint');const rows=[];
 const wallet=s=>[s.spiritStones,s.relicEssence,s.herbs,s.ownedRelics,s.bestTowerWave,s.towerInk,s.relicLifetime??null,s.awardReceipts??null],initial=JSON.parse(actual),assets=paths=>({panel:paths.some(q=>/\/CombatPanel-[^/]+\.js$/.test(q)),arena:paths.some(q=>/\/InkDuel-[^/]+\.js$/.test(q)),prep:paths.some(q=>/\/TowerPreparation-[^/]+\.js$/.test(q))});
 assert.equal(initial.towerInk.bouts,0);assert(initial.unlockedMeridians.includes('qi_1'));
 for(const d of ['desktop','phone'])for(const t of ['immediate','settled']){
  const dir=path.join(base,d+'-'+t),q=read(path.join(dir,'receipt.json'));eq([q.dev,q.when,q.start,q.completedObservation,q.backGate],[d,t,hash(actual),true,true]);eq(assets([...q.cacheBefore,...q.servedBefore]),q.preloaded);
  eq(q.physicalCut.sentBytes,0);eq(q.physicalCut.servedDuringCut,[]);assert(q.inputs.every(a=>a[1]&&a[2]===(d==='phone'?'touch':'mouse')));assert(q.inputs.some(a=>a[0]==='reconnected'));
  assert(q.checkpoints.length>=5);
  for(const k of q.checkpoints){const s=file(path.join(dir,k.label+'.v21.json'));eq(k.store,hash(s));eq(k.photo,hash(file(path.join(dir,k.label+'.jpg')))); const g=JSON.parse(s);eq(g.towerInk.bouts,k.bouts);eq(g.bestTowerWave,k.best);
   if(!q.combat)eq(wallet(g),wallet(initial),'failed route changed budget or participation');if(k.label.startsWith('01-')||k.label.startsWith('02-'))eq(k.online,false);}
  // Do not turn an offline shell or a preloaded panel into a successful first battle.
  if(!q.route)eq([q.combat,q.settled],[false,false]);if(!q.combat)eq(q.settled,false);
  if(q.settled)assert(q.checkpoints.some(k=>k.label==='03-offline-result'&&k.bouts>0));eq(q.checkpoints.at(-1).label,'05-online-gate-restored');
  rows.push({d,t,warm:q.preloaded,offlineHome:q.hub,firstGate:q.route,battle:q.combat,settled:q.settled,originSent:q.physicalCut.sentBytes,reconnectedGate:q.backGate,errors:q.errors.length,captured:q.checkpoints.length,receipt:hash(file(path.join(dir,'receipt.json')))});
 }
 return rows;
}
