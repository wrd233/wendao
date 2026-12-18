// Compare two real empty-profile production loads while retaining every actual resource (no logical-name filter).
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {join,resolve} from 'node:path';import assert from 'node:assert/strict';
const [b,c,d]=process.argv.slice(2);assert(d);await mkdir(d,{recursive:true});const j=async f=>JSON.parse(await readFile(f));const rows=[],totals={},hd=r=>r.replace(/-[\w-]{8}\.(js|css)$/,'.$1');
for(const [phase,root] of [['base',b],['candidate',c]]){
 totals[phase]={};for(const device of ['desktop','phone']){
  const data=await j(join(root,device+'-fresh','actions.json'));const quiet=data.coldNavigation?.quiet;assert(data.ok&&data.coldNavigation.settled&&quiet.timingAvailable);assert(!quiet.cdpIncomplete.length);assert.equal(quiet.observedTimingBodies,quiet.cdpBodyBytes);assert.equal(quiet.cdp.length,quiet.timings.length);
  for(const r of quiet.cdp){const t=quiet.timings.find(x=>x.path===r.path);assert(t&&r.status===200&&r.finished&&r.received&&!r.fromDiskCache&&!r.fromServiceWorker&&r.contentEncoding==='identity');assert.equal(t.encodedBodyBytes,r.bodyChunkBytes);assert.equal(t.decodedBodyBytes,r.bodyChunkBytes);rows.push({phase,device,path:r.path,logical:hd(r.path),body:r.bodyChunkBytes,wire:r.wireBytes,transfer:t.transferBytes});}
  totals[phase][device]={requests:quiet.cdp.length,body:quiet.cdpBodyBytes,wire:quiet.cdpWireBytes,performanceTransfer:quiet.browserWireEstimate,firstPaintMeasuredAtDock:data.coldNavigation.first.cdpBodyBytes,stillInFlightAtDock:data.coldNavigation.first.cdpIncomplete};}
 assert.equal(totals[phase].desktop.body,totals[phase].phone.body);
}
const diff={};for(const device of ['desktop','phone']){diff[device]={};for(const k of ['requests','body','wire','performanceTransfer'])diff[device][k]=totals.candidate[device][k]-totals.base[device][k];}
const result={test:'真实 Chromium 空存储：无首次操作、无 Service Worker 和磁盘缓存，原样 HTTP/1.1 identity。列出首页期间的每条请求，不用 Vite 压缩估算当真网络值。第一屏首次可见和输入前网络静稳分开；零增量按静稳完整 body。',totals,diff,pass:Object.values(diff).every(x=>x.body<=0),rows};
await writeFile(join(d,'COLD_NETWORK.json'),JSON.stringify(result,null,2)+'\n');await writeFile(join(d,'COLD_NETWORK.csv'),['phase,device,path,logical,body,wire,performanceTransfer',...rows.map(o=>Object.values(o).join(','))].join('\n')+'\n');console.log(JSON.stringify({diff,pass:result.pass}));
