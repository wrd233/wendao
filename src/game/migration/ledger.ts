import { auditHistory, propose, type Book, type Action, type Verdict, type Movement } from '../assets'
import {
  draw, ms, pieces, readWorld, sequence, version, type OperationId, type PersonId, type Subject, type WorldId,
} from '../contracts'
import { checked, decodeSave, ensure, equal, hash, type Snapshot } from '../../rebuild/storage'
import { boundaryKey, type MigrationReport, type reviewed } from './preview'
import { demand, natural } from './reader'

const me = 'person:旧主'
const rules = 'rule:G16-W2-1'
const format = 'G16-迁移/1'
const empty = 'G16-待迁/1'

export function blank(id:WorldId):Snapshot {
  return {
    domain:empty, sources:{}, claims:{},
    world:readWorld({ schema:1, world:id, receipts:[], assets:[], version:version(0n),
      cursor:{ rules, completed:null, carries:[], random:{ seed:'0',
        streams:[{ lineage:'batch:分界', purpose:'旧局迁入', triggered:draw(0n) }] } } }),
  }
}

export function recoverOwnership(report:MigrationReport, sha256:string, id:WorldId) {
  const base = blank(id).world
  let book:Book = { world:{ ...base,cursor:{ ...base.cursor,random:{ ...base.cursor.random,seed:report.boundary.seed } } }, history:[] }
  const claims:Record<string,OperationId> = {}
  const sources:Record<string,string> = {}
  function write(subject:Subject, n:number, action:Action, proof:Verdict) {
    const serial = book.world.version.value
    const operation:OperationId = 'op:迁入:' + sha256 + ':' + serial as OperationId
    const result = propose(book,{
      world:id, rules, actor:me, operation, subject, action, quantity:pieces(BigInt(n)), seen:book.world.version,
      position:{ at:ms(BigInt(report.boundary.at)), stage:3, sequence:sequence(serial), event:`event:迁入:${sha256}:${serial}` },
      authority:{ kind:'direct', basis:'原件核验:' + sha256 }, reason:'W2 原账迁入，不作本人新证',
    },proof)
    if (result.kind !== 'proposed') throw Error('旧物建账失败：' + subject + ' / ' + (result.kind === 'rejected' ? result.reason : '重复'))
    book = result.preview
    sources[subject] = book.world.version.value
    return operation
  }
  function credit(subject:Subject, label:string, n:number, site='旧宅', claim?:string) {
    if (!natural(n,label)) return
    const material = { name:label, nature:'旧账·普通', unit:'piece' } as const
    const title = { kind:'sole', owner:me } as const
    const source = claim ?? sha256 + ':' + subject
    const operation = write(subject,n,{ kind:'receive', material, title, source, site },
      { permitted:true, source:{ id:source, material, title, site, subject, quantity:pieces(BigInt(n)) } })
    if (claim) claims[claim] = operation
  }
  credit('batch:旧道果','道果',report.fruitBefore)
  credit('batch:旧仙源','仙源',report.sourceBefore)
  credit('batch:旧灵石','灵石',Math.floor(report.spiritStones))
  credit('batch:旧器魄','器魄',Math.floor(report.relicEssence))
  for (const r of report.refunds) credit(`batch:退:${r.id}`,r.currency === '果' ? '道果' : '仙源',r.amount,'本人钱袋',r.claim)
  for (const lot of report.lots) credit(`batch:${lot.category}:${encodeURIComponent(lot.id)}`,lot.id,lot.count)
  for (const item of report.relics) {
    if (item.mode !== '真物' && item.mode !== '借用') continue
    const key:Subject = `item:旧器:${encodeURIComponent(item.id)}`
    credit(key,item.id,1,item.slot ? '佩位:' + item.slot : '旧宅')
    if (item.mode === '借用') {
      demand(!!item.holder && /^person:弟子\d+$/u.test(item.holder),'借持人无据')
      write(key,1,{kind:'loan',to:item.holder as PersonId,site:'弟子行囊'},{permitted:true})
    }
  }
  for (const [category, stock] of [['星核',report.cores],['异火',report.fires],['奇珍',report.curios]] as const) {
    for (const key of stock) credit(`item:${category}:${encodeURIComponent(key)}`,key,1)
  }
  for (const core of report.cave.cores) credit(`item:洞天核:${core.id}`,'洞天核',1,core.site)
  return { ...book, sources, claims }
}

function pack(bytes:Uint8Array) {
  const blocks:string[] = []
  for (let i=0; i<bytes.length; i+=8192) blocks.push(String.fromCharCode(...bytes.subarray(i,i+8192)))
  return btoa(blocks.join(''))
}

export function prepareSave(id:WorldId,p:ReturnType<typeof reviewed>) {
  const { world, sources, claims, history } = recoverOwnership(p.report,p.sha256,id)
  // The outer G05 wire only permits safe integer numbers. The independently
  // checked classic JSON ledger below also retains each old fractional tail.
  return checked({ world, sources, claims, domain:{
    kind:format, original:pack(p.originalBytes), sha256:p.sha256, fingerprint:p.fingerprint, boundaryMs:p.boundaryMs,
    report:JSON.stringify(p.report), movements:JSON.stringify(history),
  } })
}

export function unpack(s:Snapshot) {
  const data = s.domain
  if (data === empty) {
    ensure(equal(s,blank(s.world.world)), '空白指针与账本不符')
    return null
  }
  ensure(data && typeof data === 'object' && !Array.isArray(data) && data.kind === format &&
    typeof data.sha256 === 'string' && typeof data.fingerprint === 'string' && typeof data.boundaryMs === 'number' &&
    typeof data.report === 'string' && typeof data.original === 'string' && typeof data.movements === 'string', '非 G16 迁移卷')
  const report: MigrationReport = JSON.parse(data.report)
  const history: Movement[] = JSON.parse(data.movements)
  ensure(report.boundary.at === data.boundaryMs && report.fields.length === 217 &&
    [20,21].includes(report.version) && report.refunds.every(f => Object.hasOwn(s.claims,f.claim)) &&
    Object.keys(s.claims).length === report.refunds.length, '换账来源不符')
  ensure(auditHistory(s.world,history).ok, '物权来历不符')
  for (const [name,expected] of [['道果',report.fruitAfter],['仙源',report.sourceAfter]] as const) {
    const sum = history.reduce((n,m)=>m.request.action.kind === 'receive' && m.request.action.material.name === name
      ? n + BigInt(m.request.quantity!.value) : n, 0n)
    ensure(sum === BigInt(expected), '退款与余额不符')
  }
  return { report, sha256:data.sha256, fingerprint:data.fingerprint, boundaryMs:data.boundaryMs }
}

// G05.original returns the exact imported G05/1 envelope. Verify that wire,
// its same-world domain, the inner classic bytes and the time-bound fingerprint.
export async function originalBytes(wire:Uint8Array, frame:Snapshot) {
  const content = await decodeSave(wire)
  ensure(equal(content,frame), '原件与当前分界快照不符')
  const saved = unpack(content)
  const domain = content.domain
  ensure(saved && domain && typeof domain === 'object' && !Array.isArray(domain)
    && typeof domain.original === 'string','该指针没有旧卷原件')
  const bytes = Uint8Array.from(atob(domain.original),c=>c.charCodeAt(0))
  ensure(await hash(bytes) === saved.sha256 && await boundaryKey(saved.sha256,saved.boundaryMs) === saved.fingerprint,
    '旧卷指纹不符')
  return bytes
}
