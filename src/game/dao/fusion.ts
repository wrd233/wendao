import type { EventId } from '../contracts'
import { auditCapacity, type BodyPlan, type Dao } from './capacity'

function pair(left: Dao, right: Dao, a: string, b: string, forward: string, reverse: string) {
  return Object.freeze({ left, right, requires: Object.freeze([a, b]), forward, reverse })
}

/** F4: two directions on the same scarce inputs. These are not global stat multipliers. */
export const PAIRS = Object.freeze([
  pair('剑', '丹', '实有剑意', '迟发药引', '去势让一段，回锋再分', '剑意载药，被拦时药止在前层'),
  pair('剑', '阵', '真回锋', '实地旗眼', '身侧接住回锋，舍远追', '门前一位引剑，挪走留下破口'),
  pair('剑', '宗', '本人收势', '愿接的弟子', '放慢末转，亲传方能续力', '合接按最弱承受，另验撤师断点'),
  pair('剑', '商', '可用剑力', '近处真缺', '弃远处旧目标，改护眼前', '送能破冰的剑到岸，不以形制充数'),
  pair('剑', '星', '已露剑势', '事前可辨的先兆', '见兆截势，误判失先手', '由收剑停顿预报落处，不再出一剑'),
  pair('剑', '脉', '实际回锋', '掌心余气', '以掌气导剑，少一层护持', '回剑余力入厥阴，失剑无补'),
  pair('丹', '阵', '炉中余火', '两处控火眼', '借眼先护后补，冷炉失效', '照药性先后调真供流，缺水先留'),
  pair('丹', '宗', '实有药引', '受教者在场', '看弟子胃气重定引子', '让弟子辨色再交火，火弱另找交接'),
  pair('丹', '商', '成分可代', '当地受用', '因当地替物重定方', '交给能发药的人，否则只算原料'),
  pair('丹', '星', '药未散', '寒兆已见', '让药在寒来时显，晚则散', '以药性节律回推来寒之时'),
  pair('丹', '脉', '真药在手', '经脉可通', '循原气路才显，不强改人身', '错开两周天，另验药效'),
  pair('阵', '宗', '阵线相接', '愿意留位', '借人立眼，离席改线', '借阵传话，撤阵后再验独立'),
  pair('阵', '商', '一口真泉', '两地需求', '一泉双供，不能凭账填缺', '约定损耗与回路，改约不改阵'),
  pair('阵', '星', '水木可接', '可借旧星', '借星跨接，原护暂失', '以水阵变流示位，误接则断错'),
  pair('阵', '脉', '周天一眼', '原供有路', '绕回一股，旧处少供', '依地调息，撤去地势另验自持'),
  pair('宗', '商', '同门应允', '本地实需', '分处接续，不替同门作主', '引人短教，不强留客师'),
  pair('宗', '星', '两人真实分歧', '新迹可传', '由分歧定交接，当事人可变意', '定相见之刻，不担保照旧选择'),
  pair('宗', '脉', '愿意接力', '共息有路', '换给愿意的人，不强接', '只接真缺口，不把授益算学会'),
  pair('商', '星', '异地实价', '可核来源', '亲押时机，不预知未来', '以价差寻断流，有伪货须换兆'),
  pair('商', '脉', '外间实需', '体内余寒', '送出余寒，不再自用', '以换得寒力开脉，断供再验'),
  pair('星', '脉', '断续之兆', '余脉未失', '观余脉先告断续', '依断调息，保留旧断与新因'),
])

export function pairRule(path: Dao, partner: Dao) {
  const rule = PAIRS.find(p => (p.left === path && p.right === partner) || (p.right === path && p.left === partner))
  if (!rule) throw Error('须为两种不同的已知道门')
  return { requires: rule.requires, change: rule.left === path ? rule.forward : rule.reverse }
}

export type Fusion = Readonly<{
  path: Dao; partner: Dao; kind: '成品' | '改法'; body: BodyPlan
  facts: readonly string[]; origin: EventId; willing: boolean
  resource: '实物与实效' | '宗门人数' | '经营总产' | '虚影'
}>
export function reviewFusion(f: Fusion) {
  const { requires, change } = pairRule(f.path, f.partner)
  const capacity = auditCapacity(f.body)
  const issues = [...capacity.issues]
  if (f.resource !== '实物与实效' || !/^event:\S+$/u.test(f.origin)) issues.push('缺真实来路')
  if (!f.willing) issues.push('当事人未同意')
  for (const fact of requires) if (!f.facts.includes(fact)) issues.push('缺' + fact)
  if (f.kind === '改法') {
    const changes = f.body.uses.filter(use => use.kind === '权柄' || use.kind === '双处' || use.kind === '轻改')
    if (!changes.some(use => use.dao === f.path)) issues.push('缺本人改处')
    if (!f.body.uses.some(u => u.dao === f.partner
      && (changes.includes(u) || u.kind === '借' || (u.kind === '定法' && u.sealed)))) issues.push('接法无依据')
  } else if (f.kind !== '成品') throw Error('未识别的接法')
  return { ok: !issues.length, issues, capacity, change: f.kind === '改法' ? change : '照原法配合' }
}

