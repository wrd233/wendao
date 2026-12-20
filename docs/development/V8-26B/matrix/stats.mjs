import {rng,hash,round,dirs,groups} from './cases.mjs'
export const groupBy=(rows,key)=>{const m=new Map();for(const r of rows){const k=key(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m}
export const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0)
export const quant=(list,p=.5)=>{if(!list.length)return null;const a=[...list].sort((m,n)=>m-n);const i=(a.length-1)*p,k=Math.floor(i);return round(a[k]+(a[Math.ceil(i)]-a[k])*(i-k))}
export function wilson(w,n){let z=1.959964,p=w/n,a=1+z*z/n,c=(p+z*z/(2*n))/a,h=z/a*Math.sqrt((p*(1-p)+z*z/(4*n))/n);return [round(Math.max(0,c-h)),round(Math.min(1,c+h))]}
export const won=r=>r.reason==='won'
export const gkey=r=>[r.context,r.block,r.build,['adaptive','fixed-adaptive','none','idle'].includes(r.policy)?r.policy:'common'].join(':')
export const unit=r=>[r.context,r.block,r.floor,r.rep].join(':')
const tuple=r=>[r.reason,r.ticks,r.hp,r.enemyHp,r.damage,r.taken,r.killed,r.contacts,r.parries,r.intercepts]
export function describe(rows){
 const wins=rows.filter(won),loss=rows.filter(x=>!won(x)),slain=rows.filter(x=>x.reason==='slain'),out=rows.filter(x=>x.reason==='timeout')
 return {n:rows.length,w:wins.length,slain:slain.length,timeout:out.length,wilson95:wilson(wins.length,rows.length),
  winTicks:quant(wins.map(x=>x.ticks)),lossTicks:quant(loss.map(x=>x.ticks)),slainTicks:quant(slain.map(x=>x.ticks)),timeoutTicks:quant(out.map(x=>x.ticks)),
  medianKills:quant(rows.map(x=>x.killed)),medianHp:quant(rows.map(x=>x.hp)),medianEnemyHp:quant(rows.map(x=>x.enemyHp)),medianTaken:quant(rows.map(x=>x.taken)),medianDamage:quant(rows.map(x=>x.damage)),
  realContacts:sum(rows,x=>x.contacts),realForgeDamage:round(sum(rows,x=>x.forgeDamage)),intercepts:sum(rows,x=>x.intercepts),parries:sum(rows,x=>x.parries),
  breaks:sum(rows,x=>x.breaks),misses:sum(rows,x=>x.misses),riskyNativeDecisions:sum(rows,x=>x.ideal),differentApplied:new Set(rows.map(x=>x.play.applied)).size,
  distinctNative:new Set(rows.map(x=>x.native)).size,distinctMotion:new Set(rows.map(x=>x.play.path)).size,distinctResults:new Set(rows.map(x=>hash(tuple(x)))).size}
}
export function paired(a,b,common=true){
 const by=new Map(b.map(x=>[unit(x),x]));let labelOnly=0,nativeContact=0,trajectory=0,plus=0,minus=0,bothWin=0,bothLost=0,changed=0,changedHP=0,changedTimes=0,changedHits=0,upHP=0,downHP=0
 const score=[],ticksDelta=[],damageDelta=[],lostDelta=[];for(const x of a){const y=by.get(unit(x));if(!y)continue
  if(x.enemy!==y.enemy||common&&x.play.tape!==y.play.tape)throw Error('mismatched paired opponent or action script')
  let s=Number(won(x))-Number(won(y));if(s===1)plus++;else if(s===-1)minus++;else if(won(x)){bothWin++;ticksDelta.push(x.ticks-y.ticks)}else{bothLost++;lostDelta.push(x.ticks-y.ticks)}
  score.push(s);const dd=x.damage-y.damage;damageDelta.push(dd);if(x.hp!==y.hp)changedHP++;if(x.hp>y.hp)upHP++;if(x.hp<y.hp)downHP++
  if(x.ticks!==y.ticks)changedTimes++;const nc=(x.contactShape??x.native)!==(y.contactShape??y.native),tc=(x.trajectoryShape??x.physical)!==(y.trajectoryShape??y.physical)
  if(nc)nativeContact++;if(tc)trajectory++;if(nc||tc)changed++;else if(x.native!==y.native||x.physical!==y.physical)labelOnly++;if(x.contacts!==y.contacts)changedHits++
 }const n=score.length;if(!n)throw Error('empty pairs')
 const random=rng(0x82116),samples=[];for(let k=0;k<499;k++){let v=0;for(let j=0;j<n;j++)v+=score[Math.floor(random()*n)];samples.push(v/n)}
 const d=plus+minus,k=Math.min(plus,minus);let prob=2**(-d),tail=prob
 for(let i=1;i<=k;i++){prob*=((d-i+1)/i);tail+=prob}
 return {n,plus,minus,bothWin,bothLost,discordantSignP:round(Math.min(1,2*tail)),changed,nativeContact,trajectory,labelOnly,changedHP,upHP,downHP,changedTimes,changedHits,diff:round((plus-minus)/n),paired95:[quant(samples,.025),quant(samples,.975)],winTicksDifference:quant(ticksDelta),lossTicksDifference:quant(lostDelta),damageDifference:quant(damageDelta)}
}
