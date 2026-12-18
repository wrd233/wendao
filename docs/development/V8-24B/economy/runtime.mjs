import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {isAbsolute,relative,resolve} from 'node:path'
const cwd=fileURLToPath(new URL('../../../../',import.meta.url))
if(typeof window!=='undefined'||typeof localStorage!=='undefined')throw Error('isolated Node required')
const exports=[
 ['src/engine/saveEngine','createInitialState,parseSave,serializeSave'],
 ['src/store/useGameStore','useGameStore'],['src/store/natalCraft','previewOriginalAction23,commitOriginalAction23,cancelOriginalAction23,readOriginalDebit24'],
 ['src/store/natalCraft/debits','settledResourceChanges24'],['src/engine/offlineEngine','calculateOfflineProgress'],
 ['src/engine/natalCraft/growth','applyGrowth'],['src/engine/natalCraft/growth/training','smithPrice24,trainingPrice24'],['src/engine/refiningEngine','refiningCosts'],['src/data/refining','REFINING_TIERS'],['src/engine/gearDepthEngine','natalUpgradeCost'],['src/engine/natalCraft/growth/economy','traditionalEconomy24'],
 ['src/engine/natalCraft/lifetime/core','readLifetime,body23'],['src/engine/gearDepthEngine','canDissolveRelic,dissolveIdleMinorRelics,dissolveIdleRelic,immortalReforgeQuote,reforgeCost'],
 ['src/engine/gachaEngine','grantTreasure,drawTreasurePool'],['src/engine/equipmentCollection','collectRelics'],
 ['src/engine/towerInk','runInkDuel'],['src/engine/towerFusion','makeHordeSetup,openInkFloor'],
 ['src/engine/progressionEngine','relicSpiritLevel'],['src/engine/modifierEngine','computeDerivedStats'],
 ['src/engine/gearSetEngine','activeGearSets'],['src/engine/swordDaoEngine','swordCombat'],
 ['src/engine/tribulationEngine','breakthroughGates'],['src/engine/prestigeEngine','resetMortalLife,canReincarnate'],
 ['src/data/heartDemon','IMMORTAL_RANKS,rankGateWave'],['src/data/realms','REALMS'],['src/data/relicsAndTechniques','RELIC_MAP,RELICS'],
 ['src/data/natalCraft/lifetimeGrowth/templates','stocks,ore'],['src/data/swordDao','SWORD_SPIRITS'],
 ['src/data/meridians','MERIDIAN_NODES'],['src/engine/questEngine','fixedRewardReady'],
 ['src/utils/random','seededRandom'],['docs/development/V8-21B/fixtures/browser-inputs','browserInputs,fixtureTime'],
 ['docs/development/V8-22B/identity/rites','prepareWorld']
].map(([p,k])=>'export {'+k+'} from "./'+p+'"').join('\n')
const built=await build({absWorkingDir:cwd,stdin:{contents:exports,resolveDir:cwd},bundle:true,format:'esm',platform:'node',target:'node24',write:false,define:{'import.meta.env.DEV':'false'},logLevel:'silent'})
export const e=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'))
export const {fixtureTime:T}=e,wood='relic_wooden_sword',old='old:'+wood,plan={form:'sword',stance:'A',auto:true}
export const s=()=>e.useGameStore.getState(),update=x=>e.useGameStore.setState(x)
export function mount(state){update({...state,saveStatus:'ready',soundEnabled:false,saveEpoch:s().saveEpoch+1,saveNow(){}})}
export let clock=T
export function now(t){clock=t;Date.now=()=>clock}
now(T)
export const sha=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex')
// The legacy V21 reader constructs a default entry with a random log ID even when the saved log replaces it.
 // An extra observation must never consume the real player's next draw in this isolated experiment.
