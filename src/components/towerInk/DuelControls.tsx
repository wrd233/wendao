import type { RefObject } from 'react'
import { Shield, Sparkles, Swords, Wind } from 'lucide-react'
import { starIconAsset, weaponSpriteAsset } from '../../data/towerEcology'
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
  ['dash', '极闪', 'Space', Wind], ['guard', '化解', 'E', Shield],
  ['q', '战技', 'Q', Swords], ['art', '老祖神通', 'R', Sparkles],
] as const

export function DuelControls({ hud, send, stopped, stick }: Props) {
  const hasTactics = hud.guardians.length > 0 || hud.hasAltForm
  return <>
    {hasTactics && !stopped && (
      <div className="ti-tactics-rail" role="group" aria-label="护道战术与兵形切换">
        {hud.guardians.length > 0 && (
          <button type="button" data-ink="order"
            title="1 集火破敌 / 2 归阵护主"
            {...press(() => send({ type: 'order', order: hud.guardianOrder === 'focus' ? 'protect' : 'focus' }))}>
            {hud.guardianOrder === 'focus' ? '集火(1)' : '护主(2)'}
          </button>
        )}
        {hud.starShiftUnlocked && hud.guardians.length > 0 && (
          <button type="button" data-ink="star-shift" disabled={hud.ready.starShift > 0}
            title="F 键释放星道主动技：全队瞬移换位并对齐大招"
            {...press(() => send({ type: 'starShift' }))}>
            <img src={starIconAsset('star_talisman')} className="ti-tactic-icon" alt="" aria-hidden="true" />
            {hud.ready.starShift > 0 ? `星移 ${hud.ready.starShift}s` : '星移(F)'}
          </button>
        )}
        {hud.hasAltForm && (
          <button type="button" data-ink="switch-form"
            title="C 键切换主副兵形"
            {...press(() => send({ type: 'switchForm' }))}>
            <img src={weaponSpriteAsset(hud.activeFormKey)} className="ti-tactic-icon" alt="" aria-hidden="true" />
            {hud.activeFormLabel}(C)
          </button>
        )}
      </div>
    )}
    <ControlDeck stick={stick} stopped={stopped} auto={hud.auto}
      toggle={() => send({ type: 'mode', mode: hud.auto ? 'manual' : 'auto' })}
      secondary={
        <button type="button" data-ink="hold" aria-pressed={hud.hold}
          title={hud.hold ? '留住神通，只待本人施放' : '留住神通，不让神识用去'}
          {...press(() => send({ type: 'hold', hold: !hud.hold }))}>
          {hud.hold ? '已留神通' : '留住神通'}
        </button>
      }>
      {skills.map(([kind, name, hotkey, Icon]) => <Skill key={kind} kind={kind} icon={Icon}
        label={kind === 'q' ? hud.style : kind === 'art' ? '神通' : kind === 'dash' ? `闪×${hud.dashCharges}` : name}
        name={kind === 'q' ? name + ' · ' + hud.style : name}
        hotkey={hotkey} hot={hud.beat.hot === kind} cooldown={kind === 'dash' && hud.dashCharges > 0 ? 0 : hud.ready[kind]}
        charge={kind === 'art' ? hud.charge : 100}
        action={() => send({ type: kind })} />)}
    </ControlDeck>
  </>
}
