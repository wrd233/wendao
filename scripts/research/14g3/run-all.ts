// 14G3 reproducibility orchestrator. All generated research, build, logs and comparisons go to an isolated temporary clone.
import {execFileSync,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {cpSync,existsSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync,symlinkSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join,basename} from 'node:path'
import {MORTAL_GRAND_CAP} from '../../../src/data/grandTowerContract'

const base='14891402409462bacffde61cc5507634e59dd128', contract='08931af07b60fa6d83053f03fa3de6587b73e279'
const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim(), fromGit=(...a:string[])=>execFileSync('git',a,{cwd:root,encoding:'utf8'}).trim()
const arg=process.argv.slice(2), flags=new Set(['--target','--only','--browser'])
for(let i=0;i<arg.length;i++){if(!flags.has(arg[i]))throw Error('Unknown option: '+arg[i]);if(arg[i]!=='--browser'&&!arg[++i])throw Error('Missing option value')}
const param=(key:string)=>arg.includes(key)?arg[arg.indexOf(key)+1]:undefined
const compare=param('--target'),target=compare??fromGit('rev-parse','HEAD')
if(!/^[a-f0-9]{40}$/.test(target))throw Error('Use a full fetched 40-character target commit SHA.')
if(fromGit('status','--porcelain','--','src','package.json','package-lock.json'))throw Error('Dirty production source or dependencies: abort')
fromGit('cat-file','-e',target+'^{commit}');fromGit('cat-file','-e',contract+':docs/design/14g/v13-stage165.csv')
fromGit('merge-base','--is-ancestor',base,target)
const work=mkdtempSync(join(tmpdir(),'wendao-14g3-audit-')),tree=join(work,'repo'),bins=join(work,'bundles'),logs=join(work,'logs')
mkdirSync(bins);mkdirSync(logs)
console.log('Run directory (retained): '+work+'; target '+target)
const git=(...a:string[])=>execFileSync('git',a,{cwd:tree,encoding:'utf8'}).trim()
execFileSync('git',['clone','--shared','--no-checkout','--quiet',root,tree],{stdio:'inherit'})
git('checkout','--detach','--quiet',target)
const SOURCE='scripts/research/14g3',DOC='docs/design/14g3',D=DOC+'/data/',E=DOC+'/evidence/'
for(const dir of [DOC,SOURCE])cpSync(join(root,dir),join(tree,dir),{recursive:true})
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex')
const lockUnchanged=['package.json','package-lock.json'].every(f=>hash(readFileSync(join(tree,f)))===hash(readFileSync(join(root,f))))
if(lockUnchanged&&existsSync(join(root,'node_modules/.bin/esbuild')))symlinkSync(join(root,'node_modules'),join(tree,'node_modules'),'dir')
else execFileSync('npm',['ci'],{cwd:tree,stdio:'inherit'})
const srcTree=git('rev-parse','HEAD:src'),frozenTree=git('rev-parse',base+':src')
const other=!!compare&&srcTree!==frozenTree
if(!compare&&srcTree!==frozenTree)throw Error('Non-V13 source: choose --target <full SHA> to compare rather than assert identical')
const entries=['w1-a-curve','w1-b-weapon','w1-c-realms','w1-d-dag','w1-e-lifecycle','w1f-benchmark-bridges','w2-a-multipliers','w2-b-curve','w2-c-weapon','w2-d-lifecycle','w2-e-sandbox','w3-a-redteam','w3-b-interfaces','w3-d-sandbox-audit']
const only=param('--only')?.split(',')
if(only&&(other||only.some(n=>!entries.includes(n))))throw Error('Invalid --only list; changed source must rerun all producers')
const jobs=entries.filter(id=>!only||only.includes(id))
const results:{id:string,status:string,seconds:number,error?:string}[]=[],changes:Record<string,unknown>[]=[]
const dirtyBefore=fromGit('status','--porcelain','--','src','package.json','package-lock.json')
function call(exe:string,args:string[],name:string,stdin?:Buffer):Buffer {
 const cmd=spawnSync(exe,args,{cwd:tree,encoding:'buffer',input:stdin,maxBuffer:64*1024*1024,env:process.env})
 writeFileSync(join(logs,name+'.stderr'),cmd.stderr??Buffer.from(''))
 if(cmd.error||cmd.status!==0)throw Error(name+': '+(cmd.error?.message??'exit '+cmd.status)+' '+(cmd.stderr??Buffer.alloc(0)).toString().slice(-650))
 return cmd.stdout??Buffer.from('')
}
function checkFile(file:string){
 const old=readFileSync(join(root,file)),next=readFileSync(join(tree,file)),same=old.equals(next)
 const diff:{path:string,a:unknown,b:unknown}[]=[];let count=0
 const walk=(a:unknown,b:unknown,p:string)=>{
  if(a===b)return
  if(a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
   const aa=a as Record<string,unknown>,bb=b as Record<string,unknown>
   for(const k of new Set([...Object.keys(aa),...Object.keys(bb)]))walk(aa[k],bb[k],p+'/'+k)
  }else{count++;if(diff.length<12)diff.push({path:p,a:typeof a==='object'?'[structure]':a,b:typeof b==='object'?'[structure]':b})}
 }
 if(!same&&file.endsWith('.json'))walk(JSON.parse(old.toString()),JSON.parse(next.toString()),'')
 changes.push({file,equal:same,oldSha256:hash(old),newSha256:hash(next),bytes:next.length,...(!same&&file.endsWith('.json')?{changedLeaves:count,first12:diff}:{})})
 if(!same&&!other)throw Error('Deterministic artifact mismatch: '+file)
}
function linesOk(file:string,n:number){
 const lines=readFileSync(join(tree,file),'utf8').trim().split('\n')
 if(lines.length!==n+1)throw Error('Bad row count '+lines.length+' in '+file)
}
for(const id of jobs){
 const ts=Date.now(),bin=join(bins,id+'.mjs'),file=join(SOURCE,id+'.ts')
 try{
  call(join(tree,'node_modules/.bin/esbuild'),[file,'--bundle','--platform=node','--format=esm','--outfile='+bin],id+'-build')
  if(id==='w1-a-curve'){
   const outs=['w1-a-curve.csv','w1-a-summary.json','w1-a-duels.csv','w1-a-duel-rollup.json'].map(x=>E+x)
   for(const x of outs)if(existsSync(join(tree,x)))unlinkSync(join(tree,x))
   call(process.execPath,[bin,'--write'],id)
   linesOk(outs[0],800);linesOk(outs[2],1600)
   outs.forEach(checkFile)
  }else if(id==='w2-b-curve'){
   const outs=['w2-b-curve.csv','w2-b-curve.json'].map(x=>SOURCE+'/data/'+x)
   for(const x of outs)if(existsSync(join(tree,x)))unlinkSync(join(tree,x))
   call(process.execPath,[bin,'--write'],id)
   linesOk(outs[0],800);outs.forEach(checkFile)
  }else if(id==='w2-e-sandbox'){
   const f=DOC+'/wendao-macro-sandbox.html'
   call(process.execPath,[bin,'--write'],id)
   call(process.execPath,[bin,'--check'],id+'-check')
   const html=readFileSync(join(tree,f),'utf8')
   const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/application\/json/.test(m[1]))
   if(!scripts.length||scripts.some(m=>/\bsrc\s*=/.test(m[1])))throw Error('No inline JS / external JS')
   scripts.forEach((m,i)=>call(process.execPath,['--check','-'],id+'-syntax-'+i,Buffer.from(m[2])))
   if(arg.includes('--browser')){const qa=call(process.execPath,[bin,'--browser'],id+'-browser');writeFileSync(join(logs,'browser.json'),qa)}
   checkFile(f)
  }else{
   const out=call(process.execPath,[bin],id)
   JSON.parse(out.toString())
   const f=D+(id==='w3-d-sandbox-audit'?'w3-d-crosscheck':id)+'.json'
   writeFileSync(join(tree,f),out);checkFile(f)
   if(id==='w3-d-sandbox-audit'&&arg.includes('--browser'))writeFileSync(join(logs,'independent-browser.json'),call(process.execPath,[bin,'--browser'],id+'-browser'))
  }
  results.push({id,status:'pass',seconds:(Date.now()-ts)/1000});console.log('PASS '+id)
 }catch(err){results.push({id,status:'fail',seconds:(Date.now()-ts)/1000,error:String(err)});console.error('FAIL '+id+': '+err)}
}
const dirtyAfter=fromGit('status','--porcelain','--','src','package.json','package-lock.json')
if(dirtyBefore!==dirtyAfter||git('status','--porcelain','--','src','package.json','package-lock.json'))throw Error('Production tree changed')
const receipt={sourceDeliveryHead:fromGit('rev-parse','HEAD'),requested:target,actual:git('rev-parse','HEAD'),sourceTree:srcTree,baseline:base,baselineSrcTree:frozenTree,hostMortalCap:MORTAL_GRAND_CAP,mode:other?'compare':'verify',node:process.version,reusedMatchingDependencies:lockUnchanged,results,changes}
writeFileSync(join(work,'diff-summary.json'),JSON.stringify(receipt,null,2)+'\n')
console.log('Receipt and semantic delta: '+join(work,'diff-summary.json'))
if(results.some(x=>x.status!=='pass'))process.exitCode=1
