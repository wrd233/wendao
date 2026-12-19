// Reuse the previous public 473-line natural-life host: change ONLY player choices and reporting.
// Pin its SHA and fail on a non-unique anchor. No loader replacement / bundle substitution in game sources.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {isAbsolute,relative,resolve,join} from 'node:path'
const [mode,interval,out,seed='17']=process.argv.slice(2)
assert(['control','traditional','moderate','deep'].includes(mode));assert(['2','12'].includes(interval))
const host=new URL('../../V8-23A/life/runner.mjs',import.meta.url),root=fileURLToPath(new URL('../../../../',import.meta.url))
assert(out&&isAbsolute(out)&&relative(root,out).startsWith('..'))
let text=await readFile(host,'utf8')
assert.equal(createHash('sha256').update(text).digest('hex'),'2ddc24bf5e731d25096d5fe62f9b9d29c86e28f9da46b4af5fa58ba515e18936')
const replace=(a,b)=>{assert.equal(text.split(a).length,2,'unexpected host anchor '+a);text=text.replace(a,b)}
replace("from 'esbuild'",'from '+JSON.stringify(import.meta.resolve('esbuild')))
replace("from './policy.mjs'",'from '+JSON.stringify(new URL('policy.mjs',host).href))
replace("import.meta.url",JSON.stringify(host.href))
replace("export {useGameStore as store}",`export {readTraditionalProgress25} from './src/engine/natalCraft/growth/economy';
export {readLifetime} from './src/engine/natalCraft/lifetime/core';export {previewOriginalAction23,commitOriginalAction23,readOriginalDebit24} from './src/store/natalCraft';
export {settledResourceChanges24} from './src/store/natalCraft/debits';export {useGameStore as store}`)
replace("if(!won&&floor===100&&(policy==='material'||improved)", "if(false&&!won&&floor===100&&(policy==='material'||improved)") // named purchase policy replaces the old species-priced rescue branch
replace("let now=1790000000000",`import {attachCraft25} from ${JSON.stringify(new URL('./life-policy.mjs',import.meta.url).href)};\nlet now=1790000000000`)
replace("function sample(label){",`const growth=attachCraft25({g,get,mode:${JSON.stringify(mode)},clock:t,spendTime:x=>pass(x,'ritual')});
function sample(label){if(['new','first-defeat','first-comparable','first-major','golden-core','realm-6','realm-8','realm-10','ascension'].includes(label))growth.stage(label,get(),g.serializeSave(get(),now));`)
replace("const wantsEquip=role==='revert'||role==='explore'||role==='active'", "const wantsEquip=false") // preserve the actual first bamboo as the main weapon
replace("closeRites();if(s.bestTowerWave", "closeRites();growth.run();if(s.bestTowerWave")
replace("closeRites();fixed();nodes();", "closeRites();growth.run();fixed();nodes();")
replace("const saw=!!get().pendingOfflineSummary;",`const sum=get().pendingOfflineSummary;growth.award('away',prev,get(),sum?{seconds:s,effective:sum.effectiveSec,stoneSources:sum.spiritStonesBreakdown,essence:sum.relicEssenceGained,herbs:sum.herbsGained}:null);const saw=!!sum;`)
replace("if(newIds.length)first('first-drop');", "growth.award('bout',b,c,{floor,won:result.won,newIds});if(newIds.length)first('first-drop');")
replace("record(name,{...args,...cost});","growth.award(name,s,b,{...args,...cost});record(name,{...args,...cost});")
replace("const b=get(),bytes=g.serializeSave(b,now);assert.equal(b.reincarnationCount", "const b=get(),bytes=g.serializeSave(b,now);if(lifeBranch==='return')growth.stage('reentry',b,bytes);assert.equal(b.reincarnationCount")
replace("console.log(JSON.stringify({policy,role,seed", "await write('actual-growth.json',{mode:"+JSON.stringify(mode)+",id:'old:relic_wooden_sword',seed,visitHours,records:growth.records,refusals:growth.refusals,checkpoints:growth.checkpoints});await write('actual-income.json',growth.income);console.log(JSON.stringify({policy,role,seed")
await mkdir(out,{recursive:true})
const generated=join(out,'native-host.mjs');await writeFile(generated,text,{flag:'wx'})
Object.assign(process.env,{JOURNEY_SOURCE:root,JOURNEY_POLICY:'recommended',JOURNEY_SEED:seed,JOURNEY_RETURN_HOURS:interval,JOURNEY_BLUEPRINT_ROUTE:'fixed',JOURNEY_MARKET_STREAM:'shared',JOURNEY_WAIT_PROBE:'0',JOURNEY_OUTPUT:out})
process.argv=[process.execPath,generated,'active','--life'];await import(pathToFileURL(generated).href)
