// node docs/development/V8-22B/identity/audit.mjs [outside-worktree-output]
// node docs/development/V8-22B/identity/audit.mjs --snapshot /path/to/authorized-DEIDENTIFIED-test-save.json
import {createServer} from 'vite';
import {resolve,relative,isAbsolute} from 'node:path';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const v=await createServer({server:{middlewareMode:true,hmr:false},appType:'custom',logLevel:'error'});
try{
  if(process.argv[2]==='--snapshot'){
    const {readV21OriginalFacts}=await v.ssrLoadModule('/src/engine/natalCraft/identity/index.ts');
    const {parseSave}=await v.ssrLoadModule('/src/engine/saveEngine.ts');
    const raw=await readFile(process.argv[3],'utf8');
    const meta=JSON.parse(raw);
    if(meta.schemaVersion!==21||!Number.isFinite(meta.lastSavedAt))throw Error('expected raw V21 fixture without migration');
    const s=parseSave(raw,meta.lastSavedAt);
    if(!s)throw Error('invalid V21 fixture');
    console.log(JSON.stringify({species:readV21OriginalFacts(s),stormHistoryFromV21:null},null,2));
  }else{
    const {runIdentityAudit}=await v.ssrLoadModule('/docs/development/V8-22B/identity/audit.ts');
    const nativeNow=Date.now,nativeRand=Math.random;
    const {seededRandom}=await v.ssrLoadModule('/src/utils/random.ts');
    Date.now=()=>1798471800000;Math.random=seededRandom(3019);
    let r;try{r=runIdentityAudit();}finally{Date.now=nativeNow;Math.random=nativeRand;}
    if(process.argv[2]){
      const output=resolve(process.argv[2]),rel=relative(process.cwd(),output);if(!rel.startsWith('..')&&!isAbsolute(rel))throw Error('keep raw data outside the repo');
      await mkdir(output,{recursive:true});const manifest=[];
      const save=async(name,o,raw=false)=>{const b=raw?o:JSON.stringify(o,null,2)+'\n';await writeFile(resolve(output,name),b);
        manifest.push({file:name,size:Buffer.byteLength(b),sha256:createHash('sha256').update(b).digest('hex')});};
      for(const [name,value] of Object.entries(r)){
        if(name==='pupil'){for(const [k,val] of Object.entries(value))if(k!=='ledger')await save('pupil-'+k+'.json',val,typeof val==='string' && (k.startsWith('v21')||k.startsWith('sidecar')));}
        else await save(name+'.json',value,typeof value==='string');
      }
      await writeFile(resolve(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
    }
    console.log(JSON.stringify(r.summary,null,2));
  }
}finally{await v.close();}
