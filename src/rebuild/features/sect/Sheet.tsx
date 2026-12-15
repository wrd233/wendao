import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const sheet = dialog.current!
    const source = document.activeElement
    sheet.showModal()
    sheet.querySelector('button')?.focus()
    return () => {
      sheet.close()
      if (source instanceof HTMLElement) source.focus({ preventScroll: true })
    }
  }, [])
  return <dialog className="g14-sheet" aria-labelledby={label} ref={dialog}
    onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => {
      if (e.target !== dialog.current) return
      const r = e.currentTarget.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
    }}>
    <div className="g14-sheet-top">
      <h2 id={label}>{title}</h2>
      <button type="button" onClick={onClose} aria-label="合卷">合卷 <span aria-hidden="true">×</span></button>
    </div>
    <div className="g14-sheet-body" data-local-scroll="">{children}</div>
  </dialog>
}
