import { lazy, Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type AlbumEntry, type Biography, openBook } from '../../engine/chronicle/biography';
import { lifeLabel, yearLabel } from '../../engine/chronicle/chronology';
import { worldYear } from '../../engine/chronicle/livesClock';
import { useWorldStore } from '../../store/worldStore';
import { InkDialog } from '../modals/InkDialog';
import { paintFerry, paintSeal } from './ChroniclePainting';
import { saveLocal, TiandaoCabinet, type CabinetHandle } from './TiandaoCabinet';
import './chronicle.css';
import type { OpeningProps } from './OpeningPrologue';
import './OpeningPrologueBook.css';

const OpeningPrologue = lazy<React.ComponentType<OpeningProps>>(() => import('./OpeningPrologue').catch(() => ({
  default: () => <span role="alert">山雪未散，重入仙山再看。</span>,
})));

const tabs = { bio: '本世小传', people: '故人谱', objects: '传世物', lands: '山河纪' } as const;
type Tab = keyof typeof tabs;
const blanks = {
  people: '尚无故人入卷。山中若有人来叩门，且听听来意。',
  objects: '此处只记传给旁人的旧物。佩在身侧的，不急着入卷。',
  lands: '山中初日，松风未歇。',
};

function Ferry({ leaf }: { leaf: Biography }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext('2d');
    if (!c) return;
    let last = 0;
    function draw() {
      if (!canvas.clientWidth) return;
      const h = Math.round(Math.min(2200, Math.max(330, 1080 * canvas.clientHeight / canvas.clientWidth)));
      if (h === last) return;
      last = h;
      canvas.width = 1080;
      canvas.height = h;
      paintFerry(c!, canvas.width, h, leaf.life);
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [leaf.life]);
  return <figure className="cs-ferry">
    <canvas ref={ref} aria-hidden="true" />
    <figcaption>{leaf.title}</figcaption>
  </figure>;
}

