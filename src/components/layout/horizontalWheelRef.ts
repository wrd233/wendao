export function horizontalWheelRef(strip: HTMLDivElement | null) {
  if (!strip) return;

  const scrollAcross = (event: WheelEvent) => {
    if (event.deltaX || !event.deltaY || event.shiftKey || event.ctrlKey || event.defaultPrevented) return;

    const before = strip.scrollLeft;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
      event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? strip.clientWidth : 1;
    strip.scrollLeft += event.deltaY * unit;
    if (strip.scrollLeft !== before) event.preventDefault();
  };

  strip.addEventListener('wheel', scrollAcross, { passive: false });
  return () => strip.removeEventListener('wheel', scrollAcross);
}
