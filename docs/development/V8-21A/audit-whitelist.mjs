import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const base = '87c32321d17026593ebbfd51e6aaaccc77696480';
const root = resolve(process.argv[2] ?? '.');
const git = (...args) => execFileSync('git',['--no-optional-locks','-C',root,...args],{encoding:'utf8'});
const paths = new Set([
  'src/engine/questEngine.ts','src/engine/questEngine.test.ts',
  'src/engine/attentionEngine.ts','src/engine/attentionEngine.test.ts',
  'src/engine/offlineReturnEngine.ts','src/engine/offlineReturnEngine.test.ts',
  'src/engine/questProgressFacts.ts','src/engine/nextAction.ts','src/engine/nextAction.test.ts',
  'src/engine/chapterRewards.ts','src/engine/chapterRewards.test.ts',
  'src/engine/onboardingProgress.ts','src/engine/onboardingProgress.test.ts',
  'src/store/worldStore.ts','src/store/questActions.test.ts',
]);
const prefix = 'docs/development/V8-21A/';
const allowed = p => paths.has(p) || p.startsWith(prefix);
const changes = git('diff','--name-status','--find-renames','--find-copies','-z',base,'--').split('\0');
const diff=[];
for(let i=0;i<changes.length && changes[i];) {
  const status=changes[i++];
  const files=[changes[i++]];
  if (/^[RC]/.test(status)) files.push(changes[i++]);
  diff.push({status,files});
}
for(const p of git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean))
  diff.push({status:'??',files:[p]});
const binary=git('diff','--numstat','-z',base,'--').split('\0').filter(x=>x.startsWith('-\t-\t'));
const raw=git('diff','--raw','--no-abbrev',base,'--').trimEnd().split('\n').filter(Boolean);
const outside=diff.flatMap(x=>x.files).filter(p=>!allowed(p));
const ref=git('rev-parse','--abbrev-ref','HEAD').trim();
const head=git('rev-parse','HEAD').trim();
git('merge-base','--is-ancestor',base,head);
console.log(JSON.stringify({base,ref,head,diff,binary,raw,outside},null,2));
if(ref!=='codex/v8-21a-guidance-engine'||outside.length)process.exitCode=1;
