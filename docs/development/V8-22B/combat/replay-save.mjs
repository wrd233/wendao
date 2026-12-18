// Query a supplied DE-IDENTIFIED copied V21 only. Never search storage or operate a live save.
// node .../replay-save.mjs INPUT.json FLOOR FORM A|B manual|auto [OPTIONS.json] [OUTPUT.json]
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {init} from './scenario.mjs'
const [path,rawFloor,form,stance,mode,configPath,output]=process.argv.slice(2)
if(!path||!rawFloor||form===undefined||!['sword','blade','thunder','gu','star'].includes(form)||!['A','B'].includes(stance)||!['manual','auto'].includes(mode))
 throw Error('用法：node replay-save.mjs 脱敏V21.json 层数 sword|blade|thunder|gu|star A|B manual|auto [选项.json] [新输出.json]')
const raw=await readFile(path,'utf8'),unpacked=JSON.parse(raw),e=await init()
assert.equal(unpacked.schemaVersion,21);assert(Number.isFinite(unpacked.lastSavedAt))
const s=e.parseSave(raw,unpacked.lastSavedAt);assert(s,'V21解析失败')
const opt=configPath?JSON.parse(await readFile(configPath,'utf8')):{}
const floor=Number(rawFloor),req={floor,plan:{form,stance,auto:mode==='auto'},tape:opt.tape??[],...(opt.carry&&{carry:opt.carry})}
const hash=x=>createHash('sha256').update(x).digest('hex')
let result
if(opt.intervention){ // Caller chooses ONE change. No guessed tower technique or automatic equip.
 const options=['equipment','operator','form','stance','input']; assert(options.includes(opt.intervention.kind))
 if(opt.intervention.kind==='equipment'){
   assert(['weapon','armor','artifact','ornament','natal'].includes(opt.intervention.slot))
   assert(opt.intervention.item===null||Object.hasOwn(e.RELIC_MAP,opt.intervention.item))
 }
 result=e.compareOldEnemy(s,req,opt.intervention)
}else result=e.replayTower(s,req)
const record=JSON.stringify({inputSha256:hash(raw),host:'isolated-tower-only',rewardsOrSaveWrites:0,req,output:result},null,2)+'\n'
if(output){assert(resolve(path)!==resolve(output));await writeFile(output,record,{flag:'wx'});console.log(output,hash(record))}
else console.log(record)
