import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

// Chromium can coalesce a synthetic click after a swipe. Commit short, in-bounds
// touches on release. The next click is only that contact's echo. Long presses
// inspect a card; they must not change the hand, even on touch cancellation.
export function useDirectTouch() {
  const start = useRef<{ id: number; x: number; y: number; timer?: number } | null>(null)
  const handled = useRef<HTMLButtonElement | null>(null)
  function clear() {
    window.clearTimeout(start.current?.timer)
    start.current = null
  }
  useEffect(() => clear, [])
  return (activate: () => void, inspect?: () => void) => ({
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (!e.isPrimary || e.button !== 0) return
      clear()
      handled.current = null
      const button = e.currentTarget
      const timer = inspect && window.setTimeout(() => {
        clear()
        if (!button.isConnected || button.disabled) return
        handled.current = button
        inspect()
      }, 410)
      start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, timer }
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      const t = start.current
      if (t && t.id === e.pointerId && Math.hypot(t.x - e.clientX, t.y - e.clientY) > 11) {
        handled.current = e.currentTarget
        clear()
      }
    },
    onPointerLeave(e: PointerEvent<HTMLButtonElement>) {
      if (e.pointerType === 'mouse' && start.current?.id === e.pointerId) clear()
    },
    onPointerCancel(e: PointerEvent<HTMLButtonElement>) {
      if (start.current?.id === e.pointerId) clear()
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      const t = start.current
      if (!t || t.id !== e.pointerId) return
      clear()
      if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return
      handled.current = e.currentTarget
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX, y = e.clientY
      if (Math.hypot(t.x - x, t.y - y) <= 11 &&
          x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) activate()
    },
    onContextMenu(e: MouseEvent<HTMLButtonElement>) {
      if (!inspect) return
      e.preventDefault()
      if (handled.current === e.currentTarget) return
      clear()
      handled.current = e.currentTarget
      inspect()
    },
    onClick(e: MouseEvent<HTMLButtonElement>) {
      if (!e.detail || handled.current !== e.currentTarget) activate()
      handled.current = null
    },
  })
}
