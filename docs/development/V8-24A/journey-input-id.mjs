// Portable identity for the gameplay sources actually observed by a full-life run. This deliberately
// includes the entire src tree, not only the game modules our code believes matter to a balance change.
import {createHash} from 'node:crypto'
import {readdir,readFile} from 'node:fs/promises'
import {relative,resolve,join,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const digest=b=>createHash('sha256').update(b).digest('hex')
export async function sourceId(root){
  const list=[]
  async function walk(dir){
    for(const ent of await readdir(dir,{withFileTypes:true})){
      const p=join(dir,ent.name)
      if(ent.isDirectory())await walk(p)
      else if(ent.isFile()&&!/\.(test|spec)\.[cm]?[jt]sx?$/.test(ent.name))list.push(relative(root,p).split(sep).join('/'))
    }
  }
  await walk(join(root,'src'))
  list.sort()
  const hash=createHash('sha256')
  for(const p of list)hash.update(p+'\0'+digest(await readFile(join(root,p)))+'\n')
  return {sha256:hash.digest('hex'),files:list.length}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const root=resolve(process.argv[2]??'.');console.log(JSON.stringify(await sourceId(root)))
}
