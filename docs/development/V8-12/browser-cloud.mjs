import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { api,digest,mainKey,journalKey } from './browser-profile.mjs';
import { STRATEGIES } from '../../../src/engine/meridianDao/strategies.ts';

const title='听雪归潮';
const binding='wendao:cloud:seal:v1';
const prior='wendao:cloud:prior:v1';
const tx='wendao:cloud:recovery:v1';
const cloud=key=>'[data-cloud='+key+']';
const rev=io=>io.page.evaluate(k=>JSON.parse(localStorage.getItem(k))?.rev??null,binding);
const state=save=>({schema:save.schemaVersion,realm:save.realmIndex,stones:save.spiritStones,qi:save.qi});
function content(book) {
  const {check,owner,...data}=book;
  const {replaced,...identity}=owner;
  return digest(JSON.stringify({...data,identity}));
}

async function trial(io) {
  const {side,at,use,hub,info,step,snap}=io;
  await use('[data-hub-entry=meridian]');
  await use('[data-guide=dantian]');
  await use('[data-inner-open=trials]');
  await use('[data-pulse-trial="1"]');
  for(const [i,{gate,verb}] of STRATEGIES[1].entries()) {
    await at('[data-pulse-day="'+(i+1)+'"]').waitFor();
    await use('[data-pulse-gate='+gate+']');
    await use('[data-pulse-verb='+verb+']');
  }
  await at('[data-pulse-result=won]').waitFor();
  await use('[data-pulse-next]');
  await at('[data-meridian-name]').fill(title);
  info.interactions++;
  await use('[data-meridian-inscribe]');
  await use('[data-volume="meridian-1"][open] [data-avg=skip]');
  await use('[data-meridian-choice=lend]');
  await use('[data-meridian-return]');
  const book=await side();
  assert.equal(book.name,title);
  assert.equal(book.choices[1],'lend');
  assert.deepEqual(book.proofs[0].history,STRATEGIES[1]);
  await snap('named');
  step('trial',{name:title,route:book.proofs[0].route,days:book.proofs[0].days,choice:book.choices[1],journal:content(book)});
  await use('[data-meridian-journal-close]');
  await use('[data-pulse-close]');
  await use('.scene-back-btn');
  await hub();
  return content(book);
}

// Observe the actual preview server and browser independently; the proof
// retains no request headers, seal, encrypted payload, IV or private save.
async function action(io,button,method,expected,status=200) {
  const n=io.report.server.length;
  const [res]=await Promise.all([
    io.page.waitForResponse(r=>r.url()===io.origin+api && r.request().method()===method),
    io.use(cloud(button)),
  ]);
  assert.equal(res.status(),status);
  assert.equal(res.fromServiceWorker(),false);
  assert.match(res.headers()['cache-control'],/no-store/);
  const body=io.report.heads[n];
  assert.equal(body.rev,expected);
  assert.equal(body.summary.hasMeridianJournal,true);
  if(status===409) await io.at(cloud('conflict')).waitFor();

  const served=io.report.server.slice(n);
  assert.deepEqual(served[0],[method,status]);
  const info={button,method,status,rev:body?.rev,source:body?.summary.deviceLabel,sw:false,noStore:true};
  if(method==='PUT') {
    const write=res.request().postDataJSON();
    assert.deepEqual(Object.keys(write).sort(),['ciphertext','expectedRev','iv','summary']);
    assert(!/mainSaveRaw|听雪归潮|wendao:|schemaVersion/.test(JSON.stringify(write)));
    info.expectedRev=write.expectedRev;
    info.bytes=Buffer.byteLength(res.request().postData());
    if(status===409) {
      assert(write.expectedRev<expected);
      assert.deepEqual(served,[['PUT',409],['GET',200]]);
      info.verifiedByGet=true;
    } else {
      assert.equal(write.expectedRev+1,expected);
      await io.at(cloud('status')).filter({hasText:'云阁已存'}).waitFor();
      assert.equal(await rev(io),expected);
    }
  }
  io.info.http.push(info);
  io.step('cloud.'+button,info);
}

async function submit(io,key,revision) {
  await action(io,key,'PUT',revision);
  const raw=await io.page.evaluate(()=>window.__cloudPut);
  const save=JSON.parse(raw);
  assert.equal(save.schemaVersion,21);
  const hash=digest(raw);
  io.step('origin.'+revision,{...state(save),sha256:hash});
  return hash;
}

