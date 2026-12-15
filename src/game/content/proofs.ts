import type { EventId } from '../contracts'
import { PROVINCES } from '../world/map'
import { TOWER_DOMAINS } from './atlas-domains'

// U3 / F1. The authored use (not the item, character or place) is the stable
// key. An apparent success which lacks attribution is NOT the +2 counterproof.
function problem<D extends string, U extends string>(
  path: D, use: U, scene: string, risk: string, alternative: string, falsePositive: string,
) {
  return Object.freeze({ path, use, scene, risk, alternative, falsePositive })
}

export const PROOF_CATALOGUE = Object.freeze([
  problem('剑', '截势', '船头截住横扫', '来势由横转纵', '改在舷侧截住落点', '同伴已先挡住整招'),
  problem('剑', '护人', '第三刻收剑护上船者', '浪头把人推到下游', '收锋改守下游一步', '剑迟一刻，人已由岸上拉起'),
  problem('剑', '破定', '合锋打断王的蓄招', '回剑时王已侧移', '留一拍等他回身', '定力已被前一击削尽'),
  problem('剑', '收锋', '避开过桥人收回飞剑', '人从另一端折返', '缩短回程先落桥外', '人已下桥，两条轨迹都未相交'),
  problem('剑', '合击', '与同伴同点合剑', '对方从背风面绕来', '先分击，再在岔口相会', '只有同伴的剑实中'),

  problem('丹', '先护', '承量二，先护至三再补三', '旧伤使承量再减一', '分成两次小补', '药未服，人已醒'),
  problem('丹', '后补', '看护性已起再放补性', '受者中途失温', '延后一相再补', '药留在舌下未化'),
  problem('丹', '化毒', '辨出残毒后以相反药性化去', '病人耐受换了一味', '减去相冲的一味另解', '毒已自行散尽'),
  problem('丹', '持性', '让药性接到第七日换手', '受者夜间失药更快', '改作两剂错时续上', '第三日已获救，未验七日'),
  problem('丹', '因人改方', '按病人寒热减去燥味', '同病者脉象相反', '给第二人保留原味', '只改了方名，用料次序未变'),

  problem('阵', '分流', '三股水北送二，南留一', '北眼忽断', '借旁沟送北，保住南眼', '外源已足，分流未用'),
  problem('阵', '接续', '接上低潮时将断的炉火', '备用阵眼先裂', '关掉次炉保住头炉', '炉底余火本就能撑到换班'),
  problem('阵', '闭界', '合上药圃最后一道风口', '西眼被砂堵住', '退一格围住幼苗', '外墙已全挡风'),
  problem('阵', '借位', '借空眼让两路错峰通行', '一眼被临时占用', '先停一路再让出原眼', '两路未曾同时需要该位'),
  problem('阵', '反制', '反引侵入的逆流出阵', '外眼失守，流向反转', '先封一支再导出余流', '敌阵已撤，逆流未到'),

  problem('宗', '分职', '让两名愿留者分管舟与岸', '候补拒任', '本人守岸，请原舟师续一班', '把本人的命令写成弟子主意'),
  problem('宗', '教成', '教弟子独自辨汛换岗', '领班不肯接手', '改由弟子带新人同查', '弟子照读当日口令，未独立判断'),
  problem('宗', '临断', '准前哨遇落水先救人', '接阵人拒绝离岗', '撤去一线让守阵者脱身', '落水者在决断前已获救'),
  problem('宗', '交印', '第七刻前把舟印交给接班人', '原定接班人辞任', '请愿接者到场验印', '只递了空匣，原主仍独掌令'),
  problem('宗', '异议相成', '听反对者改一段救灾路线', '反对者不肯领队', '请其标出险处，换人引航', '替对方写下从未说过的赞同'),

  problem('商', '识用', '查出第一班船实缺干布', '原买家丢了钱袋', '查愿以药换布的人家', '仓中布本已够用'),
  problem('商', '换配', '用第二班两包药换头班干布', '卖家不再收现钱', '改按实需分两次交割', '只在自家两仓间转手'),
  problem('商', '运达', '沿水路把急药交给受者', '买家无钱付最后一段船费', '与邻船合运到渡口自取', '车已到仓，受者仍未收到'),
  problem('商', '开市', '给断路两地找到首笔实交', '原出价者破产', '找能以种换器的两家', '只有报价，双方都未交货'),
  problem('商', '续供', '秋汛后接续北岸药材', '买者失财，旧约不能照付', '先供一旬，余量换实物', '旧库存足以度汛，新货未用'),

  problem('星', '识兆', '事前记下第五刻潮头', '云间多一颗伪星', '与旧井水位相互印证', '潮到才补写预言'),
  problem('星', '辨变', '对两夜星位辨航线偏移', '伪星随船灯移动', '改用岸上固定标记复测', '靠岸后才从船夫口中得知'),
  problem('星', '明理', '把潮位与过井时刻相对照', '倒影与真星一同出现', '遮去水面再验一次', '只在已知结果里挑相符的一夜'),
  problem('星', '择候', '按合曜时刻选开炉窗', '灯影让合曜看似提前', '换高台复测后延火', '炉已点燃才挑选吉时'),
  problem('星', '改局', '预见涨水，提前改渡', '假星指向另一条支流', '沿上游实测改泊浅岸', '洪水自行改道，船并未移'),

  problem('脉', '察身', '觉察左脉失温提前止功', '旧伤掩住平常脉象', '以两手温差复验再收势', '护符先行停功，本人未作判断'),
  problem('脉', '开路', '为阻滞处另开一段气路', '旧伤横在新路上', '退回正经绕过伤处', '外力已疏通，旁路未用'),
  problem('脉', '转息', '把余息支到第七刻换班', '旧伤让一息提前散尽', '缩短外放改为分段接替', '全由旁人接续，本人已竭'),
  problem('脉', '承损', '一处分受来势保住主脉', '旧伤不能再承重', '卸去余势再分受', '护符已接全伤'),
  problem('脉', '重塑', '重塑伤后接不上的一节', '疤痕使旧走向不通', '以旁支接回原端', '只换了护具，受损处原样未变'),

  problem('共通', '合流', '把两路相补的作用接到同一处', '一路中途断开', '先存一段再按次接入', '两路各自已足，未发生新作用'),
  problem('共通', '分念', '分心守炉兼看渡口', '两处同时起险', '先定停炉条件再留神舟上', '两件事前后相隔，从未同时照看'),
  problem('共通', '入世', '亲赴旧渡替居民改一段路', '原受益人已迁走', '问现住户后另接巷道', '只把旧地改名，实际出入不变'),
  problem('共通', '渡口本法', '将整套接渡办法移到上游', '上游换班早了一刻', '调整接替顺序再过一渡', '只做第一局就换名'),
  problem('共通', '入法', '把已验办法织入法则并实用', '换地后原条件不全', '缩小适用范围再织入', '只写成书页，法则并未触发'),
])

