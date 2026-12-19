/** Build the exact frozen V21 codec from Git blobs, never from an unverified
 * similarly named checkout. No checkout, index edit, I/O to disk, or model service. */
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {posix} from 'node:path'
import {build} from 'esbuild'
export const base='5fadb47ad9464a3531b5d9e5db7e52b7a120a13c'
const root=fileURLToPath(new URL('../../../../',import.meta.url))
export async function frozen26(){
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:64<<20})
 const paths=new Set(git('ls-tree','-r','--name-only','-z',base,'src').split('\0'))
 const bundled=await build({absWorkingDir:root,bundle:true,platform:'node',target:'node24',format:'esm',write:false,
   define:{'import.meta.env.DEV':'false','import.meta.env.PROD':'true'},
   stdin:{resolveDir:root,contents:"export {parseSave,serializeSave} from './src/engine/saveEngine'; export {readLiveRelics} from './src/engine/towerInk/lifetime'; export {applyGrowth} from './src/engine/natalCraft/growth/index'"},
   plugins:[{name:'immutable-v21',setup(b){
     b.onResolve({filter:/^\./},args=>{
       const parent=args.namespace==='frozen'?posix.dirname(args.importer):''
       const stem=posix.normalize(posix.join(parent,args.path.split('?')[0]))
       for(const ext of ['','.ts','.tsx','.js','.mjs','.json','/index.ts','/index.tsx','/index.js'])
         if(paths.has(stem+ext))return {path:stem+ext,namespace:'frozen'}
       throw Error('missing immutable dependency: '+args.path+' from '+args.importer)
     })
     b.onLoad({filter:/.*/,namespace:'frozen'},a=>{
       const ext=posix.extname(a.path).slice(1), loader=ext==='mjs'?'js':ext
       return {contents:git('show',base+':'+a.path),loader,resolveDir:root}
     })
   }}]})
 return import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'))
}
