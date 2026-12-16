import { lawName } from '../../../data/starDao/laws';
import { yearLabel } from '../../../engine/chronicle/chronology';
import type { OmenId, StarEntry, StarPrediction } from '../../../engine/starDao/model';

// A third selection changes the comparison, not the landmark being watched.
export function pickOmen(pair: readonly OmenId[], id: OmenId): OmenId[] {
  if (pair.includes(id)) return pair.filter(item => item !== id);
  return [...pair.slice(0, 1), id];
}

export function StarTrace({ record, crossed = false }: {
  record: StarPrediction;
  crossed?: boolean;
}) {
  return <div className="omen-trace">
    <div className="omen-observations">
      {record.omens.map(omen => <p key={omen.id}>
        <b>{omen.title}</b>{omen.note}
      </p>)}
    </div>
    <dl className="omen-papers">
      <div><dt>所断</dt><dd>{record.guess.prediction}</dd></div>
      <div>
        <dt>{crossed ? '已划去' : '所疑'}</dt>
        <dd>{crossed ? <del>{record.guess.explanation}</del> : record.guess.explanation}</dd>
      </div>
    </dl>
  </div>;
}

/** Both the reading desk and every historical leaf show the original observations.
 * `crossing` holds the last lines back for a brush stroke, never another write. */
export function OmenReading({ entry, crossing = false }: {
  entry: StarEntry;
  crossing?: boolean;
}) {
  const broken = entry.verdict === 'refuted';
  return <article className="omen-reading" data-omen-result={entry.verdict}>
    <StarTrace record={entry} crossed={broken && !crossing} />
    <div className="omen-seen">
      <p className="omen-caption">{yearLabel(entry.yearEnd)} · 亲见</p>
      <p>{entry.observation}</p>
      <p className="omen-origin"><span>{entry.signReceived ? '星签来信' : '候时'}</span>{entry.evidence}</p>
    </div>
    {!crossing && <div className="omen-learning">
      <h4>{entry.title}</h4>
      <p>{entry.insight}</p>
      {entry.hidden && <p className="omen-hidden">夹页小笺　{entry.hidden}</p>}
      {entry.echo && <p className="omen-postscript">{entry.echo}</p>}
      {entry.lawIds.length > 0 && <p className="omen-postscript">
        星律所照　{entry.lawIds.map(lawName).join('、')}
      </p>}
    </div>}
  </article>;
}
