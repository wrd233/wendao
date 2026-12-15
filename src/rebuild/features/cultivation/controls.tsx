import { useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'

export const number = (n: number) => n.toLocaleString('zh-CN', { maximumFractionDigits: 4 })
export function duration(ms: number) {
  const seconds = Math.round(ms / 1000)
  const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60
  return (h ? h + ' 时 ' : '') + (m ? m + ' 分 ' : '') + (s || !h && !m ? s + ' 秒' : '')
}

export function Button({ action, main, children, className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { action: string; main?: boolean }) {
  return <button type="button" {...props} className={['g11-action', main && 'g11-gold', className].filter(Boolean).join(' ')}
    data-action={action}>{children}</button>
}

export function Sheet({ title, page, busy, close, children, footer }: {
  title: string; page?: number; busy: boolean; close: () => void; children: ReactNode; footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-action="close"]')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  useLayoutEffect(() => { if (body.current) body.current.scrollTop = 0 }, [page])
  return <dialog ref={ref} className="g11-sheet" aria-labelledby={id} role="dialog" data-page={page}
    onClick={event => { if (event.target === event.currentTarget && !busy) close() }}
    onCancel={event => { event.preventDefault(); if (!busy) close() }}>
    <section>
      <header><div>
        {page && <small>因果镜　{page} / 4</small>}
        <h2 id={id} aria-live="polite">{title}</h2>
      </div>
        <Button action="close" disabled={busy} aria-label="合卷" onClick={close}><X size={22}/></Button>
      </header>
      <div ref={body} data-local-scroll="" className="g11-body">{children}</div>
      {footer && <footer><Button action="cancel" disabled={busy} onClick={close}>取消</Button>{footer}</footer>}
    </section>
  </dialog>
}
