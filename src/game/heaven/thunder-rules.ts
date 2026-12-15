// R1 values are rules, not a winning sequence. The CSVs are never read here.
export const THUNDER_AXES = Object.freeze(['身', '地', '时'] as const)
export type ThunderAxis = typeof THUNDER_AXES[number]
export type ThunderAction = '承' | '引' | '消'
export type ThunderTriple = readonly [number, number, number]

function hit(group: string, force: number, from: ThunderAxis, to: ThunderAxis, change: ThunderAxis, signal: string) {
  return Object.freeze({ group, force, from, to, change, signal })
}

export const THUNDER_HITS = Object.freeze([
  hit('叩玄门', 17, '身', '地', '身', '袖中水倒流，剑比人先动。'),
  hit('叩玄门', 19, '地', '身', '地', '泉脉移了三寸。门内有水，门外无水。'),
  hit('叩玄门', 21, '时', '身', '时', '第一声早了半拍，后手留给谁？'),
  hit('照心劫', 24, '时', '地', '地', '旧堤不在，另寻一处立足。'),
  hit('照心劫', 26, '身', '地', '时', '候潮未至，旧招已先有回声。'),
  hit('照心劫', 29, '地', '身', '身', '借力之人未到，谁来承接？'),
  hit('开仙门', 33, '地', '身', '时', '两道雷几乎同落，却仍有先后。'),
  hit('开仙门', 38, '时', '身', '身', '足下虚，手中实，旧起手还管用吗？'),
  hit('开仙门', 46, '身', '时', '地', '天门照见旧地，旧日的力还能到来吗？'),
])

export type ThunderImpact = Readonly<{
  axis: ThunderAxis | null
  cost: number
  damage: ThunderTriple
  spare: number
}>

/** Zero-based hit index. Only the offline audit supplies historical percentages.
 * A live strike always uses 68/40. No aid can increase the capturable surplus. */
export function thunderImpact(index: number, action: ThunderAction, options: {
  solved: boolean; mastered: boolean; assisted: boolean
  rates?: readonly [number, number]; failed?: boolean
}): ThunderImpact {
  if (!Number.isInteger(index) || index < 0 || index >= THUNDER_HITS.length) throw Error('九劫击次越界')
  if (action !== '承' && action !== '引' && action !== '消') throw Error('请选择承、引或消')
  const { force, from, to } = THUNDER_HITS[index]
  const { mastered, solved, assisted, failed, rates = [68, 40] } = options
  if (mastered && !solved) throw Error('入微须有对应的已解变化')
  if (rates.length !== 2 || !rates.every(n => Number.isInteger(n) && n > 0 && n <= 100)) throw Error('引力比例越界')
  const cost = action === '承' ? 0 : action === '引' ? 1 : mastered && !failed ? 1 : solved ? 3 : 4
  const axis = failed || action === '承' ? from : action === '引' ? to : null
  const guided = !failed && action === '引'
  const load = guided ? Math.ceil(force * rates[solved ? 1 : 0] / 100) : force
  const damage: [number, number, number] = [0, 0, 0]
  if (axis) damage[THUNDER_AXES.indexOf(axis)] = Math.max(0, load - (assisted ? 7 : 0))
  return { axis, cost, damage, spare: guided ? Math.floor((force - load) / 2) : 0 }
}

export const THUNDER_ROUTES = Object.freeze(['剑', '丹', '阵', '宗', '商', '星', '脉', '通才'] as const)
export type ThunderRoute = typeof THUNDER_ROUTES[number]

// Evidence comes from trusted domain handlers, never from a command's self-report.
// A player can also choose a new manual answer rather than rely on a failed arrangement.
export type ThunderEvidence =
  | { route: '剑'; inHand: boolean; cut: boolean }
  | { route: '丹'; effective: boolean; onTime: boolean }
  | { route: '阵'; linked: boolean; authorized: boolean; reconnected: boolean }
  | { route: '宗'; directed: boolean; independentTechnique: boolean }
  | { route: '商'; connected: boolean; capacity: boolean; accepted: boolean }
  | { route: '星'; sign: ThunderAxis; followed: boolean }
  | { route: '脉'; protected: ThunderAxis; ownChoice: boolean }
  | { route: '通才'; ownChoice: boolean }

/** Return the first broken condition before any payment or consumption. */
export function checkThunderRoute(index: number, action: ThunderAction, proof: ThunderEvidence): string {
  const strike = THUNDER_HITS[index]
  if (!strike) throw Error('九劫击次越界')
  switch (proof.route) {
    case '剑':
      if (proof.inHand !== true) return '真器不在手，换用自己的应法'
      return action !== '消' || proof.cut === true ? '' : '未斩断，尚不能消'
    case '丹': return proof.effective === true && proof.onTime === true ? '' : '药性或化开先后不合'
    case '阵':
      return proof.linked === true && proof.authorized === true && proof.reconnected === true ? '' : '阵眼未连通或失去调用权'
    case '宗':
      return proof.directed === true || proof.independentTechnique === true ? '' : '须本人调度或亲自重现合招'
    case '商':
      return proof.connected === true && proof.capacity === true && proof.accepted === true ? '' : '联系、转运或落点不成立'
    case '星': return proof.sign === strike.change && proof.followed === true ? '' : '须识准征兆并亲身走出生路'
    case '脉':
      return proof.ownChoice === true && proof.protected === (action === '引' ? strike.to : strike.from) ? '' : '须本人护住实际承受处'
    case '通才': return proof.ownChoice === true ? '' : '须本人作出关键取舍'
    default: throw Error('未知应法')
  }
}
