import {createRequire} from 'node:module'
import {readFile,access,writeFile} from 'node:fs/promises'
import {join,resolve,dirname,relative} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
// Target the given checkout, including on the unchanged baseline. The absent newer interfaces
// are an explicit control, never mock authorizations or an alternative combat/economy.
export async function prepareGame(source,out) {
  source=resolve(source)
  const {build}=createRequire(join(source,'package.json'))('esbuild')
  const {code}=await import(pathToFileURL(join(source,'docs/development/V8-25A/lives/native-entry.mjs')))
  const more= `
export {readTraditionalProgress25} from './src/engine/natalCraft/growth/milestone'
export {deriveGrowthGoal25} from './src/engine/journeyGuidance/growthGoals25'
export {makeHordeSetup} from './src/engine/towerFusion'
export {readMaterialRoutes25} from './src/engine/battleRewards/sources25'
export {RELICS} from './src/data/relicsAndTechniques'
export {readLifetime} from './src/engine/natalCraft/lifetime/core'
`
  let extra=''
  try{await access(join(source,'src/engine/journey26/guidance.ts'));extra+="export {readRealmChoice26} from './src/engine/journey26/guidance'\n"}catch(e){if(e.code!=='ENOENT')throw e}
  const result=await build({absWorkingDir:source,metafile:true,stdin:{contents:code+more+extra,resolveDir:source},outfile:out,bundle:true,format:'esm',platform:'node',target:'node24',define:{'import.meta.env.DEV':'false','process.env.NODE_ENV':'"production"'}})
  const hash=b=>createHash('sha256').update(b).digest('hex')
  const inputs=Object.keys(result.metafile.inputs).filter(p=>p!=='<stdin>').sort(),files={}
  for(const p of inputs)files[p]=hash(await readFile(resolve(source,p.split('?')[0])))
  const binarySHA=hash(await readFile(out)),sourceInputSHA=hash(JSON.stringify(files))
  await writeFile(join(dirname(out),'native-manifest.json'),JSON.stringify({binarySHA,sourceInputSHA,inputs:files})+'\n',{flag:'wx'})
  return binarySHA
}
