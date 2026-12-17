import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
// Both endpoints of copies/renames, tracked index or worktree, and non-ignored
// untracked assets count. Never audit from origin/main or the 139-file review patch.
const base='619534ce44add5ab9bba6cecfd4fa71db82fb5f4';
const branch='codex/v8-22b-natal-craft';
const root=resolve(process.argv[2]??'.');
const git=(...args)=>execFileSync('git',['--no-optional-locks','-C',root,...args],{encoding:'utf8'});
const allowedDirs=['src/engine/natalCraft/','src/data/natalCraft/','src/assets/v8-22b-natal/',
  'docs/development/V8-22B/','src/engine/equipmentJourney/','src/engine/itemProvenance/'];
const existingNames=['loadoutPreview','itemAvailability','lootReceipt','treasurePreview','itemCatalog'];
const allowedLegacy=new Set(existingNames.flatMap(n=>['.ts','.test.ts'].map(e=>'src/engine/'+n+e)));
const allowed=p=>!p.split('/').includes('..')&&(allowedLegacy.has(p)||allowedDirs.some(d=>p.startsWith(d)));
const collect=(input)=>{
  const tokens=input.split('\0').filter(Boolean);
  const records=[];
  for(let i=0;i<tokens.length;){
    const status=tokens[i++];
    const files=[tokens[i++]];
    if (/^[RC]/.test(status)) files.push(tokens[i++]);
    records.push({status,files});
  }
  return records;
};
const diff=collect(git('diff','--name-status','--find-renames','--find-copies','-z',base,'--'));
const staged=collect(git('diff','--cached','--name-status','--find-renames','--find-copies','-z',base,'--'));
const untracked=git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean);
const names=[...new Set([...diff,...staged].flatMap(x=>x.files).concat(untracked))].sort();
const binary=git('diff','--numstat','-z',base,'--').split('\0').filter(x=>x.startsWith('-\t-\t'));
const outside=names.filter(p=>!allowed(p));
const legacyEdited=names.filter(p=>allowedLegacy.has(p));
const ref=git('rev-parse','--abbrev-ref','HEAD').trim();
const head=git('rev-parse','HEAD').trim();
git('merge-base','--is-ancestor',base,head);
console.log(JSON.stringify({base,branch:ref,head,names:names.length,diff,staged,untracked,binary,outside,legacyEdited},null,2));
if(ref!==branch||outside.length)process.exitCode=1;
