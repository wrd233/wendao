// U1 uses the player's short names. zone preserves the model key; id is
// one-based, including the parity that determines a king's first attack.
export type TowerBranch = Readonly<{
  first: string
  changed: string
  revisit: readonly string[]
}>
export type TowerDomain = Readonly<{
  id: number
  label: string
  zone: string
  start: number
  end: number
  top: number
  boss: string
  bossHpPercent: number
  creatures: readonly [string, string, string] // 追、挡、射
  question: string
  cue: string
  sample: string
  use: string
  branches: readonly TowerBranch[]
}>

function branch(first: string, changed: string, ...revisit: string[]): TowerBranch {
  return Object.freeze({ first, changed, revisit: Object.freeze(revisit) })
}

const records: Omit<TowerDomain, 'id' | 'start'>[] = [
  {
    label: '青林', zone: '青冥妖林', end: 20, top: 245, boss: '青岚狼母', bossHpPercent: 1070,
    creatures: ['山狼', '木盾卒', '飞鼠'], question: '谁先挡住退路', cue: '林叶向内合成半圈',
    sample: '青骨', use: '留阴支架',
    branches: [branch('沿古木脚印救幼狼', '幼狼已脱困', '看幼狼避开的药坡'),
      branch('留骨', '骨架留在古木下', '取育成的种')],
  },
  {
    label: '火狱', zone: '赤焰火狱', end: 35, top: 343, boss: '烬衣侯', bossHpPercent: 1180,
    creatures: ['焰雀', '炉卫', '吐炭童'], question: '火舌连线时站哪一边', cue: '地裂先冒烟',
    sample: '火晶', use: '作热性',
    branches: [branch('拔火', '火舌已拔', '收火种'), branch('导入岩孔', '岩孔过火', '读地脉改道，择一处再试')],
  },
  {
    label: '寒潭', zone: '玄冰寒潭', end: 50, top: 480, boss: '玄冥妖尊', bossHpPercent: 1370,
    creatures: ['冰獭', '蚌卫', '雪翎'], question: '归剑时冰是否还合', cue: '白棱向心',
    sample: '寒髓', use: '冷引',
    branches: [branch('留岸莲', '莲根完整', '顺根下潜见青火线，火须另取'),
      branch('采走岸莲', '莲已采，只有余茎', '先查余茎，火须另取')],
  },
  {
    label: '毒沼', zone: '万毒沼泽', end: 105, top: 875, boss: '宿螟', bossHpPercent: 1420,
    creatures: ['蛭群', '沼甲', '纱蛾'], question: '虫群聚时先爆还是留到濯毒', cue: '背点分裂',
    sample: '毒藤', use: '代藤',
    branches: [branch('摘叶救人', '叶已入药', '查药性'), branch('留群观察', '虫序已记', '以逆序试古方')],
  },
  {
    label: '剑冢', zone: '远古剑冢', end: 160, top: 1480, boss: '问碑人', bossHpPercent: 1500,
    creatures: ['断锋', '背匣人', '悬刃'], question: '重招何时有回声', cue: '碑影先抬手',
    sample: '剑锈', use: '一次拓印颜料',
    branches: [branch('取器', '旧器已取', '交还原主见收剑'), branch('辨款', '款识已辨', '循款寻另一半')],
  },
  {
    label: '雷谷', zone: '九霄雷域', end: 220, top: 2400, boss: '行雷使', bossHpPercent: 1560,
    creatures: ['奔电', '引雷柱', '云鸦'], question: '哪两点会相连', cue: '地眼间起白丝',
    sample: '雷晶', use: '接引一次铭雷试轰',
    branches: [branch('导雷入空井', '井中留下焦晶', '取用焦晶，先拓可兼留纹', '留作研究')],
  },
  {
    label: '鬼市', zone: '幽冥鬼蜮', end: 280, top: 3670, boss: '引灯客', bossHpPercent: 1630,
    creatures: ['夜游魂', '纸甲', '冥灯'], question: '一灯两影，脚下有没有倒光', cue: '灯下倒光',
    sample: '烬芯', use: '点一次探灯',
    branches: [branch('引魂', '魂影已去', '读旧主遗句，不能复活故人'), branch('记路', '旧路有记', '辨岔口')],
  },
  {
    label: '隙间', zone: '虚空裂隙', end: 345, top: 5500, boss: '两间君', bossHpPercent: 1540,
    creatures: ['隙兽', '界碑', '游针'], question: '落点移动时剑向谁归', cue: '两道门影互换',
    sample: '空纹', use: '试接两眼',
    branches: [branch('钉住一端', '一端已固定', '复测另一端确实相连后改作门', '复测另一端，留证')],
  },
  {
    label: '沧海', zone: '归潮海', end: 430, top: 8550, boss: '负海鳌', bossHpPercent: 1670,
    creatures: ['逐浪鲛', '负舟螺', '射潮蚌'], question: '潮头能否顶住散击', cue: '泡线先向后退',
    sample: '潮珠', use: '给一炉湿引',
    branches: [branch('开浅沟', '潮水已入沟', '查冲出的渠'), branch('护岸', '岸线留住', '请渔家引航')],
  },
  {
    label: '溺城', zone: '沉舟城', end: 520, top: 13900, boss: '溺城主', bossHpPercent: 1760,
    creatures: ['溺影', '锚卒', '投索人'], question: '索先断还是船先过', cue: '舷灯按顺序灭',
    sample: '舟钉', use: '替修舟一矿',
    branches: [branch('抬锚', '锚已离底', '查先通的旧道'), branch('移箱', '箱已移开', '见箱主来取，不另记救船')],
  },
  {
    label: '烈原', zone: '缚日原', end: 615, top: 22700, boss: '逐日夸父', bossHpPercent: 1820,
    creatures: ['食日犬', '执旌者', '落羽'], question: '落日前用几道小术', cue: '旗蔽半轮',
    sample: '日砂', use: '代一次热引',
    branches: [branch('折旌', '旌旗已折', '查旱井'), branch('设影表', '初日影已记', '比两日投影')],
  },
  {
    label: '星河', zone: '旧星河', end: 720, top: 37000, boss: '观台遗影', bossHpPercent: 1880,
    creatures: ['星驹', '残台', '候箭'], question: '候合几拍', cue: '星轨先交线',
    sample: '星屑', use: '一次观器校准料',
    branches: [branch('立标', '旧标仍在', '算偏差'), branch('搬台', '观台已移', '察看底图')],
  },
  {
    label: '倒年树', zone: '逆生天', end: 850, top: 58300, boss: '倒年树', bossHpPercent: 1980,
    creatures: ['春蚕', '秋蜕', '逆种'], question: '嫩枝与老枝何时轮换', cue: '树皮先舒卷',
    sample: '年轮', use: '拓一株年纹，不复制树龄',
    branches: [branch('移芽', '新芽另生，同源有旧根', '查移芽之前谁真承过寒'),
      branch('留枝', '旧枝仍在，两处根同源', '辨旧枝寒痕，不复制树龄')],
  },
  {
    label: '山外峰', zone: '无名峰', end: 1000, top: 88500, boss: '山外人', bossHpPercent: 2220,
    creatures: ['追影客', '守门石', '问路人'], question: '何时慢、散、收', cue: '山门三笔各有方向',
    sample: '素墨', use: '抄一页',
    branches: [branch('刻自己的法', '法已刻在山壁', '后来人照练遇阻，可回教'), branch('不留名', '石壁留白', '比较无名题')],
  },
]

