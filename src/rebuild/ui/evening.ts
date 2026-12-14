// Frozen examples, not game rules. Numbers are observations, never simulated by the view.
export const waterPlan = {
  prior: 580,
  next: 520,
  cost: '每小时少凝 12 石',
  batches: [520, 920, 1320],
  source: '凝石的两股水改送炉边，护修和药坡各留两股。',
  note: '两株新草从头长要 400 秒。温炉从 180 秒减到 120 秒，三炉后水归凝石。',
} as const

export const decisions = {
  water: {
    title: '改水三炉', action: '确认安排', imprint: '两股水已改送炉边',
    note: '只改安排，未产新草或丹。三炉后恢复凝石。',
  },
  restore: {
    title: '水归浅槽', action: '确认撤下', imprint: '两股水已归凝石',
    note: '三炉之约已撤下。按原水路，首丹仍需 580 秒。',
  },
  gift: {
    title: '赠剑清玄', action: '确认赠剑', imprint: '清玄已收候潮',
    note: '候潮归清玄，日后要用须向他借。随身带走 300 石，另留 600 石给药庐。',
    owner: '清玄', stones: 375, balance: '初资 75 石 ＋ 携入 300 石',
  },
  carry: {
    title: '携剑转世', action: '确认携剑', imprint: '候潮已随身',
    note: '候潮随沈砚转世，清玄只带空鞘回去。私财 900 石全留药庐。',
    owner: '沈砚', stones: 75, balance: '只得初资 75 石，未携灵石',
  },
} as const

export type Decision = keyof typeof decisions
export type Inheritance = Extract<Decision, 'gift' | 'carry'>

export type Strike = Readonly<{
  second: number
  move: '去剑' | '回剑' | '寒气' | '神通'
  contact: '常' | '撞冰' | '穿隙' | '中'
  amount: number
  enemy: number
  self: number
}>

// docs/specs/current-design/model/results/frost-events.csv
// Columns 秒、动、所遇、量、王余、身余. Preserve row order, including tied timestamps.
function row(...values: [number, Strike['move'], Strike['contact'], number, number, number]): Strike {
  const [second, move, contact, amount, enemy, self] = values
  return Object.freeze({ second, move, contact, amount, enemy, self })
}

export const original: readonly Strike[] = Object.freeze([
  row(0.3, '去剑', '常', 576, 6000, 4800),
  row(0.9, '回剑', '撞冰', 92.16, 5907.84, 4800),
  row(2.3, '去剑', '常', 576, 5331.84, 4800),
  row(2.4, '寒气', '中', 720, 5331.84, 4080),
  row(2.9, '回剑', '撞冰', 92.16, 5239.68, 4080),
  row(2.9, '神通', '撞冰', 288, 4951.68, 4080),
  row(4.3, '去剑', '常', 576, 4375.68, 4080),
  row(4.4, '寒气', '中', 720, 4375.68, 3360),
  row(4.9, '回剑', '常', 384, 3991.68, 3360),
  row(6.3, '去剑', '常', 576, 3415.68, 3360),
  row(6.4, '寒气', '中', 720, 3415.68, 2640),
  row(6.9, '回剑', '撞冰', 92.16, 3323.52, 2640),
  row(8.3, '去剑', '常', 576, 2747.52, 2640),
  row(8.4, '寒气', '中', 720, 2747.52, 1920),
  row(8.9, '回剑', '撞冰', 92.16, 2655.36, 1920),
  row(10.3, '去剑', '常', 576, 2079.36, 1920),
  row(10.4, '寒气', '中', 720, 2079.36, 1200),
  row(10.9, '回剑', '常', 384, 1695.36, 1200),
  row(12.3, '去剑', '常', 576, 1119.36, 1200),
  row(12.4, '寒气', '中', 720, 1119.36, 480),
  row(12.9, '回剑', '撞冰', 92.16, 1027.2, 480),
  row(12.9, '神通', '撞冰', 288, 739.2, 480),
  row(14.3, '去剑', '常', 576, 163.2, 480),
  row(14.4, '寒气', '中', 720, 163.2, 0),
])

export const ice = original.filter(hit => hit.move === '回剑' && hit.contact === '撞冰')
export const trial: readonly Strike[] = Object.freeze([
  row(0.3, '去剑', '常', 336, 6240, 4800),
  row(1.6, '回剑', '穿隙', 823.68, 5416.32, 4800),
  row(2.3, '去剑', '常', 336, 5080.32, 4800),
  row(2.4, '寒气', '中', 720, 5080.32, 4080),
  row(2.9, '神通', '撞冰', 288, 4792.32, 4080),
  row(3.6, '回剑', '穿隙', 823.68, 3968.64, 4080),
  row(4.3, '去剑', '常', 336, 3632.64, 4080),
  row(4.4, '寒气', '中', 720, 3632.64, 3360),
  row(5.6, '回剑', '常', 624, 3008.64, 3360),
  row(6.3, '去剑', '常', 336, 2672.64, 3360),
  row(6.4, '寒气', '中', 720, 2672.64, 2640),
  row(7.6, '回剑', '穿隙', 823.68, 1848.96, 2640),
  row(8.3, '去剑', '常', 336, 1512.96, 2640),
  row(8.4, '寒气', '中', 720, 1512.96, 1920),
  row(9.6, '回剑', '穿隙', 823.68, 689.28, 1920),
  row(10.3, '去剑', '常', 336, 353.28, 1920),
  row(10.4, '寒气', '中', 720, 353.28, 1200),
  row(11.6, '回剑', '常', 624, 0, 1200),
])
export const defeat = original[original.length - 1]
export const victory = trial[trial.length - 1]
