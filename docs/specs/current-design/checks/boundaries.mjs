// 根目录 node docs/specs/current-design/checks/boundaries.mjs
// 固定初值。只核结算，不伪装成自然养成。正式 src 只向外复制。
import {readProject} from './read-project.mjs'
import {ok, equal} from 'node:assert/strict'
await readProject(async get=>{
 const {useGameStore:game}=await get('store/useGameStore')
 const {createInitialState}=await get('engine/saveEngine')
 const {createEmptyCaveGrid}=await get('engine/caveGrid')
 const {gauntletReward}=await get('engine/arenaEngine')
 const results={cave:[],pills:[],arena:[]}
 function start(fields={}){
   const base=createInitialState(1700000000000)
   game.setState({...base,realmIndex:4,unlockedSystems:['cave','alchemy'],qi:1000000,
     spiritStones:10000,saveNow:()=>{},...fields})
   return game.getState()
 }
 for (const rank of [0,1,5,6]){
  for (const levels of [1,3]){
   const base=start({activeSchoolId:rank?'xuantian':null,schoolRank:rank,caveGrid:createEmptyCaveGrid()})
   ok(base.placeCaveBuilding(0,0,'spirit_spring'))
   for(let i=1;i<levels;i++)ok(game.getState().upgradeCaveCell(0,0))
   const before=game.getState()
   ok(before.demolishCaveCell(0,0))
   const after=game.getState()
   results.cave.push({rank,levels,paid:base.spiritStones-before.spiritStones,qi:base.qi-before.qi,
     returned:after.spiritStones-before.spiritStones,net:after.spiritStones-base.spiritStones})
  }
 }
 for (const count of [1,2]){
  const base=start({daoTiers:{alchemy_sage:2},pills:{battle_fury:2}})
  for(let j=0;j<count;j++)ok(base.setBattlePill(j,'battle_fury'))
  const result=game.getState().consumeBattlePills()
  results.pills.push({count,spent:2-game.getState().pills.battle_fury,fury:result.fury})
 }
 for(const seq of [[4,4,4,4,4],[5,5,5,5],[1,1,1,1],[5,4]]){
   let state=start()
   const a=[]
   for(const done of seq){
    const next=gauntletReward(state,done,false,()=>.23)
    a.push([next.spiritStones-state.spiritStones,next.immortalSeekTokens-state.immortalSeekTokens,
       next.reforgeStones-state.reforgeStones,next.lifeGauntletWins])
    state={...state,...next}
   }
   results.arena.push({seq,rewards:a,total:[0,1,2].map(i=>a.reduce((s,item)=>s+item[i],0))})
 }
 equal(results.pills[0].fury,results.pills[1].fury)
 console.log(JSON.stringify(results,null,2))
})