async function preview(io,key,revision,fresh=false) {
  await action(io,key,'GET',revision);
  const cards=io.at(cloud('preview')+' article');
  await cards.last().waitFor();
  assert.equal(await cards.count(),2);
  const pair=await cards.allInnerTexts();
  assert(pair[0].includes('本机当前') && pair[1].includes('云阁此卷'));
  if(fresh) {
    assert.equal(await io.side(),null);
    assert.equal(await rev(io),null);
    assert(pair[0].includes('无脉修手记'));
  }
  assert(pair[1].includes('附脉修手记'));
  io.step('compare.'+revision,{pair});
}

async function restore(io,revision,mainHash,sideHash) {
  const {page,hub,step,side}=io;
  await Promise.all([page.waitForEvent('domcontentloaded'),action(io,'restore','GET',revision)]);
  await hub();
  await page.waitForFunction(k=>!!localStorage.getItem(k),binding);
  const proof=await page.evaluate(([key,backup,tx])=>({
    incoming:window.__atBoot,old:localStorage.getItem(key+':beforeReplace'),
    paired:JSON.parse(localStorage.getItem(backup))?.mainSaveRaw,
    priorEqualsMain:sessionStorage.getItem('backup-match'),pending:!!localStorage.getItem(tx),
  }),[mainKey,prior,tx]);
  assert.equal(proof.priorEqualsMain,'true');
  assert(proof.old && proof.old===proof.paired && proof.old!==proof.incoming && !proof.pending);
  assert.equal(digest(proof.incoming),mainHash);
  assert.equal(await rev(io),revision);
  const book=await side();
  assert.equal(content(book),sideHash);
  step('restored.'+revision,{...state(JSON.parse(proof.incoming)),sha256:mainHash,journal:content(book),
    beforeReplace:digest(proof.old),backupExact:true,revision,name:book.name});
}

async function receive(io,seal,hash,sideHash) {
  const {open,use,at,snap,info,page,size,step}=io;
  assert.equal(await rev(io),null);
  await open();
  await use(cloud('find-input'));
  const words=seal.match(/[\u4e00-\u9fff]{2}/gu);
  assert(words?.length===4);
  await size(432);
  await at(cloud('find-input')).fill('　'+words.join('　，　')+'　');
  info.interactions++;
  await snap('keyboard');
  const room=await at(cloud('find-input')).evaluate(el=>{
    const b=el.getBoundingClientRect();
    return {focused:el===document.activeElement,top:b.top,bottom:b.bottom,viewport:innerHeight};
  });
  step('soft-keyboard-resize',room);
  if(io.report.phase==='final') assert(room.focused && room.top>=0 && room.bottom<=room.viewport);
  await size(io.height);
  await preview(io,'find',1,true);
  await snap('preview');
  await restore(io,1,hash,sideHash);
  await use('[data-hub-entry=meridian]');
  await at('[data-inner-open=journal] small').filter({hasText:title}).waitFor();
  await use('[data-inner-open=journal]');
  assert.equal(await at('[data-meridian-name]').inputValue(),title);
  await snap('restored');
  await use('[data-meridian-journal-close]');
  await use('.scene-back-btn');
  await io.hub();
  await open('local');
  await use(page.getByRole('button',{name:'找回替换前进度'}));
  assert(await page.evaluate(k=>document.querySelector('#save-import').value===localStorage.getItem(k+':beforeReplace'),mainKey));
  await io.shut();
}

async function interruption(io) {
  // Inject a torn sidecar only between two page loads in this synthetic profile.
  // The original application's entrypoint (not a call into a test utility)
  // must discover the undo journal and repair it on the next real startup.
  const {page,hub,step}=io;
  const slots=[mainKey+':beforeReplace',mainKey+':previous',journalKey,binding,prior];
  await page.addInitScript(([main,tx,keys])=>{
    if(sessionStorage.getItem('interrupt-once')!=='yes') return;
    sessionStorage.removeItem('interrupt-once');
    const old=keys.map(k=>localStorage.getItem(k));
    localStorage.setItem(tx,JSON.stringify([localStorage.getItem(main),...old]));
    localStorage.setItem(keys[2],'{"torn":true}');
    localStorage.removeItem(keys[3]);
    window.__undoProbe=old;
  },[mainKey,tx,slots]);
  await page.evaluate(()=>sessionStorage.setItem('interrupt-once','yes'));
  await page.reload();
  await hub();
  const ok=await page.evaluate(([tx,keys])=>!localStorage.getItem(tx) && [0,2,3,4].every(i=>
    localStorage.getItem(keys[i])===window.__undoProbe[i]),[tx,slots]);
  assert(ok,'interrupted restore was not recovered on boot');
  step('interrupted-restore',{injected:'torn journal + absent binding, main unchanged',recovered:ok,
    rev:await rev(io),title:(await io.side()).name});
}

