import { BATTLE_MOVES, battleStats, crowdBattle, simulateBattle } from '../tower/battle'
import { equipForm, loadout } from './gear'
import { type GearForm, type GearStyle, type Treasury } from './model'

const reach: Record<GearForm, string> = {
  御剑: '八步直线穿三体，回程反序',
  斩岳: '近身 3.2 步扫四体，守远改折刃',
  引雷: '落点 2.8 步内至多跳两次',
  千蛊: '近雾 3.1 步四体，离身窄雾三体',
  星轨: '近环 1.8–3.2 步轮四体，束另判',
}

const condition: Record<GearForm, Record<GearStyle, string>> = {
  御剑: { 甲: '快回抢清薄敌，可能撞上冰收', 乙: '回剑留到 1.6 秒，首击让力' },
  斩岳: { 甲: '站稳每三击减 8%，近劈破定追击', 乙: '慢劈易落空，失去第三击截势' },
  引雷: { 甲: '第一霆重，余雷换序', 乙: '多一次择路，要等到第三落点' },
  千蛊: { 甲: '三次起印，远雾减量', 乙: '两次起印，爆段提早一拍' },
  星轨: { 甲: '环内轮击，每三击减 20%', 乙: '束取两体，不再截弹' },
}

// H1: the same F and a real G1 crowd probe on both sides. No Q, magic or real stock.
// The boss axis is a theoretical full-hit cycle; the crowd axis measures the first actual kill.
function profile(s: Treasury, base: number) {
  const { form, style, effects, equipped } = loadout(s)
  const { attack, body, magicPower } = battleStats(base, effects)
  const { name, parts } = BATTLE_MOVES[form][style]
  const key = equipped.find(x => x.slot === '兵器')
  const title = `${key?.name ?? '空手'} · ${form}${style} · ${name}`
  const clock = parts.map(([beat, kind]) => kind + (beat / 10).toFixed(1)).join('、')
  const hundredths = parts.reduce((sum, [, , part]) => sum + part, 0)
  const poise = parts.reduce((sum, [, , , value]) => sum + Math.round(value * 10), 0)
  const crowd = crowdBattle('堆叠', form, style, base * 14 / 10)
  const { firstKill } = simulateBattle({ ...crowd, build: { ...crowd.build, attack, body, magicPower } })
  const note = condition[form][style]
  const details = {
    形: title,
    出手频率与关键命中时刻: '每 2 秒 · ' + clock + ' 秒',
    数量与触达: reach[form],
    对首领常伤: `近身无甲全中 ${attack * hundredths / 100} / 式（${hundredths}% A）`,
    群敌首破: firstKill === null ? '堆叠六桩未破' : `堆叠六桩 · 首破 ${firstKill} 秒`,
    破定: `${poise / 10} / 式 · 空门 3 秒`,
    神通: `G ${magicPower} · 攻 2.5G 或护 2G`,
    生命与护层: `${10 * body} 血 · 无额外起手盾`,
    回气: '兵形不改回气',
    回识: '兵形不改回识',
    成丹与田: '不改成丹与田',
    扫荡材: '不改扫荡材料',
    触发与套: note + ' · 无套',
  }
  return { details, title, note, clock, subject: key?.subject }
}

export function compareGear(state: Treasury, form: GearForm, style: GearStyle, base = 1200) {
  const before = profile(state, base)
  const after = profile(equipForm(state, form, style), base)
  const axes = (Object.keys(before.details) as (keyof typeof before.details)[])
    .map(axis => ({ axis, before: before.details[axis], after: after.details[axis] }))
  const unchanged = before.title === after.title && before.subject === after.subject
  return {
    lost: unchanged ? '无' : before.title + '，' + before.clock + ' 秒',
    gained: unchanged ? '仍用原式' : after.title + '，' + after.clock + ' 秒',
    conditions: unchanged ? '条件未变' : after.note,
    axes,
  }
}