export function reopen(raw,time=clock){
 const previous=Math.random
 try{Math.random=e.seededRandom(240231);return e.parseSave(raw,time)}finally{Math.random=previous}
}
export function save(state=s()){const v=e.serializeSave(state,clock);assert(reopen(v,clock),'V21 rejected');return v}
export const clone=state=>reopen(save(state),clock)
export const book=(state=s())=>e.readLifetime(state),get=(id=old,state=s())=>book(state).items.find(o=>o.id===id)
export function inventory(state=s()){const b=book(state);return {stones:state.spiritStones,spirit:state.spirit,essence:state.relicEssence,grass:state.herbs.green_spirit_grass??0,allHerbs:{...state.herbs},karma:state.heartDemon,fragments:state.sectLegacySupplies.fragments,reforgeStones:state.reforgeStones,held:b.items.filter(o=>o.owner==='self'&&o.phase!=='absent').length,bodies:b.items.filter(e.body23).length,
 journalRows:b.items.length,serial:b.smith?.n??0,misses:b.smith?.misses??0,species:state.ownedRelics.length,materialsSlots:Object.values(state.herbs).filter(n=>n>0).length,
 realm:state.realmIndex,tower:state.bestTowerWave,life:state.reincarnationCount+1,items:b.items.map(o=>[o.id,o.species,o.phase,o.holder])}}
export function tx(request){
 const before=s(),q=e.previewOriginalAction23(request)
 if(!q.ok)return {ok:false,reason:q.reason}
 const a=e.commitOriginalAction23(q.ticket,{deliberate:true});if(!a.ok)return {ok:false,reason:a.reason}
 const after=s();assert(e.commitOriginalAction23(q.ticket,{deliberate:true}).duplicate,'repeated paid action');assert.strictEqual(after,s(),'duplicate wrote')
 const delta=e.settledResourceChanges24(before,after)
 const settled=e.readOriginalDebit24(q.ticket);assert.deepEqual(settled?.changes,delta,'actual readback differs from receipt')
 return {ok:true,request,debit:delta,settled,receipt:a.receipt??null}
}
export const grow=(k,oid=old,x={})=>tx({type:'growth',action:{kind:k,objectId:oid,...x}})
export const life=(k,id=old,x={})=>tx({type:'life',action:{kind:k,id,...x}})
export function tower(floor){const op=s().beginInk(plan,floor);if(!op)return {floor,open:false}
 assert(s().launchInk(op));const r=e.runInkDuel(op);assert(s().settleInk(op,r))
 return {floor,open:true,won:r.won,ticks:r.ticks,hp:r.hp,reason:r.reason,tape:r.tape}}
export function fights(state,floors){
 return floors.map(floor=>{const op=e.makeHordeSetup(state,plan,floor),r=e.runInkDuel(op)
 return {floor,open:e.openInkFloor(state,floor),won:r.won,ticks:r.ticks,hp:r.hp,attack:op.player.attack,reason:r.reason,tape:r.tape}})
}
export function duel(){const d=s().createCultivationDuel('mirror');if(!d)return null
 let ticks=0;for(;ticks<22000&&!d.getHud().result;ticks++){const a=ticks/117;d.setPointerTarget({x:470+250*Math.cos(a),y:260+150*Math.sin(a)})
 if(ticks%48===0){d.castUltimate();d.triggerDash()}if(ticks%63===0)d.castStyleSkill();if(ticks%39===0)d.triggerParry();d.step()}
 return {ticks,result:d.getHud().result,opponent:d.challenger.id}}
export function strikes(kind){const key={ascension:'ascensionTrial',tribulation:'tribulation',inscribe:'refiningTrial'}[kind],cmd={ascension:'defendAscension',tribulation:'guardTribulation',inscribe:'defendRefinement'}[kind],moves=[]
 for(let i=0;i<32&&s()[key];i++){let tr=s()[key];s().tick(Math.max(0,tr.strikeTimeLeft-.25));tr=s()[key];if(!tr)break
 const before=s().spirit;s()[cmd]('spirit');if(!s()[key]?.guard)s()[cmd]('relic')
 const defended=s()[key];moves.push({strike:tr.strike,hp:tr.hp,guard:defended?.guard??null,spiritDebited:before-s().spirit})
 s().tick(s()[key].strikeTimeLeft+.000001)}
 return moves}
export function stats(state=s()){const d=e.computeDerivedStats(state);return {damage:d.swordDamage,attackSpeed:d.swordAttackSpeed,swordCount:d.swordCount,qi:d.qiPerSec,spiritRate:d.spiritPerSec,crit:d.critChance,poise:e.swordCombat(state).poise??null}}
export async function write(out,name,val){if(!out)return
 if(!isAbsolute(out)||!relative(cwd,resolve(out)).startsWith('..'))throw Error('provide an absolute external output directory')
 await mkdir(out,{recursive:true});await writeFile(resolve(out,name),JSON.stringify(val,null,2)+'\n')}
