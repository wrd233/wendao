import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { GLOSSARY, type GlossaryEntry } from '../../data/glossary';
import { evaluateGameCave } from '../../engine/caveGrid';
import { glossaryDestination, readGlossaryBadge } from '../../engine/glossaryEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { useWorldStore } from '../../store/worldStore';
import { useGlossary } from './GlossaryContext';
import { RichRuleText } from './RichRuleText';
import './glossaryPopover.css';

function LiveBadge({ entry }: { entry: GlossaryEntry }) {
  // Let the clock tick without repainting the card. For stock counts and
  // simple flags we never have to evaluate the whole cave or combat stats.
  const reading = useWorldStore(state => {
    let cached: ReturnType<typeof evaluateGameCave> | undefined;
    return readGlossaryBadge(state, entry, {
      get cave() { return cached ??= evaluateGameCave(state); },
      get stats() { return computeDerivedStats(state, this.cave); },
    });
  });
  if (!reading) return null;
  return <span className="glossary-status num-tabular" aria-live="off">
    <RichRuleText text={reading} />
  </span>;
}

export function GlossaryPopover() {
  const glossary = useGlossary();
  const active = glossary?.active ?? null;
  const restoreFocus = glossary?.restoreTriggerFocus;
  const systems = useWorldStore(s => s.unlockedSystems);
  const pending = useWorldStore(s => !!s.pendingCuratedPick);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [coords, setCoords] = useState<{ top: number; left: number }>();
  const entry = active ? GLOSSARY[active.entryId] : null;
  const open = !!entry;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      restoreFocus?.();
    };
  }, [open, restoreFocus]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !active) return;
    const updatePosition = () => {
      const anchor = active.anchorRect;
      if (window.matchMedia('(max-width: 44rem)').matches || !anchor) {
        setCoords(undefined);
        return;
      }
      const { width, height } = dialog.getBoundingClientRect();
      const fit = (n: number, max: number) => Math.max(12, Math.min(n, max - 12));
      const above = anchor.top - height - 8;
      const below = anchor.bottom + 8;
      const available = window.innerHeight - height;
      const top = above >= 12 ? above : below <= available - 12 ? below : available / 2;
      const beside = anchor.right + 8 + width <= window.innerWidth - 12 ? anchor.right + 8 : anchor.left - width - 8;
      const left = above < 12 && below > available - 12 ? beside : anchor.left + (anchor.width - width) / 2;
      setCoords({ top: Math.round(fit(top, available)), left: Math.round(fit(left, window.innerWidth - width)) });
    };
    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    observer.observe(dialog);
    window.addEventListener('resize', updatePosition);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updatePosition);
    };
  }, [active]);

  if (!glossary || !active || !entry) return null;
  const destination = glossaryDestination(entry, systems, pending);
  const previous = active.history.at(-1);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      data-glossary-popover={entry.id}
      className={`glossary-popover ink-leaf${coords ? ' is-anchored' : ''}`}
      style={coords}
      onCancel={event => { event.preventDefault(); glossary.closeTerm(); }}
      onClick={event => { if (event.target === event.currentTarget) glossary.closeTerm(); }}
    >
      <div className="ink-leaf-paper">
        <header>
          {previous && <button type="button" className="glossary-back" onClick={glossary.goBack}
            aria-label={`返回上一词条：${GLOSSARY[previous].term}`}><ArrowLeft size={18} aria-hidden="true" /></button>}
          <div className="ink-leaf-heading">
            <h2 id={titleId}>{entry.term}</h2>
            {entry.readingKey && <LiveBadge entry={entry} />}
          </div>
          <button type="button" className="glossary-close" onClick={glossary.closeTerm} aria-label="关闭词条百科">×</button>
        </header>

        <div className="ink-leaf-body" data-local-scroll>
          <div id={descriptionId}>
            <p className="glossary-summary"><RichRuleText text={entry.summary} /></p>
            <p className="glossary-gain"><RichRuleText text={entry.howToGain} /></p>
          </div>
          {destination.kind === 'locked' ? (
            <span className="glossary-locked">{destination.label}</span>
          ) : (
            <button type="button" className="glossary-jump" onClick={() => {
              if (destination.kind === 'sheet') glossary.openQuickSheet(destination.target);
              else glossary.navigateToSystem(destination.target);
            }}>
              {destination.label} <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
