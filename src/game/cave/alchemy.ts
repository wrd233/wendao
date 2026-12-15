import type { BatchId } from '../contracts'
import type { Trigger } from '../time'
import { integer } from './work'

export type Fire = '文' | '武' | '魔'
export type Formula = '常方' | '战备' | '古方'
export type Grade = '焦黑' | '普' | '上' | '仙'
export type StrangeFire = '青莲' | '幽冥' | '紫霄' | '太阴' | '混沌'
type Ingredients = Record<string, number>
const recipes = {
  聚气: ['常方', { 青草: 2 }], 清心: ['常方', { 青草: 2, 赤参: 1 }], 万毒: ['常方', { 毒藤: 2 }],
  破境: ['常方', { 星辰莲: 1, 赤参: 1 }], 霜雷: ['常方', { 月霜粉: 1, 雷芝: 1 }],
  太玄: ['古方', { 毒藤: 1, 蝎草: 1 }], 顿悟: ['古方', { 星辰莲: 1, 凝露兰: 1 }],
  霜华: ['古方', { 霜铃: 1, 青草: 1 }], 赤雷: ['古方', { 赤参: 1, 雷芝: 1 }],
  养道: ['古方', { 紫芝: 1, 毒莲: 1 }],
  燃血: ['战备', { 青草: 4, 赤参: 2 }], 玉露: ['战备', { 青草: 4, 凝露兰: 2 }],
  御风: ['战备', { 青草: 4, 灵稻: 2 }], 震岳: ['战备', { 青草: 4, 雷芝: 2 }],
  天元: ['战备', { 青草: 4, 星辰莲: 2 }],
} as const satisfies Record<string, readonly [Formula, Ingredients]>
export type Pill = keyof typeof recipes
const typical: Record<Formula, Pill> = { 常方: '聚气', 战备: '燃血', 古方: '霜华' }
const heats = { 文: 4, 武: 6, 魔: 8 }
const targets = { 常方: 4, 战备: 6, 古方: 5 }

// Consume a declared G03 stream on the real firing event only. Save the
// result with that batch; queries, reloads and previews never sample again.
export function drawChaos(batch: BatchId, trigger: Trigger) {
  return { batch, roll: Number(trigger(batch, '混沌丹劫') % 4n) }
}

export type Brew = {
  fire: Fire; recipe?: Formula; pill?: Pill; stove?: -1 | 0 | 1
  shift?: { material: string; when: '早' | '晚' }
  press?: number; known?: boolean
  samadhi?: boolean; redCauldron?: boolean; double?: boolean
  strange?: StrangeFire; chaos?: ReturnType<typeof drawChaos>; catchAll?: boolean
}

function modifier(plan: Brew, materials: Ingredients) {
  if (!plan.shift) return 0
  const { material, when } = plan.shift
  if (!Object.hasOwn(materials, material)) throw Error('投料不在本方')
  if (when !== '早' && when !== '晚') throw Error('投料时机')
  const strength = ['赤参', '雷芝'].includes(material) ? 2 : ['霜铃', '月霜粉'].includes(material) ? -1 : 1
  return when === '早' ? strength : -strength
}

