import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useInkScene } from '../../../audio/useInkScene';
import { inkSynth } from '../../../audio/inkSynth';
import { numeral, yearLabel } from '../../../engine/chronicle/chronology';
import { readStars, starAction, starWait, STAR_SIGNS } from '../../../engine/starDao';
import type { StarAct, StarBook, StarCommand, StarPrediction } from '../../../engine/starDao/model';
import { useWorldStore } from '../../../store/worldStore';
import type { SystemId } from '../../../types/game';
import { useSceneUi } from '../../layout/SceneUi';
import { InkDialog } from '../../modals/InkDialog';
import { OmenDesk } from './StarOmenDesk';
import { OmenMark, OmenMoon } from './StarOmenArt';
import { OmenReading, StarTrace } from './StarOmenReading';
import { StarInvitation, StarJournal } from './StarJournal';

// A failed chapter download must not unmount the game or touch the saved
// prediction. The player can close a slow book or retry it in place.
function OpenPlay({ act, onClose }: { act: StarAct; onClose: () => void }) {
  const [Theatre, show] = useState<typeof import('./StarTheatre')['default'] | null>(null);
  const [failure, failed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let closed = false;
    void import('./StarTheatre').then(
      module => { if (!closed) show(() => module.default); },
      () => { if (!closed) failed(true); },
    );
    return () => { closed = true; };
  }, [attempt]);

  if (Theatre) return <Theatre act={act} onClose={onClose} />;
  return <InkDialog sheetId="star:curtain" title="观星手记" onClose={onClose}>
    <div className="omen-curtain">
      {failure ? <>
        <p role="alert">这一折没能展开。手记还在，待网络通畅再试。</p>
        <button type="button" data-retry-theatre className="ink-primary" onClick={() => {
          failed(false);
          retry(n => n + 1);
        }}>再展一次</button>
      </> : <p role="status">灯下展卷…</p>}
    </div>
  </InkDialog>;
}
const roads = {
  garden: { to: 'cave', label: '去看灵田' },
  kiln: { to: 'alchemy', label: '去丹房' },
  tower: { to: 'combat', label: '去锁妖塔' },
} as const;

function Waiting({ book, pending, reveal, depart }: {
  book: StarBook;
  pending: StarPrediction;
  reveal: () => void;
  depart: (where?: SystemId) => void;
}) {
  const ready = useWorldStore(s => starWait(s, book).ready);
  const note = useWorldStore(s => starWait(s, book).note);
  const sign = STAR_SIGNS.find(s => s.id === pending.sign);
  const road = sign && roads[sign.id];
  const unlocked = useWorldStore(s => road && s.unlockedSystems.includes(road.to));
  return <>
    <div className="omen-banner">
      <div>
        <h3 role="status">{ready ? '有回音了' : '星断已立'}</h3>
        <p>{note}</p>
      </div>
      <OmenMoon eclipse={ready && pending.round === 1} />
    </div>
    <StarTrace record={pending} />
    {sign && <p className="omen-hidden">{sign.title}签　{sign.note}</p>}
    <div className="omen-controls">
      <button type="button" className="ink-action" onClick={() => depart()}>归山修行</button>
      {ready
        ? <button type="button" className="ink-primary" data-omen-reveal onClick={reveal}>揭晓星断</button>
        : road && unlocked
          ? <button type="button" className="ink-primary" onClick={() => depart(road.to)}>{road.label}</button>
          : <p>照常修行，回来再看。</p>}
    </div>
  </>;
}

interface ObservatoryProps {
  initial: 'omens' | 'journal';
  onClose: () => void;
}

