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
}

export function useReturnPath(view: ActiveView, sheet: SceneSheet | null, go: (view: ActiveView, sheet: SceneSheet | null) => void) {
  const [source, setSource] = useState<Source | null>(null);
  const memory = useRef(new Map<string, unknown>());
  const forget = useCallback(() => { setSource(null); memory.current.clear(); }, []);
  const remember = useCallback((target: SystemId) => {
    const label = sheet?.startsWith('shell:dao:') ? '阶碑' :
      sheet?.startsWith('market:slot:') ? '仙坊' : sheet && labels[sheet] ||
      (view === 'combat' && target !== 'combat' ? '挑战' : view === 'alchemy' && target === 'cave' ? '丹房' : null);
    if (!label) return;
    const dialog = document.querySelector('dialog[open]');
    const focus = dialog ? Array.from(dialog.querySelectorAll('button')).indexOf(document.activeElement as HTMLButtonElement) : -1;
    setSource({ view, sheet, label, focus, scroll: dialog?.querySelector('.ink-dialog-scroll')?.scrollTop ?? 0 });
  }, [view, sheet]);
  const back = source && { label: source.label, restore() {
    go(source.view, source.sheet);
    setSource(null);
    requestAnimationFrame(() => {
      const dialog = document.querySelector('dialog[open]');
      const scroll = dialog?.querySelector('.ink-dialog-scroll');
      if (scroll) scroll.scrollTop = source.scroll;
      const focus = dialog?.querySelectorAll('button')[source.focus] ?? document.querySelector<HTMLElement>('.arena-wrap button, #active-system');
      focus?.focus({ preventScroll: true });
    });
  } };
  return { remember, back, forget, memory };
}
