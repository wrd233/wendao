// Optional controlled exploration; console only. Pass the 04 V21 sample JSON.
import{engine}from'../../V8-22B/combat/api.mjs';import{readFile}from'node:fs/promises';
const E=await engine("export {compareOriginalTrial23} from './src/engine/equipmentJourney/lifetime/trial'");const data=JSON.parse(await readFile(process.argv[2])), s=E.parseSave(JSON.stringify(data.v21),1797631200000);
for(const realmIndex of [2,3,4,5,6]){let vals=[]; for(const floor of [1,5,10,15,16,20,25,30,35,36,39,40,41,45,49,50,51,55,56,57,58,59,60]){
 const t={...s,realmIndex},res=E.compareOriginalTrial23(t,t,{floor,plan:{form:'sword',stance:'A',auto:true},tape:[{tick:1,input:{type:'aim',x:1,y:0}}]});if(!res.ok)continue;
 const e=res.before.relicEvents.filter(e=>e.objectId===data.facts.id);
 vals.push([floor,res.before.result.ticks,res.before.result.reason,e.filter(e=>e.phase==='hit').length,e.filter(e=>e.phase==='miss').length,e.filter(e=>e.phase==='end'&&e.why==='arena-closed').length].join(':'));
 }console.log(realmIndex,vals.join(' '))}
