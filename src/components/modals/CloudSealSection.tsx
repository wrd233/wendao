import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  cloudErrorMessage, generateSeal, getBinding, previewSeal, restoreSeal, unbindSeal, uploadSeal,
  type CloudHead, type CloudPreview,
} from '../../cloud/client';

type View =
  | { kind: 'home' | 'lookup' | 'rotate' | 'unbind' }
  | { kind: 'conflict' | 'overwrite'; head: CloudHead }
  | { kind: 'preview'; preview: CloudPreview };

function when(at: number, concise = false) {
  if (!at || at > 8.64e15) return '尚未落笔';
  const date = new Date(at);
  const pair = (value: number) => String(value).padStart(2, '0');
  const day = (date.getMonth() + 1) + '月' + date.getDate() + '日';
  const clock = pair(date.getHours()) + ':' + pair(date.getMinutes());
  return concise ? day + ' ' + clock + ':' + pair(date.getSeconds())
    : date.getFullYear() + '年' + day + ' ' + clock;
}

function ScrollCard({ title, record }: { title: string; record: CloudPreview['local'] }) {
  const { summary, updatedAt } = record;
  return <article className="jade-record">
    <h4>{title}</h4>
    <strong>{summary.realmName}</strong>
    <p>第 {summary.lifeNumber} 世 · 最高 {summary.bestWave} 层</p>
    <p>{summary.hasMeridianJournal ? '附脉修手记' : '无脉修手记'}</p>
    <small>{summary.deviceLabel}<br />
      <time dateTime={updatedAt ? new Date(updatedAt).toISOString() : undefined} title={when(updatedAt)}>
        {when(updatedAt, true)}
      </time>
    </small>
  </article>;
}

