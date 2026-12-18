// Generates source locations on the checkout being tested, not a permanent price/recipe copy.
// A syntactic write/patch is an investigation lead; it is NOT counted as money received.
import {readFileSync,readdirSync} from 'node:fs';
import {join,relative} from 'node:path';
import ts from 'typescript';
const e='src/engine/',w='src/store/worldStore.ts';
const fields={
 'wallet:qi':'qi','wallet:spirit':'spirit','wallet:spiritStones':'spiritStones','wallet:relicEssence':'relicEssence',
 'wallet:immortalSeekTokens':'immortalSeekTokens','wallet:timeDew':'timeDew','wallet:daoEssence':'daoEssence',
 'wallet:talentPoints':'talentPoints','wallet:heavenShards':'heavenShards','wallet:starCoreShards':'starCoreShards',
 'wallet:reforgeStones':'reforgeStones','wallet:deductionPoints':'deductionPoints','wallet:immortalSource':'immortalSource',
 'wallet:daoFruits':'daoFruits','wallet:starDust':'starDust','wallet:fragments':'fragments','wallet:memoirs':'memoirs','wallet:faith':'faith',
 'charge:heartDemon':'heartDemon','charge:pillToxicity':'pillToxicity','charge:bossBreakStacks':'bossBreakStacks',
 'credit:freeRerolls':'freeRerolls','credit:recruitRefreshes':'freeRecruitRefreshes','fragment:gatheringEmbers':'embers',
 'legacy:*':'sectLegacySupplies','credit:legacyStar:*':'legacyStars','credit:legacyRefine:*':'legacyRefine',
 'herb:*':'herbs','pill:*':'pills','seed:*':'seeds','scroll:*':'scrolls','blueprint:*':'blueprints','chest:*':'longevityChests',
 'original:*':'relicLifetime','core:*':'pocketCores','favor:*':'favor','right:pendingCuratedPicks':'queuedCuratedPicks',
 'counter:arenaPrestige':'defeatedMasters','counter:bodyTemperExp':'bodyTemperExp','counter:pillRefinedEssence':'pillRefinedEssence',
 'origin:combinedFinePills:*':'combinedFinePills','charge:timeWarpRemainingSec':'timeWarpRemainingSec',
 'remainder:bankedLoot':'bankedLoot','remainder:caveStone':'caveStoneCarry','remainder:dispatchStone':'dispatchStoneCarry',
 'reserved:alchemyBatch':'batch','entitlement:techniqueManuals':'techniqueManuals',
 'entitlement:curio:*':'ownedCurios','entitlement:starCore:*':'ownedStarCores','entitlement:spiritFire:*':'spiritFires',
};
const substitutions={heavenShards:'heavenShards',recruitRefreshes:'freeRecruitRefreshes',pendingCuratedPicks:'queuedCuratedPicks'};
const readName=(n,f)=>{const a=ts.isComputedPropertyName(n)?n.expression.getText(f):n.getText(f);return a.replace(/^[\x27"]|[\x27"]$/g,'').replace(/^K_/,'');};
function walk(root){return readdirSync(root,{withFileTypes:true}).flatMap(d=>d.isDirectory()?walk(join(root,d.name)):[join(root,d.name)]);}
export function sourceMap(root,catalog){
 const refs=new Map(Object.values(fields).map(f=>[f,{reads:[],patches:[]}]));
 const readCounts={},writeCounts={};
 for(const base of ['src/engine','src/store']){
  for(const path of walk(join(root,base)).filter(x=>x.endsWith('.ts')&&!/\.test\.ts$|\/audit\w*\.ts$|materialFlow\.ts$/.test(x))){
   const file=relative(root,path);const src=readFileSync(path,'utf8'),f=ts.createSourceFile(file,src,ts.ScriptTarget.ESNext,true,ts.ScriptKind.TS);
   const note=(name,type,n)=>{const ref=refs.get(name);if(!ref)return;
     const dest=type==='reads'?readCounts:writeCounts;dest[name]=(dest[name]??0)+1;
     const rows=ref[type];
     if(!rows.some(x=>x.file===file)){const line=f.getLineAndCharacterOfPosition(n.getStart(f)).line+1;rows.push({file,line});}};
   const property=n=>ts.isPropertyAccessExpression(n)?readName(n.name,f):ts.isElementAccessExpression(n)&&n.argumentExpression?readName(n.argumentExpression,f):null;
   function visit(n){
    if(ts.isPropertyAssignment(n))note(readName(n.name,f),'patches',n);
    if(ts.isShorthandPropertyAssignment(n))note(readName(n.name,f),'patches',n);
    if(ts.isBinaryExpression(n)&&n.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&n.operatorToken.kind<=ts.SyntaxKind.LastAssignment){
      let p=n.left;while(ts.isPropertyAccessExpression(p)||ts.isElementAccessExpression(p)){note(property(p),'patches',n);p=p.expression;}}
    if(ts.isPropertyAccessExpression(n)||ts.isElementAccessExpression(n))note(property(n),'reads',n);
    ts.forEachChild(n,visit);
   }visit(f);
  }
 }
 const mapped=Object.entries(fields).map(([key,name])=>{
  const found=refs.get(name);
  if(!found.reads.length||!found.patches.length)throw Error('material.source-map.missing:'+key);
  return {key,field:name,readCount:readCounts[name],writeOrPatchCandidates:writeCounts[name],...found};
 });
 const knownResources=catalog.filter(x=>x.kind==='resource').map(x=>substitutions[x.id]??x.id);
 for(const r of knownResources)if(!Object.values(fields).includes(r)&&r!=='arenaPrestige')throw Error('material.source-map.registry:'+r);
 return {fields:mapped,materialFamilies:catalog.reduce((a,r)=>(a[r.kind]=(a[r.kind]??0)+1,a),{}),catalog,
 semantics:{count:'one source location per file, all occurrences counted; both reads and returned patches audited',
 sample:'source-map locations are not transaction evidence. Actual receipts and Store deltas are in material-transactions.json.',
 shared:'only main-save V21 balances. Independent books/run-local counters listed separately, never credited to the main wallet.'},
 companionBoundaries:[
  {file:e+'marketDao/pokerWorld.ts',basis:'independent market book and transient held wares; real credited stones enter main wallet on accepted settlement only'},
  {file:e+'caveDao/campaignBook.ts',basis:'local marks, talent stars and tower-building battle purse; only credited qi enters main wallet'},
  {file:e+'swordDeck/records.ts',basis:'local tomb/training and fight costs; no generic exchange for main-wallet stones'},
  {file:e+'starDao/model.ts',basis:'forecast record, not universal stock'},{file:e+'meridianDao/records.ts',basis:'separate practice evidence; no main-wallet credit'},
  {file:w,basis:'all main-state action writes must be re-read before attributing an amount'}]};
}
