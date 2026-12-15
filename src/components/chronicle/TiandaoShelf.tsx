import { BUILTIN_ARCS } from '../../data/tiandaoArcs';
import { lifeLabel, numeral, yearLabel } from '../../engine/chronicle/chronology';
import type { tiandaoShelf } from '../../engine/chronicle/tiandaoProtocol';
import { moodName, Vignette } from './TiandaoVignette';

type Volume = ReturnType<typeof tiandaoShelf>[number];
interface ShelfProps {
  volumes: Volume[];
  onRead: (id: string) => void;
  onTake: (arc: typeof BUILTIN_ARCS[number]) => void;
}

function VolumeRow({ volume, onRead }: { volume: Volume; onRead: ShelfProps['onRead'] }) {
  const { id, title, history, status, builtin, reason, next } = volume;
  const last = history.at(-1);
  const weather = volume.mood ?? last?.mood ?? 'mist';

  return <article className="td-volume" data-book="volume" data-volume={id} data-band={status}
    data-mood={weather} tabIndex={-1} aria-label={title}>
    <header>
      <h4>{title}</h4>
      <small>{builtin ? '山藏' : '客卷'} · {last ? '已读' + numeral(history.length) + '幕' : '初卷'}</small>
    </header>
    {last && <p>上回「{last.label}」</p>}
    {status === 'waiting' && <strong>{reason}</strong>}
    {status === 'ready' && <button data-book="read" type="button" onClick={() => onRead(id)}>
      <span>第{numeral(history.length + 1)}幕 · {next}</span><b>{last ? '续读' : '拆信'} ›</b>
    </button>}
    {last && <details onToggle={event => {
      const row = event.currentTarget.closest('.td-volume');
      const pane = event.currentTarget.closest('[data-td-pane]');
      if (event.currentTarget.open && pane && row) {
        pane.scrollTop += row.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8;
      }
    }}>
      <summary data-book="previous">{status === 'finished' ? '重温此卷' : '回看前事'}</summary>
      <ol>
        {history.map((step, n) => <li key={n}>
          <small>{lifeLabel(step.life)} · 天地{yearLabel(step.year)}</small>
          <p>第{numeral(n + 1)}幕　{step.title} · {step.label}</p>
          {step.text && <p>{step.text}</p>}
        </li>)}
      </ol>
    </details>}
  </article>;
}

/** Scene count is the size of the work, not a progress denominator: two
 * paths can be of different lengths. Never enumerate the road not taken. */
export function TiandaoShelf({ volumes, onRead, onTake }: ShelfProps) {
  const originals = BUILTIN_ARCS.filter(a => !volumes.some(v => v.id === a.id && v.builtin));
  const reading = volumes.some(v => v.status !== 'finished');

  function band(status: Volume['status'], label: string) {
    const group = volumes.filter(v => v.status === status);
    return group.length ? <section aria-label={label} className="td-band">
      <h3>{label}<small>　{numeral(group.length)}卷</small></h3>
      {group.map(v => <VolumeRow key={v.id} volume={v} onRead={onRead} />)}
    </section> : null;
  }

  return <>
    <div className="td-rack" data-split={reading && !!originals.length}>
      {reading && <div>
        {band('ready', '有信待拆')}
        {band('waiting', '静候机缘')}
      </div>}
      {originals.length > 0 && <section className="td-band" aria-label="山中藏卷">
        <h3>山中藏卷<small>　任选一卷，先看引子</small></h3>
        <div className="td-originals">
          {originals.map(arc => <button type="button" className="td-original" key={arc.id}
            data-book="builtin" data-volume={arc.id} data-mood={arc.cover} onClick={() => onTake(arc)}>
            <span className="td-landscape"><Vignette mood={arc.cover} /></span>
            <span className="td-tie">
              <b>{arc.title}</b>
              <small>{moodName[arc.cover]} · {numeral(arc.count)}幕</small>
              <span>{arc.teaser}</span>
            </span>
          </button>)}
        </div>
      </section>}
    </div>
    {band('finished', '旧卷架')}
  </>;
}
