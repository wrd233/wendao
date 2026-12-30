import { useLayoutEffect, useRef, type ReactNode } from 'react'

/** Enter the browser's top layer; restore focus even when called above another sheet. */
export function useMarketDialog() {
  const panel = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = panel.current!
    const returnTo = document.activeElement
    element.showModal()
    return () => {
      element.close()
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus({ preventScroll: true })
    }
  }, [])
  return panel
}

export function AppraisalSheet({ title, close, children }: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const panel = useMarketDialog()
  const shade = useRef(false)
  return <dialog ref={panel} aria-label={title} className="ad-sheet"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }}
    onPointerDown={e => { shade.current = e.target === e.currentTarget && e.button === 0 }}
    onPointerCancel={() => { shade.current = false }}
    onClick={e => { if (shade.current && e.currentTarget === e.target) close() }}>
    <div>
      <header><strong>{title}</strong><button type="button" aria-label="收起" onClick={close}>收起</button></header>
      <div data-local-scroll className="ad-paper">{children}</div>
    </div>
  </dialog>
}
