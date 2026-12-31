import { afterEach, expect, it, vi } from 'vitest'
import map from '../../../docs/design/v15-ux-arch/u3-invitations-43-map.json'
import { DISCLOSURE_REGISTRY } from '../../data/fiveDomainsContract'
import { INVITATIONS, INVITATION_FLOORS } from '../../data/progressionEconomy/invitations'
import { REALMS, realmForState } from '../../data/realms'
import { useWorldStore as store } from '../../store/worldStore'
import { saveSession } from '../../store/saveSession'
import type { GameState } from '../../types/game'
import { setBattleActive } from '../combat/battleActivity'
import { createGrandInitialState, parseSave, serializeSave } from '../saveEngine'
import { evaluateDisclosureNode } from '../disclosureEngine'
import { claimFirstStarCallGiftPatch } from '../starGuardians/engine'
import { invitationTarget, nextInvitation } from '../tutorialDirector'
import { sampleInvitations, emptyInvitations, hasInvitationSeat, type ActivitySample } from './invitationClock'

const t = 1767571200000
function stage(floor:number,realm=0):GameState {
  return {...createGrandInitialState(t),realmIndex:realm,unlockedSystems:[...REALMS[realm].unlocksSystems],
    bestTowerWave:floor,towerPeakWave:floor}
}
const before = store.getState()
afterEach(()=>{
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  store.setState({...before, invitations:undefined, worldBoss:undefined,starterGuardianPicked:undefined})
})

it('43 个真实权限及四组数量与 U3 相符，主动邀请不抢提前开的手动权限',()=>{
  expect(DISCLOSURE_REGISTRY).toHaveLength(43)
  for (const [mode,count] of Object.entries(map.counts))
    expect(map.nodes.filter(n => n.mode === mode)).toHaveLength(count)
  for(const node of map.nodes)
    expect(DISCLOSURE_REGISTRY.find(d => d.id === node.nodeId)).toMatchObject(node.registry)
  expect(Object.fromEntries(map.nodes.filter(n=>n.mode==='主动邀约').map(n=>[n.nodeId,n.inviteFloor]))).toEqual(INVITATION_FLOORS)
  for (const [s,id] of [[stage(0,1),'star_call_altar'],[stage(13,1),'gear_form_compare'],[stage(249,5),'nascent_clones']] as const) {
    expect(evaluateDisclosureNode(s,id).unlocked).toBe(true)
    expect(invitationTarget(s,id,t)).toBeNull()
  }
})

it('分别验真首战、独立十令、实物、单王令、空席、镜前完整门槛',()=>{
  const [intro,gift,pair,boss,clone,mirror] = INVITATIONS
  const first = stage(0)
  expect(invitationTarget(first,intro,t)).toBeTruthy()
  expect(invitationTarget({...first,towerInk:{...first.towerInk,bouts:1}},intro,t)).toBeNull()
  expect(invitationTarget({...first,reincarnationCount:1},intro,t)).toBeNull()
  const s = stage(10,1)
  expect(invitationTarget(s,gift,t)).toBeTruthy()
  expect(invitationTarget({...s,...claimFirstStarCallGiftPatch(s)},gift,t)).toBeNull()
  const weapon = stage(15,1)
  expect(invitationTarget(weapon,pair,t)).toBeNull()
  weapon.pendingCuratedPick = {optionIds:['tower:relic_silk_sword','tower:relic_iron_cleaver']}
  expect(invitationTarget(weapon,pair,t)).toEqual({id:pair,offer:true})
  weapon.towerInk.gearPractice = true
  expect(invitationTarget(weapon,pair,t)).toBeNull()
  const b = stage(100,2)
  expect(invitationTarget(b,boss,t)).toBeTruthy()
  b.worldBoss={tickets:0,crystals:0,lastTicketAt:t,lifeRebirthSeals:0,records:{}}
  expect(invitationTarget(b,boss,t)).toBeNull()
  expect(invitationTarget(b,boss,t+43200000)).toBeTruthy()
  b.worldBoss.records.red_furnace_lord={bestBarsBroken:0,totalRaids:1,lifeSlain:false,everSlain:false,claimedBarMilestones:[]}
  expect(invitationTarget(b,boss,t+43200000)).toBeNull()
  const c=stage(250,5)
  expect(invitationTarget(c,clone,t)).toEqual({id:clone,slot:0})
  c.clones.trips=1
  expect(invitationTarget(c,clone,t)).toBeNull()
  const a=stage(600,10)
  Object.assign(a,{realmSubStage:2,minorSubStage:3})
  expect(invitationTarget(a,mirror,t)).toBeNull()
  const realm=realmForState(a), req=realm.breakthroughReq
  Object.assign(a,{qi:realm.qiCap,spirit:req.spiritMin,spiritStones:req.spiritStones})
  expect(invitationTarget(a,mirror,t)).toBeTruthy()
  a.ascensionMirrorCleared=true
  expect(invitationTarget(a,mirror,t)).toBeNull()
})

