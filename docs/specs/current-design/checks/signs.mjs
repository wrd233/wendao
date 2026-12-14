// 以旧引擎实判。对同一组快照与同一组战斗种子，只改入场签和接手法。
import {readProject} from './read-project.mjs'
import {readFileSync} from 'node:fs'
import {ok,equal} from 'node:assert/strict'
const cases=JSON.parse(readFileSync(new URL('./battle-input.json',import.meta.url)))
const seeds=[17,29,41,47,73,101,137,211]
function seed(n){
 let v=n>>>0
 Math.random=()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296)
}
await readProject(async get=>{
 const {CombatEngine}=await get('engine/combat/CombatEngine')
 const {inkSynth}=await get('audio/inkSynth')
 const {BOON_MAP}=await get('data/roguelike')
 const {openingBoonCount}=await get('engine/combat/runRules')
 const canvas={width:800,height:480,getContext:()=>({}),getBoundingClientRect:()=>({width:800,height:480})}
 let t=0,callback
 Object.assign(globalThis,{window:{devicePixelRatio:1,matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})},
      requestAnimationFrame:f=>(callback=f,1),cancelAnimationFrame:()=>{callback=null}})
 Object.defineProperty(globalThis,'performance',{value:{now:()=>t*1000}})
 inkSynth.enabled=false
 // 按原5A的渲染桩做法。单进程临时副本内，画布绘制不参加；调度器和碰撞仍由现版驱动。
 CombatEngine.prototype.render=()=>{}
 CombatEngine.prototype.arenaImage=()=>canvas
 function bridge(form){
   // 这些仅是旧引擎已有触发的剥离假设。保留具体能力，不直接送倍率。
   const k={flying_sword:'sword_ring',heavy_melee:'melee_blood',thunder_cast:'thunder_bounce',
      venom_aura:'venom_chain',orbit_array:'orbit_aegis'}[form]
   const rule={flying_sword:{triggers:['thunder_gain_sword_intent','intent_release_sword_rain']},
      heavy_melee:{},thunder_cast:{triggers:['crit_spawn_thunder']},
      venom_aura:{poisonPrimer:45},orbit_array:{triggers:['cave_overload']}}[form]
   return [{...BOON_MAP['boon_'+k],effect:rule}]
 }
 const high={flying_sword:['sword_domain','thunder_chain','sword_ring'],heavy_melee:['melee_blood','melee_whirl','heavenly_might'],
   thunder_cast:['thunder_bounce','thunder_cloud','thunder_judgment'],venom_aura:['venom_shell','toxic_sea','venom_chain'],
   orbit_array:['orbit_aegis','orbit_twin','formation_meteor']}
 const round=n=>+n.toFixed(4)
 function sample(c,w,n,mode,group){
  const {stats,profile,toxicity,form}=c
  t=0;callback=null
  seed(n)
  let pass=false,dead=false,hud,first=-1,attack=-1,poison=-1,hits=0,loss=0,actual=0,casts=0,beat=0
  const m=new Map()
  const game=new CombatEngine(canvas,{
    getStats:()=>stats,getToxicity:()=>toxicity,screenShakeEnabled:()=>false,getProfile:()=>profile,
    spendEncounterStones:()=>false,onWaveClear(a){if(a===w)pass=true},
    onRunEnd(){dead=!pass},onHudUpdate(h){hud=h},
    onDaoMoment(a){if(!m.has(a))m.set(a,t)},
    onDaoForm(a,combo){if(!combo&&attack<0)attack=t},
    onDaoPoisonBurst(){if(poison<0)poison=t},
    onEnemyDamage(val,boss){if(val>0){hits++;actual+=val;if(first<0)first=t}}
  })
  game.setControlMode('auto_pilot')
  game.startRun(w)
  let l=0
  while(game.isChoosing()&&l++<12)game.takeAutoChoice()
  ok(game.isFighting())
  const len=openingBoonCount(w)
  equal(game.activeBoons.length,len)
  const choices=game.activeBoons.map(b=>b.id.slice(5))
  if(mode==='删'||mode==='接'||mode==='动')game.activeBoons=[]
  if(mode==='接'||mode==='动')game.activeBoons=bridge(form)
  if(mode==='峰')game.activeBoons=high[form].slice(0,len).map(k=>BOON_MAP['boon_'+k])
  game.statsCache=undefined
  ok(game.activeBoons.every(Boolean))
  // 不让某个方案抽了签或重抽一次就改变开局随机位置。随后旧引擎仍有共享随机消耗。
  seed(100003*n+w)
  const fire=game.activeBoons.map(b=>b.id.slice(5))
  const startHP=game.playerMaxHp
  let f=0,took=false,control=0
  while(f<30*90&&!pass&&!dead){
   if(mode==='动'&&!took&&hud.boss&&hud.ultimateCharge>=100){
    took=true;game.setControlMode('manual_kite');game.castUltimate();control=6
   }
   if(control>0&&!--control)game.setControlMode('auto_pilot')
   t=++f/30
   const hp=game.playerHp
   callback(t*1000)
   loss+=Math.max(0,hp-game.playerHp)
   beat=Math.max(beat,game.breaks)
   casts=Math.max(casts,game.casts)
   if(!pass&&!dead)ok(game.isFighting())
  }
  const result=[c.checkpoint,c.swap?1:0,c.current,form,group,w,round(c.probe[w]),+(c.probe[w]>=1),n,mode,choices.join('|'),fire.join('|'),
   pass?1:0,dead?1:0,!pass&&!dead?1:0,round(t),round(first),round(attack),round(poison),
   round(m.get('thunder')??-1),round(m.get('beam')??-1),hits,casts,beat,+took,round(game.playerHp/startHP),round(loss/startHP),Math.round(actual)]
  game.destroy()
  return result
 }
 const rows=['档,换兵,原峰,形,组,层,后台比,放行,种,法,抽出,实用,赢,败,未完,秒,初伤,兵形见证,毒爆,雷,束,有伤次数,神通,破定,接手,余血比,减血差和比,实伤']
 for(const c of cases){
  const normal=Math.min(100,5*Math.ceil((1+c.current)/5))
  for(const [group,w] of [['近',normal],['弱',Math.max(5,c.boundary-5)],['界',c.boundary],['强',Math.min(100,c.boundary+5)]]){
   if(c.boundary+5>100&&group==='强')continue
   const modes=['旧','删','接','峰','动']
   for(const n of seeds)for(const mode of modes)rows.push(sample(c,w,n,mode,group).join(','))
  }
 }
 console.log(rows.join('\n'))
})

