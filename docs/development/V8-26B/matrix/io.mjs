// The summary and validator read raw rows, not checked-in headline totals.
import {readFile,readdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
export const here=fileURLToPath(new URL('./',import.meta.url))
export const json=p=>readFile(p,'utf8').then(JSON.parse)
export const jsonl=p=>readFile(p,'utf8').then(s=>s.trim().split('\n').filter(Boolean).map(x=>JSON.parse(x)))
export const write=(p,x)=>writeFile(p,JSON.stringify(x,null,2)+'\n')
export async function load(out){
 const schedule=await json(join(here,'schedule.json'))
 const folders=(await readdir(out)).filter(s=>/^shard-\d+$/.test(s)).sort()
 assert(folders.length)
 const rows=[],samples=[],enemies={},parts=[]
 for(const s of folders){
  const path=join(out,s);const q=await json(join(path,'complete.json'))
  assert.equal(q.count,folders.length);assert.equal(q.schedule,schedule.id)
  const r=await jsonl(join(path,'battles.jsonl'));assert.equal(q.total,r.length)
  rows.push(...r);samples.push(...await json(join(path,'opening.json')));Object.assign(enemies,await json(join(path,'enemies.json')));parts.push(q)
 }
 return {rows,samples,enemies,parts,schedule}
}
export const contextKey=(x)=>[x.context,x.block].join(':')
export const rowKey=x=>[contextKey(x),x.build,x.policy,x.rep].join(':')
