// Cheap reproducible optical gate. Decode/screen gates run separately via audit.py with Chromium.
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../../../../',import.meta.url))
const assets=s=>join(root,'src/assets',s)
const digestInfo={};for(const [dir,count] of [['v8-22b-natal',230],['v8-23b-relics',22]]){
 const layers=['regular','micro'].map(l=>{const d=join(assets(dir),l);const paths=readdirSync(d).sort();assert.equal(paths.length,count)
  for(const f of paths){assert.match(f,/^[a-zA-Z0-9_-]+\.svg$/)
   const src=readFileSync(join(d,f),'utf8');
   // For the negative run corrupt one REAL input in memory; apply the same scanner as the normal run.
   const poison=process.argv.includes('--negative')&&dir==='v8-23b-relics'&&l==='micro'&&f==='relic--relic_shennian_mask.svg'
   const s=poison?src.replace('</svg>','<image href="outside.png"/></svg>'):src
   assert.match(s,/<svg\b/);assert.doesNotMatch(s,/<(?:script|image|foreignObject)|\bon\w+=|(?:xlink:|javascript:|url\(https?:)/i,dir+'/'+l+'/'+f+': optical source must be self-contained SVG geometry')}
  return paths})
 assert.deepEqual(layers[0],layers[1]);digestInfo[dir]=count*2
}
console.log(JSON.stringify(digestInfo))