export type Link = Readonly<{
  source: string; principle: string; conditions: number; recalled: number; releases: number; pending: boolean
}>
/** One flattened origin only. A real time/input boundary must start a new chain. */
export function compositionIssues(links: readonly Link[]) {
  const issues = new Set<string>(), seen = new Set<string>()
  let total = 0, held = false
  for (const link of links) {
    if (!link.source.trim() || !link.principle.trim()) issues.add('来源不明')
    if (![link.conditions, link.recalled, link.releases].every(n => Number.isSafeInteger(n) && n >= 0)) {
      throw Error('步骤与分流必须有非负整数依据')
    }
    if (link.conditions > 3 || link.recalled > 1) issues.add('条件过多')
    if (link.releases < 1 || link.releases > 3) issues.add('分流过多')
    if (held && link.pending) issues.add('迟发相争')
    held ||= link.pending
    const key = JSON.stringify([link.source, link.principle])
    if (seen.has(key)) issues.add('同源重复')
    seen.add(key)
    total += link.releases
  }
  if (links.length > 3 || total > 9) issues.add('原发过长')
  return [...issues]
}

// Local G2 exchange only. The caller supplies real returns and incoming proximity;
// a released pulse is terminal and never a new source of sword, poise or crits.
export type SwordArray = Readonly<{
  name: '太乙归元' | '周天无极'; origin: EventId; attack: number; held: number; returns: number; active: boolean
}>
type Pulse = Readonly<{ kind: '撤眼' }>
  | Readonly<{ kind: '回'; real: boolean; touches: boolean; strength: number; guardPercent: number }>
  | Readonly<{ kind: '受'; close: boolean; amount: number; guardPercent: number }>

export function openSwordArray(name: SwordArray['name'], f: Fusion, attack: number): SwordArray {
  if (!['太乙归元', '周天无极'].includes(name) || f.path !== '剑' || f.partner !== '阵'
    || f.kind !== '改法' || !reviewFusion(f).ok
    || !f.body.uses.some(u => u.dao === '剑' && ['权柄', '双处'].includes(u.kind))
    || !f.body.uses.some(u => u.dao === '阵' && (u.kind === '权柄' || u.kind === '双处' || (u.kind === '定法' && u.sealed)))) {
    throw Error('须有本人剑意、实地旗眼与真实承载')
  }
  if (!Number.isSafeInteger(attack) || attack < 1) throw RangeError('攻值无效')
  return { name, attack, origin: f.origin, held: 0, returns: 0, active: true }
}

const clearBank = (s: SwordArray) => ({ ...s, held: 0, returns: 0 })
export function advanceSwordArray(s: SwordArray, pulse: Pulse) {
  const result = (state: SwordArray, strike = 0, blocked = 0, released = 0) => ({ state, strike, blocked, released })
  if (pulse.kind === '撤眼') return result({ ...clearBank(s), active: false })
  if (!Number.isSafeInteger(pulse.guardPercent) || pulse.guardPercent < 0 || pulse.guardPercent > 100) {
    throw RangeError('护势百分比无效')
  }
  const bank = Math.round(s.held * 100)
  if (!Number.isSafeInteger(bank) || bank < 0 || !Number.isSafeInteger(s.returns) || s.returns < 0 || s.returns > 3) {
    throw RangeError('余势不实')
  }
  if (!s.active) return result(s)
  if (pulse.kind === '受') {
    if (!Number.isFinite(pulse.amount) || pulse.amount < 0 || !Number.isSafeInteger(Math.round(pulse.amount * 100))) {
      throw RangeError('来势不实')
    }
    if (s.name !== '周天无极' || !pulse.close || !bank || !pulse.amount) return result(s)
    const blocked = Math.min(Math.floor(bank / 2), Math.floor(pulse.amount * 100 + 1e-8))
    return result(clearBank(s), 0, blocked / 100, blocked * pulse.guardPercent / 10000)
  }
  if (!pulse.real) return result(s)
  const power = pulse.strength
  if (!Number.isSafeInteger(power) || power < 1 || !Number.isSafeInteger(power * s.attack)) throw Error('回锋实量无效')
  if (s.returns === 3) return result(pulse.touches ? s : clearBank(s), power * s.attack / 100)
  const reserved = Math.floor(power / 4)
  const strike = (power - reserved) * s.attack / 100
  if (!pulse.touches) return result(clearBank(s), strike)
  const held = bank + reserved * s.attack
  if (!Number.isSafeInteger(held * 100)) throw RangeError('过量蓄势')
  const returns = s.returns + 1
  if (s.name === '太乙归元' && returns === 3) return result(clearBank(s), strike, 0, held * pulse.guardPercent / 10000)
  return result({ ...s, held: held / 100, returns }, strike)
}
