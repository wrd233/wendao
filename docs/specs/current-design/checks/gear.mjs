// 器法源 ID 与旧功能快照，用于校对新表的全覆盖及改名。
import {readProject} from './read-project.mjs'
await readProject(async get=>{
 const {RELICS:rs,TECHNIQUES:ts}=await get('data/relicsAndTechniques')
 const {GEAR_SETS:s,LEGENDARY_EFFECTS:l}=await get('data/gearSets')
 const {REFORGE_AFFIXES:a,REFORGE_GRADES:g,TECHNIQUE_MASTERY_RANKS:m,CORE_TECHNIQUE_SECRETS:b,TECHNIQUE_COMBOS:c}=await get('data/gearDepth')
 const {TREASURE_POOL:pool,TECHNIQUE_TREASURE_RARITIES:rarities}=await get('data/gacha')
 const {INSCRIPTIONS:marks,REFINING_TIERS:grades}=await get('data/refining')
 const obj={rs,ts,s,l,a,g,m,b,c,pool,rarities,marks,grades}
 console.log(JSON.stringify(obj,null,2))
})

