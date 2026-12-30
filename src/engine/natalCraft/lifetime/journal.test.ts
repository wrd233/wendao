import { describe, expect, it } from 'vitest'
import type { GameState } from '../../../types/game'
import { grantTreasure } from '../../gachaEngine'
import { phantomStage } from '../../phantomEngine'
import { collectRelics } from '../../equipmentCollection'
import { equipRelicSlot } from '../../gearSetEngine'
import { prepareWorld } from '../../../../docs/development/V8-22B/identity/rites'
import { parseSave, serializeSave, createInitialState } from '../../saveEngine'
import { startTribulation } from '../../tribulationEngine'
import { finishRite23, startRite23 } from './rites'
import { rememberOriginal24, validJournal24, JOURNAL_LIMIT24, type Memory24 } from './journal'
import { readOriginalJourney24 } from './journey'
import { readLifetime, projectLifetime } from './core'
import { applyLifetime } from './actions'
import { actLives } from '../../chronicle/lives'
import { first, now, wood, freshTwinState, apply } from './testKit'

const fresh=()=>createInitialState(now)
describe('evidence belongs to a single original, never a species or a rendered frame',()=>{
  it('leaves an old opened book, unexplained wins and even long-held property historically blank',()=>{
    const old={...fresh(),reincarnationCount:40,bestTowerWave:68,relicSpiritExp:{[wood]:1000},natalWeaponId:wood}
    const raw=serializeSave(old,now), a=readOriginalJourney24(old,first)!
    expect(a.source).toBeNull();expect(a.uses).toBe(0);expect(a.events).toEqual([]);expect(a.rites).toEqual([])
    expect(readOriginalJourney24(old,wood)).toBeNull()
    expect(serializeSave(old,now)).toBe(raw);expect(old.relicLifetime).toBeUndefined()
  })
  it('pins first acquisition/observed win/oath while bounds drop the oldest replaceable event only',()=>{
    const s=fresh(), b=readLifetime(s), original=b.items[0]
    original.used=1;original.bonded=true
    rememberOriginal24(original,s,'acquire','smith:plain:1')
    rememberOriginal24(original,s,'win','tower:1')
    rememberOriginal24(original,s,'bind','bind')
    for(let i=0;i<200;i++){
      rememberOriginal24(original,s,'forge','return:origin:'+i)
      rememberOriginal24(original,s,'win','tower:'+String(i+2))
      rememberOriginal24(original,s,'bind','renew')
    }
    expect(original.journal).toHaveLength(JOURNAL_LIMIT24)
    expect(original.journal!.slice(0,3).map(r=>r[3])).toEqual(['smith:plain:1','tower:1','bind'])
    expect(original.journal![3][3]).toBe('return:origin:191')
    expect(validJournal24(original,s)).toBe(true)
    const current={...s,...projectLifetime(s,b)},a=readOriginalJourney24(current,first)!
    a.events[0].evidence='changed view'
    const stored=parseSave(serializeSave(current,now),now)!
    expect(readOriginalJourney24(stored,first)!.events[0].evidence).toBe('smith:plain:1')
  })
  it('reserves the bag by UID: a reserved original stays, a distinct namesake can be lent and returned',()=>{
    const initial=freshTwinState(),pupil='1:qingxuan'
    let s={...initial,...actLives(initial,{type:'admit',id:pupil})}
    const [a,b]=readLifetime(s).items
    s=apply(s,{kind:'carry',id:a.id})
    expect(applyLifetime(s,{kind:'lend',id:a.id,to:pupil})).toEqual({ok:false,reason:'recipient-or-reservation'})
    s=apply(s,{kind:'lend',id:b.id,to:pupil})
    expect(readOriginalJourney24(s,b.id)?.holder).toBe('pupil:'+pupil);expect(s.relicLifetime?.carry?.[wood]).toBe(a.id)
    s=apply(s,{kind:'return',id:b.id})
    expect(readOriginalJourney24(s,b.id)?.events.map(x=>x.kind)).toEqual(['lend','return'])
    const legacy={...s,relicLifetime:{...s.relicLifetime!,carry:undefined}}
    expect(applyLifetime(legacy,{kind:'lend',id:b.id,to:pupil})).toEqual({ok:false,reason:'recipient-or-reservation'})
  })
  it('chooses a witnessed carried projection, never another body; zero or multiple matches are not a choice',()=>{
    const k=wood,origin={source:'tower',sourceId:'5',eventKey:'one-visible-settlement'} as const
    const prize={kind:'relic',itemId:k,rarity:'rare'} as const
    for(const matches of [0,1,2]){
      const src={...freshTwinState(),realmIndex:0},b=readLifetime(src)
      for(const [i,o] of b.items.slice(0,2).entries()){o.phase='projection';if(i<matches)o.carryWitness=true}
      const state={...src,...projectLifetime(src,b)},first=b.items[0].id
      expect(phantomStage(state,k)).toBe(1);expect(phantomStage(state,k,b.items[2].id)).toBe(4)
      const before=serializeSave(state,now),paid=grantTreasure(state,prize,origin),after={...state,...paid.nextState}
      expect(serializeSave(state,now)).toBe(before)
      expect(paid.result.brokePhantom).toBe(matches===1)
      const awake=readLifetime(after).items.filter(o=>o.species===k&&o.phase==='body')
      expect(awake.length).toBe(matches===1?2:1)
      expect(readOriginalJourney24(after,first)?.phase).toBe(matches===1?'body':'projection')
      expect(after.relicEssence-state.relicEssence).toBe(8)
      expect(after.relicLifetime?.legacyStars?.[wood]).toBe(1)
      const again=grantTreasure(parseSave(serializeSave(after,now),now)!,prize,origin)
      expect(again.nextState).toEqual({});expect(again.result.brokePhantom).toBe(false)
    }
  })
  it('preserves unique legacy hand-guard rights but quarantines ambiguous species-only evidence',()=>{
    const s=fresh(),right={...s.swordTrials,nineThunderRelics:[wood]}
    expect(readLifetime({...s,swordTrials:right}).items[0].guardedNine).toBe(true)
    const mixed={...freshTwinState(),swordTrials:right},parsed=parseSave(JSON.stringify(mixed),now)!
    expect(parsed.relicLifetime!.unassignedNine).toEqual([wood]);expect(parsed.swordTrials.nineThunderRelics).toEqual([])
    expect(readLifetime(parsed).items.every(o=>!o.guardedNine)).toBe(true)
    expect(readOriginalJourney24(parsed,first)?.unassignedNine).toBe(true)
  })
  it('rejects malformed journals, future records, oversized references and contradictory backfilled wins',()=>{
    const s=fresh(),o=readLifetime(s).items[0]
    const samples:unknown[]=[null,{},[null],[['unobserved',1,0,'x']],[['win',1,0,'tower:2']],
      [['bind',1,0,'renew']],[['lend',2,0,'pupil:future']],[['forge',1,1,'from-future']],
      [['gift',1,0,'x'.repeat(257)]],Array.from({length:13},()=>['forge',1,0,'x']),
      [['acquire',1,0,'A'],['acquire',1,0,'B']], [['return',NaN,0,'X']]]
    for(const malformed of samples){
      const bad={...o,journal:malformed as Memory24[]}
      expect(validJournal24(bad,s)).toBe(false)
      expect(parseSave(JSON.stringify({...s,relicLifetime:{...readLifetime(s),items:[bad]}}),now)).toBeNull()
    }
  })
})
describe('an object has to accompany this complete successful rite',()=>{
  it("ignores a previous start's copied participant list after a real dismount, even if the player wears the item again",()=>{
    const base=prepareWorld(fresh(),'breakthrough',1),tr=startTribulation(base),stamp=structuredClone(tr.companion23!)
    let s:GameState={...base,tribulation:tr}
    s={...s,...equipRelicSlot(s,'weapon',null)}
    s={...s,...equipRelicSlot(s,'weapon',wood)}
    expect(s.tribulation!.companion23!.objects).toEqual([])
    const end={...s,...finishRite23(s,stamp,true)}
    expect(readOriginalJourney24(end,first)!.rites).toEqual([])
    expect(finishRite23(end,stamp,true)).toEqual({})
  })
  it('respects the real one-slot limit at both ends; restoring a suppressed slot is not historical presence',()=>{
    const raw={...fresh(),realmIndex:6}, k='relic_earth_seal'
    const have={...raw,...collectRelics(raw,[k],{source:'tower',sourceId:'26',eventKey:'fixed'})}
    const geared={...have,...equipRelicSlot(have,'artifact',k)}
    const extra=readLifetime(geared).slots.artifact!
    expect(extra).toBeTruthy()
    const open=startRite23(geared,'breakthrough','7').companion23!
    expect(open.objects).toEqual(expect.arrayContaining([first,extra]))
    const constrained={...geared,trials:{...geared.trials,activeId:'lone_sword'}}
    expect(startRite23(constrained,'breakthrough','7').companion23!.objects).toEqual([first])
    const result=finishRite23({...constrained,tribulation:{...startTribulation(geared),companion23:open}},open,true)
    expect(result.relicLifetime?.items.find(x=>x.id===extra)?.scars).toEqual([])
    expect(result.relicLifetime?.items.find(x=>x.id===first)?.scars).toHaveLength(1)
  })
  it('never turns unrecognized input into a permanent decline; delayed, paid and reversed states remain explicit',()=>{
    const s=prepareWorld(fresh(),'breakthrough',1), t=startTribulation(s)
    const after={...s,...finishRite23({...s,tribulation:t},t.companion23,true)}
    const stamp=t.companion23!.id
    const act=(state:GameState,kind:'take'|'defer'|'decline'|'undo')=>applyLifetime(state,{id:first,rite:stamp,kind})
    expect(act(after,'no-choice' as 'decline')).toEqual({ok:false,reason:'unknown-action'})
    const delayed=act(after,'defer');if(!delayed.ok)throw Error(delayed.reason)
    const wait={...after,...delayed.patch};expect(act(wait,'defer')).toEqual({ok:false,reason:'unchanged'})
    expect([wait.spiritStones,wait.relicEssence]).toEqual([after.spiritStones,after.relicEssence])
    const spend=act(wait,'take');if(!spend.ok)throw Error(spend.reason)
    const taken={...wait,...spend.patch};expect([taken.spiritStones,taken.relicEssence]).toEqual([wait.spiritStones-2,wait.relicEssence-1])
    const reverse=act(taken,'undo');if(!reverse.ok)throw Error(reverse.reason)
    const restored={...taken,...reverse.patch}
    expect([restored.spiritStones,restored.relicEssence]).toEqual([wait.spiritStones,wait.relicEssence])
    expect(act(restored,'undo')).toEqual({ok:false,reason:'sealed-or-installed'})
    const no=act(restored,'decline');if(!no.ok)throw Error(no.reason)
    expect(no.patch.spiritStones).toBeUndefined()
  })
})
