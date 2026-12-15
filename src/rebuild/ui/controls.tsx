import { useLayoutEffect, useRef, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import type { Path } from '../../game/relationships'

export const destinations = [
  ['home', '仙山', 'M2 25 12 7l9 18H2Zm15-9 5-5 8 14h-9M8 14l4 3 3-3M19 7a3 3 0 1 0 6 0 3 3 0 0 0-6 0Z'],
  ['fight', '寒潭', 'M16 2v5M7 12q6-1 9-5 3 4 9 5H7Zm4 1v3l-6 3h22l-6-3v-3M10 20v3l-7 4h26l-7-4v-3M16 13v2m0 5v3'],
  ['cave', '洞府', 'M3 26C3 17 8 5 16 5s13 12 13 21H3Zm7 0v-9l6-4 6 4v9m-6-12v12M9 13l7-5 7 5'],
  ['friend', '故人', 'M4 27c3-8 2-12 10-12l5 6M28 27c-3-8-2-12-9-12l-8 12m0-5v6m10-6v6M11 9a5 5 0 1 0 10 0 5 5 0 1 0-10 0M14 3h4'],
  ['book', '长生录', 'M3 5q8-1 13 3 5-4 13-3v20q-7-1-13 3-6-4-13-3V5m13 3v20M8 10l4 1m-4 4 4 1m8-5 5-1m-5 6 5-1'],
  ['mirror', '因果镜', 'M5 14a11 11 0 1 1 8 13M2 10l3 5 5-3M13 27c-7-2-4-11 3-11s8-9 2-11M16 11v.4m0 9v.4'],
] as const
export type Destination = typeof destinations[number][0]
export type Page = Destination | 'play' | 'win' | 'cultivation' | 'tower' | 'sect' | 'world' |
  'heaven' | 'rebirth' | 'field' | 'chronicle'
export type Frame = Readonly<{ page: Page; trace: number; late: boolean; inheritance: Path }>

export function first(page: Page): Frame {
  return { page, trace: 0, late: false, inheritance: 'gift' }
}

export function group(page: Page) {
  switch (page) {
    case 'play': case 'win': return 'fight'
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

// Keep the R2 destinations auditable; the main trail also has a complete,
// text-first directory on the seal for readers who cannot swipe the rail.
const [home, fight, cave, friend, book, mirror] = destinations
const trail = [
  home,
  ['cultivation', '修行', 'M13 4a3 3 0 1 0 6 0 3 3 0 0 0-6 0M4 20q12-20 24 0M11 15l-2 8 7 4 7-4-2-8M12 22q-12-3-8 4h24q4-7-8-4'],
  cave,
  ['field', '炉田', 'M4 13h24l-3 10H7ZM8 12l-4-5q5-4 7 3m13 2 4-5q-5-4-7 3m-10 13-2 5m12-5 2 5M16 10V4l-3-2m3 4 4-2'],
  ['tower', '锁妖塔', 'M16 2v4L7 11h18l-9-5M10 11v4l-5 3h22l-5-3v-4M9 18v5l-6 4h26l-6-4v-5M16 22v5'],
  fight, friend,
  [book[0], '物篇', 'M23 3l6 1-1 6L13 23l-5-5ZM6 15l10 11M10 21l-7 7m1-3 3 3M23 9l-9 9'],
  ['sect', '宗门', 'M16 2Q10 11 3 10q1 4 13 4t13-4Q22 11 16 2ZM8 14v11m16-11v11M4 26h24M13 25v-7h6v7M1 29h30'],
  ['world', '九州', 'M2 7l9-4 10 4 9-4v22l-9 4-10-4-9 4Zm9-4v22M21 7v22M5 18l4-5m5 2 4 4 9-9'],
  ['chronicle', '长生录', book[2]],
  mirror,
  ['rebirth', '轮回', 'M6 8a13 13 0 0 1 23 8l-4-4m4 4 2-5M26 24A13 13 0 0 1 3 16l4 4m-4-4-2 5M16 10a6 6 0 1 0 6 6h-6Z'],
  ['heaven', '天门', 'M6 28V8h20v20M3 8l13-6 13 6M10 28V13h12v15M4 29h24M16 17v6m-3-3h6'],
] as const

export function places(lujin: boolean) {
  return trail.filter(([id]) => lujin || id !== 'field')
}

export function Waypoints({ page, lujin = false }: { page: Page; lujin?: boolean }) {
  const rail = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const nav = rail.current
    const target = nav?.querySelector<HTMLElement>('[aria-current]')
    if (nav && target) nav.scrollLeft = target.offsetLeft + (target.offsetWidth - nav.clientWidth) / 2
  }, [page])

  return <nav className="lj-ways" aria-label="行至" ref={rail} data-local-scroll="">
    {places(lujin).map(([id, label, path]) =>
      <Action name={'nav-' + id} key={id} aria-label={label} aria-current={group(page) === id ? 'page' : undefined}>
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
