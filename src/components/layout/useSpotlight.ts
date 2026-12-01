import { useEffect, type RefObject } from 'react';
import type { QuestRoute } from '../../engine/questEngine';
import type { SceneSheet } from './sceneRouting';

export type SpotlightRequest = QuestRoute & { sheet: SceneSheet | null; epoch: number };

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
    if (!request || !root) return;
    let cleanup: (() => void) | undefined;
    const dismiss = () => clear(request);
    // Prolong the guide through the control's own handler, including native pickers.
    const afterAction = () => window.setTimeout(dismiss);
    const afterClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element && event.target.closest('input, select'))) afterAction();
    };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss(); };
    const reveal = () => {
      const surface = request.sheet
        ? root.querySelector(`dialog[open][data-sheet="${CSS.escape(request.sheet)}"]`)
        : stage.current;
      const target = surface?.querySelector<HTMLElement>(`[data-guide="${CSS.escape(request.anchor)}"]`);
      if (!target) return;
      observer.disconnect();
      target.classList.add('guide-spotlight');
      target.dataset.guideHint = request.hint;
      revealInList(target);
      const control = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]';
      (target.matches(control) ? target : target.querySelector<HTMLElement>(control))?.focus({ preventScroll: true });
      target.addEventListener('click', afterClick);
      target.addEventListener('change', afterAction);
      target.addEventListener('keydown', escape);
      cleanup = () => {
        target.classList.remove('guide-spotlight');
        delete target.dataset.guideHint;
        target.removeEventListener('click', afterClick);
        target.removeEventListener('change', afterAction);
        target.removeEventListener('keydown', escape);
      };
    };
    const observer = new MutationObserver(reveal);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    reveal();
    const timer = window.setTimeout(dismiss, 7600);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, [shell, stage, request, clear]);
}
