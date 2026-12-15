import { useEffect, useRef, useState } from 'react'
import type { Mode, Session, View } from '../../runtime'
import { intent, openCave, submitCave } from './adapter'
import type { Order } from './actions'

type Publication = { view: View; mode: Mode }
const describe = (e: unknown) => e instanceof Error ? e.message : String(e)

// UI drafts never own game state. A tab that reloads remains an observer
// until the player explicitly takes over the G05 writer generation.
export function useHome() {
  const active = useRef<Session | null>(null)
  const busy = useRef(false)
  const [publication, publish] = useState<Publication | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tries, retry] = useState(0)

  useEffect(() => {
    let alive = true
    setError('')
    publish(null)
    void Promise.resolve().then(async () => {
      if (!alive) return
      const session = await openCave()
      if (!alive) { session.close(); return }
      active.current = session
      const view = session.query()
      if (!view) throw Error(session.diagnostic ?? '无法核实当前记录')
      publish({ view, mode: session.mode })
    }).catch(e => { if (alive) setError(describe(e)) })
    return () => {
      alive = false
      active.current?.close()
      active.current = null
    }
  }, [tries])

  async function run(action: 'refresh' | 'takeover' | Order) {
    const session = active.current
    if (!session || !publication || busy.current) return
    busy.current = true
    setPending(true)
    setNotice('')
    let message = ''
    try {
      if (action === 'refresh') await session.refresh()
      else if (action === 'takeover') await session.takeOver()
      else {
        const result = await submitCave(session, intent(publication.view, action))
        if (result.kind === 'rejected' || result.receipt?.result.status === 'rejected') {
          message = '本次未生效：' + (result.reason ?? '请核对最新记录')
        } else if (result.kind === 'replay') message = '已取回原凭据，没有重复结算。'
      }
    } catch (e) {
      // An interrupted response can follow a successful commit. Never issue a
      // fresh command automatically or publish optimistic changes.
      await session.refresh().catch(() => null)
      message = '请核对最后一笔：' + describe(e)
    } finally {
      if (session === active.current) {
        const view = session.query()
        if (view) publish({ view, mode: session.mode })
        if (session.diagnostic || !view) setError(session.diagnostic ?? '无法核实最后一笔')
        setNotice(message)
        setPending(false)
      }
      busy.current = false
    }
  }
  return { publication, pending, notice, error, run, retry: () => retry(n => n + 1) }
}
