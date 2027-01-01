import { afterEach, expect, it, vi } from 'vitest'
import { cues } from '../../../docs/design/v15-combat/c5-audiovisual-lexicon.json'
import { inkSynth, type InkNote } from '../../audio/inkSynth'
import { cueScore } from '../../audio/voices'
import { combatFixture } from '../../engine/towerInk/combatFixtures'
import { stepArena } from '../../engine/towerInk'
import { ExamScore } from './examScore'
import { examFrame, respond } from './examView'
import { ExamTrace } from './examTrace'
import { emptyFrame } from './clock'

afterEach(()=>vi.restoreAllMocks())

it('24 个金石短音在两个采样率及三个种子均为有限干声',()=>{
  const names=new Set<string>()
  for(const c of cues) for(const stage of ['telegraph','open','accepted'] as const) {
    const { name, notes, intervalSeconds }=c.audio[stage]
    names.add(name)
    for(const rate of [44100,48000]) for(const seed of [17,42,73]) {
      const pcm=cueScore({kind:'ink',name,notes:notes as unknown as InkNote[],interval:intervalSeconds}).render(rate,seed)
      const peak=pcm.reduce((p,n)=>Math.max(p,Math.abs(n)),0)
      expect(peak).toBeGreaterThan(0)
      expect(peak).toBeLessThan(.1)
      expect(pcm[0]).toBe(0)
      expect(pcm.at(-1)).toBe(0)
    }
  }
  expect(names.size).toBe(24)
})

function sound() {
  vi.spyOn(inkSynth,'examReady','get').mockReturnValue(true)
  return vi.spyOn(inkSynth,'playInk').mockReturnValue({audioSec:1,effects:1,trustedGesture:true})
}

it('跨帧追时只播当前开窗，静音及暂停不留待发音',()=>{
  const play=sound()
  for (const mute of [false,true]) {
    const {s}=combatFixture([],65,'blade','B')
    s.mode='manual'
    s.config.frequency=1
    const score=new ExamScore()
    for(let i=0;i<240;i++) {stepArena(s);score.listen(s,mute)}
    score.present(examFrame(s,false),false)
    score.listen(s,false)
    score.present(examFrame(s,false),false)
  }
  expect(play).toHaveBeenCalledOnce()
  expect(play.mock.calls[0][0]).toBe('v15:Q4:open')
})

it('真实 Q4 逐刻核对有声与静音终局、操作、派发与反断凭据',()=>{
  sound()
  const {s,rows}=combatFixture([],65,'blade','B')
  const twin=combatFixture([],65,'blade','B').s
  for(const x of [s,twin]){
    x.mode='manual'
    x.config.frequency=1
    x.config.attack=10
    x.enemies[0].maxHp=x.enemies[0].hp=1e9
    x.obstacles=[]
  }
  const trace=new ExamTrace(s,{attemptID:'test',sourceSHA:'test',srcTree:'tree',saveEpoch:'22',rulesVersion:'I',
    seed:73,setupFingerprint:s.setup.fingerprint,inputTapeHash:'empty',encounterMode:'tower'},rows)
  const score=new ExamScore(), quiet=new ExamScore()
  let same=true
  while(s.status==='running'){
    if(s.tick===240) {
      for(const x of [s,twin]) {
        const f=examFrame(x,true)!
        if(!('pin' in f)) throw Error('no pin')
        const e=x.enemies.find(m=>m.lastCastTick===f.r.tellTick)!
        Object.assign(x.player,{x:e.x+f.r.normal.x*1.1,y:e.y+f.r.normal.y*1.1})
        x.config.frequency=100
        x.beatOrigin=x.tick+1+36-180
        expect(respond(x,f.pin.context,false)).toBe(true)
        if(x===s) trace.intent(f.pin.context,x.tick,'KeyT')
      }
    }
    stepArena(s); stepArena(twin)
    trace.observe(s)
    score.listen(s,false); quiet.listen(twin,true)
    same &&= s.tick===twin.tick && s.status===twin.status && s.player.hp===twin.player.hp &&
      s.enemies.every((m,i)=>m.hp===twin.enemies[i].hp)
    if(s.tick%4===0){
      const f=examFrame(s,true)!
      trace.paint(s,f,emptyFrame(),true,score.present(f,false))
      quiet.present(examFrame(twin,true),false)
    }
  }
  expect(same).toBe(true)
  expect(s.log).toEqual(twin.log)
  expect(s.inputs).toEqual(twin.inputs)
  const t=trace.snapshot(s)
  expect(t.complete).toBe(true)
  expect(t.witnesses[0]).toMatchObject({contactTick:241})
  expect(t.intents[0]).toMatchObject({tick:241,accepted:true})
  expect(t.audio[1]).toMatchObject({tick:240,name:'v15:Q4:open'})
  expect(t.consumptions.length).toBeGreaterThan(0)
  expect(t.observations.some(o=>o.type==='exam.evidence.real-body-hit')).toBe(true)
})
