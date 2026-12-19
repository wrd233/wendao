// One reviewed historical byte delta. All other whitespace, code, source, ledger and V21 bytes
// remain exact. Never normalize arbitrary sources, different line endings, or another blank line.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
export const fingerprint=b=>createHash('sha256').update(b).digest('hex')
export const former='bbc965e8e3b1ad75ee055e2ff42ce477f5fa09995ae6a61138d5528a9bee2a1e'
export const delivered='7bc55b7d54a8a73a16aff07843e519296d1475bbf1f7b150e98399e5b9c84a18'
const previous="    paidWithoutObservedImmediateChange:invested.filter(x=>x.investmentProbe&&!x.investmentProbe.observed).map(x=>({at:x.worldMs,method:x.event,cost:x.cost})),"
const following="    firstBlock:firstFailure?.worldMs??null,unspentAttention:events.filter(e=>e.event==='attendance').reduce((n,e)=>n+e.allotted-e.actedMs,0),"
export function originalRunnerBytes(current){
 assert.equal(fingerprint(current),delivered,'lives26.known-final-runner-bytes')
 const lines=Buffer.from(current).toString('utf8').split('\n')
 assert.equal(lines[79],previous);assert.equal(lines[80],'');assert.equal(lines[81],following)
 lines[80]=String.fromCharCode(32,32,32,32)
 const raw=Buffer.from(lines.join('\n'));assert.equal(fingerprint(raw),former,'lives26.historical-runner-bytes');return raw
}
export function verifyRecordedRunner(current,archived){
 const a=Buffer.from(current),b=Buffer.from(archived)
 if(a.equals(b))return 'exact'
 assert.equal(originalRunnerBytes(a).equals(b),true,'lives26.only-four-spaces-on-physical-line-81')
 return 'recorded-line81-before-trim'
}
export async function languageProof(real,old){
 verifyRecordedRunner(real,old);const require=createRequire(import.meta.url),ts=require('typescript'),esbuild=require('esbuild')
 const S=ts.ScriptTarget.Latest
 const digest=(buf)=>{
   const text=buf.toString('utf8'),src=ts.createSourceFile('measured.mjs',text,S,true,ts.ScriptKind.JS)
   assert.equal(src.parseDiagnostics.length,0)
   const scan=ts.createScanner(S,true,ts.LanguageVariant.Standard,text),tokens=[]
   for(let t=scan.scan();t!==ts.SyntaxKind.EndOfFileToken;t=scan.scan())tokens.push([t,scan.getTokenText()])
   const tree=node=>{const kids=[];ts.forEachChild(node,k=>{kids.push(tree(k))});return kids.length?[node.kind,kids]:[node.kind,node.getText(src)]}
   const output=esbuild.transformSync(text,{format:'esm',target:'node24',charset:'utf8',sourcemap:false,minify:false}).code
   return {tokens:tokens.length,tokenStream:fingerprint(JSON.stringify(tokens)),syntaxTree:fingerprint(JSON.stringify(tree(src))),compiledJS:fingerprint(output)}
 }
 const a=digest(real),b=digest(old);assert.deepEqual(a,b,'lives26.assignment-tokens-ast-and-compiled-js')
 const text=old.toString('utf8'),lines=text.split('\n'),wrong=[text.replace(previous,previous.replace('filter','find')),text.replace(following,following.replace('firstBlock','firstHold'))]
 for(const [row,amount] of [[80,1],[80,3],[80,5],[79,4]]){const x=[...lines];if(row===80)x[row]=' '.repeat(amount);else{x[80]='';x[row]+=' '.repeat(amount)}wrong.push(x.join('\n'))}
 for(const bad of wrong)assert.throws(()=>verifyRecordedRunner(real,Buffer.from(bad)),/only-four-spaces/,'lives26.changed-runner-not-acceptable')
 return {original:former,final:delivered,exactDelta:{physicalLine:81,removedASCII:[32,32,32,32],between:['paidWithoutObservedImmediateChange','firstBlock']},
   node:process.version,typescript:ts.version,esbuild:esbuild.version,...a,rejectedAlternatives:wrong.length}
}