// A complete firing preview. "known" is the caller's *verified conjunction*
// of prior deviation on this formula and understanding the overlap, not a
// result inferred merely from the temperature of this batch.
export function brew(plan: Brew) {
  const { fire, stove = 0, press, strange } = plan
  const pill = plan.pill ?? typical[plan.recipe ?? '常方']
  if (!Object.hasOwn(recipes, pill) || !Object.hasOwn(heats, fire)) throw Error('未知丹方或炉温')
  const [recipe, materials] = recipes[pill]
  if (plan.recipe !== undefined && recipe !== plan.recipe) throw Error('炉方类别不符')
  if (strange !== undefined && !['青莲', '幽冥', '紫霄', '太阴', '混沌'].includes(strange)) throw Error('异火须唯一')
  if (press !== undefined && (!Number.isFinite(press) || press < 0 || press > 100)) throw Error('压火位置')
  const scheduled = press !== undefined && press < 60
  const applied = press === undefined || press > 90 ? null : Math.max(60, press)
  const center = applied !== null && applied >= 75 && applied <= 85
  const reduction = center ? 2 : applied !== null ? 1 : 0
  const target = targets[recipe]
  const heat = heats[fire] + integer(stove, '灶温', -1, 1) + modifier(plan, materials)
    - reduction - (strange === '太阴' ? 2 : 0)
  const rawError = Math.abs(heat - target)
  const error = Math.max(0, rawError - Number(!!plan.samadhi) - Number(!!plan.redCauldron))
  let grade: Grade = error > 2 ? '焦黑' : error > 0 ? '普' : center && plan.known ? '仙' : '上'
  const copies = strange === '紫霄' || (plan.samadhi && plan.double) ? 2 : 1
  const inputs: Ingredients = Object.fromEntries(Object.entries(materials).map(([key, n]) => [key, n * copies]))
  if (strange === '太阴' && inputs.青草 > 1) inputs.青草--
  if (strange === '青莲' && grade === '普') grade = '上'
  let lightning: number[] = []
  if (strange === '混沌') {
    if (!plan.chaos?.batch) throw Error('须保存本炉混沌序')
    if (integer(plan.chaos.roll, '劫签', 0, 3) === 0) {
      lightning = [1, -2, 1]
      if (grade !== '焦黑') {
        if (!plan.catchAll) grade = '普'
        else if (grade === '上') grade = '仙'
      }
    }
  }
  const workSeconds = (recipe === '常方' ? 180 : 360) * ({ 文: 10, 武: 8, 魔: 7 }[fire]) / 10
  const focus = (applied === null ? 0 : 20) + (plan.catchAll ? lightning.length * 10 : 0)
  const returned = strange === '青莲' ? Math.min(10, focus) : 0
  return {
    pill, recipe, target, heat, rawError, error, grade, workSeconds,
    scheduled, applied, center, focus, returned, inputs, grass: inputs.青草 ?? 0, lightning,
    output: grade === '焦黑' ? 0 : copies,
    black: grade === '焦黑' && strange !== '幽冥' ? copies : 0,
    quenched: grade === '焦黑' && strange === '幽冥' ? copies : 0,
  }
}

export type Pantry = { materials: Ingredients; focus: number }

// A single all-or-nothing deduction. Insufficient second ingredients may
// downgrade optional 三昧; 紫霄 is never allowed to double for a single input.
export function payBrew(pantry: Pantry, plan: Brew) {
  const enough = (bill: Ingredients) => Object.entries(bill)
    .every(([key, n]) => integer(pantry.materials[key] ?? 0, key) >= n)
  let result = brew(plan)
  if (!enough(result.inputs) && plan.samadhi && plan.double && plan.strange !== '紫霄') {
    result = brew({ ...plan, double: false })
  }
  if (!enough(result.inputs)) throw Error('实料不足')
  if (integer(pantry.focus, '神识') < result.focus) throw Error('神识不足')
  const materials = { ...pantry.materials }
  for (const [key, n] of Object.entries(result.inputs)) materials[key] -= n
  // Return only after this firing completes, not as solvency at the start.
  return { result, materials, focus: pantry.focus - result.focus, dueFocus: result.returned }
}

export function quench(black: number, batches = 1) {
  integer(batches, '淬煞批数', 1)
  if (integer(black, '焦丹') < 2 * batches) throw Error('每炉需二焦丹')
  return { black: black - batches * 2, quenched: batches, workSeconds: integer(120 * batches, '工时') }
}

export function retainedBane(kind: '焦丹' | '淬煞', reverseBane = false) {
  return kind === '淬煞' ? 80 : reverseBane ? 30 : 20
}

// 丹1 calibrated *effect* phases. Independent of crafting work/grade. The
// protected interval is half-open and the patient needs phase 2 or 3.
export function timing(cold: number, method: string) {
  integer(cold, '炉冷', 0, 2)
  let from = 1, length = 2, supplement = 2 + cold, duration = 60
  switch (method) {
    case '急': from = 0; supplement--; break
    case '绵': length = 4; supplement += 2; break
    case '先下': from = 0; break
    case '顺火': break
    case '加引': length++; break
    case '自调': from += cold; duration = cold < 2 ? 90 : 0; break
    case '亲封': from += Math.min(cold, 1); break
    default: throw Error('未知护补法')
  }
  const until = from + length
  const limit = !duration ? 0 : from <= supplement && supplement < until ? 4 : 2
  return { from, until, supplement, duration, limit, ok: limit >= 4 && supplement >= 2 && supplement <= 3 }
}
