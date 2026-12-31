import { expect, it } from 'vitest'
import type { GuardianId } from '../../data/starGuardians'
import { stepEcologyEnemies } from './ecology'
import { receive } from './exchange'
import { combatFixture } from './combatFixtures'
import { queueInput, stepArena } from './index'
import { clockwise, distance, offset, point } from './geometry'

function ambush(ids:GuardianId[]=[],floor=65) {
  const f=combatFixture(ids,floor)
  const {s}=f
  s.mode='manual'
  s.obstacles=[]
  s.config.frequency=1
  s.enemies[0].hp=s.enemies[0].maxHp=1e15
  s.blueShield=s.blueShieldMax=0
  Object.assign(s.setup.player,{dodge:0,defense:0,regen:0})
  Object.assign(s.player,{hp:100,maxHp:100,shield:0})
  for(const g of s.guardians??[]) Object.assign(g,{hp:100,maxHp:100,shield:0,maxShield:0,speedScale:0})
  stepArena(s,floor===65?168:144)
  const r=s.exam!.redCircle!
  const victim=s.guardians?.find(g=>g.id===r.targetUID)??s.player
  function end() {
    stepArena(s,r.closeTick-s.tick)
    const results=f.rows.filter(x=>x.castUID===r.castUID&&x.family==='assault'&&x.unit==='hp')
    expect(results).toHaveLength(1)
    expect(results[0].rootEventID).toBe(f.rows.find(x=>x.type==='assault.locked')!.rootEventID)
    return results[0]
  }
  return {...f,r,victim,end}
}
it.each([
  ['不动',0,'hit'],['及时横撤',1.15,'avoided'],['擦边内',.7-1e-6,'hit'],['擦边外',.7+1e-6,'avoided'],
] as const)('F65 %s 锁线扫掠只结算一次',(label,lateral,outcome)=>{
  const {s,r,victim,end}=ambush()
  const start=point(r.from)
  stepArena(s,r.closeTick-2-s.tick)
  expect(victim.hp).toBe(100)
  Object.assign(victim,offset(victim,clockwise(r.normal),lateral))
  const result=end()
  expect(result.type).toBe('assault.'+outcome)
  expect(victim.hp).toBe(outcome==='hit'?70:100)
  expect(distance(start,s.enemies.find(e=>e.archetype==='blink_assassin')!)).toBeCloseTo(2.8)
  console.info('F65',label,result.tick,result.before,result.after)
})
it('真实移动输入可以横撤，护弧必须在落点时生效',()=>{
  for(const action of ['move','guard','late'] as const){
    const {s,r,end}=ambush()
    stepArena(s,r.closeTick-s.tick-(action==='move'?56:1))
    queueInput(s,action==='guard'?{type:'guard'}:{type:'move',...clockwise(r.normal)})
    expect(end().type).toBe('assault.'+({move:'avoided',guard:'absorbed',late:'hit'})[action])
  }
})
it.each(['rear','pillar','cover'] as const)('后排封存、前置地形及有票代承 %s',mode=>{
  const {r,s,victim,end,rows}=ambush(['chen_yi','long_gong'])
  expect(r.targetUID).toBe('chen_yi')
  const guard=s.guardians![1]
  const pos=offset(r.from,r.normal,.3)
  if(mode==='pillar')s.obstacles!.push({...pos,id:8001,kind:'pillar',radius:.2,hp:1,maxHp:1,until:999,color:'red'})
  if(mode==='cover'){
    Object.assign(guard,pos)
    queueInput(s,{type:'order',order:'protect'})
  }
  const result=end()
  expect(result.type).toBe('assault.'+({rear:'hit',pillar:'obstacle',cover:'intercepted'})[mode])
  expect(result.targetUID).toBe(mode==='cover'?'long_gong':'chen_yi')
  expect(rows.filter(o=>o.type==='ticket'&&o.rootEventID===result.rootEventID&&o.accepted)).toHaveLength(Number(mode==='cover'))
  expect(s.player.hp).toBe(100)
  expect(guard.hp).toBe(mode==='cover'?70:100)
  expect(victim.hp).toBe(mode==='rear'?70:100)
  console.info('F65',mode,result.tick,result.targetUID,result.before,result.after)
})
it.each([0,1.15,1.5])('F100 双印，第二圆边界 %d',lateral=>{
  const {s,r,end,rows}=ambush([],100)
  expect(r.radius).toBe(.82)
  end()
  expect(s.player.hp).toBe(70)
  stepArena(s,360-168)
  const second=s.exam!.redCircle!
  expect(second.radius).toBe(1)
  Object.assign(s.player,offset(s.player,clockwise(second.normal),lateral))
  stepArena(s,167)
  expect(s.player.hp).toBe(70)
  stepArena(s)
  expect(s.player.hp).toBe(lateral===1.5?70:40)
  expect(rows.filter(x=>x.family==='assault'&&x.unit==='hp').map(x=>x.tick)).toEqual([312,672])
})

it('普通关影刺也保留点名对象，单独验收原始漏判路径',()=>{
  const {s}=combatFixture(['chen_yi'],293)
  const g=s.guardians![0], e=s.enemies[0]
  s.enemies=[e]
  s.setup.enemy.attack=100
  Object.assign(s.player,{x:-6,y:-3,hp:100})
  Object.assign(g,{x:2,y:0,shield:0,hp:100,maxHp:100})
  Object.assign(e,{archetype:'blink_assassin',role:'追',spawnTick:0,x:5,y:0,sequence:1,abilityCd:1})
  s.tick=1
  stepEcologyEnemies(s)
  expect(s.hazards.find(h=>h.name==='鬼影背刺')?.backline).toBe(g.id)
  s.tick=79
  receive(s,point(s.player))
  expect(g.hp).toBe(76)
  expect(s.player.hp).toBe(100)
})
