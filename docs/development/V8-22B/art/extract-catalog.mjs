/** Real entities only. Produces a workshop input and is not imported by the client. */
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const code = `
import {listItemCatalog,getMarketItemIdentity} from './src/engine/itemCatalog';
import {PILL_MAP} from './src/data/pills';
export default listItemCatalog().map(x=>({
 kind:x.kind,id:x.id,name:x.name,artKey:x.artKey,
 ...(x.kind==='pill'&&{pill:{base:PILL_MAP[x.id].basePillId??x.id,effects:PILL_MAP[x.id].effects, battle:PILL_MAP[x.id].battleOnly??false, waste:PILL_MAP[x.id].isWaste??false, potency:PILL_MAP[x.id].potency??1}}),
 ...(x.kind==='offer'&&{offer:(()=>{const m=getMarketItemIdentity(x.id);return {receipt:m?.receipt&&[m.receipt.kind,m.receipt.id],choice:m?.queuesChoice}})()})
}));`;
const {outputFiles:[out]}=await build({stdin:{contents:code,resolveDir:root},bundle:true,write:false,platform:'node',format:'esm'});
const data=(await import('data:text/javascript;base64,'+Buffer.from(out.contents).toString('base64'))).default;
console.log(JSON.stringify(data,null,2));
