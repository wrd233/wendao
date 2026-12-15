import { useEffect, useRef, useState } from 'react'
import type { Mode, Session, View } from '../../runtime'
import { observe, openSect, submitSect } from './diary'

const explain = (e: unknown) => e instanceof Error ? e.message : String(e)
type Binding = { view: View; mode: Mode }
export function useDiary() {
  const channel = useRef<Session | null>(null)
  const lock = useRef(false)
  const [binding, update] = useState<Binding | null>(null)
  const [problem, fail] = useState('')
  const [busy, pending] = useState(false)
  const [notice, say] = useState('')
  const [attempt, again] = useState(0)

  useEffect(() => {
    let live = true
    fail('')
    update(null)
    void Promise.resolve().then(async () => {
      if (!live) return
      const session = await openSect()
      if (!live) {
        await session.readOnly().finally(() => session.close())
        return
      }
      channel.current = session
      const view = session.query()
      if (!view) throw Error(session.diagnostic ?? '未能重读此卷')
      update({ view, mode: session.mode })
    }).catch(e => { if (live) fail(explain(e)) })
    return () => {
      live = false
      const s = channel.current
      channel.current = null
      if (s) void s.readOnly().catch(() => undefined).finally(() => s.close())
    }
  }, [attempt])

  async function run(what: 'takeover' | 'read' | { action: string; view: View }) {
    const session = channel.current
    if (!session || lock.current) return
    lock.current = true
    pending(true)
    say('')
    try {
      if (what === 'read') await session.refresh()
      else if (what === 'takeover') await session.takeOver()
      else {
        const outcome = await submitSect(session, observe(what.view, what.action))
        if (session !== channel.current) return
        if (outcome.kind === 'rejected') {
          const stale = ['stale', 'lost-writer', 'branch-changed', 'source-changed', 'head-moved', 'not-writer']
          say(stale.includes(outcome.reason ?? '') ? '另一页已执笔，本次未写入。' : outcome.reason ?? '尚未落笔。')
        } else if (outcome.kind === 'replay') say('已取回原记录，未重做。')
      }
    } catch (error) {
      await session.refresh().catch(() => null)
      if (session === channel.current) say('已尝试重读，请核对末笔。' + explain(error))
    } finally {
      if (session === channel.current) {
        const view = session.query()
        if (!view) fail(session.diagnostic ?? '卷页无法读取')
        else update({ view, mode: session.mode })
        pending(false)
      }
      lock.current = false
    }
  }
  return {
    binding, busy, notice, problem, clear: () => say(''), retry: () => again(n => n + 1),
    submit: (action: string) => binding && void run({ action, view: binding.view }),
    refresh: () => void run('read'), takeOver: () => void run('takeover'),
  }
}
