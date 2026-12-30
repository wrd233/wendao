import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { GlossaryId } from '../../data/glossary';
import type { SystemId } from '../../types/game';
import type { SceneSheet } from '../layout/sceneRouting';

export interface ActiveGlossary {
  entryId: GlossaryId;
  history: GlossaryId[];
  anchorRect: { top: number; bottom: number; left: number; right: number; width: number; height: number } | null;
}

interface GlossaryContextValue {
  active: ActiveGlossary | null;
  openTerm: (entryId: GlossaryId, trigger?: HTMLElement | null) => void;
  openNestedTerm: (entryId: GlossaryId) => void;
  goBack: () => void;
  closeTerm: () => void;
  restoreTriggerFocus: () => void;
  navigateToSystem: (system: SystemId) => void;
  openQuickSheet: (sheet: SceneSheet) => void;
}

const GlossaryContext = createContext<GlossaryContextValue | null>(null);

export function useGlossary() {
  return useContext(GlossaryContext);
}

export function GlossaryProvider({
  onNavigate,
  onOpenSheet,
  children,
}: {
  onNavigate: (system: SystemId) => void;
  onOpenSheet: (sheet: SceneSheet) => void;
  children: ReactNode;
}) {
  const [active, setActive] = useState<ActiveGlossary | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const openTerm = useCallback((entryId: GlossaryId, trigger?: HTMLElement | null) => {
    triggerRef.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const rect = trigger?.getBoundingClientRect();
    setActive({
      entryId,
      history: [],
      anchorRect: rect ? {
        top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width, height: rect.height,
      } : null,
    });
  }, []);

  const openNestedTerm = useCallback((entryId: GlossaryId) => {
    setActive((current) => current ? {
      ...current,
      entryId,
      history: [...current.history, current.entryId],
    } : { entryId, history: [], anchorRect: null });
  }, []);

  const goBack = useCallback(() => {
    setActive((current) => {
      if (!current || !current.history.length) return null;
      const previous = current.history[current.history.length - 1];
      return { ...current, entryId: previous, history: current.history.slice(0, -1) };
    });
  }, []);

  const closeTerm = useCallback(() => {
    setActive(null);
  }, []);

  const restoreTriggerFocus = useCallback(() => {
    const trigger = triggerRef.current;
    triggerRef.current = null;
    if (trigger && trigger.isConnected) {
      trigger.focus({ preventScroll: true });
    }
  }, []);

  const navigateToSystem = useCallback((system: SystemId) => {
    triggerRef.current = null;
    setActive(null);
    onNavigate(system);
  }, [onNavigate]);

  const openQuickSheet = useCallback((sheet: SceneSheet) => {
    triggerRef.current = null;
    setActive(null);
    onOpenSheet(sheet);
  }, [onOpenSheet]);

  const value = useMemo<GlossaryContextValue>(() => ({
    active,
    openTerm,
    openNestedTerm,
    goBack,
    closeTerm,
    restoreTriggerFocus,
    navigateToSystem,
    openQuickSheet,
  }), [active, openTerm, openNestedTerm, goBack, closeTerm, restoreTriggerFocus, navigateToSystem, openQuickSheet]);

  return <GlossaryContext.Provider value={value}>{children}</GlossaryContext.Provider>;
}
