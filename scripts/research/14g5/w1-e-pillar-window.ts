// W1-E: compare an observable choice, not AFK/NIKKE formulas or results.
// Bundled with this repo's esbuild; no network, no writes, no reward settlement.
import { createInitialState } from '../../../src/engine/saveEngine'
import { makeWorldBossSetup } from '../../../src/engine/towerFusion'
import { createWorldBossArena, stepWorldBossArena, finalizeWorldBossOutcome } from '../../../src/engine/towerInk/worldBossArena'
import { BATTLE_HZ } from '../../../src/engine/towerInk/moves'
import type { ArenaInput } from '../../../src/engine/towerInk/types'

type Policy = 'far-anchor' | 'read-pillars' | 'auto'
const seeds = [7, 17, 42] as const
function run(seed: number, policy: Policy, fixture: 'controlled' | 'unaltered-setup') {
  const state = createInitialState(7)
  state.realmIndex = 4 // fixture, not a natural progression or boss-unlock claim
  const setup = makeWorldBossSetup(state, 'vermilion_phoenix', 'daily_raid')
  if (fixture === 'controlled') {
    // Same five substitutions as src/engine/towerInk/worldBossArena.test.ts:battle().
    setup.player.hp = 1e6; setup.player.attack = 100; setup.enemy.attack = 1
    setup.barBaseHp = 3000; setup.trueKillHp = 1e7
  }
  const a = createWorldBossArena(setup, seed)
  let lastTarget: number | undefined
  const casts: number[] = [], clears: number[] = [], commands: {at:number; which:string}[] = []
  let prevEnd = 0, prevBroken = 0
  while (a.status === 'running') {
    let cmd: ArenaInput | undefined
    if (a.tick === 0) {
      cmd = policy === 'auto' ? {type:'mode',mode:'auto'} : {type:'point',x:-13,y:8}
      commands.push({at:a.tick+1,which:policy === 'auto' ? 'auto':'far'})
    } else if (policy === 'read-pillars' && a.tick % 12 === 0) {
      // Observe the public raid kind/positions only, then send a legal move; no HP writes,
      // no prediction of hidden spawn time, direct impact(), skip ticks, or charge grants.
      const p = a.enemies.filter(e=>e.raidKind==='pillar' && e.hp > 0)
        .sort((x,y)=>Math.hypot(x.x-a.player.x,x.y-a.player.y)-Math.hypot(y.x-a.player.x,y.y-a.player.y) || x.id-y.id)[0]
      if (p && p.id !== lastTarget) {
        cmd = {type:'point',x:p.x,y:p.y}; lastTarget=p.id; commands.push({at:a.tick+1,which:'pillar:'+p.id})
      } else if (!p && lastTarget !== undefined) {
        cmd={type:'point',x:-13,y:8}; lastTarget=undefined; commands.push({at:a.tick+1,which:'far'})
      }
    }
    stepWorldBossArena(a,cmd)
    if (a.raid.castEnd && a.raid.castEnd !== prevEnd) casts.push(a.tick)
    prevEnd = a.raid.castEnd
    if (a.raid.pillarsBroken > prevBroken) {
      for(let i=prevBroken;i<a.raid.pillarsBroken;i++) clears.push(a.tick)
      prevBroken = a.raid.pillarsBroken
    }
  }
  const end = finalizeWorldBossOutcome(a)
  const events = a.raid.events.filter(e=>e.kind==='interrupt' || e.kind==='rain').map(e=>({tick:e.tick,kind:e.kind}))
  return {fixture,seed,policy,actualSetup:{hp:setup.player.hp,atk:setup.player.attack,enemyAtk:setup.enemy.attack,barHp:setup.barBaseHp},endTick:a.tick,status:a.status,casts,clears,events,commands,
    terminal:{bars:end.barsBroken,bossDamage:end.totalDamage,pillars:end.pillarsBroken,interrupts:a.raid.interrupts,hordeKills:end.hordeKills,raidSurvived:end.victory}}
}
const rows = (['controlled','unaltered-setup'] as const).flatMap(f=>seeds.flatMap(s=>(['far-anchor','read-pillars','auto'] as const).map(p=>run(s,p,f))))
if(rows.length!==18 || BATTLE_HZ!==120 || rows.some(r=>r.endTick>75*BATTLE_HZ)) throw Error('window protocol')
console.log(JSON.stringify({protocol:'W1-E.1',source:'14891402409462bacffde61cc5507634e59dd128',hz:BATTLE_HZ,probe:'vermilion_phoenix/daily_raid',seeds,rows},null,2))