it('0/15/30 可见，45 和 59:59.999 拒，60:00 左端开。睡一夜、刷新、挂起、失焦不赚活跃分钟',()=>{
  const s=stage(100,2)
  const l = s.invitations={...emptyInvitations(),high:100,candidate:INVITATIONS[3],activeMs:1800000,wallMs:t+1800000,
    shown:INVITATIONS.slice(0,3).map((id,i)=>({id,activeMs:i*900000,wallMs:t+i*900000}))}
  const clock=(activeMs:number,wallMs:number)=>hasInvitationSeat({...l,activeMs},wallMs+t)
  expect(clock(2_700_000,2_700_000)).toBe(false)
  expect(clock(3_599_999,3_599_999)).toBe(false)
  expect(clock(3_600_000,3_599_999)).toBe(false)
  expect(clock(3_599_999,32_400_000)).toBe(false)
  expect(clock(3_600_000,3_600_000)).toBe(true)
  const now:ActivitySample={wall:l.wallMs+28800000,mono:28800000,engaged:true}
  for(const prev of [undefined,{wall:l.wallMs,mono:0,engaged:true},{wall:now.wall-100,mono:now.mono-100,engaged:false}])
    expect(sampleInvitations(s,prev,now)?.activeMs).toBe(l.activeMs)
  expect(sampleInvitations(s,now,{...now,wall:now.wall-1})).toBeNull()
  expect(sampleInvitations(s,now,{...now,mono:0})).toBeNull()
  expect(parseSave(serializeSave(s,now.wall),now.wall)?.invitations).toEqual(l)
  expect(parseSave(serializeSave({...s,invitations:{...l,shown:[...l.shown,l.shown[0]]}},now.wall),now.wall)).toBeNull()
})

it('Store 仅在可见时占一席，略过不重邀。不付课程、不发首礼，换档/领过/战斗中旧回调无效',async()=>{
  let ms=0
  vi.spyOn(Date,'now').mockImplementation(()=>t+ms)
  vi.spyOn(performance,'now').mockImplementation(()=>ms)
  const g=store.getState
  store.setState({...stage(0),invitations:undefined,saveStatus:'ready',saveEpoch:7})
  const q=g().observeInvitation(true,false)!
  expect(q.id).toBe(INVITATIONS[0])
  expect(await g().presentInvitation(q,()=>false)).toBe(false)
  expect(g().invitations?.shown).toHaveLength(0)
  expect(await g().presentInvitation(q,()=>true)).toBe(true)
  expect(await g().presentInvitation(q,()=>true)).toBe(false)
  expect(g().answerInvitation(q,true)).toBe(true)
  expect(g().observeInvitation(true,false)).toBeNull()
  expect(g().invitations?.shown[0].skipped).toBe(true)
  store.setState(stage(10,1))
  while(ms<870000){ ms+=30000; expect(g().observeInvitation(true,false)).toBeNull() }
  ms=899999
  expect(g().observeInvitation(true,false)).toBeNull()
  ms++
  const gift=g().observeInvitation(true,false)!
  expect(gift.id).toBe(INVITATIONS[1])
  expect(g().observeInvitation(true,true)).toBeNull()
  expect(g().immortalSeekTokens).toBe(0)
  const battle={}
  setBattleActive(battle,true)
  try { expect(await g().presentInvitation(gift,()=>true)).toBe(false) }
  finally { setBattleActive(battle,false) }
  store.setState({saveEpoch:8})
  expect(await g().presentInvitation(gift,()=>true)).toBe(false)
  const fresh=g().observeInvitation(true,false)!
  expect(g().claimFirstStarCallGift()).toBe(true)
  expect(g().immortalSeekTokens).toBe(10)
  expect(await g().presentInvitation(fresh,()=>true)).toBe(false)
  expect(g().invitations?.shown).toHaveLength(1)
})

it('慢档只看当前边沿，付过的课优先。第二页签和写盘失效不占位',async()=>{
  const old=stage(164,3)
  const now={mono:0,wall:t,engaged:true}
  expect(sampleInvitations(old,undefined,now)?.candidate).toBeUndefined()
  old.invitations=emptyInvitations()
  expect(sampleInvitations(old,undefined,now)?.candidate).toBe('world_boss_1')
  const s=stage(10,1)
  s.invitations=sampleInvitations(s,undefined,now)!
  expect(nextInvitation(s,t)).toBeTruthy()
  const paid={...s,storyJournal:{...s.storyJournal,seenBeats:['tut_ready','tut_grant:gear_enhance_main']}} as GameState
  expect(nextInvitation(paid,t)).toBeNull()
  store.setState({...s,saveEpoch:250,saveStatus:'ready'})
  const g=store.getState
  vi.spyOn(Date,'now').mockReturnValue(t)
  const ticket=g().observeInvitation(true,false)!
  vi.stubGlobal('window',{})
  const write=vi.spyOn(saveSession,'write').mockReturnValue('stale')
  let held=true
  vi.stubGlobal('navigator',{locks:{request:(_:string,_o:unknown,callback:(lock:unknown)=>boolean)=>callback(held?null:{})}})
  expect(await g().presentInvitation(ticket,()=>true)).toBe(false)
  expect(write).not.toHaveBeenCalled()
  held=false
  expect(await g().presentInvitation(ticket,()=>true)).toBe(false)
  expect(g().saveStatus).toBe('stale')
  expect(g().invitations?.shown).toHaveLength(0)
})
