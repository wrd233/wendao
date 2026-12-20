// The seed randomizes CONTROL only. Tower placement, attack timing and opponent stats remain the game's.
import {createHash} from 'node:crypto'
export const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const round=x=>Math.round(x*1e4)/1e4
export const families=['single','pursuit','mixed']
export const levels=['occasional','practised']
export const tiers=[0,3]
export const holdFloors=[67,70,72,74,79,80,82,85,87,91,94]
export const scanFloors=Array.from({length:41},(_,i)=>54+i).filter(f=>!holdFloors.includes(f))
const none={payload:'native',trigger:'outward',aim:'origin',branches:1,tether:false,hold:0}
export const main=[
 {id:'fan',shape:{...none,aim:'crowd'}},
 {id:'heavy',form:'blade',stance:'B',shape:{...none,trigger:'ward',aim:'threat',hold:1}},
 {id:'net',count:9,shape:{...none,payload:'thunder',aim:'crowd'}},
 {id:'return',stance:'B',shape:{...none,trigger:'return',route:'fold'}},
 {id:'guard',stance:'B',shape:{...none,trigger:'return',aim:'threat',hold:1,timing:'counterbeat'}},
 {id:'bamboo',shape:{...none,trigger:'ward',aim:'threat'}},
 {id:'wedge',stance:'B',shape:{...none,trigger:'return',edge:'wedge'}},
 {id:'guide',count:3,stance:'B',shape:{...none,trigger:'return',payload:'thunder',aim:'threat',hold:1,timing:'counterbeat'}},
]
export const ablate={id:'unwedged',stance:'B',shape:{...main[6].shape,edge:undefined}}
const straight={...none,branches:0,trigger:'return',aim:'origin'}
export const counts=[
 ...[0,3,9].map(count=>({id:'installed-'+count,count,stance:'B',shape:{...straight,payload:count?'thunder':'native'}})),
 {id:'installed-traditional',stance:'B'},
 ...[0,3,9].map(count=>({id:'choice-'+count,take:count,count,plus:count<9?1:0,stance:'B',shape:{...straight,payload:count?'thunder':'native'}})),
 {id:'choice-traditional',take:0,plus:1,stance:'B'}
]
export const ids=main.map(b=>b.id)
export const specs=[...main,ablate,...counts]
export function group(roster){
 if(roster.length===1&&roster[0].role==='王')return 'single'
 // Includes reinforcements; do not infer a role from the floor number or the name.
 return roster.filter(e=>e.role==='追').length/roster.length>=.53?'pursuit':'mixed'
}
export function rng(seed){let v=seed>>>0;return()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296}}
const SALT={scan:0x5bd63f3d,public:0xa942be63,held:0xf37043b1,edgePublic:0x4c7715ab,edgeHeld:0x380e1d25}
export function seedFor(block,floor,level,i){
 return (Math.imul(floor,0x9e3779b9)^Math.imul(i+1,0xd2511f53)^Math.imul(levels.indexOf(level)+1,0x7f4a7c15)^SALT[block])>>>0
}
// Open-loop policies: no access to build, outcome, precise enemy coordinates or future attacks.
// Same policy/tape consumed by every build in its pair; no per-build target substitutions.
export function tapeFor(seed,level){
 const r=rng(seed),t=[],add=(tick,type,v={})=>t.push({tick,input:{type,...v}})
 const pos=(rx,ry)=>({x:round((r()*2-1)*rx),y:round((r()*2-1)*ry)})
 // At tick one we walk, not just change a label. Capture the hero's reached position on tick twelve.
 add(1,'point',pos(3.9,2.9))
 if(level==='occasional'){
  // Short manual openings + unattended play; occasional unscheduled corrections.
  add(28+Math.floor(r()*210),'mode',{mode:'auto'})
  for(let start=370;start<12500;start+=365+Math.floor(r()*530)){
   const at=start+Math.floor(r()*80);add(at,'point',pos(5.3,3.4))
   if(r()<.47)add(at+18,'q')
   add(at+29+Math.floor(r()*210),'mode',{mode:'auto'})
  }
 }else{
  // Left/right movement, defence, burst and reacquisition in short manual windows.
  add(22+Math.floor(r()*15),'art');add(65+Math.floor(r()*63),'q')
  add(123+Math.floor(r()*65),'guard');add(208+Math.floor(r()*48),'mode',{mode:'auto'})
  for(let start=293;start<12500;start+=304+Math.floor(r()*190)){
   const at=start+Math.floor(r()*20);add(at,'point',pos(3.1,2.1))
   add(at+24,'dash');add(at+46+Math.floor(r()*35),'guard')
   add(at+89,'art');add(at+112,'q');add(at+137+Math.floor(r()*28),'mode',{mode:'auto'})
  }
 }
 return t.sort((a,b)=>a.tick-b.tick)
}
export function rankCandidates(bins,fs){
 return [...fs].sort((a,b)=>{
  const score=f=>{const q=bins.get(f);return Math.abs(.5-q.wins/q.total)}
  return score(a)-score(b)||a-b
 })
}

// Supplemental, pre-specified solely after the initial no-loss +3 mixed pilot. No validation outcomes used.
export const edgeSchedule=tiers.flatMap(tier=>[86,98,91].map(floor=>({tier,floor,category:floor===98?'pursuit':'mixed',block:floor===91?'edgeHeld':'edgePublic',purpose:'saturated-mixed-check',builds:[...ids,'unwedged']})))
