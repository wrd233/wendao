import { lazy, useRef, useState } from 'react'
import type { GearForm, GearStyle } from '../../game/treasures'
import type { ArenaConfig, ArenaPacket } from '../arena/engine'
import { arenaStatus, type ArenaChallenge, type Grand } from '../app/grand'
import { personalPaused } from '../app/personal'
import { Action, quantity } from './controls'
import type { Approval } from './demo'
import { downloadBytes } from './Opening'
import { Unfold } from './Unfold'

const ArenaStage = lazy(() => import('../arena/ArenaStage').then(m => ({ default: m.ArenaStage })))

export type Engagement =
  | { mode: 'real'; challenge: ArenaChallenge; seen: Approval }
  | { mode: 'trial'; config: ArenaConfig }

export type ArenaRoutes = {
  enter: (purpose: ArenaChallenge['purpose']) => void
  onTrial: (floor: number, form: GearForm, stance: GearStyle) => void
}

// A trial has neither a challenge, a G05 witness, nor a completion callback.
// Preview strength is the neutral floor reference, never a writable build.
export function practice(floor: number, form: GearForm, stance: GearStyle): Engagement {
  return { mode: 'trial', config: { floor, form: form === '星轨' ? '周天' : form, stance } }
}

type Props = {
  battle: Engagement
  still: boolean
  game: Grand
  settle: (challenge: ArenaChallenge, packet: ArenaPacket, seen: Approval) => Promise<boolean>
  leave: (sent: boolean) => void
  error: string
}

export function BattleCurtain({ battle, still, game, settle, error, leave }: Props) {
  const sent = useRef(false)
  const [denied, deny] = useState(false)
  const exit = () => leave(sent.current)
  const challenge = battle.mode === 'real' ? battle.challenge : null
  const { last } = arenaStatus(game)
  // A replay on the canvas, an old receipt and an in-flight command are
  // NOT proof of an award. Only display a verified, matching G05 record.
  const receipt = challenge && last?.id === challenge.id && last.verified
    ? '已入账 · ' + last.note
    : denied ? error || '本场未核实，收招后请重读本卷。' : ''
  return <div className="g20-curtain" role="dialog" aria-modal="true"
    aria-label={challenge ? '真战入账' : '仿影试锋 · 不计真赏'}>
    <Unfold back={exit} title="水墨战场">
      {battle.mode === 'trial'
        ? <ArenaStage still={still} mode="trial" initial={battle.config} onExit={exit} />
        : <ArenaStage key={battle.challenge.id} still={still} mode="real" initial={battle.challenge.config}
          player={battle.challenge.actor.replace(/^person:/, '')} realm={battle.challenge.realm}
          encounter={battle.challenge.purpose} receipt={receipt} onExit={exit}
          onFinish={packet => {
            if (sent.current) return
            sent.current = true
            void settle(battle.challenge, packet, battle.seen).then(ok => deny(!ok))
          }} />}
    </Unfold>
  </div>
}

export function battleBlock(game: Grand) {
  return personalPaused(game) ? '请先完成关口或复境。' :
    game.voyage.body.trip ? '尚在途中，请先抵达再赴战。' : ''
}

export function FrostGate({ game, canWrite, enter }: {
  game: Grand; canWrite: boolean; enter: ArenaRoutes['enter']
}) {
  const { cleared } = arenaStatus(game)
  const blocked = cleared < 49 ? '过第 49 层后可实战。眼前旧战仍可逐击回看。' : battleBlock(game)
  return <section className="g20-frost" data-native-scene="">
    <Action name="frost-enter" disabled={!canWrite || !!blocked} onClick={() => enter('frost')}>
      寒潭实战 · 第 50 层
    </Action>
    <p className="lj-quiet">{blocked || (cleared >= 50 ? '亲身复战，首赏不重发。' : '亲赴寒潭，验过录像再记首通。')}</p>
    <BattleReceipt game={game} />
  </section>
}

export function BattleReceipt({ game }: { game: Grand }) {
  const { last, merit } = arenaStatus(game)
  if (!last) return null
  const { id, floor, status, tick, verified, hits, hp, first, packet, life } = last
  const label = first ? '首通' : status === 'win' ? '复胜' : status === 'lose' ? '未过' : '时尽'
  const exportPacket = () => downloadBytes(new TextEncoder().encode(JSON.stringify(packet)),
    '实战-' + life + '世-' + floor + '层-' + tick + '刻.json')
  return <details className="g20-result" key={id} data-qa="arena-receipt"
    data-status={status} data-tick={tick} data-hits={hits} data-verified={verified}
    data-merit={merit} data-floor={floor} data-first={first} data-id={id}>
    <summary>第 {floor} 层{label} · 录像已核 · 功德 {merit}</summary>
    <p>{last.note}</p>
    <small>第 {life} 世 · 余血 {quantity(hp)} · {packet.replay.inputs.length} 道指令</small>
    <Action name="arena-save-record" className="lj-fold" onClick={exportPacket}>取回已核录像与战报 ›</Action>
    <ol className="lj-journal">
      {packet.result.log.map((hit, i) => <li key={i}>{hit.tick} 刻 · {hit.description}</li>)}
    </ol>
  </details>
}
