// From repo root: node docs/development/V8-21B/item-catalog-audit.mjs
// Read only. No server, save keys, file writes, or live player fixtures.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const entry = [
  "export { listItemCatalog, getItemIdentity, getMarketItemIdentity } from './src/engine/itemCatalog';",
  "export { getItemAvailability } from './src/engine/itemAvailability';",
  "export { createInitialState } from './src/engine/saveEngine';",
  "export { equipRelicSlot } from './src/engine/gearSetEngine';",
  "export { RELICS } from './src/data/relicsAndTechniques';",
  "export { REALMS } from './src/data/realms';",
  "export { CURATED_OPTION_MAP } from './src/engine/curatedPickEngine';",
  "export { BAZAAR_PRODUCT_MAP } from './src/data/bazaar';",
].join('\n');
const root=fileURLToPath(new URL('../../../',import.meta.url));
const {outputFiles}=await build({stdin:{contents:entry,resolveDir:root},write:false,bundle:true,format:'esm',platform:'node'});
const m=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const all=m.listItemCatalog(),byKind={},bySlot={};
for(const item of all){byKind[item.kind]=(byKind[item.kind]??0)+1;if(item.kind==='relic')bySlot[item.slot]=(bySlot[item.slot]??0)+1;}
assert.equal(byKind.relic,49);
assert.deepEqual(bySlot,{weapon:14,artifact:13,ornament:11,armor:11});
const options=Object.values(m.CURATED_OPTION_MAP);
for(const o of options)assert.equal(m.getItemIdentity(o.kind,o.targetId)?.curatedOptionId,o.id);
const available=m.listItemCatalog('relic').filter(i=>i.curatedOptionId);
assert.equal(available.length,37);
const coveredOffers=Object.values(m.BAZAAR_PRODUCT_MAP);
for(const p of coveredOffers){const o=m.getMarketItemIdentity(p.id);assert.ok(o?.offer && (o.queuesChoice||o.receipt));}
const signatures=[];let pairs=0;
for(const realm of m.REALMS) for(const trial of [null,'lone_sword']) {
  const s={...m.createInitialState(1780000000000),realmIndex:realm.index,daoTiers:{gear_soul:4},
    ownedRelics:m.RELICS.map(r=>r.id),trials:{completed:[],activeId:trial}};
  const before=JSON.stringify(s);
  for(const item of m.RELICS){
    const {equip}=m.getItemAvailability(s,'relic',item.id);
    for(const offer of [equip.native,equip.natal]){
      const actual=!!m.equipRelicSlot(s,offer.slot,item.id);
      assert.equal(offer.canEquip,actual,[realm.index,trial,item.id,offer.slot].join('/'));
      signatures.push([realm.index,trial,item.id,offer.slot,actual,offer.wouldReplace]);pairs++;
    }
  }
  assert.equal(JSON.stringify(s),before);
}
const named={};
for(const id of ['wooden_sword','silk_sword','iron_cleaver','jiuxiao_armor','shennian_mask','danhuo_robe','qingming_case','qingming_robe','qingming_mark']){
  const {name,slot,archetype,rarity}=m.getItemIdentity('relic','relic_'+id);named['relic_'+id]={name,slot,archetype,rarity};
}
console.log(JSON.stringify({schema:1,catalogSize:all.length,byKind,bySlot,curatedRelics:available.length,
  distinctCuratedOptions:options.length,shopProducts:coveredOffers.length,realmCount:m.REALMS.length,slotChecks:pairs,
  mismatches:0,slotResultSha256:createHash('sha256').update(JSON.stringify(signatures)).digest('hex'),named},null,2));
