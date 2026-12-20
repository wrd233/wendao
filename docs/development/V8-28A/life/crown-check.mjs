// Do not confuse a signed victory, a control-mode label, and an admitted original.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest} from './host.mjs'
const read=f=>JSON.parse(readFileSync(f))
export const retainedR2=['r2-census.json','r2-world.mjs.json','r2-fifth.json','row.json.gz','day-14.v21.json.gz']
export function checkCrown(dir,baseBin,finalBin,source){
 const get=f=>read(join(dir,f)),r2=get('r2-world.mjs.json'),c=get('r2-census.json'),sums={}
 assert.equal(r2.binary,'8282df335ca278f90e69aaff63381c675202aa2caa94a8638b941ebc2a13666e')
 assert.deepEqual(c.manifest,r2);assert.equal(c.rows.length,64)
 for(const p of ['hunter','wander']){
  const rs=c.rows.filter(r=>r.policy===p);assert.equal(new Set(rs.map(r=>r.seed)).size,32);assert.equal(rs.length,32)
  sums[p]=rs.reduce((s,r)=>[s[0]+r.emptyTwice,s[1]+r.given],[0,0])
 }
 const ledger=gunzipSync(readFileSync(join(dir,'row.json.gz'))),row=JSON.parse(ledger),old=c.rows.find(r=>r.seed===17&&r.policy==='hunter')
 const f=gunzipSync(readFileSync(join(dir,'day-14.v21.json.gz')));assert.equal(JSON.parse(f).reincarnationCount,1)
 assert.equal(digest(ledger),old.rows);assert.equal(digest(f),row.snapshots.find(s=>s.day===14).sha)
 const misses=row.events.filter(z=>z.k==='accepted-new-hunt'&&z.intent==='reunion'&&z.d===5&&z.life===2&&z.result[0]&&!z.first.length&&z.pre.stock===z.post.stock)
 assert.equal(misses.length,old.emptyTwice);assert(misses.length>1)
 const versions={}
 for(const [key,binary] of [['base',baseBin],['r2',r2.binary],['r3',finalBin]]){
  const r=get(key+'-fifth.json');assert.equal(r.source,source);assert.equal(r.binary,binary);assert.equal(r.floor,5)
  const [a,b,d]=r.results;assert.deepEqual(r.results.map(z=>z.mode),['auto','manual-button-only','visible-guard'])
  assert(r.results.every(z=>z.life===2&&z.victory&&z.enemy===a.enemy&&!z.before.length));assert(!a.attribute&&!b.attribute&&d.attribute)
  assert(!a.after.length&&!b.after.length&&d.after.length===1&&!a.seenAfter&&!b.seenAfter&&d.seenAfter)
  assert(d.tape.some(h=>h.input.type==='guard')&&!b.tape.some(h=>h.input.type!=='mode'))
  if(key==='r3')assert(a.arm==='direct-old-control'&&a.refusal==='manual-input-required'&&a.defaultRow.requiresManual&&
      !a.defaultRow.available&&b.arm==='tracked'&&d.arm==='tracked'&&!d.canRepeat&&d.herb>0)
  else if(key==='r2')assert(a.arm==='tracked'&&a.canRepeat&&a.herb===0)
  versions[key]=r.results.map(z=>[z.mode,z.ticks,z.attribute,z.after,z.herb,z.refusal])
 }
 return {source,version:'r3',sums,r2SampleSHA:old.rows,r2Day14:digest(f),versions}
}