function Portrait({ leaf }: { leaf: Biography }) {
  const [listening, revisit] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const returnToBook = useCallback(() => {
    revisit(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }, []);
  return <article className="cs-portrait" data-book-life={leaf.life}>
    <Ferry leaf={leaf} />
    <div className="cs-essay" data-local-scroll tabIndex={0}>
      <header>
        <h3>{leaf.label}</h3><span>{leaf.period}</span>
        <button className="cs-revisit" type="button" ref={trigger} data-book="opening"
          aria-label="重温初入" onClick={() => revisit(true)}>重温初入</button>
        {listening && <Suspense fallback={<span role="status">挑灯中…</span>}>
          <OpeningPrologue replay onClose={returnToBook} />
        </Suspense>}
      </header>
      {leaf.paragraphs.map((p, index) =>
        <p key={index} data-book={leaf.hasMotive && index === 0 ? 'motive' : undefined}>{p}</p>)}
      {leaf.postscript && <aside>{leaf.postscript}</aside>}
    </div>
  </article>;
}

function Album({ tab, entries, turn, numbers }: {
  tab: Exclude<Tab, 'bio'>; entries: AlbumEntry[]; turn: (n: number) => void; numbers: Set<number>;
}) {
  return <section className="cs-album" aria-label={tabs[tab]} data-local-scroll tabIndex={0}>
    {!entries.length && <p className="cs-blank">{blanks[tab]}</p>}
    {entries.map((e, i) => <article key={i}>
      <div className="cs-from">
        {e.year && <span>{yearLabel(e.year)}</span>}
        {numbers.has(e.life) ? <button onClick={() => turn(e.life)}>
          {lifeLabel(e.life)}<span aria-hidden="true">↗</span>
        </button> : <span>{lifeLabel(e.life)}</span>}
      </div>
      <div>
        <h3>{e.title}</h3>
        {e.subtitle && <small>{e.subtitle}</small>}
        <p>{e.text}</p>
        {e.later && <aside>{e.later}
          {e.laterLife && e.laterLife !== e.life && numbers.has(e.laterLife) &&
            <button onClick={() => turn(e.laterLife!)}>翻到{lifeLabel(e.laterLife)} ↗</button>}
        </aside>}
      </div>
    </article>)}
  </section>;
}

function Seal({ leaf, back }: { leaf: Biography; back: () => void }) {
  const [preview, setPreview] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const paper = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { paper.current?.scrollTo(0, 0) }, [expanded]);
  useLayoutEffect(() => {
    let stopped = false;
    let url: string | undefined;
    const canvas = document.createElement('canvas');
    try {
      if (!paintSeal(canvas, leaf)) setFailed(true);
      else canvas.toBlob(blob => {
        if (stopped) return;
        if (!blob) { setFailed(true); return }
        url = URL.createObjectURL(blob);
        setPreview(url);
      }, 'image/png');
    } catch { setFailed(true) }
    return () => {
      stopped = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [leaf]);
  return <>
    <div className="cs-preview" data-local-scroll ref={paper}>
      {failed ? <p role="alert">未能拓下此页，稍后再试。</p> : preview ?
        <button className="cs-print" data-enlarged={expanded} aria-pressed={expanded}
          aria-label={expanded ? '收起画幅' : '展开画幅'} onClick={() => setExpanded(!expanded)}>
          <img src={preview} alt={leaf.label + ' · 长生印 · ' + leaf.title} />
        </button> : <p role="status">落印中…</p>}
    </div>
    <div className="cs-footer">
      <button data-book="back" onClick={back}>返回书中</button>
      <button data-book="zoom" disabled={!preview} onClick={() => setExpanded(!expanded)}
        aria-pressed={expanded}>{expanded ? '全幅' : '细看'}</button>
      <button data-book="save" className="cs-primary" disabled={!preview}
        onClick={() => preview && saveLocal(preview, '长生印·' + leaf.label + '·' + leaf.title + '.png')}>保存长图</button>
    </div>
  </>;
}

type Screen = 'book' | 'tiandao' | 'seal';
interface BookProps {
  initial?: Exclude<Screen, 'seal'>;
  onClose: () => void;
  onStory: () => void;
}

export default function ChronicleBook({ onClose, initial = 'book' }: BookProps) {
  const epoch = useWorldStore(s => s.saveEpoch);
  const cabinet = useRef<CabinetHandle>(null);
  const stories = useWorldStore(s => s.tiandao);
  const year = useWorldStore(worldYear);
  const life = useWorldStore(s => s.reincarnationCount) + 1;
  const [screen, show] = useState<Screen>(initial);
  const [tab, choose] = useState<Tab>('bio');
  const [number, select] = useState(life);
  const [print, setPrint] = useState<Biography>();
  // One reading, one snapshot. Background work may continue while a page is
  // being read; it must not replace a scroll already offered for download.
  const book = useMemo(() => openBook(useWorldStore.getState()), [epoch, year, life, stories]);
  const index = book.pages.findIndex(p => p.life === number);
  const at = index < 0 ? book.pages.length - 1 : index;
  const leaf = book.pages[at];
  const view = useRef<HTMLDivElement>(null);
  const previous = useRef<Screen>(initial);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = screen;
    if (from === screen) return;
    // The cabinet takes its own focus, including keyboard paste on arrival.
    if (screen === 'seal') view.current?.focus({ preventScroll: true });
    if (screen === 'book') view.current?.querySelector<HTMLButtonElement>('[data-book="' + from + '"]')?.focus({ preventScroll: true });
  }, [screen]);
  useLayoutEffect(() => {
    // Repeated native cancel events need not be cancelable in Chromium.
    // Consume Escape for inner leaves *before* the dialog is asked to close.
    if (screen === 'book') return;
    const dialog = view.current?.closest('dialog');
    function leafKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      if (event.repeat) return;
      if (screen !== 'tiandao' || !cabinet.current?.back()) show('book');
    }
    dialog?.addEventListener('keydown', leafKey);
    return () => dialog?.removeEventListener('keydown', leafKey);
  }, [screen]);

  function turn(n: number) { select(n); choose('bio') }
  function back() {
    if (screen === 'tiandao' && cabinet.current?.back()) return;
    show('book');
  }
  const title = screen === 'seal' ? '长生印' : screen === 'tiandao' ? '天机阁' : '长生录';
  return <InkDialog title={title} eyebrow={'天地 · ' + yearLabel(year)}
    sheetId="chronicle:book" wide onClose={screen === 'book' ? onClose : back}>
    <div className="cs-reader" data-screen={screen} ref={view} tabIndex={-1}>
      {screen === 'seal' && print ? <Seal leaf={print} back={back} /> :
        screen === 'tiandao' ? <TiandaoCabinet ref={cabinet} key={epoch} onBack={back} /> : <>
          <nav className="cs-tabs" aria-label="长生录分卷">
            {(Object.keys(tabs) as Tab[]).map(k => <button key={k} data-book={k}
              aria-pressed={k === tab} onClick={() => choose(k)}>{tabs[k]}</button>)}
          </nav>
          {tab === 'bio' ? <Portrait key={leaf.life} leaf={leaf} /> :
            <Album key={tab} tab={tab} entries={book[tab]} turn={turn} numbers={new Set(book.pages.map(p => p.life))} />}
          <footer className="cs-footer">
            <button data-book="tiandao" onClick={() => show('tiandao')}>天机阁</button>
            {tab === 'bio' ? <>
              <div className="cs-pager">
                <button data-book="prev" disabled={at === 0} onClick={() => turn(book.pages[at - 1].life)}>
                  <span aria-hidden="true">‹ </span>前一世
                </button>
                <button data-book="next" disabled={at === book.pages.length - 1} onClick={() => turn(book.pages[at + 1].life)}>
                  后一世<span aria-hidden="true"> ›</span>
                </button>
              </div>
              <button className="cs-primary" data-book="seal" onClick={() => { setPrint(leaf); show('seal') }}>长生印</button>
            </> : <button onClick={() => turn(leaf.life)}>回到{leaf.label}</button>}
          </footer>
        </>}
    </div>
  </InkDialog>;
}
