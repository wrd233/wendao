import { useCallback, useRef, useState } from 'react';
import type { ActiveView } from '../../App';
import type { SystemId } from '../../types/game';
import type { SceneSheet } from './sceneRouting';

const labels: Record<string, string> = {
  'shell:daobody': '行囊', 'shell:gates': '破境', 'shell:story': '仙途录', 'combat:prepare': '备战',
  'laws:income': '法则',
};
interface Source {
  view: ActiveView;
  sheet: SceneSheet | null;
  label: string;
  scroll: number;
  focus: number;
  control?: string;
}

export function useReturnPath(view: ActiveView, sheet: SceneSheet | null, go: (view: ActiveView, sheet: SceneSheet | null) => void) {
  const [source, setSource] = useState<Source | null>(null);
  const memory = useRef(new Map<string, unknown>());
  const forget = useCallback(() => { setSource(null); memory.current.clear(); }, []);
  const remember = useCallback((target: SystemId) => {
    const label = sheet?.startsWith('shell:dao:') ? '阶碑' :
      sheet?.startsWith('gear:relic:') ? '鉴兵' :
      sheet?.startsWith('codex:entry:') ? '仙录' :
      sheet?.startsWith('clones:job:') ? '分身' :
      sheet?.startsWith('market:slot:') ? '仙坊' : sheet && labels[sheet] ||
      (view === 'combat' && target !== 'combat' ? '挑战' : view === 'alchemy' && target === 'cave' ? '丹房' : null);
    if (!label) return;
    const dialog = document.querySelector('dialog[open]');
    const focus = dialog ? Array.from(dialog.querySelectorAll('button')).indexOf(document.activeElement as HTMLButtonElement) : -1;
    const trigger = dialog?.querySelectorAll('button')[focus];
    setSource({ view, sheet, label, focus, control: trigger?.ariaLabel || trigger?.innerText, scroll: dialog?.querySelector('.ink-dialog-scroll')?.scrollTop ?? 0 });
  }, [view, sheet]);
  const currentKey = typeof view === 'string' ? view : view.system;
  const sourceKey = source ? (typeof source.view === 'string' ? source.view : source.view.system) : null;
  const back = source && (sourceKey !== currentKey || source.sheet !== sheet) ? { label: source.label, restore() {
    go(source.view, source.sheet);
    setSource(null);
    const restore = () => {
      const dialog = source.sheet ? document.querySelector(`dialog[open][data-sheet="${CSS.escape(source.sheet)}"]`) : null;
      if (source.sheet && !dialog) return false;
      const scroll = dialog?.querySelector('.ink-dialog-scroll');
      if (scroll) scroll.scrollTop = source.scroll;
      const buttons = Array.from(dialog?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
      const focus = buttons.find(button => (button.ariaLabel || button.innerText) === source.control) ??
        (source.sheet==='shell:story' ? dialog?.querySelector<HTMLButtonElement>('[data-current-task] button:enabled, .story-sheet-tabs [aria-pressed=true]') : buttons[source.focus]) ?? document.querySelector<HTMLElement>('.arena-wrap button, #active-system');
      focus?.focus({ preventScroll: true });
      if (focus && scroll && !scroll.contains(focus)) return true;
      if (focus && scroll && (focus.getBoundingClientRect().top < scroll.getBoundingClientRect().top || focus.getBoundingClientRect().bottom > scroll.getBoundingClientRect().bottom))
        focus.scrollIntoView({block:'nearest'});
      return true;
    };
    requestAnimationFrame(() => {
      if (restore()) return;
      const observer = new MutationObserver(() => { if (restore()) observer.disconnect(); });
      observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
      window.setTimeout(() => observer.disconnect(), 3000);
    });
  } } : null;
  return { remember, back, forget, memory };
}
