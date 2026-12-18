// Optional: produce a playable, unsigned temporary preview of precisely one experimental branch.
// Production entry/lock/config never edited. Never point the result at a real player's browser.
import {build} from 'vite';
import {readFileSync,mkdtempSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {root,h,storePath,storeHash,replaceStore} from './economy-lab.mjs';
const policy=process.argv[2];
if(!['existing','direct','encounter'].includes(policy))throw Error('usage: node economy-build.mjs existing|direct|encounter');
const folder=mkdtempSync(join(tmpdir(),'wendao-isolated-'+policy+'-'));
const original=readFileSync(storePath,'utf8');const replacement=replaceStore(original,policy);
let matches=0;
await build({root,plugins:[{name:'only-in-temporary-candidate',enforce:'pre',transform(_text,id){
  if(resolve(id.split('?')[0])!==storePath)return;
  matches++;return {code:replacement,map:null};
}}],build:{outDir:folder,emptyOutDir:false}});
if(!matches||h(readFileSync(storePath))!==storeHash||!existsSync(join(folder,'index.html')))throw Error('incomplete isolated build');
writeFileSync(join(folder,'LAB-ONLY.json'),JSON.stringify({policy,storeHash,experimental:true,changesToCheckout:0}));
console.log(JSON.stringify({policy,temporaryDist:folder,originalStoreSha256:storeHash,transformedModules:matches}));