async function advance(io,revision) {
  await io.shut();
  await io.use('[data-hub-entry=meridian]');
  await io.use('[data-guide=dantian]');
  await io.use('.scene-back-btn');
  await io.open();
  return await submit(io,'upload',revision);
}

async function conflict(a,b,book) {
  const second=await advance(a,2);
  await b.open();
  await action(b,'upload','PUT',2,409);
  assert.equal(await rev(b),1);
  await b.snap('conflict');
  await preview(b,'view',2);
  await restore(b,2,second,book);
  await advance(a,3);
  await b.open();
  await action(b,'upload','PUT',3,409);
  await b.use(cloud('overwrite'));
  await b.snap('confirm');
  // A third write after choosing overwrite must require another decision.
  await advance(a,4);
  await action(b,'confirm-overwrite','PUT',4,409);
  assert.equal(await rev(b),2);
  await b.use(cloud('overwrite'));
  const fifth=await submit(b,'confirm-overwrite',5);
  assert.equal(await rev(a),4);
  await preview(a,'pull',5);
  await a.snap('reverse');
  await restore(a,5,fifth,book);
  await b.shut();
}

async function inventory(io) {
  const result=await io.page.evaluate(async()=>{
    const info={art:0,shell:0,assets:0,api:0,other:0};
    for(const name of await caches.keys()) {
      const bank=await caches.open(name);
      for(const key of await bank.keys()) {
        const path=new URL(key.url).pathname;
        if(/^\/(api|\.netlify)\//.test(path)) info.api++;
        else if(path==='/' && name.endsWith(':shell')) info.shell++;
        else if(path.startsWith('/assets/') && name.endsWith(':assets')) info.assets++;
        else if(path.startsWith('/art/') && name.endsWith(':art')) info.art++;
        else info.other++;
      }
    }
    return info;
  });
  assert.equal(result.api,0);
  assert.equal(result.other,0);
  assert.equal(result.shell,1);
  assert(result.assets>0 && result.art<=80);
  return result;
}

async function offline(io) {
  const {use,open,shut,at,context,report,step,snap}=io;
  await open();
  const count=report.server.length;
  await context.setOffline(true);
  try {
    await use(cloud('pull'));
    await at(cloud('status')).filter({hasText:'山雾未散'}).waitFor();
    await snap('offline');
    assert.equal(report.server.length,count);
    assert.equal(await rev(io),5);
    assert.equal((await io.side()).name,title);
    await io.tab('local');
    await at('#save-import').waitFor();
  } finally {await context.setOffline(false);}
  step('offline',{httpRequests:0,localAvailable:true,stillBound:true});
  await shut();
}

async function clearArt(io) {
  const {at,use,step,shut,open,snap}=io;
  await open('power');
  await at('[data-pwa=status]').filter({hasText:'已启用'}).waitFor();
  const before=await inventory(io);
  assert(before.art>0);
  await use('[data-pwa=clear]');
  await at('.jade-pwa [role=status]').filter({hasText:'已清理'}).waitFor();
  const after=await inventory(io);
  assert.equal(after.art,0);
  assert.equal(after.assets,before.assets);
  assert.equal(await rev(io),5);
  assert.equal((await io.side()).name,title);
  assert.equal((await io.main()).schemaVersion,21);
  await snap('cleared');
  step('art-only',{before,after,binding:true,main:true,book:true});
  await shut();
}

export async function exchange(a,b) {
  const book=await trial(a);
  await a.open();
  const hash=await submit(a,'create',1);
  const seal=await a.at(cloud('secret')).inputValue();
  assert(seal.length>=8 && !seal.includes('•'));
  await a.windowState('minimized');
  await wait(240);
  await a.windowState('normal');
  await a.at('[data-cloud=reveal][aria-pressed=false]').waitFor();
  assert((await a.at(cloud('secret')).inputValue()).includes('•'));
  await a.snap('private');
  await receive(b,seal,hash,book);
  await interruption(b);
  await conflict(a,b,book);
  await offline(b);
  for(const io of [a,b]) await clearArt(io);
}
