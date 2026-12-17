import type { Craft, Difficulty, Rule } from '../../engine/marketDao/types.ts'

export const targets: Record<Difficulty, number[]> = {
  1: [6000, 18000, 30000, 54000, 88000],
  2: [10800, 23000, 34000, 76000, 119000],
  3: [14800, 29000, 38000, 95000, 161000],
}
export const price: Record<Craft, number> = { 包浆做旧: 2, 点翠贴金: 4, 识伪化真: 2, 熔毁去杂: 1 }
export const raiseCost = 3
export const payout = 8
export const start = 4

export const rules: Rule[] = [
  { id: 'copper', name: '青铜失色', text: '青铜不计货底。摆上玉器，眼力乘一点五。' },
  { id: 'judge', name: '辨伪诛心', text: '真赝混摆，眼力减半。黑灯能护住眼力。' },
  { id: 'narrow', name: '四海归宗', text: '只许上架三件，少摆无妨。' },
  { id: 'veil', name: '暗匣覆面', text: '头两件真名与品相被遮，可凭估价辨出端倪。' },
  { id: 'ice', name: '碎瓷沉江', text: '古瓷不计货底。带一件青铜，眼力乘一点五。' },
  { id: 'crowd', name: '留白为贵', text: '摆五件眼力减半。只摆一两件，眼力乘一点五。' },
  { id: 'clan', name: '各归其门', text: '混入三种以上脉络，眼力减半。' },
  { id: 'first', name: '先敬河神', text: '架上头一件不计货底，挑件便宜的打头阵。' },
  { id: 'tithe', name: '夜深价重', text: '头槌眼力折去四分之一。末槌眼力乘一点五。' },
  { id: 'rust', name: '重古轻金', text: '有贴金，眼力折去四分之一。有包浆，眼力乘一点五。' },
  { id: 'mute', name: '封尾禁鸣', text: '第五席秘器不响，复判也叫不醒。' },
  { id: 'solitary', name: '孤灯抬价', text: '只摆一件，眼力翻倍。多摆，眼力只算八成。' },
]
