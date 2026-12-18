// Compare the on-disk implementations in isolation; this instrument is not a game dependency.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const [baseline,candidate]=process.argv.slice(2)
if(!baseline||!candidate)throw Error('usage: node tide-hotpath-equivalence.mjs BASE_REPO CANDIDATE_REPO')
const ts=createRequire(join(candidate,'package.json'))('typescript')
const clamp=(x,max)=>Math.max(-max,Math.min(max,x))
function sample(root){
 const source=readFileSync(join(root,'src/engine/towerInk/motion.ts'),'utf8').split('\nfunction tideStep(')
 assert.equal(source.length,2)
 const fn=ts.transpile('function tideStep('+source[1],{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.None})
 return new Function('Math_sqrt','Math_min','K_radius','K_player','clamp',fn+'\nreturn tideStep')(Math.sqrt,Math.min,'radius','player',clamp)
}
const old=sample(baseline), now=sample(candidate)
const hash=createHash('sha256'), xy=Buffer.alloc(16)
let seen=0, pointsAtBounds=0, worstSquared=0
let state=317
function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/2**32}
for(const spread of [0,.00001,.2,1,5,18]) for(const n of [1,2,6,24,36]) for(const centre of [[0,0],[9.15,5.2],[-9.15,-5.2]]){
  const world={player:{x:centre[0],y:centre[1]}}
  const a=Array.from({length:n},(_,i)=>({id:i+1,x:clamp(centre[0]+spread*(rand()-.5),9.15),y:clamp(centre[1]+spread*(rand()-.5),5.2),role:['追','挡','射'][i%3],radius:[.26,.33,.4][i%3]}))
  const b=structuredClone(a)
  for(let t=0;t<128;t++){
    if(t%24===0 && t!==0){world.player.x=clamp(centre[0]+6*(rand()-.5),9.15);world.player.y=clamp(centre[1]+6*(rand()-.5),5.2)}
    const speed=[.38,.77,1,1.9,6.3][t%5]
    for(let i=0;i<n;i++){
      const age=t+(i%5), sx=a[i].x,sy=a[i].y
      old(world,a[i],a,age,speed);now(world,b[i],b,age,speed)
      assert(Object.is(a[i].x,b[i].x)&&Object.is(a[i].y,b[i].y),`drift at coordinate ${seen}`)
      assert(Math.abs(a[i].x)<=9.15&&Math.abs(a[i].y)<=5.2)
      if(Math.abs(a[i].x)===9.15||Math.abs(a[i].y)===5.2)pointsAtBounds++
      const dx=sx-a[i].x,dy=sy-a[i].y
      const gait=a[i].role==='追'?(age<96?5.6:3.9):a[i].role==='挡'?2.75:3.3
      assert(Math.sqrt(dx*dx+dy*dy)<=gait*speed/120*1.2+1e-12)
      worstSquared=Math.max(worstSquared,dx*dx+dy*dy)
      xy.writeDoubleLE(a[i].x,0);xy.writeDoubleLE(a[i].y,8);hash.update(xy);seen++
    }
  }
}
console.log(JSON.stringify({orderedCases:90,ticksPerCase:128,updatesVerifiedBitExactly:seen,pointsAtBounds,worstSquaredDisplacement:worstSquared,sha256:hash.digest('hex')},null,2))
