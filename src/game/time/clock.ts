import { ms, type Millis } from '../contracts'

export function checkedMillis(value: Millis): bigint {
  if (value?.unit !== 'ms' || typeof value.value !== 'string' || Object.keys(value).length !== 2) {
    throw new TypeError('expected Millis')
  }
  return BigInt(ms(value.value).value)
}

export type Clock = {
  wallHighWater: Millis // 只记实际见过的最大墙钟，不混入单调增量
  elapsed: Millis
  recoveryAt: Millis   // 已结至此；跨进程只认超过此线的墙钟增量
  wallDeficit: Millis  // recoveryAt 减去本次墙钟
  notice: 'verify-wall-ahead' | 'verify-wall-behind' | null
}

export function initialClock(wall: Millis): Clock {
  checkedMillis(wall)
  return { wallHighWater: wall, elapsed: ms(0n), recoveryAt: wall, wallDeficit: ms(0n), notice: null }
}

// 在进程内只传本次尚未消费的单调增量（含 0），与结算游标一起保存。
// 仅重启接续时省略增量。跳钟提示核时，回拨期间可照常按单调钟前进，
// 墙钟追上 recoveryAt 后恢复跨进程计时，不回退、重算或推断改钟动机。
export function sampleClock(clock: Clock, wall: Millis, monotonicDelta?: Millis): Clock {
  const now = checkedMillis(wall)
  const high = checkedMillis(clock.wallHighWater)
  const line = checkedMillis(clock.recoveryAt)
  const deficit = checkedMillis(clock.wallDeficit)
  const elapsed = checkedMillis(clock.elapsed)
  if (high > line || elapsed > line || line - high > elapsed || deficit > line || line - deficit > high) {
    throw new RangeError('invalid clock bounds')
  }

  const live = monotonicDelta !== undefined
  const delta = live ? checkedMillis(monotonicDelta) : now > line ? now - line : 0n
  const paid = line + delta
  const resume = now > paid ? now : paid
  return {
    wallHighWater: ms(now > high ? now : high),
    elapsed: ms(elapsed + delta),
    recoveryAt: ms(resume),
    wallDeficit: ms(resume - now),
    notice: now < paid ? 'verify-wall-behind' : live && now > paid ? 'verify-wall-ahead' : null,
  }
}

const seasons = ['春', '夏', '秋', '冬'] as const

export function calendarAt(elapsed: Millis) {
  const t = checkedMillis(elapsed)
  const days = t / 120_000n
  const month = days / 30n % 12n
  return {
    era: '景和' as const,
    year: (days / 360n + 1n).toString(),
    month: (month + 1n).toString(),
    day: (days % 30n + 1n).toString(),
    season: seasons[Number(month / 3n)], // 仅将 0..3 转为下标
    withinDay: ms(t % 120_000n),
  }
}
