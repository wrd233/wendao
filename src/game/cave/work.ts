import { ms, pieces, type Remainder } from '../contracts'
import { accumulate, untilWhole } from '../time'

export function integer(value: number, label: string, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw Error(label + '越界或非整数')
  return value
}

// All rates are thousandths of base speed. 12.5 points is exactly 125, not
// a rounded millisecond. The wire carries are G02 values, integrated by G03.
export const idle: Remainder = { unit: 'piece', numerator: '0', denominator: '1' }

export function work(carry: Remainder, workMs: number, speed: number) {
  const per = pieces(BigInt(integer(speed, '工速', 1)))
  const period = ms(BigInt(integer(workMs, '工时', 1)) * 1000n)
  return {
    next: () => Number(untilWhole(carry, per, period)!.value),
    elapse: (duration: number) =>
      accumulate(carry, ms(BigInt(integer(duration, '毫秒'))), per, period),
  }
}

// Forecast for the K2 two-herb recipe. Clip at the last millisecond on which
// a pair can *finish*; the last harvest may instead already be in the furnace.
export function forecast(growth: number, firing: number) {
  const grass = work(idle, 300_000, growth)
  const duration = work(idle, 180_000, firing).next()
  const pair = work(idle, 600_000, growth)
  const first = pair.next() + duration
  const finished = (at: number) => Math.min(
    Number(pair.elapse(Math.max(0, at - duration)).whole.value),
    Math.max(0, Math.floor((at - pair.next()) / duration)),
  )
  return {
    cropSeconds: grass.next() / 1000, furnaceSeconds: duration / 1000, firstPillSeconds: first / 1000,
    perHour: growth * 12 / 1000, eightMinutes: finished(480_000),
    fourHoursGrass: Number(grass.elapse(14_400_000).whole.value),
    fourHoursPills: finished(14_400_000),
  }
}

// 阵1: the other two streams are already contracted for cultivation.
// Specifying the route changes actual delivered water and contact, not yields.
export function alignment(land: string, plan: string) {
  if (!['溪上药坡', '平地'].includes(land)) throw Error('未知地势')
  if (!['原图', '移田', '引渠', '阵旗', '借玄武', '挪走古木再借星'].includes(plan)) throw Error('未知阵图')
  const borrowed = plan === '借玄武' || plan === '挪走古木再借星'
  const otherBank = plan !== '移田'
  const slope = land === '溪上药坡' && otherBank
  const adjacent = !otherBank || borrowed
  const send = plan === '原图' ? 0 : 2
  const received = send - Number(plan === '引渠')
  const warm = plan !== '挪走古木再借星'
  const used = send + (warm ? 2 : 0)
  return {
    used, unused: 4 - used, star: !borrowed,
    ...forecast(1000 + (slope ? 250 : 0) + (adjacent ? 250 : 0) + received * 125, warm ? 1500 : 1000),
  }
}
