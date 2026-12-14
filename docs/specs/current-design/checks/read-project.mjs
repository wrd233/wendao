// 导入正式版代码的临时副本。不读取也不写入浏览器存储，绝不启动 HTTP 监听。
import {mkdtempSync, cpSync, symlinkSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {createServer} from 'vite'
export async function readProject(inspect){
 const project=fileURLToPath(new URL('../../../../',import.meta.url))
 const work=mkdtempSync(join(tmpdir(),'wendao-inspect-'))
 let server
 try {
   cpSync(join(project,'src'),join(work,'src'),{recursive:true})
   cpSync(join(project,'package.json'),join(work,'package.json'))
   symlinkSync(join(project,'node_modules'),join(work,'node_modules'),'junction')
   server=await createServer({root:work,publicDir:false,configFile:false,cacheDir:join(work,'cache'),
     logLevel:'silent',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
   return await inspect(p=>server.ssrLoadModule('/src/'+p+'.ts'))
 } finally {
   try { await server?.close() } finally { rmSync(work,{recursive:true,force:true}) }
 }
}
