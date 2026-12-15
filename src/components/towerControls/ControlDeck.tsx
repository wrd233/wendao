import type { CSSProperties, PointerEvent, ReactNode, RefObject } from 'react'
import type { LucideIcon } from 'lucide-react'
import './controls.css'

/** Release can be too late to parry. A real pointer fires on contact, keyboard
 * and assistive devices retain the native button's independent activation. */
export function press(action: () => void) {
  return {
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button !== 0) return
      event.preventDefault()
      action()
    },
    onClick(event: { detail: number }) { if (event.detail === 0) action() },
  }
}

interface DeckProps {
  stick: RefObject<HTMLButtonElement | null>
  stopped: boolean
  dream?: boolean
  auto: boolean
  toggle: () => void
  secondary?: ReactNode
  children: ReactNode
}

/** Both arenas reserve the bottom bank before scaling the playfield. This
 * element is never a gesture recognizer for the canvas or the rest of the app. */
export function ControlDeck({ stick, stopped, dream, auto, toggle, secondary, children }: DeckProps) {
  const mode = auto ? '神识托管' : '本人亲控'
  const switchTo = auto ? '亲自走位' : '交给神识'
  return <div className="ink-pad" data-pad={dream ? 'dream' : 'duel'} inert={stopped}>
    <button type="button" className="ink-stick" ref={stick} data-ink="stick" data-active="false" data-moving="false"
      aria-label="移步，轻推摇杆或用方向键" title="轻推移步，或用 WASD 与方向键">
      <span className="ink-plate" aria-hidden="true">
        <i className="ink-bearing" />
        <span className="ink-thumb">移</span>
      </span>
    </button>
    <span className="ink-keys">WASD / 方向键<br />{dream ? '鼠标按住走位' : '点地移步 · 右键择敌'}</span>
    <div className="ink-switches">
      <button type="button" data-ink="mode" aria-pressed={auto} aria-label={dream ? switchTo : mode}
        title={mode + ' · ' + switchTo} {...press(toggle)}>
        <strong>{mode}</strong><small>{auto ? '轻推接手' : switchTo}</small>
      </button>
      {secondary}
    </div>
    <div className="ink-arc">{children}</div>
  </div>
}

type SkillProps = {
  label: string
  name?: string
  hotkey?: string
  charge?: number
  cooldown?: number
  hot?: boolean
  disabled?: boolean
  action(): void
} & ({ kind: 'book'; count: number } | { kind: 'q' | 'guard' | 'dash' | 'art'; icon: LucideIcon })

export function Skill(props: SkillProps) {
  const { kind, label, name = label, hotkey, charge = 100, cooldown = 0, hot, disabled, action } = props
  const energy = charge < 100 ? charge : cooldown > 0 ? 0 : 100
  const countdown = charge < 100 ? charge + '%' : cooldown > 0 ? cooldown.toFixed(1) : ''
  return <button type="button" className="ink-skill" data-ink={kind} disabled={disabled}
    aria-label={name} aria-keyshortcuts={hotkey} title={hotkey ? name + ' · ' + hotkey : name}
    style={{ '--energy': energy + '%' } as CSSProperties}
    data-hot={!!hot} data-ready={energy === 100} {...press(action)}>
    {props.kind === 'book' ? <span>{props.count}</span> : countdown ? <span>{countdown}</span>
      : <props.icon size={20} strokeWidth={1.65} aria-hidden="true" />}
    <strong>{label}</strong>
    {hotkey && <kbd>{hotkey.split(' ')[0]}</kbd>}
  </button>
}
