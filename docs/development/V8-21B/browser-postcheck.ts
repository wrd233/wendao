// Node-side comparison with the real browser's own exported local snapshots.
// Never imports the game Store, renders a page or writes a save.
import assert from 'node:assert/strict';
import { previewArenaVictory, previewCuratedOption } from '../../../src/engine/treasurePreview';
import { previewLoadout } from '../../../src/engine/loadoutPreview';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GameState } from '../../../src/types/game';
import { parseSave } from '../../../src/engine/saveEngine';
const [dir,negative] = process.argv.slice(2);
if(!dir) throw Error('Expected the browser evidence directory');
function readState(label:string,tag:string):GameState {
  const raw=readFileSync(join(dir,label+'-'+tag+'.json'),'utf8');const s=parseSave(raw,1_798_471_800_000);
  if(!s)throw Error('Invalid V21: '+label+'/'+tag);return s;
}
function qty(s:GameState,kind:string,id:string) {
 switch(kind){case 'relic':return +s.ownedRelics.includes(id);case 'technique':return +s.unlockedTechniques.includes(id);case 'seed':return s.bazaar.seeds[id]??0;case 'blueprint':return s.bazaar.blueprints[id]??0;case 'codex':return +s.discoveredCodex.includes(id);default:throw Error('Unknown kind '+kind);}
}
const log:Record<string,unknown>[]=[];
function check(value:unknown,expected:unknown,where:string){assert.deepEqual(value,expected,where);}
for(const screen of ['desktop','phone']){
 const label=screen+'-gold';const start=readState(label,'start'),won=readState(label,'first-credit'),swapped=readState(label,'equip-confirmed'),repeat=readState(label,'repeat-credit');
 for(const [id,before,after] of [['first',start,won],['repeat',swapped,repeat]] as const){
   const preview=previewArenaVictory(before,'lu_qingsong');assert(preview);check(preview.fixed.resources.spiritStones,after.spiritStones-before.spiritStones,label+'.'+id+'.stones');
   check(preview.fixed.resources.immortalSeekTokens,after.immortalSeekTokens-before.immortalSeekTokens,label+'.'+id+'.tokens');
   check(preview.fixed.starCoresAdded,after.ownedStarCores.filter(x=>!before.ownedStarCores.includes(x)),label+'.'+id+'.cores');
   check(preview.fixed.prestige,id==='first'?12:0,label+'.'+id+'.prestige');check(preview.wasPending.headOptionIds,before.pendingCuratedPick?.optionIds??null,label+'.'+id+'.old-head');
   check(preview.newBox?.position??null,id==='first'?'head':null,label+'.'+id+'.new-box');if(id==='repeat')check(after.pendingCuratedPick?.optionIds,preview.wasPending.headOptionIds,label+'.repeat.same-head');
   log.push({label,id,stones:preview.fixed.resources.spiritStones,tokens:preview.fixed.resources.immortalSeekTokens,prestige:preview.fixed.prestige,cores:preview.fixed.starCoresAdded,newBox:preview.newBox?.position??null});
 }
 const plan={form:won.towerInk.form,stance:won.towerInk.stance,auto:won.towerInk.auto};
 const outfit=previewLoadout(won,{kind:'owned',id:'relic_iron_cleaver'},{floor:40,plan,arena:{masterId:'lu_qingsong'}});
 assert(outfit.status==='ready');check(outfit.slot,'weapon',label+'.outfit.slot');check(outfit.displaced,won.equippedBySlot.weapon,label+'.outfit.replaced');check(outfit.id,swapped.equippedBySlot.weapon,label+'.outfit.equipped');
 // Compare each saved chosen offer to its actual existing award button, not the art/rendering.
 for(const scenario of ['gold','original-gold','original-foundation','original-fire']){
  const key=screen+'-'+scenario;const pre=readState(key,'before-choice'),after=readState(key,'after-choice');const index=scenario==='original-foundation'?1:scenario==='original-fire'?2:0;
  const option=pre.pendingCuratedPick?.optionIds[index];assert(option);const projection=previewCuratedOption(pre,option);assert(projection);
  const {kind,targetId,resources,stockBefore,stockAfter,equipmentGrant}=projection;
  check(stockBefore,qty(pre,kind,targetId),key+'.stockBefore');check(stockAfter,qty(after,kind,targetId)+(negative==='--negative'?1:0),key+'.stockAfter');
  check(resources.relicEssence,after.relicEssence-pre.relicEssence,key+'.relicEssence');check(resources.heavenShards,after.gacha.heavenShards-pre.gacha.heavenShards,key+'.heavenShards');
  check(projection.codexAdded,after.discoveredCodex.filter(id=>!pre.discoveredCodex.includes(id)),key+'.codex');
  if(equipmentGrant)check(equipmentGrant.toStar,kind==='relic'?after.relicStars[targetId]:after.techniqueStars[targetId],key+'.stars');
  if(scenario!=='gold')check(projection.newAndWearable,scenario!=='original-foundation',key+'.wearable');
  log.push({label:key,option,targetId,kind,stockBefore,stockAfter,essence:resources.relicEssence,shards:resources.heavenShards,newAndWearable:projection.newAndWearable});
 }
}
writeFileSync(join(dir,'browser-contract-parity.json'),JSON.stringify({pass:true,log},null,2)+'\n');console.log(log.length,'browser to contract comparisons passed');
