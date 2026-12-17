/**
 * One native button supplies both tap and keyboard activation. Only the
 * open note owns global listeners; a press inside it is not an outside tap.
 */
export function bindWhisper(
  trigger: EventTarget, root: EventTarget, paper: () => EventTarget | null, show: (open: boolean) => void,
) {
  let active: AbortController | undefined;
  function close() {
    active?.abort();
    active = undefined;
    show(false);
  }
  function outside(event: Event) {
    const path = event.composedPath();
    const note = paper();
    if (!path.includes(trigger) && !(note && path.includes(note))) close();
  }
  function escape(event: Event) {
    if ((event as KeyboardEvent).key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  function toggle() {
    if (active) return close();
    active = new AbortController();
    const options = { signal: active.signal, capture: true };
    root.addEventListener('pointerdown', outside, options);
    root.addEventListener('focusin', outside, options);
    root.addEventListener('scroll', outside, options);
    root.addEventListener('keydown', escape, options);
    root.addEventListener('resize', close, options);
    show(true);
  }
  trigger.addEventListener('click', toggle);
  return () => {
    trigger.removeEventListener('click', toggle);
    active?.abort();
  };
}

type Anchor = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom' | 'width' | 'height'>;
type Size = Pick<DOMRect, 'width' | 'height'>;

export type WhisperAnchor = 'portrait' | 'item' | 'detail';

/** Reserve the portrait's face and centre tap. A shelf item, in contrast,
 * wants a note above it so its own price stays visible alongside the item. */
export function whisperPosition(box: Anchor, note: Size, screen: Size, anchor: WhisperAnchor) {
  const gap = 10;
  const right = screen.width - note.width - gap;
  const bottom = screen.height - note.height - gap;
  const side = box.right + gap <= right ? box.right + gap
    : box.left - gap - note.width >= gap ? box.left - gap - note.width : null;
  const above = box.top - note.height - gap;
  const below = box.bottom + gap;
  let left = box.left + (box.width - note.width) / 2;
  let top = above >= gap || below > bottom ? above : below;

  // On a wide shelf the lock sits just above the object, not at the end
  // of a mobile row. Leave it available while the player checks the price.
  if (anchor === 'item' && screen.width > 960 && above >= gap) top -= 36;
  if (anchor === 'portrait') {
    if (side !== null) {
      left = side;
      top = box.top + Math.min(50, box.height / 5) - note.height;
    } else {
      // Low on the robe, not on the hat. On short screens let the slip
      // extend below the hem rather than swallowing the second tap.
      // Keep a finger-width free for the tea seal on the right.
      left = Math.min(left, box.right - note.width - 48);
      top = Math.max(box.top + box.height / 2 + 4, box.bottom - note.height - 6);
    }
  } else if (anchor === 'detail' && side !== null) {
    left = side;
    top = screen.width >= 720 && above >= gap
      ? box.top + box.height / 2 - note.height
      : box.top + (box.height - note.height) * .6;
  }
  return {
    left: Math.round(Math.max(gap, Math.min(left, right))),
    top: Math.round(Math.max(gap, Math.min(top, bottom))),
  };
}
