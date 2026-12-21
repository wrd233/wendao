/** Wrong-inventory substitution, not 'free empty slot vs a new slot'.
 * One preregistered incumbent/policy; all real stock. Maintenance of the initial loadout is a sunk,
 * paid transaction shared in full by each branch. We never secretly boost the enemy to force harm. */
import assert from 'node:assert/strict';import {join,resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {E,read,put,hash,wood,item,held,families,get,mount,snap,tx,plan,tape,play,roster} from './engine.mjs';import {arms} from './stock.mjs';
const incumbent={silk_sword:'relic_wooden_sword',iron_cleaver:'relic_wooden_sword',venom_gourd:'relic_earth_seal',earth_seal:'relic_venom_gourd',jiuxiao_armor:'relic_zhoutian_robe',water_mirror:'relic_jiuxiao_armor'};
export function occupied(out,only=families){
 put(join(out,'occupied-plan.json'),{familyIncumbents:incumbent,rule:'all six authentic rarest sources, pre-existing alternative from same EXACT V21; +5 paid upkeep of incumbent BEFORE all arms, acknowledged sunk investment; 8 fixed boss floors 30..65 and 8 input policies, 0/1/2/3/4/5/6/7. Not natural rates.'});
 for(const family of only){
  const stamp=read(join(out,'stock.json')).found[family+'/2'],origin=read(join(out,stamp.path)).raw;const lab=arms(origin,stamp.id,stamp.seed,{lab:true,realm:4}).raw[0];
  mount(lab,stamp.seed);const initial=E.readLifetime(get());if(family==='water_mirror'){
   // Deliberately retain the false assumption discovered in R1: a gourd is NOT the mirror's incumbent.
   const wrong=initial.items.find(o=>o.species==='relic_venom_gourd'&&held(o));tx({type:'life',action:{kind:'equip',id:wrong.id}});const x=E.readTreasureChoices27(get(),{sourceId:stamp.id,keeperId:wood}).equip;
   assert(x.ok&&!x.displacedOriginals.includes(wrong.id));put(join(out,'occupied-cross-slot-refusal.json'),{gourd:wrong.id,gourdSlot:Object.entries(E.readLifetime(get()).slots).find(([k,v])=>v===wrong.id)[0],mirror:stamp.id,proposedSlot:x.targetSlot,displaced:x.displacedOriginals,negative:'cannot-claim-displacement'});mount(lab,stamp.seed);
  }
  const b=E.readLifetime(get()),old=b.items.find(o=>o.species===incumbent[family]&&held(o));assert(old&&old.id!==stamp.id);
  if(!Object.values(b.slots).includes(old.id))tx({type:'life',action:{kind:'equip',id:old.id}});
  const costs=[];for(let n=0;n<5;n++)costs.push(tx({type:'growth',action:{kind:'enhance',objectId:old.id}}));
  const pre=snap(),pick=E.readTreasureChoices27(get(),{sourceId:stamp.id,keeperId:wood}).equip;assert(pick.ok&&pick.displacedOriginals.includes(old.id),'precise previous-slot occupant required '+family+' '+JSON.stringify(pick));
  const f=arms(pre,stamp.id,stamp.seed),states=f.raw.map(s=>E.parseSave(s,JSON.parse(s).lastSavedAt)),rows=[];
  for(let floor=30;floor<=65;floor+=5)for(let p=0;p<8;p++){const plays=states.map((s,i)=>{const plan0=plan(p),st=E.makeHordeSetup(s,plan0,floor),body=i===1?stamp.id:wood;
   return {...play(st,tape(p,floor,0),body).sample,enemy:roster(st),start:hash(st)};});assert.equal(new Set(plays.map(s=>s.enemy)).size,1);
   rows.push({family,floor,p,id:stamp.id,facet:2,src:stamp.src,displaced:old.id,from:old.source,z:plays});}
  put(join(out,'occupied',family+'.json.gz'),{family,source:stamp,common:pre,heldOriginal:old,paidUpkeep:costs,commonWallet:f.budget,fork:f.raw,rows});console.log('occupied',family,rows.length,'wrong swap lost',rows.filter(r=>r.z[0].won&&!r.z[1].won).length);
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)occupied(resolve(process.argv[2]),process.argv.length>3?process.argv.slice(3):families);
