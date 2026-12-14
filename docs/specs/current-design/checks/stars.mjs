// 只抽取旧星盘实装的连线与效果。新案由 model/stars.py 单独映射。
import {readProject} from './read-project.mjs'
await readProject(async get=>{
 const {TALENT_NODES}=await get('data/talents')
 const {STAR_CORES,STAR_CORE_REALMS}=await get('data/starCores')
 const {CONSTELLATIONS}=await get('data/constellations')
 const nodes=TALENT_NODES.map(({x,y,modifiers,...rest})=>({...rest,
    mods:modifiers.map(({stat,bucket,value})=>[stat,bucket,value])}))
 console.log(JSON.stringify({nodes,cores:STAR_CORES,sockets:STAR_CORE_REALMS,stars:CONSTELLATIONS},null,2))
})

