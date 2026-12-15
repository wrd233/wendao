import { useEffect, useRef, useState } from 'react';
import { worldYear } from '../../engine/chronicle/livesClock';
import { exportTiandao, installTiandao, tiandaoShelf } from '../../engine/chronicle/tiandaoProtocol';
import { PACK_BYTES } from '../../engine/chronicle/tiandaoRead';
import { useWorldStore } from '../../store/worldStore';

export function saveLocal(url: string, name: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

const mood = { ready: '有信待拆', waiting: '尚待机缘', finished: '篇终' };

export function TiandaoCabinet({ onStory }: { onStory: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const ticket = useRef(0);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  // Loading a volume must not subscribe the entire book to the idle tick.
  useWorldStore(s => s.tiandao);
  useWorldStore(worldYear);
  const volumes = tiandaoShelf(useWorldStore.getState());
  const next = volumes.find(v => v.status === 'ready');
  const shelf = volumes.filter(v => v !== next);
  useEffect(() => () => { ticket.current++ }, []);

  async function openFile(file: File) {
    const own = ++ticket.current;
    const epoch = useWorldStore.getState().saveEpoch;
    setPending(true);
    setNotice(null);
    try {
      if (file.size > PACK_BYTES) {
        setNotice({ ok: false, text: '此卷过长，未曾收入。' });
        return;
      }
      const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
      if (ticket.current !== own) return; // Reader has closed the cabinet.
      const current = useWorldStore.getState();
      if (epoch !== current.saveEpoch) {
        setNotice({ ok: false, text: '已换了一册，请重新选卷。' });
        return;
      }
      const result = installTiandao(current, raw);
      if (!result.ok) {
        setNotice({ ok: false, text: result.message });
        return;
      }
      const accepted = current.chronicleAction(s => s === current ? result.patch : null);
      setNotice(accepted ? { ok: true, text: result.message } :
        { ok: false, text: '眼下不能收卷，稍后再试。' });
    } catch {
      if (ticket.current === own) setNotice({ ok: false, text: '纸上字迹难辨，未曾收入。' });
    } finally {
      if (ticket.current === own) setPending(false);
    }
  }

  function takeDraft() {
    try {
      const summary = exportTiandao(useWorldStore.getState());
      const url = URL.createObjectURL(new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' }));
      try { saveLocal(url, '长生录·天机底稿.json') }
      finally { window.setTimeout(() => URL.revokeObjectURL(url), 1000) }
    } catch {
      setNotice({ ok: false, text: '未能取出底稿，稍后再试。' });
    }
  }

  return (
    <section className="cs-cabinet" aria-label="天机">
      <h3>天机</h3>
      <p>山中自有故事。若请人续写，可先带走一份底稿，再把写好的篇章收入匣中。</p>
      <p className="cs-note">底稿只摘录修行、师门与旧物等见闻。请先过目，再交给旁人。此处不代寄。</p>
      <div className="cs-tools">
        <button data-book="draft" onClick={takeDraft}>导出底稿</button>
        <input ref={input} data-book="file" type="file" accept=".json,application/json" hidden
          aria-label="选取篇章" onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void openFile(file);
          }} />
        <button data-book="import" className="cs-primary" disabled={pending} onClick={() => input.current?.click()}>
          {pending ? '展卷中…' : '导入天机'}
        </button>
      </div>
      {notice && <p key={ticket.current} className="cs-notice" role={notice.ok ? 'status' : 'alert'}>{notice.text}</p>}
      {next && <button className="cs-letter" data-book="read" onClick={onStory}>
        <span>{next.title}</span>拆信
      </button>}
      {shelf.length > 0 && <ul className="cs-shelf" aria-label="匣中篇章">
        {shelf.map(v => <li key={v.id}><span>{v.title}</span><small>{mood[v.status]}</small></li>)}
      </ul>}
    </section>
  );
}
