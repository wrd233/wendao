// Untracked files matter on the first run. Read only; list path + bytes + content digest.
import {execFileSync as run,spawnSync} from 'node:child_process'
import {lstatSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const base='14891402409462bacffde61cc5507634e59dd128', allow=/^(docs\/design|scripts\/research)\/14g6\//
const git=(...args)=>run('git',args,{encoding:'utf8'})
const paths=(...args)=>git(...args).split('\0').filter(Boolean)
const untracked=paths('ls-files','--others','--exclude-standard','-z')
const changed=new Set([...paths('diff','--no-renames','--name-only','-z',base),...untracked])
for(const file of changed){if(!allow.test(file))throw Error('越界文件：'+file)}
// A freshly created, not-yet-staged file is invisible to git diff BASE --check.
for(const file of untracked){
  const test=spawnSync('git',['diff','--no-index','--check','--','/dev/null',file],{encoding:'utf8'})
  if(test.error||test.status===null||![0,1].includes(test.status)||test.stdout||test.stderr)throw Error('新增文件完整性检查失败：'+file+'\n'+(test.stdout??'')+(test.stderr??''))
}
const files=[...new Set(paths('ls-files','--cached','--others','--exclude-standard','-z','--','docs/design/14g6','scripts/research/14g6'))].sort()
for(const file of files){const stat=lstatSync(file);if(!stat.isFile()||!stat.size)throw Error('不是常规非空文件：'+file);console.log(stat.size+'\t'+createHash('sha256').update(readFileSync(file)).digest('hex')+'\t'+file)}
console.log('合计 '+files.length+' 个研究文件；越界变更 0。')