function Observatory({ initial, onClose }: ObservatoryProps) {
  useInkScene('stars');
  const book = useWorldStore(readStars);
  const { returnToHub, navigateTo } = useSceneUi();
  const [journal, showJournal] = useState(initial === 'journal');
  const [act, play] = useState<StarAct | null>(null);
  const [openRound, setOpenRound] = useState<number | null>(null);
  const [struck, strike] = useState(false);
  const [error, warn] = useState('');
  const page = useRef<HTMLDivElement>(null);
  const reading = book.entries.find(e => e.round === openRound);
  const crossing = reading?.verdict === 'refuted' && !struck;
  const { pending } = book;
  const round = pending?.round ?? reading?.round ?? book.total + 1;

  useLayoutEffect(() => {
    const leaf = page.current;
    if (!leaf) return;
    leaf.closest('.ink-dialog-scroll')?.scrollTo(0, 0);
    leaf.focus({ preventScroll: true });
  }, [journal, pending?.round, openRound, struck]);

  function commit(command: StarCommand) {
    const ok = useWorldStore.getState().chronicleAction(s => starAction(s, command));
    if (!ok) {
      const { saveStatus } = useWorldStore.getState();
      warn(saveStatus === 'stale' ? '别处已添新页。请重新入山，免得覆盖旧字。'
        : saveStatus !== 'ready' ? '这页没能留住，请查看存档后再试。'
        : '眼下未能写成。请稍后再试，或重看两景。');
      return;
    }
    warn('');
    inkSynth.play({ kind: command.type === 'predict' ? 'seal' : 'unroll' });
    if (command.type === 'reveal' && pending) {
      setOpenRound(pending.round);
      strike(false);
    }
  }

  function closePlay() {
    play(null);
    // The invitation goes away on first reading. On replay its button stays.
    // Let the native theatre dialog close before restoring keyboard focus.
    requestAnimationFrame(() => {
      const leaf = page.current;
      if (!leaf?.isConnected || !leaf.closest('dialog[open]') || leaf.querySelector('dialog[open]')) return;
      const target = leaf.querySelector<HTMLButtonElement>('[data-star-act="' + act + '"]')
        ?? leaf.querySelector<HTMLButtonElement>('[data-omen-next]') ?? leaf;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
    });
  }

  function turn() {
    warn('');
    showJournal(!journal);
    inkSynth.play({ kind: 'page' });
  }

  function depart(where?: SystemId) {
    onClose();
    if (where) navigateTo(where);
    else returnToHub();
  }

  return <InkDialog sheetId="star:observatory" wide title={journal ? '观星手记' : '观兆推演台'} onClose={onClose}>
    <div ref={page} className="omen-folio" data-view={journal ? 'journal' : 'omens'} tabIndex={-1}>
      <div className="omen-nav">
        <span>{journal ? '卷中三折' : '第' + numeral(round) + '观'}
          {journal ? book.total > 0 && ' · ' + numeral(book.total) + '次观候'
            : reading ? ' · ' + yearLabel(reading.year) : pending ? ' · ' + yearLabel(pending.year) : ' · 望气'}</span>
        <button type="button" onClick={turn} data-omen-turn>{journal ? '观兆推演台' : '观星手记'}　›</button>
      </div>

      {book.damaged ? <p role="alert">旧页已有缺损。请先找回完好的存档，原字暂且不动。</p> : <>
        {/* Turning to the journal must not discard the two places still on the desk. */}
        {!pending && !reading && <div className="omen-page" hidden={journal}>
          <OmenDesk book={book} commit={commit} />
        </div>}
        {journal ? <StarJournal book={book} play={play} toLaws={() => depart('laws')} returnToDesk={turn} />
          : <>
            {pending && <Waiting book={book} pending={pending} depart={depart}
              reveal={() => commit({ type: 'reveal', revision: book.revision })} />}
            {reading && <>
              <h3 className="omen-find">{crossing ? '应期未错。错的是哪一句？'
                : reading.verdict === 'refuted' ? '旧说划去，日子留着。' : '应期如约，且记这一回。'}</h3>
              <OmenReading entry={reading} crossing={crossing} />
              {crossing && <div className="omen-window" aria-hidden="true">
                {reading.round === 1 ? <OmenMoon eclipse /> : <OmenMark id={reading.omens[1].id} />}
              </div>}
              {crossing && <div className="omen-controls">
                <p>只划去所疑，留下原断。</p>
                <button type="button" className="ink-primary" data-omen-strike onClick={() => {
                  strike(true);
                  inkSynth.play({ kind: 'draw' });
                }}>划去旧解</button>
              </div>}
            </>}
            {error && <p role="alert">{error}</p>}
            {!crossing && <StarInvitation book={book} play={play} />}
            {reading && !crossing && <div className="omen-controls">
              <button type="button" className="ink-action" onClick={onClose}>回星盘</button>
              <button type="button" className="ink-primary" data-omen-next onClick={() => {
                setOpenRound(null);
                inkSynth.play({ kind: 'page' });
              }}>再观两处</button>
            </div>}
          </>}
        {act && <OpenPlay key={act} act={act} onClose={closePlay} />}
      </>}
    </div>
  </InkDialog>;
}

export function StarObservatory(props: ObservatoryProps) {
  const epoch = useWorldStore(s => s.saveEpoch);
  return <Observatory key={epoch} {...props} />;
}
