import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

const base = '619534ce44add5ab9bba6cecfd4fa71db82fb5f4';
const git = (...args) => execFileSync('git', args).toString('utf8');
git('merge-base','--is-ancestor',base,'HEAD');
git('diff','--check',base);
git('diff','--check',base,'HEAD');
const ownedDirs=['src/engine/firstJourney/','src/engine/battleRewards/','docs/development/V8-22A/',
  'src/engine/journeyGuidance/','src/engine/returnLedger/'];
const ownedFiles=['nextAction','onboardingProgress','offlineReturnEngine','chapterRewards']
  .flatMap(n=>['.ts','.test.ts'].map(suffix=>'src/engine/'+n+suffix)).concat('src/store/questActions.test.ts');
const committedChanged=git('diff','--no-renames','--name-only','-z',base,'HEAD').split('\0').filter(Boolean);
const treeChanged=git('diff','--no-renames','--name-only','-z',base).split('\0').filter(Boolean);
const untracked=git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean);
const all=[...new Set([...committedChanged,...treeChanged,...untracked])].sort();
for (const f of all) assert(ownedFiles.includes(f) || ownedDirs.some(d=>f.startsWith(d)), 'Out of scope: '+f);
const trackedStatus=git('diff','--name-status','--no-renames',base).trim().split('\n').filter(Boolean);
for(const entry of trackedStatus){
  const i=entry.indexOf('\t');const status=entry.slice(0,i), f=entry.slice(i+1);
  assert(status==='A'||status==='M','Unexpected change type: '+entry);
  if(status==='M')assert(ownedFiles.includes(f),'Existing directory file changed: '+f);
}
const binary=git('diff','--numstat','--no-renames',base).split('\n').filter(l=>l.startsWith('-\t-\t'));
assert.deepEqual(binary,[],'Raw screenshots and giant traces must be outside Git.');
console.log(JSON.stringify({base, head:git('rev-parse','HEAD').trim(),committed:committedChanged.length,
  untracked:untracked.length, paths:all},null,2));
