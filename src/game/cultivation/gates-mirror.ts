import { divide, type Allocation } from './gates-evidence'

export type MirrorChoice = '即用' | '后留' | '中留' | '符护' | '分用' | '偏用'

export type MirrorResult = {
  readonly choice: MirrorChoice
  readonly success: boolean
  readonly detail: string
  readonly supply: readonly number[]
  readonly need: readonly number[]
  readonly received: readonly number[]
  readonly deficit: readonly number[]
  readonly remainder: number
  readonly talismans: number
}

/** D2, D3. An answer describes the player's choice, not its expected outcome. */
export function solveMirror(choice: MirrorChoice): MirrorResult {
  if (choice === '分用' || choice === '偏用') {
    const give: [Allocation, Allocation, Allocation] = choice === '分用'
      ? [[4, 0], [0, 3], [0, 1]] : [[4, 0], [2, 1], [0, 2]]
    const { first, second, rest, enough } = divide(give)
    const received = [first, second]
    const deficit = received.map(value => Math.max(0, 4 - value))
    return {
      choice, success: enough, supply: [4, 3, 2], need: [4, 4], received, deficit, remainder: rest, talismans: 0,
      detail: enough ? '前路收 4，后路收 3 与 1，尚余 1。' : '后路缺 ' + deficit[1] + '，前路用过的力不可复用。',
    }
  }

  const supply = [3, 1, 4]
  const need = [2, 2, 2]
  const received = [...supply]
  let talismans = 0
  switch (choice) {
    case '即用': break
    case '中留':
    case '后留': {
      const saved = Math.min(1, supply[0] - need[0])
      received[0] -= saved
      received[choice === '中留' ? 1 : 2] += saved
      break
    }
    case '符护':
      talismans = 1
      received[1] += talismans
      break
    default: throw new Error('未知镜案')
  }
  const deficit = need.map((n, i) => Math.max(0, n - received[i]))
  const success = deficit.every(v => v === 0)
  const remainder = received[2] - need[2]
  const detail = success
    ? (talismans ? '符护中段' : '前段留一缕给中段') + '，末余 ' + remainder + '。'
    : '中段缺 ' + deficit[1] + '，末段来气不能倒流。'
  return { choice, success, detail, supply, need, received, deficit, remainder, talismans }
}
