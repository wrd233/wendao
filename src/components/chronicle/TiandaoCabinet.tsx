import { useImperativeHandle, useLayoutEffect, useRef, useState, type DragEvent, type Ref } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { numeral } from '../../engine/chronicle/chronology';
import { worldYear } from '../../engine/chronicle/livesClock';
import { exportTiandao, herbGate, pendingTiandao, tiandaoShelf, type TiandaoArcPack, type TiandaoLetter } from '../../engine/chronicle/tiandaoProtocol';
import { PACK_BYTES } from '../../engine/chronicle/tiandaoRead';
import { useWorldStore } from '../../store/worldStore';
import { storySound } from './StoryRite';
import { directorPacket, makeTray, type Source } from './tiandaoIntake';
import { TiandaoShelf } from './TiandaoShelf';
import { TiandaoTheatre } from './TiandaoTheatre';
import { moodName, Vignette } from './TiandaoVignette';
import './TiandaoCabinet.css';

export function saveLocal(url: string, name: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export interface CabinetHandle { back: () => boolean }
type Page = { at: 'shelf' | 'paste' } | { at: 'manual'; text: string } |
  { at: 'cover'; pack: TiandaoArcPack; builtin: boolean } | { at: 'stage'; paper: TiandaoLetter };

function Cover({ pack, builtin }: { pack: TiandaoArcPack; builtin: boolean }) {
  const opening = pack.scenes[0];
  const mood = opening.mood ?? 'mist';
  return <article className="td-cover" data-book="cover" data-volume={pack.id} data-mood={mood}>
    <header className="td-landscape"><Vignette mood={mood} />
      <div><small>{builtin ? '山中藏卷' : '远来客卷'} · {numeral(pack.scenes.length)}幕</small>
        <h3>{pack.title}</h3><span>{moodName[mood]} · {opening.from}来书</span></div>
    </header>
    <div className="td-prologue">
      <h4>引子 · {opening.title}</h4>
      <p>{opening.body.split('\n')[0]}</p>
    </div>
  </article>;
}

export function TiandaoCabinet({ ref, onBack }: { ref: Ref<CabinetHandle>; onBack: () => void }) {
  const pane = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pad = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLButtonElement>(null);
  const copyId = useRef(0);
  const origin = useRef({ scroll: 0, action: '', volume: '' });
  const [tray] = useState(() => makeTray(useWorldStore.getState));
  const [page, show] = useState<Page>({ at: 'shelf' });
  const [notice, setNotice] = useState<{ ok: boolean; message: string; author?: boolean } | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState('');
  const [folded, fold] = useState(false);
  const at = page.at;
  // The world keeps playing. Listen to the actual gates, not every idle tick.
  useWorldStore(useShallow(s => [
    s.tiandao, worldYear(s), s.reincarnationCount, s.realmIndex, s.lifeDoctrine, s.pendingDestinyChoices,
    s.lives?.students, s.lives?.history, s.lives?.kingFloor, s.lifeDefeatedMasters, s.arenaPactClears,
    s.towerPeakWave, s.towerManualFirstClears, s.bazaar.ghost, s.bazaar.gathering,
    s.alchemy.signatures, s.alchemy.mastered, herbGate(s), s.trials.activeId,
  ]));
  const volumes = at === 'shelf' ? tiandaoShelf(useWorldStore.getState()) : [];

  useLayoutEffect(() => () => { tray.discard(); copyId.current++; }, [tray]);
  useLayoutEffect(() => {
    const paper = pane.current;
    if (!paper || at === 'stage') return;
    paper.scrollTop = at === 'shelf' ? origin.current.scroll : 0;
    if (at === 'paste' && folded) {
      preview.current?.focus({ preventScroll: true });
    } else if (at === 'paste' || at === 'manual') {
      pad.current?.focus({ preventScroll: true });
      if (at === 'manual') pad.current?.select();
    } else {
      const { action, volume } = origin.current;
      const target = at === 'shelf' && action
        ? Array.from(paper.querySelectorAll<HTMLElement>('[data-book]')).find(node =>
          node.dataset.book === action && (!volume || node.dataset.volume === volume)) : null;
      (target ?? paper).focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'nearest' });
    }
  }, [at, folded]);

  function remember(action: string, volume = '') {
    origin.current = { scroll: pane.current?.scrollTop ?? 0, action, volume };
  }
  function back() {
    if (at === 'shelf' && !busy) return false;
    tray.discard();
    copyId.current++;
    setPasted('');
    fold(false);
    setNotice(null);
    setBusy(false);
    setDrag(false);
    show({ at: 'shelf' });
    return true;
  }
  useImperativeHandle(ref, () => ({ back }));

  function complain(message: string) {
    setNotice({ ok: false, message });
    pane.current?.scrollTo(0, 0);
  }
  async function review(source: Source) {
    copyId.current++;
    setBusy(true);
    setNotice(null);
    const result = await tray.inspect(source);
    if (!result) return;
    setBusy(false);
    if (!result.ok) return complain(result.message);
    show({ at: 'cover', pack: result.pack, builtin: result.builtin });
  }
  function confirm() {
    if (page.at !== 'cover') return;
    const result = tray.confirm();
    if (!result.ok) return complain(result.message);
    origin.current = { scroll: 0, action: 'volume', volume: page.pack.id };
    setPasted('');
    fold(false);
    setNotice(result);
    show({ at: 'shelf' });
    storySound('seal');
  }
  function read(id: string) {
    if (busy) return;
    const paper = pendingTiandao(useWorldStore.getState(), undefined, id);
    if (!paper) return complain('这一封还在路上。');
    copyId.current++;
    remember('volume', id);
    setNotice(null);
    show({ at: 'stage', paper });
    storySound('open');
  }

  function takeDraft() {
    copyId.current++;
    try {
      const summary = exportTiandao(useWorldStore.getState());
      const url = URL.createObjectURL(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }));
      try { saveLocal(url, '长生录·天机底稿.json'); }
      finally { window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
      setNotice({ ok: true, author: true, message: '底稿已备好，请过目后再交给旁人。' });
    } catch {
      complain('未能取出底稿，稍后再试。');
    }
  }
  async function copyPacket() {
    remember('director');
    const ticket = ++copyId.current;
    let text: string;
    try { text = directorPacket(useWorldStore.getState()); }
    catch { return complain('未能取出底稿，稍后再试。'); }
    setNotice(null);
    try {
      // Invoke synchronously inside the click, while the browser still grants
      // clipboard access. Never read the clipboard or contact another service.
      await navigator.clipboard.writeText(text);
      if (ticket === copyId.current) setNotice({ ok: true, author: true, message: '已复制。请贴到能读本作设定的对话。' });
    } catch {
      if (ticket === copyId.current) show({ at: 'manual', text });
    }
  }

  const accepts = (at === 'shelf' || at === 'paste') && !busy;
  function drop(event: DragEvent) {
    event.preventDefault();
    setDrag(false);
    if (!accepts) return;
    const files = event.dataTransfer.files;
    if (files.length > 1) return complain('一次只看一卷，请分开放下。');
    if (at === 'shelf') remember('import');
    if (files.length) void review({ file: files[0] });
    else void review({ text: event.dataTransfer.getData('text/plain') });
  }
  const noticeLine = busy ? <p role="status" className="td-note">展卷中…</p> :
    notice && <p className="td-note" data-book="notice" role={notice.ok ? 'status' : 'alert'}>{notice.message}</p>;

  return <>
    <div ref={pane} className="td-cabinet" data-td-pane={at} data-book="drop" data-local-scroll tabIndex={-1}
      data-drag={drag} aria-label="天机阁" onDrop={drop}
      onDragOver={event => {
        event.preventDefault();
        event.dataTransfer.dropEffect = accepts ? 'copy' : 'none';
        if (accepts) setDrag(true);
      }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDrag(false);
      }}
      onPaste={event => {
        if (!accepts || at !== 'shelf') return;
        const text = event.clipboardData.getData('text/plain');
        if (!text.trim()) return;
        event.preventDefault();
        remember('paste');
        void review({ text });
      }}>
      {page.at === 'shelf' ? <>
        <div className="td-studio">
          <section aria-label="请人续写">
            <div><button type="button" data-book="director" disabled={busy} onClick={copyPacket}>复制天道创作包</button>
              <button type="button" data-book="draft" disabled={busy} onClick={takeDraft}>导出底稿</button></div>
            {notice?.author ? noticeLine : <p>只摘修行见闻，连同请托一并复制，不代寄。</p>}
          </section>
          <section aria-label="收一卷">
            <div>
              <button type="button" data-book="paste" disabled={busy} onClick={() => {
                remember('paste');
                copyId.current++;
                setNotice(null);
                show({ at: 'paste' });
              }}>粘贴来卷</button>
              <input ref={input} data-book="file" type="file" accept=".json,application/json" hidden
                aria-label="选取篇章" onChange={event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void review({ file });
                }} />
              <button type="button" data-book="import" disabled={busy} onClick={() => {
                remember('import');
                input.current?.click();
              }}>选取文件</button>
            </div>
            <p>也可拖入一卷。先看卷封，再定去留。</p>
          </section>
        </div>
        {!notice?.author && noticeLine}
        <TiandaoShelf volumes={volumes} onRead={read} onTake={original => {
          remember('builtin', original.id);
          void review({ original });
        }} />
      </> : page.at === 'cover' ? <>
        {noticeLine}<Cover pack={page.pack} builtin={page.builtin} />
      </> : page.at === 'stage' ? <TiandaoTheatre key={page.paper.token} paper={page.paper} onBack={back}
        onNext={paper => show({ at: 'stage', paper })} /> : <div className="td-desk">
        {noticeLine}
        {page.at === 'paste' && folded ? <div className="td-folded" data-book="folded" data-mood="mist">
          <div className="td-landscape" role="status">
            <Vignette mood="mist" />
            <div><h3>来卷已在案头</h3><p>先看卷封，再定去留。</p></div>
          </div>
          <div>
            <button type="button" data-book="unfold" disabled={busy} onClick={() => fold(false)}>查看原文</button>
            <button type="button" data-book="clear" disabled={busy} onClick={() => {
              setPasted('');
              setNotice(null);
              fold(false);
            }}>清空重贴</button>
          </div>
        </div> : <>
          <h3>{page.at === 'paste' ? '粘贴来卷' : '请手动复制'}</h3>
          <p>{page.at === 'paste' ? '把收到的全文粘在这里。看过卷封，点头才收入匣中。' :
            '未能直接复制。请全选下方的请托与底稿，复制后交给天道导演。'}</p>
        </>}
        {page.at === 'paste' ? <textarea ref={pad} data-book="paste-text" aria-label="来卷全文"
          hidden={folded} readOnly={busy}
          spellCheck={false} autoComplete="off" autoCapitalize="off" autoCorrect="off" data-local-scroll
          placeholder="在此粘贴全文，或将文件拖到纸上" value={pasted}
          onChange={event => {
            const text = event.target.value;
            if (text.length > PACK_BYTES) { setPasted(''); complain('此卷过长，未曾收入。'); return; }
            setNotice(null);
            setPasted(text);
            if (text.trim() && (event.nativeEvent as InputEvent).inputType === 'insertFromPaste') fold(true);
          }}/> : page.at === 'manual' && <textarea ref={pad} data-book="director-manual" aria-label="天道创作包"
            data-local-scroll readOnly value={page.text} onFocus={event => event.target.select()} />}
      </div>}
    </div>
    {at !== 'stage' && <footer className="cs-footer td-footer">
      {at === 'shelf' && !busy ? <button type="button" data-book="back" onClick={onBack}>‹ 返回书中</button> :
        <button type="button" data-book="cancel" onClick={back}>{at === 'cover' ? '暂不收卷' : '‹ 回天机阁'}</button>}
      {at === 'paste' && <button type="button" ref={preview} data-book="preview" className="cs-primary"
        disabled={busy || !pasted.trim()} onClick={() => void review({ text: pasted })}>先看卷封</button>}
      {at === 'cover' && <button type="button" className="cs-primary" data-book="confirm" onClick={confirm}>收入匣中</button>}
      {at === 'manual' && <button type="button" className="cs-primary" data-book="select"
        onClick={() => { pad.current?.focus(); pad.current?.select(); }}>全选</button>}
    </footer>}
  </>;
}
