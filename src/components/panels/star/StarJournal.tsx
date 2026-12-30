import { useState } from 'react';
import { starPlays } from '../../../data/starDao/dramaIndex';
import { lawName } from '../../../data/starDao/laws';
import { numeral, yearLabel } from '../../../engine/chronicle/chronology';
import { activeLaws } from '../../../engine/lawEngine';
import { starActStatus } from '../../../engine/starDao';
import type { StarAct, StarBook } from '../../../engine/starDao/model';
import { useWorldStore } from '../../../store/worldStore';
import { OmenReading } from './StarOmenReading';

const scenes = { well: '雪夜无月，井中有声。', ferry: '雨打船篷，岸上有人等。', river: '一滴井水，千里回书。' };

const acts: readonly StarAct[] = ['well', 'ferry', 'river'];

type DramaProps = {
  book: StarBook;
  play: (act: StarAct) => void;
};

export function StarInvitation({ book, play }: DramaProps) {
  const act = acts.find(id => starActStatus(book, id) === 'ready');
  if (!act) return null;
  return <button type="button" className="omen-invitation" onClick={() => play(act)} data-star-act={act}>
    <span>新折可读</span>
    <b>{starPlays[act].title}</b>
    <span aria-hidden="true">展卷　›</span>
  </button>;
}

function ActLeaves({ book, play }: DramaProps) {
  return <section aria-label="星修三折" className="omen-acts">
    {acts.map((id, index) => {
      const { title, hint, choices } = starPlays[id];
      const status = starActStatus(book, id);
      const choice = book.choices[id];
      const verb = status === 'read' ? '重温' : status === 'ready' ? '展卷' : '待续';
      return <button key={id} type="button" data-star-act={id} data-act-state={status}
        disabled={status === 'locked'} onClick={() => play(id)} aria-label={verb + '《' + title + '》'}>
        <span className="omen-order">第{numeral(index + 1)}折</span>
        <span>
          <b>{title}</b>
          <small>{choice !== undefined ? choices[choice] : status === 'ready' ? scenes[id] : hint}</small>
        </span>
        <em>{verb}</em>
      </button>;
    })}
  </section>;
}

function LawFootprints({ book, toLaws }: { book: StarBook; toLaws: () => void }) {
  const open = useWorldStore(s => s.unlockedSystems.includes('laws'));
  const wearing = useWorldStore(s => activeLaws(s).map(law => law.id).join(','));
  const known = useWorldStore(s => s.daoEvidence.verifiedLaws);
  const linked = new Set([...book.entries.flatMap(entry => entry.lawIds), ...(book.olderLaws ?? [])]);
  const studied = wearing.split(',').filter(id => id && linked.has(id));
  const witnessed = studied.filter(id => known?.includes(id));
  if (!linked.size) return null;
  return <div className="omen-law">
    <div>
      <h4>星律与外环</h4>
      <p>{studied.length ? '在位相应　' + studied.map(lawName).join('、') :
        '与' + [...linked].map(lawName).join('、') + '相照，尚未入位。'}</p>
      {witnessed.length > 0 && <p>亲身见过　{witnessed.map(lawName).join('、')}</p>}
    </div>
    {open && <button type="button" onClick={toLaws}>看法则</button>}
  </div>;
}

export function StarJournal({ book, play, toLaws, returnToDesk }: DramaProps & {
  toLaws: () => void;
  returnToDesk: () => void;
}) {
  const [opened, setOpened] = useState<number | null>(book.entries[0]?.round ?? null);
  return <div className="omen-book">
    <ActLeaves book={book} play={play} />
    <LawFootprints book={book} toLaws={toLaws} />
    <section aria-label="旧日观候" className="omen-leaves">
      <h3>观候旧页</h3>
      {book.pending && <button type="button" onClick={returnToDesk} className="omen-unfinished">
        <span>{book.pending.omens.map(o => o.title).join(' · ')}</span><b>回看星断　›</b>
      </button>}
      {!book.entries.length && !book.pending && <p>先看两处风物。今夜写下的，来日自有对照。</p>}
      {!!book.folded && <p className="omen-folded">
        另有{numeral(book.folded)}次旧观，归作一笺。{book.olderLaws?.length
          ? '所照星律：' + book.olderLaws.map(lawName).join('、') + '。' : ''}
      </p>}
      {book.entries.map(entry => {
        const expanded = opened === entry.round;
        return <div key={entry.round} className="omen-leaf">
          <button type="button" aria-expanded={expanded} onClick={() => setOpened(expanded ? null : entry.round)}>
            <span>{yearLabel(entry.year)} · 第{numeral(entry.round)}观</span>
            <b>{entry.title}</b>
            <small>{expanded ? '合页' : '展读'}</small>
          </button>
          {expanded && <OmenReading entry={entry} />}
        </div>;
      })}
    </section>
  </div>;
}
