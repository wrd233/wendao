import type { RefObject } from 'react'
import { Shield, Sparkles, Swords, Wind } from 'lucide-react'
import type { ArenaInput } from '../../engine/towerInk'
import { ControlDeck, press, Skill } from '../towerControls/ControlDeck'
import type { readout } from './readout'

interface Props {
  hud: ReturnType<typeof readout>
  send(input: ArenaInput): void
  stopped: boolean
  stick: RefObject<HTMLButtonElement | null>
}

const skills = [
  ['dash', '极闪', 'Shift', Wind], ['guard', '化解', 'E', Shield],
  ['q', '战技', 'Q', Swords], ['art', '老祖神通', 'R', Sparkles],
] as const

export function DuelControls({ hud, send, stopped, stick }: Props) {
  return <ControlDeck stick={stick} stopped={stopped} auto={hud.auto}
    toggle={() => send({ type: 'mode', mode: hud.auto ? 'manual' : 'auto' })}
    secondary={<button type="button" data-ink="hold" aria-pressed={hud.hold}
      title={hud.hold ? '留住神通，只待本人施放' : '留住神通，不让神识用去'}
      {...press(() => send({ type: 'hold', hold: !hud.hold }))}>
      {hud.hold ? '已留神通' : '留住神通'}
    </button>}>
    {skills.map(([kind, name, hotkey, Icon]) => <Skill key={kind} kind={kind} icon={Icon}
      label={kind === 'q' ? hud.style : kind === 'art' ? '神通' : name}
      name={kind === 'q' ? name + ' · ' + hud.style : name}
      hotkey={hotkey} hot={hud.beat.hot === kind} cooldown={hud.ready[kind]}
      charge={kind === 'art' ? hud.charge : 100}
      action={() => send({ type: kind })} />)}
  </ControlDeck>
}
