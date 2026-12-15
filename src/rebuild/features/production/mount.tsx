import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { initial, production, productionWorld } from '../../../game/production'
import { create, open, type Session } from '../../runtime'
import { ProductionDesk } from './desk'
import { Workspace } from './Workspace'
import './style.css'

// Only the storage adapter may decide the database is genuinely empty.
// A second tab winning creation is read, never overwritten or auto-taken.
async function connect(allowCreation: boolean) {
  const current = await open(productionWorld, production)
  if (!allowCreation || current.diagnostic !== 'not-found') return current
  current.close()
  try { return await create(initial(), production) }
  catch (error) {
    if (error instanceof Error && error.message === 'already-exists') return open(productionWorld, production)
    throw error
  }
}

export function ProductionScreen() {
  const [desk, setDesk] = useState<ProductionDesk>()
  const [failure, setFailure] = useState('')
  const [read, setRead] = useState(0)
  useEffect(() => {
    let cancelled = false
    let session: Session | undefined
    async function load() {
      try {
        const current = await connect(read === 0)
        if (cancelled) { current.close(); return }
        session = current
        const first = current.query()
        if (!first || current.diagnostic) throw Error(current.diagnostic ?? '无法读取当前指针')
        setDesk(new ProductionDesk(current, first))
      } catch (error) {
        session?.close()
        if (!cancelled) setFailure(error instanceof Error ? error.message : '存储不可用')
      }
    }
    // StrictMode may discard a mount before the first effect has settled.
    queueMicrotask(() => { if (!cancelled) void load() })
    return () => { cancelled = true; session?.close() }
  }, [read])

  if (desk) return <Workspace desk={desk} />
  return <section className="g07-production" aria-label="山居档案">
    {failure ? <div className="diagnostic" data-testid="diagnostic" role="alert">
      <h2>档案暂不可读</h2>
      <p>{failure}。未覆盖原档，请保留原始资料。</p>
      <button onClick={() => { setFailure(''); setRead(n => n + 1) }}>重读本地档</button>
    </div> : <p role="status">正在查阅山居旧账…</p>}
  </section>
}

/** Standalone entry. G10 can mount <ProductionScreen /> directly instead. */
export function startProduction(host: HTMLElement) {
  const root = createRoot(host)
  root.render(<ProductionScreen />)
  return () => root.unmount()
}
