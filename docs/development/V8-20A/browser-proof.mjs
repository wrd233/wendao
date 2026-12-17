// Run after the two visual passes. No Chromium installation is required
// to audit the archived images and their recorded DOM measurements.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { hash } from '../V8-13A/browser-profile.mjs';
import { checkProfile, hiddenItems } from './browser-check.mjs';

const root=import.meta.dirname;
const json=file=>JSON.parse(readFileSync(join(root,file),'utf8'));
const totals=shots=>Object.fromEntries(['chars','boxes','panels','roundControls','checked','hits'].map(key=>
  [key,shots.reduce((n,s)=>n+s[key],0)]));
const stages=['baseline','round1','final'];
const templates=new Map();
const originalWarnings=json('browser-baseline.json').warnings;
const probeImages=readFileSync(join(root,'probe-sha256.txt'),'utf8').trimEnd().split('\n');
for (const entry of probeImages) {
  const [sha,path]=entry.split('  ');
  assert.match(path,/^screens\/probe\/[a-z0-9-]+\.(jpg|png)$/);
  assert.equal(hash(readFileSync(join(root,path))),sha,path);
}
const data={};
const builds=json('build-audit.json');
assert(builds.passed);
for(const phase of stages) {
  const dir=join(root,'screens',phase);
  const r=json('browser-'+phase+'.json');
  assert.equal(r.phase,phase);
  assert.equal(r.complete,true);
  assert.deepEqual(r.errors,[]);
  assert.deepEqual(r.warnings.filter(x=>!originalWarnings.includes(x)),[],phase+' new console warnings');
  if(phase!=='round1') assert.equal(r.html,builds[phase==='baseline'?'base':'candidate'].htmlSha256,phase+' HTML');
  if(phase==='final' && process.env.V8_DIST) {
    const out=process.env.V8_DIST;
    assert.equal(hash(readFileSync(join(out,'index.html'))),r.html,'release HTML');
    assert.equal(hash(readdirSync(join(out,'assets')).sort().join('\n')),r.assets,'release assets');
    const files=readdirSync(out,{recursive:true,withFileTypes:true}).filter(e=>e.isFile())
      .map(e=>relative(resolve(out),join(e.parentPath,e.name)).split(sep).join('/')).sort();
    const manifest=files.map(name=>hash(readFileSync(join(out,name)))+'  '+name+'\n').join('');
    assert.equal(hash(manifest),builds.candidate.distManifestSha256,'release file manifest');
  }
  const rows={};
  const screens=[];
  const inputs={};
  for(const p of r.profiles) {
    checkProfile(p,phase);
    const who=p.label+'/'+p.lane;
    assert(!inputs[who],who+' duplicated');
    const fingerprint=p.steps[0].sha256;
    if(!templates.has(p.lane)) templates.set(p.lane,fingerprint);
    assert.equal(fingerprint,templates.get(p.lane),who+' fixture mismatch');
    inputs[who]=fingerprint;
    for(const s of p.screens) {
      const bytes=readFileSync(join(dir,s.name));
      assert.equal(hash(bytes),s.sha256,phase+'/'+s.name);
      screens.push(s);
      rows[who+'/'+s.id]=s;
    }
  }
  assert.equal(Object.keys(inputs).length,8);
  assert.equal(screens.length,86);
  assert.deepEqual(readdirSync(dir).sort(),screens.map(s=>s.name).sort(),phase+' screen files');
  const sum=totals(screens);
  assert.deepEqual(r.summary,{
    gestures:r.profiles.reduce((n,p)=>n+p.gestures,0),
    screens:screens.length, checked:sum.checked,hits:sum.hits,issues:[],
  });
  const tones=screens.reduce((a,s)=>a.map((n,i)=>n+s.tones[i]),[0,0,0,0]);
  const group=(device,match)=>totals(Object.entries(rows)
    .filter(([k])=>k.startsWith(device+'/') && match.test(k))
    .map(([,s])=>s));
  const byDevice={};
  for (const device of ['desktop','phone']) {
    byDevice[device]={
      all:group(device,/./),
      // Nine default boards: two hub, two gear, two meridian, two star,
      // one laws. Do not inflate counts with the second sword fixture.
      boards:group(device,/\/(?:low|high)\/(?:hub|gear|meridian)$|\/(?:high|lowstar)\/star$|\/high\/laws$/),
      lowHub:group(device,/\/low\/hub$/), highHub:group(device,/\/high\/hub$/),
      ladder:group(device,/\/ladder$/), glossary:group(device,/\/word$/),
      gear:group(device,/\/(?:low|high)\/gear$/),
      meridian:group(device,/\/meridian$/), star:group(device,/\/star$/), laws:group(device,/\/laws$/),
    };
  }
  data[phase]={html:r.html,assets:r.assets,gestures:r.summary.gestures,screens:screens.length,
    sum,tones,byDevice,warnings:r.warnings.length};
}
assert.equal(new Set(stages.map(id=>data[id].assets)).size,3,'three distinct builds');
for (const device of ['desktop','phone']) {
  const b=data.baseline.byDevice[device],f=data.final.byDevice[device];
  for(const group of ['all','boards']) {
    for(const metric of ['chars','boxes']) assert(f[group][metric]<b[group][metric],device+'/'+group+'/'+metric);
  }
}
// Separate regression: a display fallback must not grant an additional slot.
const assets=json('browser-assets.json');
assert.equal(assets.complete,true);
assert.equal(assets.phase,'assets');
assert.deepEqual(assets.errors,[]);
assert.deepEqual(assets.warnings.filter(x=>!originalWarnings.includes(x)),[],'assets new console warnings');
assert.equal(assets.summary.screens,16);
assert.equal(assets.summary.hits,assets.summary.checked);
assert.equal(assets.summary.gestures,assets.profiles.reduce((n,p)=>n+p.gestures,0));
assert.equal(assets.assets,data.final.assets);
assert.equal(assets.html,data.final.html);
assert.deepEqual(assets.profiles.map(p=>p.label).sort(),['desktop','phone']);
assert.equal(assets.profiles[0].steps[0].sha256,assets.profiles[1].steps[0].sha256);
for(const p of assets.profiles) {
  checkProfile(p,'assets');
  for(const s of p.screens) assert.equal(hash(readFileSync(join(root,'screens','assets',s.name))),s.sha256,s.name);
}
// The glossary probes are separate UI passes, not part of the 86-frame totals.
const dictionary={};
for(const phase of ['round1','final']) {
  const dir=join('words',phase);
  const report=json(join(dir,'glossary.json'));
  if(phase==='final') assert.equal(report.html,data.final.html,'glossary release');
  assert.deepEqual(report.profiles.map(p=>p.device).sort(),['desktop','phone']);
  const all=report.profiles.flatMap(p=>p.pictures);
  assert.equal(all.length,8);
  for (const pic of all) assert.equal(hash(readFileSync(join(root,dir,pic.name))),pic.sha256,pic.name);
  for(const p of report.profiles) {
    assert.equal(p.entries,75);
    assert.equal(p.entries,p.focusRestored);
    assert.equal(p.entries,p.oneJump);
    if(phase==='final') assert(p.minTarget>=44 && p.minWord>=44 && p.maxLines<=1,p.device+' glossary target');
  }
  dictionary[phase]={minWord:Math.min(...report.profiles.map(p=>p.minWord)),screens:all.length};
}
assert(dictionary.final.minWord>dictionary.round1.minWord);
// A false pass here would make a lost high-tier shortcut invisible to the audit.
const damaged=json('browser-final.json').profiles.find(p=>p.label==='phone' && p.lane==='high');
damaged.screens.find(s=>s.id==='star').tags.pop();
assert.throws(()=>checkProfile(damaged,'final'),/phone\/high\/star legacy/);
console.log(JSON.stringify({passed:true,dictionary,probeImages:probeImages.length,assetProbe:assets.summary,hiddenItems,negativeControl:'phone/high/star legacy',data},null,2));
