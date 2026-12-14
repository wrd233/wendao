// 复用 v8DuelOverhaul 的试剑傀儡和招架窗口，补对照。只变更实例上的动效媒体查询桩。
import {readProject} from './read-project.mjs'
import {ok,equal} from 'node:assert/strict'
await readProject(async get=>{
 const {createInitialState}=await get('engine/saveEngine')
 const {DuelEngine,DUEL_STEP}=await get('engine/combat/DuelEngine')
 const {resolveCombatForm}=await get('engine/combat/combatForm')
 function run(reduced){
   let caught=0,press=0
   const fight=new DuelEngine({id:'cross_grid',name:'试剑傀儡',maxHp:50000,damage:20,speed:0,
     preferredRange:220,patterns:['cross_grid','cross_grid','cross_grid'],openingLine:'',awakeningLine:''},
     {combatForm:resolveCombatForm(createInitialState(1700000000000)),primarySwords:1,toxicity:0,
       primaryStyle:'sword',maxHp:1000,swordDamage:24,swordInterval:100,ultimateDamage:60,damageReduction:0},
     {onParry:()=>{caught=step}})
   fight.motionQuery={matches:reduced}
   let step=0
   while(!caught && step<800){
    if(!press&&fight.getView().hazards.some(h=>h.warning&&h.startsIn<.13)){
      ok(fight.triggerParry())
      press=step
    }
    step++
    fight.step()
   }
   ok(caught)
   const record=()=>({step,elapsed:+fight.getView().elapsed.toFixed(6),parryCooldown:+fight.getHud().parryCooldown.toFixed(6),
        hp:fight.getHud().playerHp,poise:fight.getHud().poise,rage:fight.getHud().rage})
   const rows=[record()]
   while(step<caught+120){
     step++
     fight.step()
     if([5,20,120].includes(step-caught))rows.push(record())
   }
   return {reduced,press,caught,rows}
 }
 const a=run(false),b=run(true)
 equal(a.press,b.press)
 equal(a.caught,b.caught)
 console.log(JSON.stringify({DUEL_STEP,a,b},null,2))
})