export const TOWER_DOMAINS: readonly TowerDomain[] = Object.freeze(records.map((d, i) => Object.freeze({
  ...d, id: i + 1, start: i === 0 ? 1 : records[i - 1].end + 1,
  creatures: Object.freeze(d.creatures), branches: Object.freeze(d.branches),
})))

function region(id: number) {
  if (!Number.isInteger(id) || id < 1 || id > TOWER_DOMAINS.length) throw new RangeError('域号应为 1–14')
  return TOWER_DOMAINS[id - 1]
}

// Template only: no minting, no inventory write. A local relic and a garrison
// product must keep their own lot ids; a core sample is never the shore lotus.
export function towerSamplePlan(domain: number) {
  const d = region(domain)
  return Object.freeze({
    coreAt: d.end, sample: d.sample, use: d.use, firstClearCount: 3, perUse: 1,
    substitute: '普通胚或一炉的等量同类辅材', mainIngredient: false, coins: 0,
  })
}

export type TowerVisitFact = Readonly<{
  domain: number
  first: string
  factId: string
  /** A later, distinct attested pupil who tried the actual inscription. */
  learnerFactId?: string
}>

/** Project an upstream committed fact. Opening a page or winning a fight is not a visit decision. */
export function towerVisit(domain: number, fact?: TowerVisitFact) {
  const d = region(domain)
  if (!fact) return Object.freeze({
    stage: '原状', site: d.zone, choices: Object.freeze(d.branches.map(b => b.first)),
  })
  const path = d.branches.find(b => b.first === fact.first)
  if (fact.domain !== domain || !fact.factId?.trim() || !path) throw new RangeError('首访事实与域或选择不符')
  const awaitingPupil = domain === 14 && path.first === '刻自己的法' &&
    (!fact.learnerFactId?.trim() || fact.learnerFactId === fact.factId)
  return Object.freeze({
    stage: '再访', site: path.changed,
    choices: awaitingPupil ? Object.freeze(['复看山壁刻痕']) : path.revisit,
  })
}
