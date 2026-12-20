// Frozen before executing this recovered matrix. No previous, unrecovered rows are mixed in.
import {createHash} from 'node:crypto'
export const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex')
export const families=['wooden_sword','silk_sword','iron_cleaver','venom_gourd','earth_seal','jiuxiao_armor','water_mirror']
export const stages=['first','formed','reunion']
export const publicFloors=[12,23,29,31,38,41,45,50,53,55,59,62,67,70,80,91]
export const holdout=[24,35,48,56,65,79], floors=[...publicFloors,...holdout]
export const policies=['none','stand','blind','read','entrusted']
export const arms=['plain','facet1','facet2','old','borrow','without1','without2']
export const seedList=[173,419],plan={form:'sword',stance:'A',auto:true},when=1798471800000
export const key=(family,stage,floor,policy,rep)=>[family,stage,floor,policy,rep].join('/')
export const spec={version:'27B-rebuild-1',families,stages,publicFloors,holdout,policies,arms,seeds:seedList,count:families.length*stages.length*floors.length*policies.length*arms.length*seedList.length,note:'Both input seeds retained including deliberately identical policy controls; no duplicate claimed independent. QA only: missing original data are not appended.'}
export const jobs=()=>families.flatMap(f=>stages.flatMap(s=>floors.flatMap(t=>policies.flatMap(p=>seedList.map(r=>[f,s,t,p,r])))))
export const q=n=>+n.toFixed(4)
export const rng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
