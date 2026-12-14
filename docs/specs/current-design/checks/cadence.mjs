// 无阵、空田、无扫荡、无分身、无追层。只量宗门侧的参、灵石及被截流水。
import {readProject} from './read-project.mjs'
import {ok,equal} from 'node:assert/strict'
await readProject(async get=>{
 const {createInitialState}=await get('engine/saveEngine')
 const {calculateOfflineProgress,sideStoneCap}=await get('engine/offlineEngine')
 const {useGameStore:game}=await get('store/useGameStore')
 const {advanceSect}=await get('engine/sectEngine')
 const {REALMS}=await get('data/realms')
 const base=createInitialState(1700000000000)
 const setup={...base,realmIndex:6,realmSubStage:0,unlockedSystems:REALMS[6].unlocksSystems,bestTowerWave:60,towerAuto:{...base.towerAuto,enabled:false},
  daoTiers:{sect_court:2},everDaoTiers:{sect_court:2},sectRts:{...base.sectRts,firstClearedVeins:['jade_spring']}}
 const one=(id,job,tier,rank=1)=>({id,job,tier,rank,root:'wood',trait:'steady_hand',name:'问'+id,progressSec:0})
 const scenarios={
   outerGarden:[one(1,'garden','outer',4)],outerMine:[one(1,'mine','outer',4)],innerMine:[one(1,'mine','inner',2)],
   withExpedition:[one(1,'mine','outer',4),one(2,'guard','inner',3)],none:[]
 }
 const out={capPerSec:sideStoneCap(setup)}
 for(const [name,disciples] of Object.entries(scenarios)){
    const initial={...setup,sect:{...base.sect,name:'照影',serial:disciples.length,disciples,
       expedition:name==='withExpedition'?{discipleId:2,veinId:'jade_spring',remainingSec:180,contested:false}:null}}
    const scenariosOut={}
    for(const [key,seconds] of Object.entries({online:.1,entire:600,split:60,atCapture:180})){
     let s=initial,raw=initial,gross=0
     if(key==='online')game.setState({...s,saveNow:()=>{}})
     for(let left=6000;left>0;left-=Math.round(seconds*10)){
       const dt=Math.min(seconds,left/10)
       if(key==='online'){
          game.getState().tick(dt)
          s=game.getState()
       }else{
          const patch=calculateOfflineProgress(s,dt,()=>.5)
          s={...s,...patch.nextState,lastSavedAt:s.lastSavedAt+dt*1000}
       }
       const sect=advanceSect(raw,dt,()=>.5)
       raw={...raw,...sect.nextState}
       gross+=sect.report.stones
     }
     const n=v=>+v.toFixed(6)
     scenariosOut[key]={ginseng:(s.herbs.crimson_ginseng??0)-(initial.herbs.crimson_ginseng??0),gross:n(gross),
       paid:s.spiritStones-initial.spiritStones,carry:n(s.dispatchStoneCarry),overflow:n(s.dispatchStoneOverflow),
       memoirs:s.clones.memoirs-initial.clones.memoirs,held:s.sect.controlledVeins,faith:n(s.sect.faith)}
    }
    out[name]=scenariosOut
 }
 equal(out.none.online.paid,0)
 ok(out.outerGarden.entire.ginseng>out.outerGarden.online.ginseng)
 ok(out.innerMine.entire.paid>out.innerMine.online.paid)
 console.log(JSON.stringify(out,null,2))
})
