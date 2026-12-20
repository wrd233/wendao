import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join,relative,isAbsolute,sep} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
const args=process.argv.slice(2), opt=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback
const root=resolve(opt('--source',process.cwd())),seed=Number(opt('--seed',17)),play=opt('--policy','keep'),out=opt('--out')
assert(Number.isSafeInteger(seed)&&seed>=0&&['keep','try','directed','mixed'].includes(play))
assert(isAbsolute(out??'') && relative(root,out).startsWith('..'+sep),'fresh, external absolute --out required')
await mkdir(out,{recursive:false})
const home=join(root,'docs/development/V8-23A/life'),host=join(home,'runner.mjs')
let src=await readFile(host,'utf8')
assert.equal(createHash('sha256').update(src).digest('hex'),'2ddc24bf5e731d25096d5fe62f9b9d29c86e28f9da46b4af5fa58ba515e18936')
const one=(before,after)=>{assert.equal(src.split(before).length,2,'host shift '+before);src=src.replace(before,after)}
one("from 'esbuild'","from "+JSON.stringify(pathToFileURL(join(root,'node_modules/esbuild/lib/main.js')).href))
one("from './policy.mjs'","from "+JSON.stringify(pathToFileURL(join(home,'policy.mjs')).href))
one("import.meta.url",JSON.stringify(pathToFileURL(host).href))
one("export {useGameStore as store}",[
 "export {readLifetime} from './src/engine/natalCraft/lifetime/core';",
 "export {readTraditionalProgress25} from './src/engine/natalCraft/growth/economy';",
 "export {previewOriginalAction23,commitOriginalAction23,cancelOriginalAction23,readOriginalDebit24} from './src/store/natalCraft';",
 "export {settledResourceChanges24} from './src/store/natalCraft/debits';",
 "export {readTreasureChoices27,tryTreasureChoice27} from './src/engine/treasures27/choice';",
 "export {quoteTreasureChoice27} from './src/store/natalCraft/treasureChoices27';",
 "export {stocks,ore} from './src/data/natalCraft/lifetimeGrowth/templates';",
 "export {aspect27,worldSeed27} from './src/engine/treasures27/aspect';",
 "export const hasStudy26=false; export {useGameStore as store}"].join('\n'))
one("let now=1790000000000",[
 'import {campaign26} from '+JSON.stringify(pathToFileURL(join(root,'docs/development/V8-26B/growth/route-policy.mjs')).href),
 'import {actor27,saveBundle} from '+JSON.stringify(new URL('./campaign.mjs',import.meta.url).href),
 'let now='+String(1790000000000+seed*53000)].join(';\n'))
one("const measured=new Set(",[
 'const horizon=epoch+30*86400*1000, closeNear=()=>now+15*60*1000<horizon;',
 'const natural27=actor27({g,get,seed,policy:'+JSON.stringify(play)+',world:()=>now-epoch,hash:h,now:()=>now,',
 '  fight:(floor,kind)=>fight(floor,kind),trace:record, snapshot:s=>g.serializeSave(s,now)});',
 "const train27=campaign26({g,get,route:'traditional',clock:t,spend:x=>pass(x,'ritual'),record:(name,d)=>natural27.oldTraining(name,d),snapshot:()=>{}});",
 'const measured=new Set('].join('\n'))
one("const wantsEquip=role==='revert'||role==='explore'||role==='active'","const wantsEquip=false")
one("closeRites();if(s.bestTowerWave", "closeRites();train27.run();natural27.visit(false);if(s.bestTowerWave")
one("s.bestTowerWave<(role==='tower'?40:20)", "s.bestTowerWave<(role==='tower'?40:31)")
one("if(!s.towerAuto.enabled&&s.bestTowerWave>0)move('auto',a", "if(!s.towerAuto.enabled&&s.bestTowerWave>=31)move('auto',a")
one("let i=0;i<260&&get().realmIndex<11", "let i=0;i<260&&get().realmIndex<11&&closeNear()")
one("closeRites();fixed();nodes();", "closeRites();train27.run();natural27.visit(true);fixed();nodes();")
one("if(!s.towerAuto.enabled&&s.bestTowerWave>0)move('auto',u", "if(s.bestTowerWave<31){for(let k=0;k<4&&get().bestTowerWave<31;k++)if(!fight(get().bestTowerWave+1,'chosen-natural-frontier'))break;} if(!get().towerAuto.enabled&&get().bestTowerWave>=31)move('auto',u")
one("if(!won&&floor===100&&(policy==='material'||improved)","if(false&&!won&&floor===100&&(policy==='material'||improved)")
one("    pass(visitHours*3600,'away');","    pass(Math.min(visitHours*3600,Math.max(0,(horizon-now)/1000)),'away');")
one("if(newIds.length)first('first-drop');", "natural27.bout(a,b,c,setup,result,kind); if(newIds.length)first('first-drop');")

one("record('away-return',{elapsedSeconds:s,", "natural27.observe(prev,get(),'away',t());record('away-return',{elapsedSeconds:s,")
one("record(name,{...args,...cost});", "natural27.observe(s,b,'action:'+name,t());record(name,{...args,...cost});")
src=src.slice(0,src.indexOf('await started();'))+[
 "await started();natural27.begin();openings();",
 "await lifetime();natural27.visit(false);",
 "if(get().realmIndex===11&&closeNear()){",
 " const a=get(),old=g.serializeSave(a,now);if(a.ascensionResult)a.dismissAscensionResult();",
 " const turned=get().beginMortalEpoch();assert(turned,'fresh mortal epoch refused');",
 " const opts=get().pendingDestinyChoices;assert(opts.length);get().chooseDestiny(opts[0]);",
 " natural27.transition(old,g.serializeSave(get(),now),opts[0]);claimed.clear();fork=null;closeRites();",
 " move('second-meditation',s=>s.manualMeditate());nodes();fight(1,'new-life-F1');await lifetime();}",
 "while(closeNear()){closeRites();train27.run();natural27.visit(true);",
 " if(get().bestTowerWave<31)for(let i=0;i<4&&get().bestTowerWave<31;i++)if(!fight(get().bestTowerWave+1,'return-frontier'))break;",
 " pass(Math.min(12*3600,Math.max(0,(horizon-now)/1000)),'away');}",
 "if(now<horizon)pass((horizon-now)/1000,'away');assert.equal(now,horizon);",
 "const final=natural27.end();await saveBundle(dir,{...final,trace:events,seconds:(now-epoch)/1000,hostActions,foregroundSeconds,fightSeconds,waitSeconds,policy:"+JSON.stringify(play)+",seed});",
 "console.log(JSON.stringify({seed,policy:"+JSON.stringify(play)+",days:(now-epoch)/86400000,combat:final.fights.length,finds:final.drops.length,lives:get().reincarnationCount+1}));"].join('\n')
const generated=join(out,'native-route-host.mjs');await writeFile(generated,src,{flag:'wx'})
Object.assign(process.env,{JOURNEY_SOURCE:root,JOURNEY_POLICY:'recommended',JOURNEY_SEED:String(seed),JOURNEY_RETURN_HOURS:'12',JOURNEY_BLUEPRINT_ROUTE:'fixed',JOURNEY_MARKET_STREAM:'shared',JOURNEY_WAIT_PROBE:'0',JOURNEY_OUTPUT:out})
process.argv=[process.execPath,generated,'active','--life'];await import(pathToFileURL(generated).href)
