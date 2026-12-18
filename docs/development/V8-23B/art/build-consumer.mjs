// Isolated audit: the real metadata and external SVG URL modules, never reachable from App.
import {build} from 'vite'
import {join,resolve} from 'node:path'
import {writeFile,readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const script=fileURLToPath(new URL('.',import.meta.url)), root=resolve(process.argv[2]),out=resolve(process.argv[3])
const candidate=process.argv[4]==='candidate',virtual='virtual:optical-proof-23',Q=JSON.stringify
if(!process.argv[3]||root===out||out.startsWith(root+'/'))throw Error('audit output must be outside the checkout')
const html=await readFile(join(script,'board.html'),'utf8')
const common=`export {listItemCatalog} from ${Q(root+'/src/engine/itemCatalog.ts')};
export {getNatalPlate,loadNatalPlate,getStudyPlate,getNatalPlateByArtKey} from ${Q(root+'/src/data/natalCraft/art.ts')};
export const raw=import.meta.glob('/src/assets/v8-22b-natal/{micro,regular}/*.svg',{query:'?url&no-inline',import:'default'});`
const extra=candidate?`export {getOriginalPlate,getLifetimeItemPlate,loadLifetimePlate,loadMatureBambooStudy} from ${Q(root+'/src/data/natalCraft/lifetimeArt/index.ts')};
export const newRaw=import.meta.glob('/src/assets/v8-23b-relics/{micro,regular}/*.svg',{query:'?url&no-inline',import:'default'});`:'export const newRaw={};'
const result=await build({root,configFile:false,publicDir:false,logLevel:'error',plugins:[{name:'optical-only',resolveId:id=>id===virtual?'\0'+id:undefined,load:id=>id==='\0'+virtual?common+extra:undefined}],
  build:{outDir:out,emptyOutDir:false,rollupOptions:{input:virtual,preserveEntrySignatures:'strict'}}})
const entry=result.output.find(x=>x.type==='chunk'&&x.isEntry)
await writeFile(join(out,'index.html'),html.replace('__ENTRY__','/'+entry.fileName))
console.log(JSON.stringify({candidate,rawSvgs:result.output.filter(x=>x.fileName.endsWith('.svg')).length,entry:entry.fileName}))
