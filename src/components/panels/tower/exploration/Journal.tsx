import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { inscription, scrolls } from '../../../../data/exploration';
import { lifeLabel, yearLabel } from '../../../../engine/chronicle/chronology';
import { SCROLLS, type Act, type ScrollId, type explorationView } from '../../../../engine/exploration';
import { POOL_READINGS, TOWER_DISCOVERIES } from '../../../../engine/towerClues';

type View = ReturnType<typeof explorationView>;
export type Bookmark = { id: ScrollId; top?: number; act?: Act; opened?: string[] };
export type Recall = NonNullable<View['core']>;

function Imprint({ memory, read }: { memory: Recall; read: () => void }) {
  const { id, act, choice, witness, year } = memory;
  const mark = inscription(id, act, choice);
  return <article className="xe-imprint">
    <small>{lifeLabel(witness.life)} · 天地{yearLabel(year)}</small>
    <h4>{mark.title}</h4>
    <small>那年所选 · {mark.label}</small>
    <p>{mark.text}</p>
    <div><span><i>物</i>{mark.token}</span>
      <button type="button" onClick={read} data-recall={act} aria-label={'重温 · ' + mark.title}>重温此幕</button>
    </div>
  </article>;
}

/** The journal and the theatre take turns occupying the top layer.
 * A bookmark restores the exact slip and scroll position after a replay. */
export function Journal({ bookmark, view, turn, recall, close, warning }: {
  bookmark: Bookmark; view: View; turn: (next: Bookmark) => void;
  recall: (memory: Recall, top: number, opened: string[]) => void; close: () => void; warning: string;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const { id } = bookmark;
  const page = scrolls[id];
  const poolRumor = id === 'pool' && view.history.includes('echo') && (
    !view.history.includes('frost') ? '识得丹火，不妨来潭心再看一眼。' :
    !view.history.includes('root') ? '筑基之后，再探碑下流水。' :
    !view.history.includes('return') ? '习过剑，或过十层，回看梅枝。' : ''
  );
  const notes = id === 'pool' ? TOWER_DISCOVERIES.filter(key => view.history.includes(key)).map(key => POOL_READINGS[key])
    : page.spots.filter((_,i) => view.spots[i].seen);

  function remember(memory: Recall) {
    const leaf = body.current!;
    const opened = Array.from(leaf.querySelectorAll('details[open] summary'), s => s.textContent ?? '');
    recall(memory, leaf.scrollTop, opened);
  }
  useLayoutEffect(() => {
    const dialog = drawer.current!;
    dialog.showModal();
    if (bookmark.act) dialog.querySelector<HTMLButtonElement>('[data-recall="' + bookmark.act + '"]')?.focus({preventScroll:true});
    return () => dialog.close();
  }, []);
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = bookmark.top ?? 0;
  }, [bookmark]);
  return createPortal(<dialog ref={drawer} className="xe-book" aria-label="奇遇因果录"
    onKeyDown={e => e.stopPropagation()}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <section>
      <header><h3>奇遇因果录</h3><button type="button" data-journal="close" onClick={close}>合卷</button></header>
      <nav aria-label="因果录分卷">{SCROLLS.map(key =>
        <button key={key} type="button" aria-pressed={key === id} data-journal-tab={scrolls[key].floor}
          onClick={() => turn({id:key})}>{scrolls[key].name}</button>)}</nav>
      {warning && <p role="status">{warning}</p>}
      <div className="xe-leaf" ref={body} data-local-scroll tabIndex={0}>
        {view.core && <Imprint memory={view.core} read={() => view.core && remember(view.core)} />}
        {view.deep && <Imprint memory={view.deep} read={() => view.deep && remember(view.deep)} />}
        {(!view.deep || poolRumor) && <aside>
          <h4>风闻</h4>
          {!view.deep && <p>{!view.unlocked ? '过第' + page.floor + '层' + (id === 'star' ? '，或至化神' : '') + '，再来翻这一卷。' :
            view.ready === 'deep' ? page.revisit : view.ready === 'core' ? page.summons :
            view.core ? page.rumor : page.whisper}</p>}
          {poolRumor && <p>{poolRumor}</p>}
        </aside>}
        {notes.length > 0 && <section className="xe-traces">
          <h4>旧迹</h4>
          {notes.map(note => <details key={note.title} open={bookmark.opened?.includes(note.title)}>
            <summary>{note.title}</summary><p>{note.result}</p>
          </details>)}
        </section>}
        {!notes.length && <p className="xe-blank">此页尚白。</p>}
      </div>
    </section>
  </dialog>, document.body);
}