export type ProofUse = typeof PROOF_CATALOGUE[number]['use']
export type ProofPath = typeof PROOF_CATALOGUE[number]['path']
type Specialty = Exclude<ProofPath, '共通'>
const extremes = {
  剑: '护人', 丹: '先护', 阵: '接续', 宗: '分职', 商: '换配', 星: '辨变', 脉: '转息',
} as const satisfies Record<Specialty, ProofUse>

// life.py's 通才 sample chose 阵. For any other run, pass its actual leading action.
export function extremeProof(path: Specialty | '通才', leading: Specialty = '阵'): ProofUse {
  const chosen = path === '通才' ? leading : path
  if (!Object.hasOwn(extremes, chosen)) throw RangeError('极处缺实际主道')
  return extremes[chosen]
}

export const FRUIT_FIRSTS = Object.freeze([
  ...TOWER_DOMAINS.map(d => `塔域:${d.zone}` as const),
  ...PROOF_CATALOGUE.map(p => `作品:${p.use}` as const),
  ...PROVINCES.map(p => `生计:${p.id}` as const),
  ...PROOF_CATALOGUE.map(p => `师承:${p.use}` as const),
])
const uses = new Set(PROOF_CATALOGUE.map(p => p.use))
const firsts = new Set(FRUIT_FIRSTS)
const ranks = [0, 0, 0, 0, 0, 28, 39, 48, 56, 63, 70, 78]

