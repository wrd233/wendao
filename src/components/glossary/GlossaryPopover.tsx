import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, LockKeyhole, Sparkles } from 'lucide-react';
import { GLOSSARY, type GlossaryId } from '../../data/glossary';
import { evaluateGameCave } from '../../engine/caveGrid';
import { glossaryQuickSheet, readGlossaryStatus, SYSTEM_LABELS } from '../../engine/glossaryEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import { useGlossary } from './GlossaryContext';
import { TermText } from './TermText';

const QUICK_SHEET_LABELS = {
  'shell:daobody': '查看道体玉简',
  'shell:temper': '前往丹田淬体',
  'shell:chests': '开启岁华匣',
} as const;

export function GlossaryPopover() {
  const glossary = useGlossary();
  const active = glossary?.active ?? null;
  const state = useGameStore();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  const entry = active ? GLOSSARY[active.entryId] : null;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !active) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    const updatePosition = () => {
      if (window.innerWidth <= 704 || !active.anchorRect) {
        setCoords(null);
        return;
      }
      const rect = dialog.getBoundingClientRect();
      const cardW = rect.width || 352;
      const cardH = rect.height || 240;
      const margin = 12;
      const gap = 8;
      const preferredLeft = active.anchorRect.left + active.anchorRect.width / 2 - cardW / 2;
      const left = Math.max(margin, Math.min(window.innerWidth - cardW - margin, preferredLeft));
      const spaceAbove = active.anchorRect.top - margin;
      const spaceBelow = window.innerHeight - active.anchorRect.bottom - margin;
      let top: number;
      if (spaceAbove >= cardH + gap || spaceAbove >= spaceBelow) {
        top = Math.max(margin, active.anchorRect.top - cardH - gap);
      } else {
        top = Math.min(window.innerHeight - cardH - margin, active.anchorRect.bottom + gap);
      }
      setCoords({ top: Math.round(top), left: Math.round(left) });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
    };
  }, [active]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !active) return;
    return () => {
      if (dialog.open) dialog.close();
      glossary?.restoreTriggerFocus();
    };
  }, [Boolean(active), glossary]);

  if (!glossary || !active || !entry) return null;

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const statusReading = readGlossaryStatus(state, stats, cave, entry);
  const systemUnlocked = state.unlockedSystems.includes(entry.system);
  const quickSheet = glossaryQuickSheet(entry);
  const systemName = SYSTEM_LABELS[entry.system];
  const style: CSSProperties | undefined = coords
    ? { top: `${coords.top}px`, left: `${coords.left}px`, margin: 0 }
    : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-glossary-popover={entry.id}
      className={`glossary-popover ink-panel ${coords ? 'is-anchored' : ''}`}
      style={style}
      onCancel={(event) => {
        event.preventDefault();
        glossary.closeTerm();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) glossary.closeTerm();
      }}
    >
      <div className="glossary-popover-inner">
        <header className="glossary-popover-header">
          <div className="glossary-popover-title">
            {active.history.length > 0 && (
              <button
                type="button"
                className="glossary-back"
                onClick={glossary.goBack}
                aria-label={`返回上一词条：${GLOSSARY[active.history[active.history.length - 1]].term}`}
              >
                <ArrowLeft size={14} aria-hidden="true" />
              </button>
            )}
            <BookOpen size={15} className="glossary-book-icon" aria-hidden="true" />
            <h2 id={titleId}>{entry.term}</h2>
            <span className="ink-tag">{systemName}</span>
          </div>
          <button type="button" className="ink-close glossary-close" onClick={glossary.closeTerm} aria-label="关闭词条百科">×</button>
        </header>

        <div className="glossary-popover-body">
          <p className="glossary-summary">
            <TermText text={entry.summary} exclude={entry.id as GlossaryId} nested />
          </p>

          {statusReading && (
            <div className="glossary-status num-tabular" role="status">
              <span className="glossary-section-label"><Sparkles size={12} aria-hidden="true" />当前状态</span>
              <p>{statusReading}</p>
            </div>
          )}

          <div className="glossary-gain">
            <span className="glossary-section-label">如何提升</span>
            <p><TermText text={entry.howToGain} exclude={entry.id as GlossaryId} nested /></p>
          </div>

          <div className="glossary-actions">
            {quickSheet && !(entry.id === 'myriadDeduce' && state.unlockedSystems.includes('talents')) && (
              <button
                type="button"
                className="ink-primary glossary-jump"
                onClick={() => glossary.openQuickSheet(quickSheet)}
              >
                {QUICK_SHEET_LABELS[quickSheet]} <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            )}
            {entry.id === 'myriadDeduce' && state.unlockedSystems.includes('talents') ? (
              <button
                type="button"
                className="ink-primary glossary-jump"
                onClick={() => glossary.navigateToSystem('talents')}
              >
                前往星盘燃念悟道 <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            ) : systemUnlocked ? (
              <button
                type="button"
                className={quickSheet ? 'ink-action glossary-jump' : 'ink-primary glossary-jump'}
                onClick={() => glossary.navigateToSystem(entry.system)}
              >
                前往{systemName} <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <span className="glossary-locked">
                <LockKeyhole size={13} aria-hidden="true" /> {systemName}尚未解锁
              </span>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
