import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { argument, pw, launchOptions, serving, makeDir, sum, json } from '../V8-25A/browser-common.mjs';
import { coldRecorder } from '../V8-22B/qa/cold-resources.mjs';

const {phase,dist,dir}=argument();
const {server,origin}=await serving(dist);
const folder=makeDir(dir,'cold'),browser=await pw.chromium.launch(launchOptions);
const measured=[];
try {
 for(const [device,width,height] of [['desktop',1280,800],['phone',390,844]]) {
  const ctx=await browser.newContext({
    viewport:{width,height},isMobile:device==='phone',hasTouch:device==='phone',serviceWorkers:'block',locale:'zh-CN'
  });
  const page=await ctx.newPage(), all=[], errors=[];
  page.on('request', r=>{const url=new URL(r.url());if(url.origin===origin)all.push(url.pathname);else errors.push('foreign-request');});
  page.on('pageerror', e=>errors.push(e.message));
  const watcher=await coldRecorder(page,origin);
  try {
    await page.goto(origin);
    await page.locator('.hub-quest-slip').waitFor();
    await page.waitForLoadState('networkidle');
    const reading=await watcher.sample('no-input');
    assert.deepEqual(errors,[],phase+'.cold.errors');
    measured.push({device,width,height,all,reading,errors});
  } finally { await ctx.close(); }
 }
 const input=fs.readFileSync(path.join(dist,'index.html'));
 json(path.join(folder,'network.json'),{phase,html:sum(input),chromium:browser.version(),measured});
} finally { await browser.close(); await server.close(); }
