import { useEffect, useRef, useState } from 'react'
import type { Mode, Session, View } from '../../runtime'
import { intent, openCultivation, submitCultivation } from './adapter'

type Binding = { view: View; mode: Mode }
type Task = 'takeover' | 'refresh' | { action: string; seen: View }
const reason = (e: unknown) => e instanceof Error ? e.message : String(e)

export function useCultivation() {
  const channel = useRef<Session | null>(null)
  const lock = useRef(false)
  const [current, setCurrent] = useState<Binding | null>(null)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  const [notice, setNotice] = useState('')
  const [attempts, retry] = useState(0)

  useEffect(() => {
    let mounted = true
    setFailure('')
    setCurrent(null)
    // Skip the discarded mount in development StrictMode before obtaining
    // any writer lease. Normal shutdown is best-effort; crash/reload still
    // requires explicit G05 takeOver rather than silently stealing a lease.
    void Promise.resolve().then(async () => {
      if (!mounted) return
      const session = await openCultivation()
      if (!mounted) {
        await session.readOnly().finally(() => session.close())
        return
      }
      channel.current = session
      const view = session.query()
      if (!view) throw Error(session.diagnostic ?? '此卷暂不可读')
      setCurrent({ view, mode: session.mode })
    }).catch(error => { if (mounted) setFailure(reason(error)) })
    return () => {
      mounted = false
      const session = channel.current
      channel.current = null
      if (session) void session.readOnly().catch(() => undefined).finally(() => session.close())
    }
  }, [attempts])

  async function run(task: Task) {
    const session = channel.current
    if (!session || lock.current) return false
    lock.current = true
    setPending(true)
    setNotice('')
    let success = false
    try {
      if (task === 'takeover') await session.takeOver()
      else if (task === 'refresh') await session.refresh()
      else {
        const result = await submitCultivation(session, intent(task.seen, task.action))
        if (result.kind === 'rejected') {
          setNotice('未落笔：' + (result.reason ?? '已过时') + '。请核对当前记录。')
        } else {
          success = true
          if (result.kind === 'replay') setNotice('已找到原落笔，本次未再结算。')
        }
      }
    } catch (error) {
      // A thrown response is not proof the write was lost. Read back before
      // offering another choice; never replace or clear an unreadable save.
      await session.refresh().catch(() => null)
      if (session === channel.current) setNotice('已重读存档，请核对最后一笔。' + reason(error))
    } finally {
      if (session === channel.current) {
        const view = session.query()
        if (view) setCurrent({ view, mode: session.mode })
        else setFailure(session.diagnostic ?? '未能重读此卷')
        setPending(false)
      }
      lock.current = false
    }
    return success
  }

  return {
    current, pending, failure, notice, retry: () => retry(n => n + 1),
    takeOver: () => run('takeover'), refresh: () => run('refresh'),
    commit: (action: string, seen: View) => run({ action, seen }),
  }
}
