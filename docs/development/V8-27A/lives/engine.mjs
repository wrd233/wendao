// Same public Store and single module instance as the formal acquisition and equipment paths.
// No rule replacement; optional candidate APIs may be absent in the immutable control.
import {createRequire} from 'node:module'
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {code} from '../../V8-25A/lives/native-entry.mjs'
const [src,out]=process.argv.slice(2).map(resolvePath=>resolve(resolvePath))
mkdirSync(dirname(out),{recursive:true})
let more=`
export {readLifetime} from './src/engine/natalCraft/lifetime/core'
export {makeHordeSetup} from './src/engine/towerFusion'
export {readTraditionalProgress25} from './src/engine/natalCraft/growth/milestone'
export {deriveGrowthGoal25} from './src/engine/journeyGuidance/growthGoals25'
export {readRealmChoice26} from './src/engine/journey26/guidance'
export {readMaterialRoutes25} from './src/engine/battleRewards/sources25'
export {RELICS} from './src/data/relicsAndTechniques'
export {SAVE_KEY} from './src/engine/saveEngine'
export {readFittedStudy26} from './src/engine/natalCraft/research/fitted26'
export {listStudySources26} from './src/engine/natalCraft/research/study26'
`
const extra=process.env.LIFE27_EXPORTS
if(extra)more+=readFileSync(extra,'utf8')
const {build}=createRequire(join(src,'package.json'))('esbuild'),hash=s=>createHash('sha256').update(s).digest('hex')
const r=await build({absWorkingDir:src,metafile:true,stdin:{resolveDir:src,contents:code+more},outfile:out,
  format:'esm',platform:'node',target:'node24',bundle:true,define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
const inputs=Object.keys(r.metafile.inputs).filter(x=>x!=='<stdin>').sort().map(x=>[x,hash(readFileSync(join(src,x.split('?')[0])))])
writeFileSync(out+'.json',JSON.stringify({sources:hash(JSON.stringify(inputs)),binary:hash(readFileSync(out)),inputs:inputs.length})+'\n')
