// Named experimental samples, not classes. Each core pays for the same three moved thunder sources and all six studies;
// switching one insight reuses the one seat. The separate no-study arm exposes actual opportunity cost.
import {createHash} from 'node:crypto'
export const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const round=x=>Math.round(x*10000)/10000
export const dirs=['fan','heavy','return','net','guard','bamboo','wedge','guide']
export const donors={
 'silk-recall':'silk_sword','iron-set':'iron_cleaver','seal-pin':'earth_seal',
 'mirror-turn':'water_mirror','gourd-cache':'venom_gourd','robe-answer':'jiuxiao_armor'
}
const sh=(trigger,extra={})=>({payload:'native',trigger,aim:'origin',branches:1,tether:false,hold:0,...extra})
const core=[
 ['fan','sword','A',sh('outward',{aim:'crowd'}),'gourd-cache',0],
 ['heavy','blade','B',sh('ward',{aim:'threat',hold:1}),'iron-set',0],
 ['return','sword','B',sh('return',{route:'fold'}),'silk-recall',0],
 ['net','sword','A',sh('outward',{payload:'thunder',aim:'crowd'}),'gourd-cache',3],
 ['guard','blade','B',sh('ward',{aim:'threat'}),'mirror-turn',0],
 ['bamboo','sword','A',sh('ward',{aim:'threat'}),'robe-answer',0],
 ['wedge','sword','B',sh('return',{edge:'wedge'}),'seal-pin',0],
 ['guide','sword','B',sh('return',{payload:'thunder',timing:'counterbeat',hold:1}),'mirror-turn',3]
]
const hybrids=[
 ['fan+return','sword','B',sh('return',{aim:'crowd',route:'fold'}),'gourd-cache',0],
 ['heavy+wedge','blade','B',sh('ward',{edge:'wedge',hold:1}),'iron-set',0],
 ['return+net','sword','B',sh('return',{route:'fold',aim:'crowd',payload:'thunder'}),'silk-recall',3],
 ['net+guard','blade','A',sh('ward',{aim:'crowd',payload:'thunder'}),'mirror-turn',3],
 ['guard+bamboo','sword','A',sh('ward',{aim:'threat',hold:1}),'robe-answer',0],
 ['bamboo+wedge','sword','B',sh('ward',{aim:'threat',edge:'wedge'}),'seal-pin',0],
 ['wedge+guide','sword','B',sh('return',{edge:'wedge',timing:'counterbeat',hold:1,payload:'thunder'}),'seal-pin',3],
 ['guide+heavy','blade','B',sh('ward',{hold:2,aim:'threat',payload:'thunder'}),'iron-set',3]
]
const arm=([id,form,stance,shape,key,count],tag='hybrid')=>({id,form,stance,shape,key,count,tag})
export const arms=[...core.flatMap(v=>[arm([v[0]+'-bare',v[1],v[2],v[3],null,v[5]],'ablation'),arm(v,'studied')]),
 ...hybrids.flatMap(v=>[arm(v),arm([v[0]+'-bare',v[1],v[2],v[3],null,v[5]],'hybrid-ablation')]),{id:'traditional',form:'sword',stance:'A',shape:null,key:null,count:0,tag:'traditional'}]
export const groups=['dense','armored-solo','high-speed-chase','projectiles','endurance','short-windows']
export const heldFloors=new Set([47,49,50,55,58,60,63,65,67,69,71,73,75,76,77,79,80,82,84,85,87,89,90,92,94,95,97,99])
export const floors=Array.from({length:55},(_,i)=>i+45)
export const seeds={
 discovery:'V826B/discovery/447391',validation:'V826B/validation/821013',
 heldout:'V826B/holdout/710293',adaptive:'V826B/adapt/311501',blind:'V826B/blind/430181'}
export const seedFor=(name,floor,i,policy='common')=>parseInt(hash([seeds[name],floor,i,policy]).slice(0,8),16)>>>0
export function rng(seed){let u=seed>>>0;return()=>((u=(Math.imul(1664525,u)+1013904223)>>>0)/4294967296)}
export const baseStudy=id=>arms.find(r=>r.id===id)
