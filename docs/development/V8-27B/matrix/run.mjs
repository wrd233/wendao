import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,appendFileSync,existsSync,mkdirSync,renameSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {json,lock} from './runtime.mjs'
import {jobs,arms,key,hash,spec} from './protocol.mjs'
import {tape,fight} from './fight.mjs'
const out=resolve(process.argv[2]),slice=+(process.argv[3]??0),slices=+(process.argv[4]??1),limit=+(process.argv[5]??Infinity)
const stamp=lock(out),list=jobs().filter((_,i)=>i%slices===slice)
const dir=join(out,'runs');mkdirSync(dir,{recursive:true})
const file=join(dir,'part-'+slice+'-of-'+slices+'.jsonl')
let done=0
if(existsSync(file)){
 const data=readFileSync(file,'utf8'),lines=data.split('\n');if(lines.at(-1)!==''){
  const tail=lines.at(-1);writeFileSync(file+'.interrupted-'+Date.now(),tail);writeFileSync(file,lines.slice(0,-1).join('\n')+(lines.length>1?'\n':''))
 }
 lines.pop();for(const line of lines){const r=JSON.parse(line);assert.equal(r.k,key(...list[done]));assert.equal(r.engine,stamp.engine);assert.equal(r.protocol,stamp.protocol);assert.equal(r.seal,hash([r.k,r.stock,r.input,r.rows]));done++}
}
const stocks=new Map()
for(let j=done;j<Math.min(limit,list.length);j++){
 const item=list[j],[f,s,floor,p,rep]=item,k=key(...item),id=f+'-'+s
 if(!stocks.has(id)){const bytes=readFileSync(join(out,'stock',id+'.json'),'utf8');stocks.set(id,[JSON.parse(bytes),hash(bytes)])}
 const [stock,stockId]=stocks.get(id),controls=tape(stock,floor,p,rep),input=hash(controls)
 const rows=arms.map(a=>fight(stock,a,floor,p,rep,controls))
 assert.equal(new Set(rows.map(q=>q.roster)).size,1,'same enemy expected')
 const record={k,engine:stamp.engine,protocol:stamp.protocol,stock:stockId,input,rows,seal:hash([k,stockId,input,rows])}
 appendFileSync(file,JSON.stringify(record)+'\n')
 if((j+1)%100===0)console.log('rows',(j+1)*arms.length,'of',list.length*arms.length,'shard',slice)
}
console.log('done',slice,slices,Math.min(limit,list.length)*arms.length)
