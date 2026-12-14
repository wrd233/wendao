// 只读当前仓库的程序副本，建立临时内存世界。命令见 26-evidence.md。
// 以 4.0 paired.mjs 的金丹组为对照，补库存、采收边界、意向、其他来源与拆分窗口。
import {mkdtempSync, cpSync, symlinkSync, rmSync, readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {createServer} from 'vite'
import {createHash} from 'node:crypto'
import {deepStrictEqual} from 'node:assert'
const project = fileURLToPath(new URL('../../../../',import.meta.url))
const work=mkdtempSync(join(tmpdir(),'life-v21-'))
const random=Math.random, now=Date.now
const start=1700000000000
let server
try {
  cpSync(join(project,'src'),join(work,'src'),{recursive:true})
  cpSync(join(project,'package.json'),join(work,'package.json'))
  symlinkSync(join(project,'node_modules'),join(work,'node_modules'),'junction')
  server=await createServer({root:work,publicDir:false,configFile:false,cacheDir:join(work,'cache'),
    logLevel:'silent',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  const get=p=>server.ssrLoadModule('/src/'+p+'.ts')
  const {createInitialState,serializeSave,parseSave}=await get('engine/saveEngine')
  const {REALMS}=await get('data/realms')
  const {createStarterCaveGrid}=await get('engine/caveGrid')
  const {calculateOfflineProgress}=await get('engine/offlineEngine')
  const {useGameStore}=await get('store/useGameStore')
  const {buyBossInsight}=await get('engine/sinkEngine')
  const {assignClone}=await get('engine/cloneEngine')
  const {myriadDeduce}=await get('engine/progressionEngine')
  let clock=start
  Date.now=()=>clock
  Math.random=()=>.99
  const fresh=(i)=>({...createInitialState(start,Math.random),realmIndex:i,unlockedSystems:REALMS[i].unlocksSystems,
    caveGrid:createStarterCaveGrid(5,start)})
  const base=fresh(4)
  const snap=serializeSave(base)
  const heart={...base,spirit:2150,bestTowerWave:40}
  const paid=buyBossInsight(heart,'demon',5)
  const young={...fresh(5),spirit:4001}
  young.clones.slots[0]={job:'travel',progressSec:700,cycles:5}
  const away=assignClone(young,0,'furnace')
  const returned=assignClone({...young,clones:away},0,'travel')
  const stateOf=s=>({spirit:s.spirit,deduction:s.deductionPoints})
  const deduction=myriadDeduce(young,1)
  const results={engine:'V21',srcFingerprint:createHash('sha256').update(
    readFileSync(join(work,'src','engine','offlineEngine.ts'))).digest('hex'),baseBytes:Buffer.byteLength(snap),
    roundTrip:!!parseSave(snap),insight:{before:heart.spirit,after:paid?.spirit,need:REALMS[4].breakthroughReq.spiritMin},
    clone:[young.clones.slots[0],away.slots[0],returned.slots[0]],
    deduce:[stateOf(young),stateOf(deduction)],rows:[]}
  const sum=m=>Object.values(m).reduce((n,x)=>n+x,0)
  const round=n=>Math.round(n*10000)/10000
  function run(tag,secs,mode,intent='breakthrough',stock=0,auto=true) {
    clock=start
    const s=fresh(tag==='travel'?5:4)
    const wave=['sweep','travel','push'].includes(tag)?20:0
    Object.assign(s,{herbs:{green_spirit_grass:stock},pills:{},retreatIntent:intent,bestTowerWave:wave,
      towerPeakWave:wave,towerRewardWave:wave,towerTokenWave:wave,
      imprintedSweepWave:tag==='travel'?0:wave,towerAuto:{...s.towerAuto,enabled:tag==='push',currentWave:wave+1}})
    if(tag==='travel')s.clones.slots[0]={job:'travel',progressSec:0,cycles:0}
    const plot=s.caveGrid.flat().find(c=>c.farm)
    if(tag==='near') plot.farm.progressSec=298
    s.alchemy.autoCraft=auto
    let z=s,reports=0
    const origin=JSON.stringify(s)
    const online=mode.startsWith('on')
    const dt=+mode.split('/')[1]||secs
    const count=Math.ceil(secs/dt)
    if(online)useGameStore.setState(s)
    for(let j=0;j<count;j++){
      const step=Math.min(dt,secs-j*dt)
      clock=start+Math.round(Math.min(secs,(j+1)*dt)*1000)
      if(online){
        useGameStore.getState().tick(step)
        z=useGameStore.getState()
      }else{
        const {nextState,summary}=calculateOfflineProgress(z,step,Math.random)
        z={...z,...nextState,lastSavedAt:clock}
        reports+=summary.sweepRuns
      }
    }
    deepStrictEqual(JSON.stringify(s),origin)
    const b=z.alchemy.batch
    results.rows.push({tag,secs,mode,intent,stock,auto,qi:round(z.qi-s.qi),herbs:sum(z.herbs),
      grass:z.herbs.green_spirit_grass||0,pills:sum(z.pills),batch:b?[round(b.elapsedSec),round(b.durationSec)]:null,
      stone:z.spiritStones-s.spiritStones,memoir:z.clones.memoirs-s.clones.memoirs,
      trips:z.clones.trips,wave:z.bestTowerWave,imprint:z.imprintedSweepWave,sweeps:reports,tokens:z.immortalSeekTokens-s.immortalSeekTokens})
  }
  for(const m of ['on/0.1','on/1','off','off/60','off/1']){
    run('pair',600,m)
    run('pair',600,m,'breakthrough',0,false)
    run('supply',600,m,'breakthrough',8)
    run('near',2,m,'breakthrough',1)
    run('herbIntent',600,m,'alchemy')
  }
  for(const m of ['on/1','off','off/60']){
    for(const h of [224,225,299,300,328,329,330,599,601,703,704,705])run('boundary',h,m)
    run('travel',1440,m)
    run('push',1440,m,'treasure',0,false)
    run('sweep',1440,m,'treasure',0,false)
  }
  console.log(JSON.stringify(results,null,2))
} finally {
  Date.now=now
  Math.random=random
  if(server)await server.close()
  rmSync(work,{recursive:true,force:true})
}
