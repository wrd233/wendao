// Authoring only. The packet never contains executable code. The runtime/schema/restore logic are unchanged.
// No files are written by default. A successful comparison cannot overwrite an expected fixture.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {inflateRawSync,deflateRawSync} from 'node:zlib'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('../../../../',import.meta.url)), cat=resolve(root,'src/data/natalCraft/catalog')
const list=[
 ['gearDepth',['REFORGE_AFFIXES','REFORGE_GRADES','NATAL_FORGE_TIERS','TECHNIQUE_MASTERY_RANKS','CORE_TECHNIQUE_SECRETS','GEAR_FOCUS_PATHS','TECHNIQUE_COMBOS']],
 ['gearSets',['LEGENDARY_EFFECTS','GEAR_SETS']],['relicsAndTechniques',['THUNDERSTORM','CAVE_OVERLOAD','LIFE_LEECH','VOID_SWORD','TECHNIQUES','RELICS']],
 ['refining',['REFINING_TIERS','INSCRIPTIONS']]]
async function read(official){
 // Public wrappers and editable masters are bundled independently (no shared JS identity between processes).
 const dir=official?resolve(root,'src/data'):cat
 const src=list.map(([name],i)=>'import * as a'+i+' from '+JSON.stringify(dir+'/'+name+'.ts')+';').join('\n')+'\nexport default ['+
 list.flatMap(([,names],i)=>names.map(k=>'a'+i+'.'+k)).join(',')+'];'
 const r=await build({stdin:{contents:src,resolveDir:root},platform:'node',format:'esm',target:'node24',bundle:true,write:false})
 return (await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].contents).toString('base64'))).default
}
function canonical(roots){
 const instances=new Map(),shapes=[],seen=new Map();let shared=0,absent=0
 const emit=x=>{
  if(x===undefined){absent++;return [-1,0]}
  if(!x||typeof x!=='object')return x
  if(instances.has(x)){shared++;return [-1,instances.get(x)]}
  instances.set(x,instances.size+1)
  if(Array.isArray(x))return [0,...x.map(emit)]
  const keys=Object.keys(x),key=JSON.stringify(keys);if(!seen.has(key)){shapes.push(keys);seen.set(key,shapes.length)}
  return [seen.get(key),...keys.map(k=>emit(x[k]))]
 }
 const values=emit(roots)
 return {raw:JSON.stringify([shapes,values]),tables:roots.length,rows:instances.size,shapes:shapes.length,shared,absent}
}
const master=canonical(await read(false)), actual=canonical(await read(true))
assert.deepEqual(master,actual,'order, unique identity, references and undefined, independently reconstructed from 17 real exports')
const {raw,...counts}=master, hash=s=>createHash('sha256').update(s).digest('hex')
assert.equal(hash(raw),'2340e74fbd563cfe5ffdced3021e4732c10d3cc0db91335316ce6885e1361525')
assert.deepEqual(counts,{tables:17,rows:548,shapes:59,shared:21,absent:86})
const pathArg=process.argv.indexOf('--emit'), requested=pathArg<0?null:process.argv[pathArg+1]
if(pathArg>=0)assert(requested&&!requested.startsWith('--'),'--emit NEW output filename')
if(requested){
 const py=process.env.PYTHON||'python3'
 const gb=spawnSync(py,['-c',"import sys; sys.stdout.buffer.write(sys.stdin.buffer.read().decode('utf8').encode('gb18030'))"],{input:raw})
 if(gb.status!==0)throw Error(String(gb.stderr))
 let data
 // This opt-in one-time authoring optimizer is NOT loaded, required, or added to dependencies by the game, its build, or default verification.
 if(process.argv.includes('--zopfli')){
  const z=spawnSync(py,['-c', "import sys,zopfli.zlib;sys.stdout.buffer.write(zopfli.zlib.compress(sys.stdin.buffer.read(),numiterations=60)[2:-4])"],{input:gb.stdout})
  if(z.status!==0)throw Error('Use a Python with zopfli for byte-identical author build, or omit --zopfli for equivalent standard Node zlib: '+z.stderr)
  data=z.stdout
 }else data=deflateRawSync(gb.stdout,{level:9})
 assert.equal(new TextDecoder('gb18030',{fatal:true}).decode(inflateRawSync(data)),raw)
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~-'
 let text='',bits=0,word=0
 for(const octet of data){
  word|=octet<<bits;bits+=8
  if(bits>13){let n=word&8191;const width=n>88?13:14;if(width===14)n=word&16383
   text+=alphabet[n%91]+alphabet[Math.floor(n/91)];word>>>=width;bits-=width}
 }
 if(bits){text+=alphabet[word%91];if(bits>7||word>90)text+=alphabet[Math.floor(word/91)]}
 const ts='// Generated only from editable equipment catalogue masters; data, never executable.\nexport const packed = '+JSON.stringify(text)+';\nexport const compressedBytes = '+data.length+';\nexport const decodedBytes = '+gb.stdout.length+';\n'
 writeFileSync(requested,ts,{flag:'wx'});console.log(JSON.stringify({compressedBytes:data.length,encodedBytes:text.length,identicalShipped:readFileSync(cat+'/packet.ts','utf8')===ts}))
}
console.log(JSON.stringify({...counts,fingerprint:hash(raw),passed:true}))
