import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';

const base = '1ca3d45cf8e3ff252d624fd9e12a7fe7e285855a';
const committed = process.argv[2];
const git = (...args) => execFileSync('git',args,{encoding:'utf8'});
const lines = s => s.split('\0').filter(Boolean);
const names = new Set([
  ...lines(git('diff','--name-only','-z',base,...(committed?[committed]:[]))),
  ...(!committed ? lines(git('ls-files','--others','--exclude-standard','-z')) : []),
]);
assert(names.size > 0);
const exact = new Set([
  'index.html','src/main.tsx','src/mount.tsx','src/App.tsx','vite.config.ts','public/sw.js',
  'src/components/layout/prefetch.ts','src/components/layout/SceneUi.tsx','src/components/layout/sceneTransition.css',
  'src/components/panels/GearPanel.tsx','src/components/panels/WeaponHall.tsx','src/components/panels/gearFlow.css',
  'src/components/panels/tower/BuildRibbon.tsx','src/components/panels/tower/BuildRibbon.test.tsx','src/engine/gearMechanisms.ts',
]);
let art = 0, files = 0;
for (const name of names) {
  if (name.startsWith('public/art/')) {
    assert(!name.startsWith('public/art/portraits/'),name);
    const bytes = Number(git('cat-file','-s',base + ':' + name).trim());
    const final = committed ? Number(git('cat-file','-s',committed + ':' + name).trim()) : statSync(name).size;
    assert(bytes > 100000 && final > 0 && final < bytes,'Only reduce existing large artwork: ' + name);
    art++;
  } else assert(exact.has(name) || name.startsWith('src/styles/') || name.startsWith('docs/development/V8-06B/') ||
      /^src\/(?:components\/panels|engine)\/(?:GearPanel|WeaponHall|gearMechanisms)\.test\.[jt]sx?$/.test(name),
      'Out of scope: '+name);
  files++;
}
console.log(`Scope verified: ${files} changed files, among them ${art} existing large art assets.`);
