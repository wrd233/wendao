import { useState } from 'react'
import { bodyLimits, DAOS, HEIGHTS, type Dao } from '../../game/dao'
import { sword } from '../../game/relationships'
import { capacity, latestAction, school, sectBalance } from '../app/activitiesSect'
import { personalPaused, personalView } from '../app/personal'
import { clues, policies } from '../features/sect/diary'
import { Action, Acts, Heading, Line } from './controls'
import type { SceneProps } from './sceneTypes'

const rooms = ['七道', '南阵', '公库'] as const
const petitions = ['council', 'autonomy', 'founder'] as const
const signs = ['sword', 'stroke', 'groove'] as const
const events = { guard: '渡口平安', rescue: '有人落水', handover: '落水且替手已到' } as const

export function DomainSect({ game, canWrite, run, go }: SceneProps) {
  const [room, visit] = useState<typeof rooms[number]>('七道')
  const [dao, study] = useState<Dao>('剑')
  const [signing, seal] = useState(false)
  const s = game.activities.sect
  const g = game.personal.self.growth
  const { history, decision, requests } = s
  const { used, budget } = capacity(s, g)
  const { balance, places } = sectBalance(s, g.book)
  const { stones: stoneCount } = personalView(game)
  const held = g.book.world.assets.some(a => a.subject === sword && a.holder === g.actor &&
    a.state === 'stock' && a.users.includes(g.actor))
  const [site, topic, reason] = school[dao]
  const last = latestAction(s, dao)
  const rank = history.ranks[dao]
  const level = Math.min(rank, bodyLimits(g.r).height)
  const active = s.selected.includes(dao)
  const blocked = !canWrite || personalPaused(game)
  const send = (action: string) => void run({ kind: 'activities', action: 'sect:' + action })
  return <>
    <Heading mark={`芦津一脉 · 主修${history.main || '未立'}`} title="宗门" />
    <Acts>{rooms.map(key => <Action key={key} name={'sect-' + key} aria-pressed={key === room}
      onClick={() => { seal(false); visit(key) }}>{key}</Action>)}</Acts>
    {room === '七道' && <>
      <Line label={'在身权柄 · ' + (s.selected.join('、') || '无')} value={'承载 ' + used + ' / ' + budget} />
      <Acts>{DAOS.map(d => <Action key={d} name={'dao-' + d} aria-pressed={d === dao}
        onClick={() => study(d)}>{d} · {history.ranks[d]}</Action>)}</Acts>
      <h2>{site} · {topic}</h2>
      <p className="lj-quiet">{reason}</p>
      <Line label={'历世 · ' + HEIGHTS[rank]} value={'本身 · ' + HEIGHTS[level]} />
      {last?.step === '行' ? <p className="lj-lead">{last.choice}：{last.baseline} → {last.effect}</p>
        : <p className="lj-quiet">暂无新实事。先亲历，再回想；须以不同后果作证。三阶起承接一道用两份，元婴起可立主修。</p>}
      <Acts>
        <Action name="dao-learn" primary disabled={blocked || !last} onClick={() => send('悟:' + dao)}>回想此事</Action>
        <Action name="dao-wear" disabled={blocked || (!active && (level < 3 || budget - used < 2))}
          onClick={() => send('领:' + dao)}>{active ? '收回' : '承接'}权柄</Action>
        <Action name="dao-main" disabled={blocked || g.r < 5 || rank < 2 || !!s.selected.length}
          onClick={() => send('立:' + dao)}>{history.main === dao ? '卸下主修' : '立为主修'}</Action>
        <Action name="dao-practice" onClick={() => dao === '宗' ? visit('公库') : go(dao === '剑' ? 'tower' : 'cave')}>往{site}</Action>
      </Acts>
    </>}
    {room === '南阵' && <>
      <h2>清玄值夜 · 师命与旧诺</h2>
      <p className="lj-quiet">只变渡头情境，不能替清玄决定去留。</p>
      <Acts>{(Object.keys(events) as (keyof typeof events)[]).map(key => <Action name={'guard-' + key} key={key}
        disabled={blocked} onClick={() => send('南阵:' + key)}>{events[key]}</Action>)}</Acts>
      {decision && <p className="lj-lead">{decision.reason}</p>}
      <h2>旧渡 · 不开口相认</h2>
      <Acts>{signs.map(key => <Action name={'clue-' + key} key={key} disabled={blocked || s.encounters.includes(key) ||
        (key === 'sword' && !held)} aria-pressed={s.encounters.includes(key)}
        onClick={() => send('旧渡:' + key)}>{clues[key].observation}</Action>)}</Acts>
      <p className="lj-lead">{s.friend.reason}</p>
      {!held && <p className="lj-quiet">候潮不在手，不可只凭图录亮剑。</p>}
      <Acts><Action name="sect-friend" onClick={() => go('friend')}>去见故人</Action></Acts>
    </>}
    {room === '公库' && <>
      <Line label={'门中真余 ' + balance + ' 石'} value={'私囊 ' + stoneCount + ' 石'} />
      <Line label="余款可安置" value={places + ' 人'} />
      <p className="lj-quiet">东湾修堤请拨八百石。三种门风审同一公库，奉祖若准才实拨，不动私财。</p>
      {!s.fund.delegated && <p className="lj-quiet">旧印随前身止，新身不可再批。</p>}
      {petitions.map(key => <div key={key} className="lj-register">
        <Line label={policies[key]} value={requests[key]?.text ?? '待议'} />
        {!requests[key] && <Acts><Action name={'fund-' + key}
          disabled={blocked || !s.fund.delegated || signing} onClick={() => key === 'founder' ? seal(true) : send('议款:' + key)}>
          {key === 'founder' ? '查验奉祖批件' : '按' + policies[key] + '问议'}</Action></Acts>}
      </div>)}
      {signing && !requests.founder && <Acts>
        <Action primary name="fund-yes" disabled={blocked}
          onClick={() => { seal(false); send('议款:founder') }}>确认付工队 800 石</Action>
        <Action name="fund-no" onClick={() => seal(false)}>不批</Action>
      </Acts>}
    </>}
    <p className="lj-quiet">{game.activities.note}</p>
  </>
}
