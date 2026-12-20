import { useEffect, type RefObject } from 'react';
import type { QuestRoute } from '../../engine/questEngine';
import type { SceneSheet } from './sceneRouting';

export type SpotlightRequest = QuestRoute & { sheet: SceneSheet | null; selector?: string; course?: 'grow'|'contract'|'forge'|'breakthrough'|'alchemy'|'arena'|'cave'; epoch: number };

function revealInList(target: HTMLElement) {
  const region = target.parentElement?.closest<HTMLElement>('[data-local-scroll]');
  if (!region) return;
  const item = target.getBoundingClientRect();
  const bounds = region.getBoundingClientRect();
  if (item.top < bounds.top + 8) region.scrollTop += item.top - bounds.top - 8;
  else if (item.bottom > bounds.bottom - 8) region.scrollTop += item.bottom - bounds.bottom + 8;
  if (item.left < bounds.left + 8) region.scrollLeft += item.left - bounds.left - 8;
  else if (item.right > bounds.right - 8) region.scrollLeft += item.right - bounds.right + 8;
}

export function useSpotlight(
  shell: RefObject<HTMLElement | null>,
  stage: RefObject<HTMLElement | null>,
  request: SpotlightRequest | null,
  clear: (request: SpotlightRequest) => void,
) {
  useEffect(() => {
    const root = shell.current;
    if (!request || !request.anchor || request.course || !root) return;
    let targetEl: HTMLElement | null = null;
    let cleanup: (() => void) | undefined;
    const dismiss = () => clear(request);
    // Prolong the guide through the control's own handler, including native pickers.
    const afterAction = () => window.setTimeout(dismiss);
    const afterClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element && event.target.closest('input, select'))) afterAction();
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !request.sheet && !root.querySelector('dialog[open]')) { event.preventDefault(); dismiss(); } };
    const dimRing = () => {
      if (!targetEl) return;
      targetEl.classList.remove('guide-spotlight');
      delete targetEl.dataset.guideHint;
    };
    const reveal = () => {
      const surface = request.sheet
        ? root.querySelector(`dialog[open][data-sheet="${CSS.escape(request.sheet)}"]`)
        : stage.current;
      if (!surface) return;
      if (targetEl?.isConnected && targetEl.offsetWidth && !targetEl.matches(':disabled') &&
          (request.selector || targetEl.dataset.guide === request.anchor)) return;
      cleanup?.();
      const selector = request.selector ?? `[data-guide="${CSS.escape(request.anchor)}"]`;
      const target = Array.from(surface.querySelectorAll<HTMLElement>(selector))
        .find(el => el.offsetWidth && el.offsetHeight && !el.matches(':disabled') &&
          !el.closest('[inert], [aria-hidden=true], dialog:not([open])') && (request.sheet || !el.closest('dialog')));
      if (!target || (!request.sheet && root.querySelector('dialog[open]'))) return;
      targetEl = target;
      target.classList.add('guide-spotlight');
      target.dataset.guideHint = request.hint;
      revealInList(target);
      const control = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]';
      (target.matches(control) ? target : target.querySelector<HTMLElement>(control))?.focus({ preventScroll: true });
      target.addEventListener('click', afterClick);
      target.addEventListener('change', afterAction);

      cleanup = () => {
        dimRing();
        target.removeEventListener('click', afterClick);
        target.removeEventListener('change', afterAction);

      };
    };
    root.addEventListener('keydown', escape);
    const observer = new MutationObserver(reveal);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['open','disabled','data-guide','hidden'] });
    reveal();
    // Keep the marker on a real control until an action or explicit dismissal.
    const timer = window.setTimeout(() => {
      if (!targetEl?.isConnected) {
        const place = root.querySelector<HTMLElement>('dialog[open] .ink-dialog-scroll') ?? stage.current;
        if (place) {
          const note = document.createElement('p');
          note.className = 'quest-receipt';
          note.role = 'status';
          note.textContent = '此处暂不可用，可返回仙途录重新查看';
          place.append(note);
          window.setTimeout(() => note.remove(), 3200);
        }
        dismiss();
      }
    }, 12000);
    return () => {
      observer.disconnect();
      root.removeEventListener('keydown', escape);
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, [shell, stage, request, clear]);
}
