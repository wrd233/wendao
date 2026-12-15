import type { Json, Snapshot } from '../runtime'
import { ensure } from '../storage'
import { validMark } from './frost'

function object(v: Json | undefined): v is Record<string, Json> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

const natural = (v: Json) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && !Object.is(v, -0)
const person = (v: Json) => typeof v === 'string' && /^person:\S+$/u.test(v)
const nonempty = (v: Json) => typeof v === 'string' && !!v.trim()
const amounts = ['qi', 'mind', 'stones', 'availableStones', 'sealedStones', 'source', 'fruit', 'pills', 'herbs', 'inProcess', 'at']
const summaries = ['personal', 'activities', 'field', 'voyage', 'clock', 'trial', 'settlement', 'ledger']
const imported = ['sha256', 'fingerprint', 'original', 'migration']
const extensions = ['arena', 'forge']
const header = ['start', 'format', 'actor', 'startedAt', 'wall', 'time', 'theme', 'summary', 'latest', 'reading']
const fields = new Set([...summaries, ...imported, ...extensions, ...header])

// Check every field that can steer replay or command admission up front.
// Encoded evidence never seeds live state. The subsequent replay must also
// reproduce all metadata, summary strings and optional extensions verbatim.
export function readGrandEvidence(s: Snapshot) {
  const d = s.domain
  ensure(object(d) && d.format === 'G17/1', '非本卷：格式不符')
  ensure(Object.keys(d).every(k => fields.has(k)), '卷首含未识字段')
  const { start, startedAt, time, actor } = d
  ensure(start === 'fresh' || start === 'lujin' || start === 'legacy', '无有效开卷记录')
  ensure(typeof startedAt === 'number' && natural(startedAt) && typeof time === 'number' && natural(time) &&
    typeof d.wall === 'number' && natural(d.wall) && d.wall >= startedAt, '卷首时刻无效')
  ensure(typeof actor === 'string' && person(actor), '卷首本人无效')
  ensure((d.theme === 'ink' || d.theme === 'paper') && typeof d.summary === 'string' && typeof d.latest === 'string',
    '卷首主题或摘要无效')
  for (const key of imported) ensure(start === 'legacy' ? nonempty(d[key]) : d[key] === null, '迁移字段不符：' + key)
  for (const key of summaries) ensure(nonempty(d[key]), '分域证据缺失：' + key)
  for (const key of extensions) if (Object.hasOwn(d, key)) ensure(nonempty(d[key]), '扩展证据无效：' + key)
  const r = d.reading
  ensure(object(r) && natural(r.life) && r.life !== 0 && natural(r.epoch) && nonempty(r.realm) &&
    (r.owner === null || person(r.owner)) && (r.holder === null || person(r.holder)) &&
    typeof r.win === 'boolean', '卷首读数无效')
  for (const key of amounts) {
    const n = r[key]
    ensure(typeof n === 'string' && /^(0|[1-9]\d*)$/.test(n), '卷首读数无效：' + key)
  }
  const mark = r.mark
  ensure(object(mark) && (mark.style === '照水' || mark.style === '迟归') && typeof mark.step === 'number' &&
    validMark(mark.style, mark.step), '旧战标记无效')
  return { start, startedAt, actor, time } as const
}
