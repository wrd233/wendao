import type { GearSubTabId } from '../../data/fiveDomainsContract';
import { evaluateDomainTabs } from '../../engine/disclosureEngine';
import type { GameState, SystemId } from '../../types/game';
import { sheetBelongsToScene, type SceneSheet } from '../layout/sheetRouting';

export type AppViewId = 'hub' | 'world' | SystemId;
export type EscapeAction = 'ignore' | 'open-world' | 'close-world-scroll' | 'return-to-hub';

/**
 * Single source of truth for whether Immortal Mountain ('hub') is legally accessible.
 * Matches FiveDomainDock disclosure (F50, R2 Foundation, reborn, or mountain history).
 */
export function isMountainHubUnlocked(state: GameState): boolean {
  return evaluateDomainTabs(state).some((tab) => tab.spec.id === 'mountain' && tab.unlocked);
}

/**
 * Detects any open modal surface in the DOM, including native <dialog open>,
 * ARIA modal dialogs, and PracticeRoom's [data-practice-active="true"] overlay.
 */
export function hasBlockingModalInDom(doc: Pick<Document, 'querySelector'> | null | undefined): boolean {
  if (!doc) return false;
  return !!doc.querySelector('dialog[open], [role="dialog"][aria-modal="true"], [data-practice-active="true"]');
}

/**
 * Detects whether the zero-write PracticeRoom (心镜演武) is mounted.
 */
export function isPracticeRoomActive(doc: Pick<Document, 'querySelector'> | null | undefined): boolean {
  return !!doc?.querySelector('[data-practice-active="true"]');
}

/**
 * G0 / K10 guard: while PracticeRoom or the opening prologue is active,
 * background visibility/pageshow resumes must NOT settle or mutate the primary save.
 */
export function shouldSettleBackgroundResume(opts: {
  prologueActive: boolean;
  practiceActive: boolean;
}): boolean {
  return !opts.prologueActive && !opts.practiceActive;
}

/**
 * G0 / R09 guard: resolve top-level Escape key navigation without ever leaking
 * the hidden Immortal Mountain shell at F0..F49 or escaping through an active modal/battle.
 */
export function resolveEscapeAction(input: {
  activeView: AppViewId;
  hasWorldVisit: boolean;
  worldScrollOpen: boolean;
  hasActiveOverlay: boolean;
  mountainUnlocked: boolean;
}): EscapeAction {
  if (input.activeView === 'hub' || input.hasActiveOverlay) return 'ignore';
  if (input.hasWorldVisit) return 'open-world';
  if (input.activeView === 'world' && input.worldScrollOpen) return 'close-world-scroll';
  if (input.activeView === 'arena' || input.activeView === 'school') return 'open-world';
  if (!input.mountainUnlocked) return 'ignore';
  return 'return-to-hub';
}

/**
 * Resolves the safe fallback target when returnToHub() is invoked.
 * Never enters 'hub' before Immortal Mountain is unlocked.
 */
export function resolveReturnToHubView(
  activeView: AppViewId,
  state: GameState,
): 'world' | 'hub' | 'combat' {
  if (activeView === 'arena' || activeView === 'school') return 'world';
  return isMountainHubUnlocked(state) ? 'hub' : 'combat';
}

/**
 * S1 §6-7 routing guard: Armory embeds forge/refining/annals tabs under activeView === 'gear'.
 * Ensure sub-hall sheets (e.g. refining:affixes, refining:payment) are not silently dropped.
 */
export function sheetBelongsToActiveView(
  sheet: SceneSheet | null,
  activeView: AppViewId,
  armoryGearTab: GearSubTabId,
): boolean {
  if (!sheet) return false;
  if (sheet.startsWith('shell:')) return true;
  if (activeView === 'hub' || activeView === 'world') return false;
  if (sheetBelongsToScene(sheet, activeView)) return true;
  if (activeView === 'gear') {
    if (armoryGearTab === 'inscribe' && sheet.startsWith('refining:')) return true;
    if (armoryGearTab === 'forge' && sheet.startsWith('forge:')) return true;
    if (armoryGearTab === 'annals' && sheet.startsWith('annals:')) return true;
  }
  return false;
}
