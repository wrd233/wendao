// Verify invariant source contracts against the frozen base after or before committing.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const base = '05f7c7cfc89ec0c0bad62118d30414868ed09881';
const git = (...args) => execFileSync('git', args, {encoding:'utf8'});
const frozen = p => git('show', base + ':' + p);
const here = p => readFileSync(p, 'utf8');
const oldScreens = ['SectPanel','SectLegacySheet','SectDiscipleSheets','SectRtsBriefing','SectTournamentSheet','ClonePanel','SchoolPanel','ArenaPanel'];
const source = oldScreens.map(n => 'src/components/panels/'+n+'.tsx');
const hub = 'src/components/hub/HubMountain.tsx';
const routing = 'src/components/layout/sceneRouting.ts';
const sheet = 'src/components/layout/sheetRouting.ts';
const preservedMounts = path => frozen(path).split('\n').filter(line => /StoryLamp|StoryHub|ChronicleBook/.test(line));
preservedMounts(hub).forEach(line => assert(here(hub).includes(line), 'hub story mount changed: '+line.trim()));
preservedMounts(source[0]).forEach(line => assert(here(source[0]).includes(line.trim()), 'sect story mount changed: '+line.trim()));
assert.equal(here(sheet), frozen(sheet), 'shared sheet routing changed');
for (const fn of ['daoClueRoute','daoProofRoute','storyGoalRoute','sideQuestRoute','attentionShortcutRoute']) {
  const read = s => s.match(new RegExp('export function '+fn+'\\([\\s\\S]*?^}', 'm'))?.[0];
  assert(read(frozen(routing)), fn+' absent in frozen source');
  assert.equal(read(here(routing)), read(frozen(routing)), fn+' changed');
}
const unchanged = [
 'src/types/game.ts','src/engine/saveEngine.ts','src/engine/historicalSave.ts','src/store/worldStore.ts','src/store/useGameStore.ts',
 'src/styles/game-shell.css','src/styles/ink-theme.css','vite.config.ts','package.json','package-lock.json',
];
for(const path of unchanged) assert.equal(here(path), frozen(path), path+' changed out of scope');
const prior = [hub,...source].flatMap(p=> [...frozen(p).matchAll(/data-guide="([a-z][\w-]+)"/g)].map(m=>m[1]));
const current = [hub,...source].map(here).join('\n');
for(const label of prior) assert(current.includes('"'+label+'"') || current.includes("'"+label+"'"), label+' guide disappeared');
console.log(JSON.stringify({base,preservedStories:preservedMounts(hub).length+preservedMounts(source[0]).length,routeFunctions:5,guideStrings:[...new Set(prior)].sort(),immutableFiles:unchanged.length},null,2));