export function CloudSealSection({ onWriting }: { onWriting: (value: boolean) => void }) {
  const [binding, setBinding] = useState(getBinding);
  const [view, setView] = useState<View>({ kind: 'home' });
  const [query, setQuery] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const secret = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const first = useRef(true);
  const selectOnShow = useRef(false);

  // Never leave a revealed seal in a background tab or a dismissed drawer.
  useEffect(() => {
    function hide() {
      if (document.hidden) {
        setVisible(false);
        setQuery('');
      }
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      request.current?.abort();
      onWriting(false);
    };
  }, [onWriting]);

  useLayoutEffect(() => {
    if (!first.current) {
      const pane = heading.current?.closest('[data-local-scroll]');
      if (pane) pane.scrollTop = 0;
      heading.current?.focus({ preventScroll: true });
    }
    first.current = false;
  }, [view.kind]);

  useLayoutEffect(() => {
    if (visible && selectOnShow.current) {
      secret.current?.select();
      selectOnShow.current = false;
    }
  }, [visible]);

  useLayoutEffect(() => {
    if (note || busy) message.current?.scrollIntoView({ block: 'nearest' });
  }, [note, busy]);

  function go(next: View, message = '') {
    setVisible(false);
    setNote(message);
    setView(next);
  }

  function back() {
    setQuery('');
    go({ kind: 'home' });
  }

  async function run(message: string, write: boolean, task: (signal: AbortSignal) => Promise<void>) {
    if (request.current) return;
    const current = getBinding();
    if (current?.seal !== binding?.seal || current?.rev !== binding?.rev) {
      setBinding(current);
      setQuery('');
      go({ kind: 'home' }, '本机道印已有变化，请重新核对。');
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(message);
    setNote('');
    if (write) onWriting(true);
    try {
      await task(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        // Confirmations consume a one-use proof. A stale comparison must never be replayed.
        if (view.kind === 'preview' || view.kind === 'overwrite') go({ kind: 'home' }, cloudErrorMessage(error));
        else setNote(cloudErrorMessage(error));
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy('');
        if (write) onWriting(false);
      }
    }
  }

  function store(fresh: boolean, expectedRev?: number) {
    void run('正将此卷送入云阁…', true, async signal => {
      const seal = fresh ? generateSeal() : binding?.seal;
      if (!seal) return;
      const result = await uploadSeal(seal, fresh ? 0 : expectedRev, signal);
      if (signal.aborted) return;
      if (result.kind === 'conflict') {
        if (fresh) go({ kind: 'home' }, '这枚印已有主，未替换。请另结新印。');
        else go({ kind: 'conflict', head: result.head });
        return;
      }
      setBinding(getBinding());
      setQuery('');
      go({ kind: 'home' }, fresh ? '云阁已存，请将四词另存一处。' : '云阁已存。');
      setVisible(fresh && !document.hidden);
    });
  }

  function seek(seal: string) {
    void run('云中寻卷，稍候片刻…', false, async signal => {
      const preview = await previewSeal(seal, signal);
      if (signal.aborted) return;
      setQuery('');
      go({ kind: 'preview', preview });
    });
  }

  function forget() {
    void run('正解开本机道印…', true, async () => {
      unbindSeal();
      setBinding(getBinding());
      setQuery('');
      go({ kind: 'home' }, '已解开本机道印，云阁原卷仍在。');
    });
  }

  async function copy() {
    if (!binding || request.current) return;
    try {
      await navigator.clipboard.writeText(binding.seal);
      setNote('道印已复制，请勿转发给他人。');
    } catch {
      if (document.hidden) return;
      if (visible) secret.current?.select();
      else {
        selectOnShow.current = true;
        setVisible(true);
      }
      setNote('请长按或选中四词，手动复制。');
    }
  }

  const entering = !!query.trim();
  const home = view.kind === 'home';
  const ask = view.kind === 'lookup' || (home && !binding);
  const title = view.kind === 'preview' ? '两卷相对，择定再归山'
    : view.kind === 'conflict' ? '云阁已有较新一卷'
      : view.kind === 'overwrite' ? '以本机替换云卷？'
        : view.kind === 'rotate' ? '另结新印？'
          : view.kind === 'unbind' ? '解开本机道印？'
            : view.kind === 'lookup' ? '凭印寻卷'
              : binding ? '本机已结印' : '一印在手，异地续修';
  const cancel = <button type="button" className="jade-text" data-cloud="cancel" onClick={back}>暂且返回</button>;

  return <section className="jade-cloud" aria-label="云阁道印">
    <div className="jade-moon" data-scene={home ? 'home' : 'check'}>
      <h3 ref={heading} tabIndex={-1}>{title}</h3>
      {home && <p>{binding ? '上次存卷 · ' + when(binding.updatedAt) : '一卷修行，连同脉修手记，一并入云阁。'}</p>}
    </div>
    <fieldset className="jade-choices" disabled={!!busy}>
      {home && !binding && <div className="jade-init">
        <p>结印即存卷，云阁可见境界、世数等题签。四词留在本机，持印可读写，请勿外传。</p>
        <button type="button" disabled={entering} className={entering ? 'ink-action' : 'ink-primary'}
          data-cloud="create" onClick={() => store(true)}>结印存云阁</button>
      </div>}
      {home && binding && <>
        <div className="jade-private">
          <input data-cloud="secret" ref={secret} readOnly aria-label="本机四词道印" autoComplete="off"
            value={visible ? binding.seal : '•• · •• · •• · ••'} onFocus={event => event.currentTarget.select()} />
          <div className="jade-actions">
            <button type="button" data-cloud="reveal" className="jade-text" aria-pressed={visible}
              onClick={() => setVisible(!visible)}>{visible ? '收起道印' : '查看道印'}</button>
            <button type="button" data-cloud="copy" className="jade-text" onClick={() => void copy()}>复制道印</button>
          </div>
        </div>
        <p>仅在亲手存卷时上传。持印者能读写，请勿外传。</p>
        <div className="jade-actions">
          <button type="button" data-cloud="upload" className="ink-primary" onClick={() => store(false)}>存云阁</button>
          <button type="button" data-cloud="pull" className="ink-action" onClick={() => seek(binding.seal)}>寻回此卷</button>
        </div>
        <div className="jade-handles">
          <button type="button" data-cloud="lookup-toggle" className="jade-text" onClick={() => go({ kind: 'lookup' })}>换印寻卷</button>
          <button type="button" data-cloud="rotate" className="jade-text" onClick={() => go({ kind: 'rotate' })}>重结新印</button>
          <button type="button" data-cloud="unbind" className="jade-text" onClick={() => go({ kind: 'unbind' })}>解绑本机</button>
        </div>
      </>}
      {ask && <form className="jade-lookup" autoComplete="off" onSubmit={event => {
        event.preventDefault();
        if (query.trim()) seek(query);
      }}>
        <label htmlFor="jade-seal-input">已有道印，取回旧卷</label>
        <div>
          <input id="jade-seal-input" type="text" data-cloud="find-input" value={query}
            autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="none"
            maxLength={96} enterKeyHint="search" placeholder="输入或粘贴四词道印" onChange={event => {
              setQuery(event.target.value);
              setNote('');
            }} />
          <button type="submit" className={entering ? 'ink-primary' : 'ink-action'} data-cloud="find" disabled={!entering}>寻卷</button>
        </div>
        <p>{entering ? '寻卷只作对照，不会替换本机进度。' : '四词可连写，亦可用空格分开。先看两卷，再定去留。'}</p>
        {!home && cancel}
      </form>}
      {view.kind === 'preview' && <>
        <div className="jade-comparison" data-cloud="preview">
          <ScrollCard title="本机当前" record={view.preview.local} />
          <ScrollCard title="云阁此卷" record={view.preview.remote} />
        </div>
        <p>确认后先在「本地玉匣」备下旧卷，再换为云阁此卷，记下它的道印并重新入山。{binding && '若要换印，请先另存旧印。'}</p>
        <div className="jade-actions">
          {cancel}
          <button type="button" data-cloud="restore" className="ink-primary"
            onClick={() => void run('正留存旧卷，引云归山…', true, signal => restoreSeal(view.preview, signal))}>引云归卷</button>
        </div>
      </>}
      {(view.kind === 'conflict' || view.kind === 'overwrite') && binding && <>
        <div data-cloud="conflict"><ScrollCard title="云阁此卷" record={view.head} /></div>
        {view.kind === 'conflict' ? <>
          <p>两卷都还在。先看差别，再选要留下的那一卷。</p>
          <button type="button" data-cloud="view" className="ink-primary" onClick={() => seek(binding.seal)}>先看云阁那一卷</button>
          <button type="button" data-cloud="overwrite" className="ink-action save-destructive"
            onClick={() => go({ kind: 'overwrite', head: view.head })}>以本机覆盖云阁</button>
        </> : <>
          <p>云阁的这一卷将被替换，不能撤回。若它又有变化，仍会停笔等你核对。</p>
          <button type="button" data-cloud="confirm-overwrite" className="ink-action save-destructive"
            onClick={() => store(false, view.head.rev)}>确认覆盖云阁</button>
        </>}
        {cancel}
      </>}
      {(view.kind === 'rotate' || view.kind === 'unbind') && <>
        <p>{view.kind === 'rotate' ? '将以新印另存一卷，本机不再记住旧印。' : '本机将忘记此印，修行进度不变。'}
          旧印仍能取用旧卷。请先另存旧印，遗失后无法找回。</p>
        <div className="jade-actions">{cancel}
          {view.kind === 'rotate'
            ? <button type="button" data-cloud="confirm-rotate" className="ink-action" onClick={() => store(true)}>确认结印存卷</button>
            : <button type="button" data-cloud="confirm-unbind" className="ink-action save-destructive" onClick={forget}>确认解绑</button>}
        </div>
      </>}
    </fieldset>
    <p ref={message} data-cloud="status" role="status">{busy || note}</p>
  </section>;
}
