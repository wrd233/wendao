import { useEffect, useRef, useState } from 'react'
import { openHeaven, type HeavenAction, type HeavenSession, type HeavenView } from './runtime'

type Request = HeavenAction | 'refresh' | 'takeover'
const message = (e: unknown) => e instanceof Error ? e.message : String(e)

// A published view always comes from a successful G05 read. Never predict a
// debit, reissue a lost request or claim the previous tab's write generation.
export function useHeaven(slot?: string) {
  const session = useRef<HeavenSession | null>(null)
  const busy = useRef(false)
  const [view, publish] = useState<HeavenView | null>(null)
  const [pending, wait] = useState(false)
  const [problem, fail] = useState('')
  const [notice, notify] = useState('')
  const [attempt, retry] = useState(0)

  useEffect(() => {
    let active = true
    fail('')
    publish(null)
    void Promise.resolve().then(async () => {
      if (!active) return
      const current = await openHeaven(slot)
      if (!active) { current.close(); return }
      session.current = current
      publish(current.read())
    }).catch(error => { if (active) fail(message(error)) })
    return () => {
      active = false
      session.current?.close()
      session.current = null
    }
  }, [slot, attempt])

  async function run(request: Request, description?: string) {
    const current = session.current
    if (!current || busy.current) return
    busy.current = true
    wait(true)
    notify('')
    try {
      const next = request === 'refresh' ? await current.refresh()
        : request === 'takeover' ? await current.takeover()
        : await current.submit(request)
      if (current === session.current) {
        publish(next)
        notify(description ?? '')
        return next
      }
    } catch (error) {
      // An interruption can occur *after* a commit. Read back before offering
      // any different action; if that fails keep the original save intact.
      try {
        const readback = await current.refresh()
        if (current === session.current) {
          publish(readback)
          notify('已重读，请核对最后一笔：' + message(error))
        }
      } catch (readError) {
        if (current === session.current) fail(message(readError))
      }
    } finally {
      busy.current = false
      if (current === session.current) wait(false)
    }
  }
  return { view, run, pending, problem, notice, retry: () => retry(n => n + 1) }
}

export type PageProps = {
  view: HeavenView
  locked: boolean
  run: ReturnType<typeof useHeaven>['run']
  go: (page: 'thunder' | 'gate' | 'abyss') => void
}