export type ProofFact = Readonly<{ use: ProofUse; event: EventId; kind: '新证' | '反证' }>
export type ContentFruitHistory = Readonly<{
  highestRank: number
  proofs: readonly ProofFact[]
  firsts: readonly (typeof FRUIT_FIRSTS[number])[]
  depth: 0 | 2 | 4 | 7 | 10
  challenge: number
}>

/** E4: recompute the cumulative face value of accepted lifetime facts, not
 * a wallet, a signature, or a new grant. The caller owns provenance and the
 * per-life checks (including n→n+1); no imported balances count toward U3. */
export function contentFruitTally(history: ContentFruitHistory) {
  const { highestRank, depth, challenge } = history
  if (!Number.isSafeInteger(highestRank) || highestRank < 0 || highestRank >= ranks.length ||
      ![0, 2, 4, 7, 10].includes(depth) || !Number.isSafeInteger(challenge) || challenge < 0 || challenge > 9) {
    throw RangeError('阶位、深度或劫数超出 E4 档位')
  }
  const decisions = new Map<EventId, ProofFact>()
  const originals = new Set<ProofUse>()
  const counters = new Set<ProofUse>()
  for (const fact of history.proofs) {
    const { use, event, kind } = fact
    if (!uses.has(use) || typeof event !== 'string' || !/^event:\S+$/u.test(event) ||
        (kind !== '新证' && kind !== '反证')) throw RangeError('未收录的实证或事件')
    const past = decisions.get(event)
    if (past && (past.use !== use || past.kind !== kind)) throw Error('同一关键判断不得拆领')
    decisions.set(event, fact)
    if (kind === '新证') originals.add(use)
    else if (originals.has(use)) counters.add(use)
    else throw Error('反证须在原证之后：' + use)
  }
  const distinct = new Set(history.firsts)
  for (const id of distinct) if (!firsts.has(id)) throw RangeError('未收录的去处：' + id)
  const rank = ranks[highestRank]
  const proof = 4 * originals.size + 2 * counters.size
  const first = 3 * distinct.size
  if (!rank && (proof || first || depth || challenge)) throw Error('元婴前无已结记录')
  return { rank, proof, first, depth, challenge: 3 * challenge, total: rank + proof + first + depth + 3 * challenge }
}

/** Static upper bound: exercise the real de-duplication path; never clamp its result. */
export function proofCeiling() {
  const groups = new Set(PROOF_CATALOGUE.map(p => p.path))
  if (groups.size !== 8 || uses.size !== 40 || TOWER_DOMAINS.length !== 14 || PROVINCES.length !== 9 ||
      firsts.size !== 103 || FRUIT_FIRSTS.length !== firsts.size) throw Error('U3 目录数量或唯一性不符')
  for (const path of groups) {
    if (PROOF_CATALOGUE.filter(p => p.path === path).length !== 5) throw Error('U3 每路须有五种用途：' + path)
  }
  const result = contentFruitTally({
    highestRank: 11, depth: 10, challenge: 9, firsts: FRUIT_FIRSTS,
    proofs: PROOF_CATALOGUE.flatMap(({ use }): ProofFact[] => [
      { use, event: `event:new:${use}`, kind: '新证' },
      { use, event: `event:revise:${use}`, kind: '反证' },
    ]),
  })
  if (result.total !== 664) throw Error('U3 首轮上限不符：' + result.total)
  return result
}
