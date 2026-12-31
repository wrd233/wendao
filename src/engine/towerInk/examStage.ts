import { lookupFloor, type Exam, type Question, type Win } from '../../data/v15Combat'
import { ENEMY_ARCHETYPES, TOWER_BOSS_MAP } from '../../data/towerEcology'
import { boundedFor, distance, offset, point, toward } from './geometry'
import type { ArenaEnemy, ArenaState, Point } from './types'

export interface ExamResponse {
  type:'examRespond'
  attemptID:string
  waveID:number
  phaseID:string
  castUID:string
  rootEventID:string
  windowId:Win['windowId']
  targetUID:string
  partUID:string|null
}
export interface RedCircle {
  sourceUID:string
  castUID:string
  targetUID:string
  partUID:string|null
  windowId:Win['windowId']
  tellTick:number
  openTick:number
  closeTick:number
  geometry:Win['geometry']
  from:Point
  to:Point
  normal:Point
  radius:number
  state:'tell'|'open'|'answered'|'missed'
}
export interface ExamHud {
  questionId:Question
  cueId:Exam['cueId']
  formationUntil:number
  phase:number
  opportunities:number
  passed:boolean
  mastery:boolean
  redCircle?:RedCircle
  responseReadyAt:number
  lastAnswerTick?:number
}

export function announceExam(s:ArenaState) {
  delete s.exam
  if(!s.setup.grandStage || 'bossId' in s.setup) return
  const exam=lookupFloor(s.setup.floor)
  if(!exam) return
  s.exam={questionId:exam.questionId,cueId:exam.cueId,formationUntil:s.stageStartTick+120,
    phase:0,opportunities:0,passed:false,mastery:false,responseReadyAt:0}
}

/** On entry the tower already owns one unsplit HP budget. Muster it on the
 * first simulation step, before any AI or strikes. Never change the floor key. */
export function musterExam(s:ArenaState,exam:Exam) {
  const {placementWorld:placement,formation,questionId:q}=exam
  const primary=s.enemies[0]
  const extras=s.enemies.slice(1)
  const total=primary.maxHp
  const batch:ArenaEnemy[]=[]
  let assigned=0,anchor=0
  for(const row of formation) for(let i=0;i<row.count;i++) {
    const boss=row.kind==='boss'?TOWER_BOSS_MAP[row.bossId]:undefined
    const cfg=row.archetypeId?ENEMY_ARCHETYPES[row.archetypeId]:undefined
    const [x,y]=placement.anchorWorld[anchor%placement.anchorWorld.length]
    // The split firing points of Q2 both belong to the two ranged adds.
    if(!boss||q!=='Q2') anchor++
    const pos=boss?point(primary):{x:placement.mirrorX?-x:x,y}
    if(q==='Q3' && !boss && primary.bossId) pos.y+=2.9
    if(q==='Q1'&&!boss) Object.assign(pos,offset(pos,toward({x:0,y:0},pos),2))
    if(distance(s.player,pos)<.85) Object.assign(pos,boundedFor(s,offset(pos,toward(s.player,pos),1.1)))
    if(batch.some(m=>distance(m,pos)<.5)) pos.y+=1
    const hp=total*row.hpShareBps/10000/row.count
    const poise=q==='Q3'?Math.max(6,cfg?.poise??10):cfg?.poise??primary.maxPoise
    const e:ArenaEnemy={...pos,id:batch.length?++s.nextZoneId:primary.id,hp,maxHp:hp,
      role:cfg?.role??'王',name:boss?.name??cfg!.name,bossId:boss?.id,archetype:row.archetypeId??undefined,
      radius:cfg?.radius??.62,visualScale:cfg?.visualScale??boss?.visualScale,
      poise,maxPoise:poise,openUntil:0,spawnTick:s.stageStartTick,wave:1,venomUntil:0,markUntil:0,
      sequence:0,nextCast:s.tick+180,abilityCd:s.tick+180}
    batch.push(e)
    if(batch.length>1) assigned+=batch[batch.length-2].hp
  }
  const last=batch[batch.length-1]
  last.maxHp=last.hp=total-assigned
  // Keep identity of the arena's primary body for the camera and health bar.
  Object.assign(primary,batch[0])
  batch[0]=primary
  s.enemies=[...batch,...extras]
  s.themeTitle=exam.encounterId+' · '+primary.name
  return batch
}

