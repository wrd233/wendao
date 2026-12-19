// Synthetic quota failure inside ONE isolated localStorage. All slot changes still go through production rules.
import assert from 'node:assert/strict';import {writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
export async function testFault({p,dir,seed,key,path,click,snap,before,read}){
 assert.equal(seed,17);const sha=s=>createHash('sha256').update(s).digest('hex');
 await p.evaluate(k=>{const f=Storage.prototype.setItem;window.__quotaReasons=[];Storage.prototype.setItem=function(n,v){if(n===k){window.__quotaReasons.push([n,String(v).length]);throw new DOMException('isolated quota test','QuotaExceededError');}return f.call(this,n,v);};},key);
 await click('[data-trial=equip]','诱发沙箱写盘拒绝；正式战果按钮');await p.waitForSelector('.trial-battle [role=alert]');
 const failed=await read();const row={before:sha(before.raw),after:sha(failed.raw),slotBefore:before.live.relicLifetime.slots.weapon,slotAfter:failed.live.relicLifetime.slots.weapon,
  speciesAfter:failed.live.equippedBySlot.weapon,status:failed.live.saveStatus,quotaAttempts:await p.evaluate(()=>window.__quotaReasons),message:await p.locator('.trial-battle [role=alert]').innerText()};
 await snap('10-refused');assert.equal(failed.live.saveStatus,'unavailable');assert(row.quotaAttempts.length>0);
 assert.equal(row.after,row.before,'write failure changed localStorage');assert.equal(row.slotAfter,row.slotBefore,'memory original slot published on failed write');
 assert.equal(row.speciesAfter,before.live.equippedBySlot.weapon,'memory species published on failed write');assert(!await p.locator('[data-trial=retry]').isVisible());
 await p.reload();await p.waitForSelector('.hub-quest-slip');const restored=await read();row.recovered={status:restored.live.saveStatus,id:restored.live.relicLifetime.slots.weapon,balance:restored.live.spiritStones};assert.equal(row.recovered.status,'ready');assert.equal(row.recovered.id,row.slotBefore);
 // The transient test exception has been removed by the real document reload. Open the public Store, not an invented receipt or a replacement save.
 row.retrySucceeded=await p.evaluate(async({path})=>{const m=await import('/'+path);const w=Object.values(m).find(x=>typeof x?.getState==='function'&&typeof x.getState().beginInk==='function');return w.getState().equipRelicSlot('weapon','relic_silk_sword');},{path});assert.equal(row.retrySucceeded,true);
 const after=await read();assert.equal(after.live.saveStatus,'ready');assert.equal(after.live.relicLifetime.slots.weapon,'r1');assert.equal(JSON.parse(after.raw).relicLifetime.slots.weapon,'r1');assert.equal(after.live.spiritStones,before.live.spiritStones);assert.deepEqual(after.live.relicLifetime.items.map(i=>i.used),before.live.relicLifetime.items.map(i=>i.used));
 row.recovered.retry={kind:'public production Store action; not a second UI confirmation',slot:after.live.relicLifetime.slots.weapon,species:after.live.equippedBySlot.weapon,paidSlot:JSON.parse(after.raw).relicLifetime.slots.weapon,uses:after.live.relicLifetime.items.map(i=>i.used)};await snap('11-restored-and-accepted');writeFileSync(dir+'/write-failure.json',JSON.stringify(row,null,2)+'\n');
}
