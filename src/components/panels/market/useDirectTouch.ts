import { useRef, type MouseEvent, type PointerEvent } from 'react'

// Chromium can coalesce the first synthetic click immediately after a swipe.
// Commit short, in-bounds touches on release. A subsequent click is only the
// echo of that contact. Mouse presses, keyboard and assistive clicks stay native.
export function useDirectTouch() {
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  const handled = useRef<HTMLButtonElement | null>(null)
  return (activate: () => void) => ({
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if (!e.isPrimary) return
      handled.current = null
      start.current = e.pointerType === 'touch' || e.pointerType === 'pen'
        ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null
    },
    onPointerCancel(e: PointerEvent<HTMLButtonElement>) {
      if (start.current?.id === e.pointerId) start.current = null
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      const t = start.current
      if (!t || t.id !== e.pointerId) return
      start.current = null
      handled.current = e.currentTarget
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX, y = e.clientY
      if (Math.hypot(t.x - x, t.y - y) <= 11 &&
          x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) activate()
    },
    onClick(e: MouseEvent<HTMLButtonElement>) {
      if (!e.detail || handled.current !== e.currentTarget) activate()
      handled.current = null
    },
  })
}
