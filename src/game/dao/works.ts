import type { EventId } from '../contracts'

type Trial = Readonly<{ event: EventId; actor: string; mode: '实事' | '试影' | '预演' }>
type Independent = Trial & Readonly<{ omitted: string; result: string }>
export type WorkMethod = Readonly<{
  id: string; title: string; author: string
  change: string; reason: string; mechanism: string; material: string
  condition: string; failure: string; trial: Trial & Readonly<{ before: string; after: string }>
}>
export type WorkVersion = WorkMethod & Readonly<{
  rootId: string; rootAuthor: string; parentId: string | null
  independent: Independent | null; permissionBy: string
}>
export type WorkAccess = Readonly<{
  editors?: readonly string[]
}> & (Readonly<{ kind: '授一人'; recipient: string }> | Readonly<{ kind: '私藏' | '准转抄' | '公开' }>)

export type WorkTree = Readonly<{
  versions: readonly WorkVersion[]
  licenses: readonly Readonly<{ id: string; by: string; policy: WorkAccess }>[]
  learned: readonly Readonly<{ id: string; by: string; pupil: string; event: EventId }>[]
}>

function read(t: WorkTree, id: string) {
  const v = t.versions.find(item => item.id === id)
  if (!v) throw Error('无此版本')
  return v
}
const uniqueEvent = (t: WorkTree, event: string) => /^event:\S+$/u.test(event)
  && !t.versions.some(v => v.trial.event === event || v.independent?.event === event)
  && !t.learned.some(v => v.event === event)

function checkTrial(t: WorkTree, m: WorkMethod) {
  if (![m.id, m.title, m.author, m.change, m.mechanism, m.material, m.condition, m.failure, m.reason,
    m.trial.before, m.trial.after].every(s => typeof s === 'string' && !!s.trim())) throw Error('缺作品依据')
  if (t.versions.some(v => v.id === m.id) || !uniqueEvent(t, m.trial.event)) throw Error('已用版本或实作号')
  if (m.trial.mode !== '实事' || m.trial.actor !== m.author || m.trial.before.trim() === m.trial.after.trim()) {
    throw Error('须由改作者亲手实作，且真实改变一件事')
  }
}

/** Root certifies whose version this is. Learning from that person is a separate operation. */
export function publishRoot(method: WorkMethod): WorkTree {
  const t = { versions: [], learned: [], licenses: [] }
  checkTrial(t, method)
  return { ...t, versions: [{
    ...structuredClone(method), parentId: null, rootId: method.id, rootAuthor: method.author,
    independent: null, permissionBy: method.author,
  }] }
}

export function workAccess(t: WorkTree, id: string): WorkAccess {
  read(t, id)
  for (let i = t.licenses.length - 1; i >= 0; --i) if (t.licenses[i].id === id) return t.licenses[i].policy
  return { kind: '私藏' }
}

export function setWorkAccess(t: WorkTree, id: string, by: string, policy: WorkAccess): WorkTree {
  if (read(t, id).author !== by) throw Error('无权更改他人的本子')
  if (!['私藏', '授一人', '准转抄', '公开'].includes(policy.kind)
    || (policy.kind === '授一人' && (!policy.recipient.trim() || policy.recipient === by))
    || policy.editors?.some(editor => !editor.trim())) throw Error('无效授权')
  // Full grant history stays visible. Only the latest grant authorizes future delivery.
  return { ...t, licenses: [...t.licenses, { id, by, policy: structuredClone(policy) }] }
}

export function knowsWork(t: WorkTree, id: string, who: string) {
  return read(t, id).author === who || t.learned.some(v => v.id === id && v.pupil === who)
}

export function canTeachWork(t: WorkTree, id: string, by: string, pupil: string): boolean {
  if (!pupil.trim() || by === pupil || !knowsWork(t, id, by)) return false
  const seen = new Set<string>()
  let version = read(t, id)
  for (;;) {
    if (seen.has(version.id)) throw Error('作品出处循环')
    seen.add(version.id)
    const policy = workAccess(t, version.id)
    // Prior learners already have the underlying part. New readers need each
    // dependency licensed even if the leaf is marked public by its editor.
    if (!knowsWork(t, version.id, pupil)) {
      if (policy.kind === '私藏') return false
      if (policy.kind === '授一人' && (version.author !== by || policy.recipient !== pupil)) return false
    }
    if (!version.parentId || version.independent) return true
    version = read(t, version.parentId)
  }
}

/** Called after actual reproduction. No purchase, reading or receipt can teach on its own. */
export function learnWork(t: WorkTree, id: string, by: string, pupil: string, event: EventId): WorkTree {
  if (knowsWork(t, id, pupil)) return t
  if (!canTeachWork(t, id, by, pupil) || !uniqueEvent(t, event)) throw Error('尚无合法授法与复现依据')
  return { ...t, learned: [...t.learned, { id, by, pupil, event }] }
}

export function branchWork(t: WorkTree, id: string, method: WorkMethod, independent?: Independent): WorkTree {
  const parent = read(t, id)
  const { author, trial } = method
  checkTrial(t, method)
  if (!knowsWork(t, id, author) || (author !== parent.author && !workAccess(t, id).editors?.includes(author))) {
    throw Error('须真会，并有改作许可')
  }
  if (parent.change.trim() === method.change.trim()) throw Error('只改名或换外观不另生实证')
  if (independent && (independent.mode !== '实事' || independent.actor !== author
    || independent.omitted !== id || independent.result !== trial.after || independent.event === trial.event
    || !uniqueEvent(t, independent.event))) throw Error('撤去旧段后不能独立复现')
  return { ...t, versions: [...t.versions, {
    ...structuredClone(method), parentId: id, rootAuthor: parent.rootAuthor, rootId: parent.rootId,
    permissionBy: parent.author, independent: structuredClone(independent ?? null),
  }] }
}

/** The trial page reads the same branches as any headless consumer; not a second UI-only tree. */
export function demoWorks(): readonly WorkVersion[] {
  const root: WorkMethod = {
    id: '甲', author: '沈砚', title: '回潮', change: '回锋先护左舷', reason: '船过窄口时渔人无处避让',
    mechanism: '先护后发', material: '一线回锋', condition: '人在旧渡，水势平缓', failure: '逆潮不及收剑',
    trial: { event: 'event:芦津初护', actor: '沈砚', mode: '实事', before: '左舷失守', after: '舟安然过隘' },
  }
  let t = publishRoot(root)
  t = setWorkAccess(t, '甲', '沈砚', { kind: '授一人', recipient: '清玄', editors: ['清玄'] })
  t = learnWork(t, '甲', '沈砚', '清玄', 'event:清玄复现渡法')
  t = branchWork(t, '甲', {
    ...root, id: '甲一', title: '听潮', change: '听第一声潮提早回剑', reason: '逆潮时浪头先到',
    condition: '旧渡听得潮声', failure: '大雨掩住潮声',
    trial: { event: 'event:逆潮', actor: '沈砚', mode: '实事', before: '浪先至', after: '护住左舷' },
  })
  return branchWork(t, '甲', {
    ...root, id: '甲二', author: '清玄', title: '三舟', change: '将收势落在末舟', reason: '头舟过后仍有两舟',
    condition: '三舟同缆', failure: '断缆失接',
    trial: { event: 'event:三舟', actor: '清玄', mode: '实事', before: '末舟失护', after: '余势抵岸' },
  }).versions
}
