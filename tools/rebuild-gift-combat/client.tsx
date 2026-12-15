import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Session } from '../../src/rebuild/runtime'
import { CombatFeature, type CombatBookmark } from '../../src/rebuild/features/combat'
import { GiftFeature } from '../../src/rebuild/features/gift'
import { openBookmarks, readCombatArchive, saveBookmark } from './bookmark'
import './shell.css'

function readArchive(session: Session) {
  const view = session.query()
  if (!view) return null
  const { snapshot, pointer, branch } = view
  return {
    pointer, branch, mode: session.mode, version: snapshot.world.version.value,
    ...readCombatArchive(snapshot),
  }
}

function CombatScroll({ active }: { active: boolean }) {
  const current = useRef<Session | null>(null)
  const [archive, setArchive] = useState<ReturnType<typeof readArchive>>(null)
  const [recovered, setRecovered] = useState<CombatBookmark | null>(null)
  const [problem, setProblem] = useState(false)
  const [taking, setTaking] = useState(false)

  const restore = useCallback((session: Session) => {
    const saved = readArchive(session)
    setProblem(!saved || !!session.diagnostic)
    setArchive(saved)
    setRecovered(saved?.mark ?? null)
  }, [])

  useEffect(() => {
    let stopped = false
    openBookmarks().then(session => {
      if (stopped) return session.close()
      current.current = session
      restore(session)
    }).catch(() => { if (!stopped) setProblem(true) })
    return () => {
      stopped = true
      current.current?.close()
      current.current = null
    }
  }, [restore])

  const save = useCallback(async (next: CombatBookmark) => {
    const session = current.current
    if (!session) throw new Error('书签未打开')
    try {
      await saveBookmark(session, next)
      // The component owns playback; don't reset its starting point on every hit.
      setArchive(readArchive(session))
    } catch (error) {
      await session.refresh()
      restore(session)
      throw error
    }
  }, [restore])

  async function takeOver() {
    const session = current.current
    if (!session || taking) return
    setTaking(true)
    try {
      await session.takeOver()
      restore(session)
    } catch {
      setProblem(true)
    } finally {
      setTaking(false)
    }
  }

  if (!archive) return <p role="status" className="duo-message">
    {problem ? '试影书签无法读取。请检查浏览器存储权限后刷新，本次不会覆盖旧记录。' : '正在重读试影书签…'}
  </p>

  const observer = archive.mode !== 'writer'
  return <div className="duo-combat" data-archive="" data-pointer={archive.pointer} data-branch={archive.branch}
    data-mode={archive.mode} data-version={archive.version}>
    <div className="duo-stage">
      <CombatFeature active={active} bookmark={recovered} reports={archive.reports}
        onBookmark={save} readOnly={observer || problem} />
    </div>
    <div className="duo-status">
      <span role="status">
        {problem ? '无法保存，请检查存储后刷新。' : observer ? '只读 · 接管后可继续，原页停笔' :
          archive.mark ? `已记下 · ${archive.mark.style} · ${archive.mark.step} 击` : '试影书签 · 随进度保存'}
      </span>
      {observer && !problem && <button type="button" data-host="takeover" onClick={takeOver} disabled={taking}>
        {taking ? '正在接管' : '接管试影'}
      </button>}
    </div>
  </div>
}

const titles = { gift: '候潮与清玄', combat: '寒潭再战' }
type Tab = keyof typeof titles
const tabs: Tab[] = ['gift', 'combat']

export function Scrolls() {
  const [tab, setTab] = useState<Tab>(location.hash === '#combat' ? 'combat' : 'gift')
  const [both, setBoth] = useState(false)
  function select(next: Tab) {
    if (next !== tab) {
      setBoth(true)
      setTab(next)
      history.replaceState(null, '', '#' + next)
    }
  }
  function navigate(e: KeyboardEvent) {
    const key = e.key
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
    e.preventDefault()
    const other = tab === 'gift' ? 'combat' : 'gift'
    const next = key === 'Home' ? 'gift' : key === 'End' ? 'combat' : other
    select(next)
    document.getElementById('tab-' + next)?.focus()
  }

  return <>
    <header className="duo-bar">
      <div className="duo-brand"><span>芦津</span><strong>问鼎长生录</strong></div>
      <nav role="tablist" aria-label="芦津双卷" onKeyDown={navigate}>
        {tabs.map(name => <button key={name} role="tab" type="button" data-tab={name} id={'tab-' + name}
          aria-controls={'scroll-' + name} aria-selected={name === tab} tabIndex={name === tab ? 0 : -1}
          onClick={() => select(name)}>{titles[name]}</button>)}
      </nav>
      <small>独立演示<span> · </span>仅存本机</small>
    </header>
    {tabs.map(name => <section key={name} role="tabpanel" id={'scroll-' + name} aria-labelledby={'tab-' + name}
      className="duo-stage" hidden={tab !== name}>
      {(both || tab === name) && (name === 'gift' ? <GiftFeature /> : <CombatScroll active={tab === 'combat'} />)}
    </section>)}
  </>
}
