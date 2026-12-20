import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const [mode, root] = process.argv.slice(2);
assert(['--check','--negative'].includes(mode) && path.isAbsolute(root ?? ''), 'browser-audit: --check|--negative absolute-evidence-directory');
const phases = ['baseline','round1','round2'];
const devices = [['desktop',1280,800],['phone',390,844]];
const seeds = [17,42,73];
const sha = x => createHash('sha256').update(x).digest('hex');
const equal = (a,b,field) => assert.deepEqual(a,b,field);
const dir = (phase, device, seed) => path.join(root,phase,device+'-'+seed);
const read = (at, name) => {
  assert.equal(path.basename(name),name,'browser.relative-path');
  return readFileSync(path.join(at,name));
};
const raw = (at,name) => JSON.parse(read(at,name));
function dimensions(bytes) {
  assert(bytes[0] === 255 && bytes[1] === 216,'browser.jpeg');
  for(let i=2;i+8<bytes.length;) {
    if(bytes[i++]!==255) continue;
    const marker=bytes[i++];
    if(marker===255){i--;continue;}
    if(marker===216||marker===217)continue;
    const length=bytes.readUInt16BE(i);
    assert(length>=2,'browser.jpeg.segment');
    if([192,193,194].includes(marker))return [bytes.readUInt16BE(i+5),bytes.readUInt16BE(i+3)];
    i+=length;
  }
  throw Error('browser.jpeg.dimensions');
}
const stats = {};
for (const phase of phases) {
  const rows = [];
  for (const [device,width,height] of devices) for (const seed of seeds) {
    const at=dir(phase,device,seed),id=phase+'.'+device+'.'+seed;
    const record=raw(at,'record.json');
    equal([record.phase,record.device,record.seed,record.view.width,record.view.height],[phase,device,seed,width,height],id+'.identity');
    assert(record.ok&&!record.failure && !record.errors.length && !record.console.some(e=>e.type==='error'),id+'.complete');
    assert(record.actions.length>=12&&record.actions.every(a=>a.method===(device==='phone'?'tap':'click')),id+'.pointer');
    const input=read(at,'input.v21.json');
    equal(sha(input),record.input,id+'.input.sha256');
    equal(input,read(dir('baseline',device,seed),'input.v21.json'),id+'.same-input');
    const snapshots = new Map();
    for (const pic of record.shots) {
      const photo=read(at,pic.photo),save=read(at,pic.save);
      equal(dimensions(photo),[width,height],id+'.screen.dimensions');
      equal(sha(photo),pic.sha256,id+'.screen.sha256');
      equal(sha(save),pic.saveSha,id+'.save.sha256');
      assert(!snapshots.has(pic.name),id+'.snapshot.duplicate');
      snapshots.set(pic.name,{state:JSON.parse(save),screen:pic.screen});
    }
    const snap=n=>{assert(snapshots.has(n),id+'.snapshot.'+n); return snapshots.get(n).state};
    const open=snap('home'),breath=snap('breath'),before=snap('five');
    equal([open.realmIndex,open.bestTowerWave],[0,0],id+'.fresh');
    assert(breath.mainQuest.meditate && snap('unsealed').unlockedMeridians.length>open.unlockedMeridians.length,id+'.breath-and-node');
    equal([before.bestTowerWave,before.towerInk.bouts],[5,5],id+'.frontier');
    if(mode==='--negative'&&phase==='round2'&&device==='phone'&&seed===17) before.herbs.corrosive_vine++;
    equal([before.herbs.green_spirit_grass,before.herbs.corrosive_vine],[8,4],id+'.fifth.materials');
    const items = s=>s.relicLifetime.items.map(({id,species,source})=>({id,species,source}));
    const worn = s=>s.relicLifetime.slots.weapon;
    const silk=items(before).find(o=>o.species==='relic_silk_sword');
    assert(silk && /tower:4:frontier/.test(silk.source),id+'.source.silk');
    assert(items(before).some(o=>o.species==='relic_iron_cleaver'&&/tower:5:frontier/.test(o.source)),id+'.source.cleaver');
    equal(worn(snap('decision')),seed===42?worn(before):silk.id,id+'.choice');
    if(seed===73)equal(worn(snap('undo')),worn(before),id+'.undo');
    for(const stage of ['decision','no-award-preview','replay','manual-loss','manual-retry','refresh']){
      const next=snap(stage);
      equal(items(next),items(before),id+'.unchanged-items.'+stage);
      equal(next.herbs,before.herbs,id+'.unchanged-materials.'+stage);
      if(stage!=='refresh')equal(next.spiritStones,before.spiritStones,id+'.unchanged-stones.'+stage);
    }
    for(const [stage,bouts] of [['replay',6],['manual-loss',7],['manual-retry',8]]) {
      equal(snap(stage).towerInk.bouts,bouts,id+'.bout.'+stage);
      if(stage!=='replay') assert(!snap(stage).towerInk.auto && snapshots.get(stage).screen.includes('暂退半步'),id+'.actual-loss.'+stage);
    }
    equal(worn(snap('refresh')),seed===17?silk.id:worn(before),id+'.reopened.weapon');
    const vid=read(at,'journey.webm');
    assert(vid.length>15000 && vid.readUInt32BE(0)===0x1a45dfa3,id+'.video');
    const media=JSON.parse(execFileSync(process.env.FFPROBE||'ffprobe',['-v','error','-show_entries','format=duration:stream=codec_name,width,height','-of','json',path.join(at,'journey.webm')],{encoding:'utf8'}));
    assert(Number(media.format.duration)>10 && media.streams[0]?.codec_name==='vp8',id+'.video.playback');
    rows.push({device,seed,input:record.input,html:record.html,photos:record.shots.length,actions:record.actions.length,seconds:Number(media.format.duration)});
  }
  equal(new Set(rows.map(x=>x.html)).size,1,phase+'.one-build');
  const cold=raw(path.join(root,phase,'cold'),'network.json');
  equal(cold.html,rows[0].html,phase+'.cold.same-build');
  equal(cold.measured.map(x=>x.device),devices.map(x=>x[0]),phase+'.cold.devices');
  const startupNames=paths=>paths.map(p=>p.replace(/-[A-Za-z0-9_-]{8}(?=\.(?:js|css)$)/,'')).sort();
  for(const r of cold.measured){
    assert(!r.errors.length&&!r.reading.cdpIncomplete.length&&r.reading.timingAvailable,phase+'.cold.complete');
    if(phase!=='baseline'){
      const reference=raw(path.join(root,'baseline','cold'),'network.json').measured.find(x=>x.device===r.device);
      equal(startupNames(r.all),startupNames(reference.all),phase+'.cold.request-set.'+r.device);
      if(phase==='round2'){
        const bytes=x=>x.reading.timings.reduce((n,t)=>n+t.decodedBodyBytes,0);
        assert(bytes(r)<=bytes(reference),phase+'.cold.no-new-raw-bytes.'+r.device);
      }
    }
  }
  const restarts=[],resilience=[];
  for(const [device,width,height] of devices) {
    const at=path.join(root,phase,device+'-restart'), record=raw(at,'record.json');
    assert(record.ok&&!record.errors.length,phase+'.restart.'+device);
    equal(record.html,cold.html,phase+'.restart.same-build');
    equal(read(at,'input.v21.json'),read(path.join(root,'baseline',device+'-restart'),'input.v21.json'),phase+'.restart.same-input');
    const outputs=record.steps.map(({i,hour,shot,sha256,photoSha})=>{
      const bytes=read(at,'boot-'+i+'-'+hour+'h.v21.json'),photo=read(at,shot);
      equal(sha(bytes),sha256,phase+'.restart.main');equal(sha(photo),photoSha,phase+'.restart.photo');
      equal(dimensions(photo),[width,height],phase+'.restart.viewport');
      const s=JSON.parse(bytes);
      return [hour,s.sweepSerial,s.spiritStones,s.lastSavedAt];
    });
    equal(outputs.map(x=>x.slice(0,3)),[[8,120,571],[7,120,571],[8,120,571],[9,135,633]],phase+'.restart.full-curve');
    equal(outputs[0][3],outputs[2][3],phase+'.restart.retained-anchor');
    restarts.push({device,outputs});
    for(const mode of ['rich','eco','still']){
      const path26=path.join(root,phase,device+'-'+mode+'-resilience'), r=raw(path26,'record.json');
      assert(r.ok && r.offline && !r.errors.length && r.failures>0 && r.diagnostic.includes('不可写'),phase+'.offline-recovery.'+device+'.'+mode);
      equal(r.html,cold.html,phase+'.offline-recovery.same-build');
      const before=read(path26,'offline-before.v21.json'),after=raw(path26,'recovered.v21.json');
      equal(sha(before),r.rejectedPrimarySha,phase+'.offline-recovery.primary-refused');
      assert(!JSON.parse(before).mainQuest.meditate && after.mainQuest.meditate===r.confirmed,phase+'.offline-recovery.explicit-retry');
      for(const name of ['write-refused.jpg','offline-reopened.jpg'])equal(dimensions(read(path26,name)),[width,height],phase+'.offline-recovery.viewport');
      resilience.push({device,mode,refusals:r.failures,retried:r.confirmed});
    }
  }
  stats[phase]={rows,restarts,resilience,cold:cold.measured.map(r=>({device:r.device,requests:r.all.length,sample:r.reading}))};
}
const at=path.join(root,'round2','power'),power=raw(at,'record.json');
assert(power.ok&&power.rows.length===6,'browser.power.complete');
equal(power.html,stats.round2.rows[0].html,'browser.power.same-build');
equal(sha(read(at,'input.v21.json')),power.fixture,'browser.power.input');
for(const row of power.rows) {
  assert(row.ok&&!row.errors.length&&row.departure?.trusted,'browser.power.clean');
  assert(row.hiddenStart.hidden&&row.hiddenEnd.hidden&&row.hiddenEnd.clock-row.hiddenStart.clock>=1000,'browser.power.duration');
  equal(row.hiddenStart.draws,row.hiddenEnd.draws,'browser.power.hidden-paint');
  equal(row.hiddenStart.tick,row.hiddenEnd.tick,'browser.power.hidden-world');
  assert(!row.resumed.hidden&&row.resumed.draws>row.hiddenEnd.draws&&!row.resumed.duringHide,'browser.power.resumed');
  equal(row.result,power.rows[0].result,'browser.power.equal-battle');
  equal(sha(read(at,row.save)),row.sha,'browser.power.primary');
  for(const photo of row.images){const b=read(at,photo.file);equal(sha(b),photo.sha256,'browser.power.photo');equal(dimensions(b),[row.width,row.height],'browser.power.photo.size');}
}
stats.power=power.rows.map(x=>({device:x.device,mode:x.mode,visible:x.before.draws,hidden:x.hiddenEnd.draws-x.hiddenStart.draws,controlledMs:x.hiddenEnd.clock-x.hiddenStart.clock,result:x.result}));
stats.practice=[];
for(const phase of ['round1','round2'])for(const [device,width,height] of devices){
  const at=path.join(root,phase,'practice',device),r=raw(at,'record.json'),id=phase+'.practice.'+device;
  equal([r.phase,r.label,r.viewport.width,r.viewport.height,r.seed],[phase,device,width,height,3301],id+'.input');
  assert(!r.errors.length&&r.origin==='isolated API consumer',id+'.isolation');
  const original=sha(read(at,'after-loss.v21.json'));
  for(const key of ['before','after','closed'])equal(r.disk[key],original,id+'.unpaid.'+key);
  equal(r.reload,r.disk.settled,id+'.reload');
  assert(r.disk.settled!==original,id+'.real-rematch.saved');
  assert(r.log.events.length>10&&r.log.events.every(e=>e.pointer===(device==='phone'?'touch':'mouse')),id+'.gesture');
  equal(r.log.replayed,r.log.start,id+'.rewind');
  assert(r.log.loss.accepted&&!r.log.loss.won,id+'.first-fight.loss');
  assert(r.log.finish.accepted&&r.log.finish.actual.won&&r.log.finish.floor===10&&!r.log.duplicate.accepted,id+'.native-rematch');
  if(phase==='round2'){
    assert(r.log.practiced.contacts<r.log.noTouch.contacts&&r.log.practiced.hp>r.log.noTouch.hp,id+'.benefit');
    equal(r.log.wrong.hp,r.log.noTouch.hp,id+'.wrong-gesture');
    equal(r.disk.afterWrong,original,id+'.wrong.no-payment');
  }
  for(const name of ['01-cue.png','02-practiced.png','03-accepted.png']){
    const png=read(at,name);equal(png.readUInt32BE(0),0x89504e47,id+'.png');
    equal([png.readUInt32BE(16),png.readUInt32BE(20)],[width,height],id+'.image-size');
  }
  stats.practice.push({phase,device,gestures:r.log.events.length,loss:r.log.loss,win:r.log.finish.actual,
    ignored:r.log.noTouch,practiced:r.log.practiced,wrong:r.log.wrong??null});
}
const tabs=path.join(root,'round2','ownership'),tabRecord=raw(tabs,'record.json');
assert(tabRecord.ok&&tabRecord.rows.length===2,'browser.tabs.complete');
equal(tabRecord.html,stats.round2.rows[0].html,'browser.tabs.same-build');
stats.tabs=tabRecord.rows.map((row,i)=>{
  const [device,width,height]=devices[i],id='browser.tabs.'+device;
  equal([row.device,row.width,row.height,row.first,row.oldPage,row.sameBytesWinner,row.sameBytesOld],
    [device,width,height,'ready','stale','ready','stale'],id+'.clock-fence');
  assert(!row.errors.length&&row.reopened.status==='ready',id+'.reopened');
  equal(sha(read(tabs,device+'-primary.v21.json')),row.bytes,id+'.primary');
  equal(row.reopened.anchor,1800000000000+5400000,id+'.paid-time');
  for(const img of row.photos){const bytes=read(tabs,img.file);equal(sha(bytes),img.sha256,id+'.photo.sha');equal(dimensions(bytes),[width,height],id+'.photo.viewport');}
  return {device,transition:[row.first,row.oldPage,row.sameBytesWinner,row.sameBytesOld],anchor:row.reopened.anchor};
});
console.log(JSON.stringify(stats));
