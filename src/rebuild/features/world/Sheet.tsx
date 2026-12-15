import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Sheet({ title, opener, close, children }: {
  title: string
  opener: HTMLElement
  close: () => void
  children: ReactNode
}) {
  const label = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector('button')?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      opener.focus({ preventScroll: true })
    }
  }, [opener])
  return <dialog ref={ref} aria-labelledby={label} className="wd-sheet"
    onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div>
      <header><h2 id={label}>{title}</h2>
        <button data-action="close" onClick={close} aria-label="合卷"><X size={20}/></button>
      </header>
      <section data-local-scroll="">{children}</section>
    </div>
  </dialog>
}
