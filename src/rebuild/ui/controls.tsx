import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import type { Inheritance } from './evening'

export const destinations = [
  ['home', '仙山', 'M2 25 12 7l9 18H2Zm15-9 5-5 8 14h-9M8 14l4 3 3-3M19 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z'],
  ['fight', '锁妖塔', 'M16 2v5M7 12q6-1 9-5 3 4 9 5H7Zm4 1v3l-6 3h22l-6-3v-3M10 20v3l-7 4h26l-7-4v-3M16 13v2m0 5v3'],
  ['cave', '洞府', 'M3 26C3 17 8 5 16 5s13 12 13 21H3Zm7 0v-9l6-4 6 4v9m-6-12v12M9 13l7-5 7 5'],
  ['friend', '故人', 'M4 27c3-8 2-12 10-12l5 6M28 27c-3-8-2-12-9-12l-8 12m0-5v6m10-6v6M11 9a5 5 0 1 0 10 0 5 5 0 1 0-10 0M14 3h4'],
  ['book', '长生录', 'M3 5q8-1 13 3 5-4 13-3v20q-7-1-13 3-6-4-13-3V5m13 3v20M8 10l4 1m-4 4 4 1m8-5 5-1m-5 6 5-1'],
  ['mirror', '因果镜', 'M5 14a11 11 0 1 1 8 13M2 10l3 5 5-3M13 27c-7-2-4-11 3-11s8-9 2-11M16 11v.4m0 9v.4'],
] as const
export type Destination = typeof destinations[number][0]
export type Page = Destination | 'cause' | 'traces' | 'kit' | 'play' | 'win' | 'new'
export type Frame = Readonly<{ page: Page; trace: number; late: boolean; hit: number; inheritance: Inheritance }>

export function first(page: Page): Frame {
  return { page, trace: 0, late: false, hit: 0, inheritance: 'gift' }
}

export function group(page: Page): Destination {
  switch (page) {
    case 'cause': return 'cave'
    case 'traces': case 'kit': case 'play': case 'win': return 'fight'
    case 'new': return 'home'
    default: return page
  }
}

type ActionProps = Omit<ComponentPropsWithoutRef<'button'>, 'name' | 'type'> & {
  name: string
  primary?: boolean
}

export function Action({ name, primary, className = '', ...props }: ActionProps) {
  return <button type="button" data-action={name} data-primary={primary || undefined}
    className={(primary ? 'lj-ink ' : '') + className} {...props} />
}

export function Waypoints({ page, archived }: { page: Page; archived: boolean }) {
  return <nav className="lj-ways" aria-label="行至">
    {destinations.map(([id, label, path]) =>
      <Action name={'nav-' + id} key={id} aria-label={label} aria-current={group(page) === id ? 'page' : undefined}
        disabled={archived && id !== 'book' && id !== 'home'}>
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d={path} /></svg>
        <span>{label}</span>
      </Action>
    )}
  </nav>
}

export function Line({ label, value, action }: { label: string; value: ReactNode; action?: string }) {
  const text = <><span>{label}</span><strong>{value}{action && <i aria-hidden="true"> ›</i>}</strong></>
  return action ? <Action name={action} className="lj-line">{text}</Action> : <div className="lj-line">{text}</div>
}

export function Heading({ mark, title }: { mark: string; title: string }) {
  return <><p className="lj-mark">{mark}</p><h1 tabIndex={-1}>{title}</h1></>
}

export function Acts({ children }: { children: ReactNode }) {
  return <div className="lj-acts">{children}</div>
}

export function quantity(value: number) {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
}
