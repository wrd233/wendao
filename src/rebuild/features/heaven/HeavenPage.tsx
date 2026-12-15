import { useState } from 'react'
import { Aperture, BookOpen, ChevronRight, CircleDot, CloudLightning, DoorOpen, Gem, RefreshCw } from 'lucide-react'
import { guardianAt, type ThunderAction } from '../../../game/heaven'
import { heavenWorld } from './runtime'
import { useHeaven } from './useHeaven'
import { Trial, number } from './Trial'
import { Gate, Upper, Returned } from './Crossing'
import { Vista } from './Ornament'
import './heaven.css'

const places = [
  { id: 'thunder', Icon: CloudLightning, label: '九霄仙劫' },
  { id: 'gate', Icon: DoorOpen, label: '天门交割' },
  { id: 'abyss', Icon: Aperture, label: '上界深渊' },
] as const
type Page = typeof places[number]['id']

/** A caller may mount a separate, explicitly named synthetic world. */
export function HeavenPage({ slot }: { slot?: string }) {
  return <Journey key={slot ?? 'default-world:'} slot={slot} />
}

function Journey({ slot }: { slot?: string }) {
  const { view, pending, problem, run, notice, retry } = useHeaven(slot)
  const [selected, select] = useState<Page | null>(null)
  const [draft, change] = useState<readonly ThunderAction[] | null>(null)
  if (problem || !view) return <div data-g15="" className="h15-opening">
    <h1>问鼎长生</h1>
    {problem ? <>
      <p role="alert">未能核实当前天书，原卷未替换。{problem}</p>
      <button onClick={retry}>重新读取</button>
    </> : <p role="status">正在核验天书…</p>}
  </div>

  const { trial, writer, ascension: s } = view
  const upper = s.plane === '上界'
  const returned = s.realm === 'r0'
  const unread = upper && !s.read
  // A first arrival must be read, not acknowledged by a refresh or a tab change.
  const page = unread ? 'gate' : selected ?? (upper || returned ? 'abyss' : 'thunder')
  const go = (id: Page) => { select(id); change(null) }
  const locked = !writer || pending
  const props = { view, locked, run, go }
  const formal = trial?.status === 'active' || trial?.status === 'paused'
  const rank = s.rank === 0 ? '太初真仙' : guardianAt(s.rank - 1)?.rankName
  const stage = upper ? rank : returned ? '炼气初醒' : '大乘圆满'
  const headline = draft ? '仅试算，不扣神识，不记通关。'
    : returned ? '新世已落笔。旧阶可查，上界功力不入凡塔。'
    : unread ? '登临纸已封存，重读不会再次交割。'
    : upper ? '当次与历世分记。已领的仙源不会重发。'
    : formal ? '逐击落笔。离开后，回来仍是这一势。'
    : trial?.status === 'ready' ? '九击已过。尚未交割，仍可留世。'
    : '药船合变已证。先试落处，再引真雷。'
  return <main data-g15="" data-world={slot ? heavenWorld + ':' + slot : heavenWorld}
    data-mode={writer ? 'writer' : 'observer'} data-pending={pending} data-page={page}
    data-version={view.version} data-receipts={view.receipts} data-pointer={view.pointer}
    data-branch={view.branch} data-epoch={view.epoch} data-era={s.epoch} data-life={s.life}
    data-trial={trial?.status ?? 'none'} data-step={trial?.steps.length ?? 0}
    data-rehearsal={draft !== null} data-preview-step={draft?.length ?? 0}
    data-spirit={s.spirit} data-source={s.source} data-floor={s.floor} data-rank={s.rank}
    data-peak={s.peak} data-realm={s.realm} data-plane={s.plane} data-returned={returned}>
    <header className="h15-top">
      <h1><span>天书</span>问鼎长生</h1>
      <div className="h15-life">第 {s.life} 世 <i /> 纪元 {s.epoch} <i /> {stage}</div>
      <div className="h15-wallet">
        <span><CircleDot size={16} />神识 <b>{number(s.spirit)}</b></span>
        <span><Gem size={16} />仙源 <b>{s.source}</b></span>
      </div>
      <div className="h15-access">
        {writer ? <small>已存 · {view.version}</small>
          : <button className="h15-gold" data-action="takeover" disabled={pending}
            onClick={() => { change(null); void run('takeover', '已接管此卷，旧页签不再执笔。') }}>接管此卷</button>}
        <button type="button" data-action="refresh" className="h15-round" aria-label="重读当前天书"
          disabled={pending} onClick={() => { change(null); void run('refresh', '已重新读取当前天书。') }}><RefreshCw size={17}/></button>
      </div>
    </header>
    <nav aria-label="天书三境">
      {places.map(({ id, Icon, label }) => <button key={id} data-action={id}
        aria-current={page === id ? 'page' : undefined} disabled={pending || unread}
        onClick={() => { if (page !== id) go(id) }}>
        <Icon size={18} />{label}</button>)}
    </nav>
    <div className="h15-scroll" key={page} data-local-scroll="">
      <div className="h15-play">
        {returned ? <Returned {...props} page={page} />
          : page === 'thunder' ? <Trial {...props} draft={draft} change={change} />
          : page === 'gate' ? <Gate {...props} />
          : upper ? <Upper {...props} />
          : <>
            <Vista tag="未至" title="混沌深渊" caption="天门之外，五位仙尊守着五段深渊。"/>
            <section className="h15-desk"><h2>尚在人间</h2>
              <p>须亲历九劫、在天门确认随行之物，才能踏入上界。预演不算真证。</p>
              <button className="h15-gold" data-action="continue"
                onClick={() => go(trial?.status === 'ready' ? 'gate' : 'thunder')}>
                {trial?.status === 'ready' ? '前往天门' : '回到九霄'}<ChevronRight />
              </button>
            </section>
          </>}
      </div>
    </div>
    <footer role="status" aria-live="polite"><BookOpen size={16} />
      <span>{pending ? '正在落笔…' : !writer ? '此页只读。接管后可继续，原页签将失去写权。' : notice || headline}</span>
    </footer>
  </main>
}
