// Rebuild an actual pre-identity V21 on its historical game, not by deleting witnesses
// on a modern save. The older engine is only run against private in-memory storage.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
export const oldRev='047e654f05911621931632e35ee0e7a976d7fdd1'
const editions={early:[oldRev,'f1961ac29320d1a04422b802794de493eab1ac12'],partial:['ed4fcd22e099b8b20d7b05c21182c0ee71c72b91','8117ecfba3c3b7fe22225874689a3898d10012a5']}
async function play(root,time,edition) {
  const [rev,expected]=editions[edition];
  const dir=mkdtempSync(join(tmpdir(),'wendao-v21-')); const tar=join(dir,'source.tar')
  const originalDate=Date.now, originalRandom=Math.random
  try {
    const tree=execFileSync('git',['-C',root,'rev-parse',rev+'^{tree}'],{encoding:'utf8'}).trim()
    assert.equal(tree,expected)
    execFileSync('git',['-C',root,'archive','-o',tar,rev,'src'])
    execFileSync('tar',['-xf',tar,'-C',dir])
    const code=await build({absWorkingDir:dir,stdin:{resolveDir:dir,contents:`
      export {createInitialState,serializeSave,SAVE_KEY} from './src/engine/saveEngine'
      export {useWorldStore as store} from './src/store/worldStore'
      export {runInkDuel} from './src/engine/towerInk'
      export {seededRandom} from './src/utils/random'
    `},nodePaths:[join(root,'node_modules')],platform:'node',target:'node24',format:'esm',bundle:true,write:false,
    define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'},logLevel:'silent'})
    Date.now=()=>time
    let pre=17; Math.random=()=>((pre=(Math.imul(pre,1664525)+1013904223)>>>0)/2**32)
    const g=await import('data:text/javascript;base64,'+Buffer.from(code.outputFiles[0].contents).toString('base64'))
    const disk=new Map(); const mem={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)}
    globalThis.localStorage=mem;globalThis.window={localStorage:mem}
    Math.random=g.seededRandom(17)
    const game=g.store.getState
    g.store.setState({...g.createInitialState(time,g.seededRandom(17)),saveEpoch:1,saveStatus:'ready',soundEnabled:false})
    const turns=[]
    for(let f=1; f<=5; f++){
      const q=game().beginInk({form:'sword',stance:'A',auto:true},f,'chosen')
      assert(q&&game().launchInk(q),'old V21 official opening')
      const r=g.runInkDuel(q);assert(r.won && game().settleInk(q,r),'old V21 actual win')
      turns.push({floor:f,won:r.won,ticks:r.ticks,owned:[...game().ownedRelics]})
    }
    const raw=disk.get(g.SAVE_KEY);assert(raw && JSON.parse(raw).schemaVersion===21)
    assert(!Object.hasOwn(JSON.parse(raw),'relicLifetime'))
    assert(JSON.parse(raw).ownedRelics.includes('relic_silk_sword'))
    return {raw,turns,oldRev:rev,tree}
  } finally {Date.now=originalDate;Math.random=originalRandom;rmSync(dir,{recursive:true,force:true})}
}

// Historical and current stores each have a module-level primary-write cursor.
// A separate Node process prevents old initialization from reading the live test host.
export function archivedOpening(root,time,edition='early'){
  return JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--replay-only',root,String(time),edition],{encoding:'utf8',maxBuffer:8<<20}))
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  assert.equal(process.argv[2],'--replay-only')
  console.log(JSON.stringify(await play(process.argv[3],Number(process.argv[4]),process.argv[5])))
}
