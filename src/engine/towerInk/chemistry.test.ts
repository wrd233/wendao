import { expect,it } from 'vitest'
import { LIVE, type Cell } from '../../data/v15Combat'
import { combatFixture } from './combatFixtures'
import { startVolley,synergy } from './chemistry'
import { advanceTactics, arm, configureCombat, nativeRoot } from './tactics'

function fixture(c:Cell) {
  const kit=LIVE.kits.find(k=>k.kitId===c.kitId)!
  const {s,rows,ledger}=combatFixture(kit.guardianIds,15,c.weaponFormId)
  const d=configureCombat(s,{negative:true})
  s.obstacles=[]
  Object.assign(s.player,{x:0,y:0})
  const [a,b,f]=s.enemies=Array.from({length:3},(_,i)=>({...s.enemies[0],id:i+1,spawnTick:0,
    x:2+i*.35,y:0,poise:0,hp:20000,openUntil:300,venomUntil:240}))
  s.tick=100
  const root=nativeRoot(s,'attack','player',1,['enemy/1'])!
  const same=c.kitId==='K3'||c.synergyId==='SY_STAR_K6'
  for(const e of s.enemies)d.marks.set(e,240)
  d.casts.set(b,{uid:'cast',until:150})
  arm(s,{root,kit:c.kitId,anchor:{x:same?2:2.7,y:0},line:{x:1,y:0},host:same?a:f,emitter:b,partUID:'core',
    until:250,members:[a,b,f],valid:()=>true})
  s.tick=101
  const v=startVolley(s,c.allowedPartsByStance.A[0],[a],{x:1,y:0})!
  const shares:number[]=[]
  const receipts:number[]=[]
  const candidate=()=>synergy(s,v,10000,x=>shares.push(x),(m,x)=>{m.hp-=x;receipts.push(x)})
  const run=()=>{
    const choice=candidate()
    const result=choice && d.arbiter.resolve(v.root,s.tick,s.flow.wave,[choice],c.kitId)
    return result
  }
  const finish=()=>{while(s.tick<122){s.tick++;advanceTactics(s)}}
  return {a,b,f,d,s,rows,v,ledger,shares,receipts,candidate,run,finish}
}

for(const cell of LIVE.cells) {
  it(cell.synergyId+' 原份与实际收件守恒，一根多目标不回灌',()=>{
    const {d,s,v,shares,receipts,rows,run,finish,candidate}=fixture(cell)
    d.gate!.since=s.tick
    expect(candidate()).toBeUndefined()
    d.gate!.since--
    if(cell.classification==='negative') {
      d.negative=false
      expect(candidate()).toBeUndefined()
      d.negative=true
    }
    const energy=s.player.charge
    expect(run()).toMatchObject({id:cell.synergyId,energy:0})
    expect(run()).toBeUndefined()
    finish()
    expect(shares).toEqual(cell.op.shareBps)
    expect(receipts.reduce((a,b)=>a+b,cell.op.keepAtDonorBps)).toBe(10000)
    expect(rows.filter(r=>r.type===cell.observationType&&r.parentID===v.root).map(r=>r.tick-101)).toEqual(cell.op.delayTicks)
    expect(s.player.charge).toBe(energy)
  })
  it(cell.synergyId+' 失效目标不得冒领，失效延迟片不退票',()=>{
    const {d,s,a,b,f,run,finish,shares,receipts,rows}=fixture(cell)
    const late=['SY_SWORD_K5','SY_THUNDER_K4','SY_THUNDER_K6'].includes(cell.synergyId)
    if(late) {
      expect(run()).toBeTruthy()
      b.y=f.y=6
      finish()
      expect(receipts).toEqual([])
      expect(shares.length).toBeGreaterThan(0)
      expect(rows.filter(r=>r.type==='ticket')).toHaveLength(1)
      return
    }
    if(cell.weaponFormId==='gu')d.marks.clear()
    else switch(cell.kitId) {
      case 'K1': if(cell.weaponFormId==='thunder') d.gate!.members=[a,b,b]
        else if(cell.weaponFormId==='star') f.x=.1
        else {b.x=f.x=-1}
        break
      case 'K2': if(cell.weaponFormId==='blade') b.x=3.21
        else if(cell.weaponFormId==='star') b.y=1
        else d.casts.clear()
        break
      case 'K3': if(cell.weaponFormId==='thunder')d.gate!.until=s.tick+6
        else a.poise=1
        break
      case 'K4': b.y=f.y=2;break
      case 'K5': d.gate!.valid=()=>false;break
      case 'K6': d.gate!.emitter=d.gate!.host=undefined;break
    }
    expect(run()).toBeUndefined()
    expect(shares).toEqual([])
    expect(rows.filter(r=>r.type==='ticket'&&r.accepted)).toEqual([])
  })
}

import { playForm } from './forms'
import { combatAttempt } from './observation'
it('真实周天连续两拍，第一次聚风，第二次双翼，三名受领共用一个根',()=>{
  const {s,rows}=combatFixture(['wu_yong','feng_jiuge'],15,'star')
  Object.assign(s.player,{x:0,y:0})
  Object.assign(s.config,{attack:100,frequency:100})
  s.obstacles=[]
  s.enemies=Array.from({length:3},(_,i)=>({...s.enemies[0],hp:100000,role:'追' as const,
    x:2.2+i*.25,y:0,id:i+1,spawnTick:0}))
  for(const g of s.guardians!) Object.assign(g,{x:2,y:0,cdSkill:180})
  for(s.tick=1;s.tick<=80;s.tick++) playForm(s)
  const group=rows.filter(r=>r.type==='环'&&r.tick===12)
  expect(new Set(group.map(r=>r.rootEventID)).size).toBe(1)
  expect(rows.filter(r=>r.type==='gather.pulse')).toHaveLength(3)
  const packets=rows.filter(r=>r.type==='synergy.star.k1')
  expect(packets).toHaveLength(2)
  expect(packets[0].rootEventID).not.toBe(group[0].rootEventID)
  expect(combatAttempt(s).group).toBeUndefined()
})
