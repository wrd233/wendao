import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  cloudErrorMessage, generateSeal, getBinding, previewSeal, restoreSeal, unbindSeal, uploadSeal,
  type CloudHead, type CloudPreview,
} from '../../cloud/client';
import { Action, JadeControl } from '../system';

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
  return (
    <article className="wd-cloud-record">
      <h4>{title}</h4>
      <strong>{summary.realmName}</strong>
      <p className="wd-num">第 {summary.lifeNumber} 世 · 最高 {summary.bestWave} 层</p>
      <p>{summary.hasMeridianJournal ? '附脉修手记' : '无脉修手记'}</p>
      <small>
        {summary.deviceLabel}
        <br />
        <time dateTime={updatedAt ? new Date(updatedAt).toISOString() : undefined} title={when(updatedAt)}>
          {when(updatedAt, true)}
        </time>
      </small>
    </article>
  );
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

  function go(next: View, msg = '') {
    setVisible(false);
    setNote(msg);
    setView(next);
  }

  function back() {
    setQuery('');
    go({ kind: 'home' });
  }

  async function run(msg: string, write: boolean, task: (signal: AbortSignal) => Promise<void>) {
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
    setBusy(msg);
    setNote('');
    if (write) onWriting(true);
    try {
      await task(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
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

  const busyDisabled = !!busy;
  const cancelBtn = (
    <Action
      tone="link"
      size="compact"
      verb="暂且返回"
      state={busyDisabled ? 'disabled' : 'idle'}
      dataAttrs={{ 'data-cloud': 'cancel' }}
      onIntent={back}
    />
  );

  return (
    <section className="wd-settings-pane" aria-label="云阁道印">
      <div className="wd-cloud-banner" data-scene={home ? 'home' : 'check'}>
        <h3 ref={heading} tabIndex={-1}>{title}</h3>
        {home && (
          <p className="wd-settings-sub">
            {binding ? '上次存卷 · ' + when(binding.updatedAt) : '一卷修行，连同脉修手记，一并入云阁。'}
          </p>
        )}
      </div>

      <div className="wd-settings-pane wd-settings-group" role="group" aria-label="云阁操作" aria-disabled={busyDisabled}>
        {home && !binding && (
          <div className="wd-settings-card">
            <p className="wd-t2">结印即存卷，云阁可见境界、世数等题签。四词留在本机，持印可读写，请勿外传。</p>
            <Action
              tone={entering ? 'secondary' : 'battle'}
              size="compact"
              verb="结印存云阁"
              state={busyDisabled || entering ? 'disabled' : 'idle'}
              dataAttrs={{ 'data-cloud': 'create' }}
              onIntent={() => store(true)}
            />
          </div>
        )}

        {home && binding && (
          <div className="wd-settings-card">
            <JadeControl
              kind="text"
              label="本机四词道印"
              ariaLabel="本机四词道印"
              inputRef={secret}
              readOnly
              autoComplete="off"
              disabled={busyDisabled}
              value={visible ? binding.seal : '•• · •• · •• · ••'}
              dataAttrs={{ 'data-cloud': 'secret' }}
              onFocus={(event) => event.currentTarget.select()}
              onDraft={() => {}}
            />
            <div className="wd-settings-row">
              <Action
                tone="link"
                size="compact"
                verb={visible ? '收起道印' : '查看道印'}
                pressed={visible}
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'reveal' }}
                onIntent={() => setVisible(!visible)}
              />
              <Action
                tone="link"
                size="compact"
                verb="复制道印"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'copy' }}
                onIntent={() => void copy()}
              />
            </div>
            <p className="wd-settings-sub">仅在亲手存卷时上传。持印者能读写，请勿外传。</p>
            <div className="wd-settings-row">
              <Action
                tone="battle"
                size="compact"
                verb="存云阁"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'upload' }}
                onIntent={() => store(false)}
              />
              <Action
                tone="secondary"
                size="compact"
                verb="寻回此卷"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'pull' }}
                onIntent={() => seek(binding.seal)}
              />
            </div>
            <div className="wd-settings-row">
              <Action
                tone="link"
                size="compact"
                verb="换印寻卷"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'lookup-toggle' }}
                onIntent={() => go({ kind: 'lookup' })}
              />
              <Action
                tone="link"
                size="compact"
                verb="重结新印"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'rotate' }}
                onIntent={() => go({ kind: 'rotate' })}
              />
              <Action
                tone="link"
                size="compact"
                verb="解绑本机"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'unbind' }}
                onIntent={() => go({ kind: 'unbind' })}
              />
            </div>
          </div>
        )}

        {ask && (
          <div className="wd-settings-card" role="group" aria-label="凭印寻卷">
            <JadeControl
              kind="text"
              id="jade-seal-input"
              label="已有道印，取回旧卷"
              value={query}
              disabled={busyDisabled}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              autoCapitalize="none"
              maxLength={96}
              enterKeyHint="search"
              placeholder="输入或粘贴四词道印"
              dataAttrs={{ 'data-cloud': 'find-input' }}
              onDraft={(next) => {
                setQuery(next);
                setNote('');
              }}
              onSubmit={() => {
                if (query.trim() && !busyDisabled) seek(query);
              }}
            />
            <div className="wd-settings-row">
              <Action
                tone={entering ? 'battle' : 'secondary'}
                size="compact"
                verb="寻卷"
                state={busyDisabled || !entering ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'find' }}
                onIntent={() => {
                  if (query.trim()) seek(query);
                }}
              />
              {!home && cancelBtn}
            </div>
            <p className="wd-settings-sub">
              {entering ? '寻卷只作对照，不会替换本机进度。' : '四词可连写，亦可用空格分开。先看两卷，再定去留。'}
            </p>
          </div>
        )}

        {view.kind === 'preview' && (
          <div className="wd-settings-card">
            <div className="wd-cloud-compare" data-cloud="preview">
              <ScrollCard title="本机当前" record={view.preview.local} />
              <ScrollCard title="云阁此卷" record={view.preview.remote} />
            </div>
            <p className="wd-settings-sub">
              确认后先在「本地存档」备下旧卷，再换为云阁此卷，记下它的道印并重新入山。{binding && '若要换印，请先另存旧印。'}
            </p>
            <div className="wd-settings-row">
              {cancelBtn}
              <Action
                tone="rite"
                size="compact"
                verb="引云归卷"
                state={busyDisabled ? 'disabled' : 'idle'}
                dataAttrs={{ 'data-cloud': 'restore' }}
                onIntent={() => void run('正留存旧卷，引云归山…', true, signal => restoreSeal(view.preview, signal))}
              />
            </div>
          </div>
        )}

        {(view.kind === 'conflict' || view.kind === 'overwrite') && binding && (
          <div className="wd-settings-card">
            <div data-cloud="conflict">
              <ScrollCard title="云阁此卷" record={view.head} />
            </div>
            {view.kind === 'conflict' ? (
              <>
                <p className="wd-t2">两卷都还在。先看差别，再选要留下的那一卷。</p>
                <div className="wd-settings-row">
                  <Action
                    tone="battle"
                    size="compact"
                    verb="先看云阁那一卷"
                    state={busyDisabled ? 'disabled' : 'idle'}
                    dataAttrs={{ 'data-cloud': 'view' }}
                    onIntent={() => seek(binding.seal)}
                  />
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="以本机覆盖云阁"
                    loss="覆盖云卷"
                    state={busyDisabled ? 'disabled' : 'idle'}
                    dataAttrs={{ 'data-cloud': 'overwrite' }}
                    onIntent={() => go({ kind: 'overwrite', head: view.head })}
                  />
                </div>
              </>
            ) : (
              <>
                <p className="wd-t2">云阁的这一卷将被替换，不能撤回。若它又有变化，仍会停笔等你核对。</p>
                <Action
                  tone="secondary"
                  size="compact"
                  verb="确认覆盖云阁"
                  loss="不可撤回"
                  state={busyDisabled ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-cloud': 'confirm-overwrite' }}
                  onIntent={() => store(false, view.head.rev)}
                />
              </>
            )}
            {cancelBtn}
          </div>
        )}

        {(view.kind === 'rotate' || view.kind === 'unbind') && (
          <div className="wd-settings-card">
            <p className="wd-t2">
              {view.kind === 'rotate' ? '将以新印另存一卷，本机不再记住旧印。' : '本机将忘记此印，修行进度不变。'}
              旧印仍能取用旧卷。请先另存旧印，遗失后无法找回。
            </p>
            <div className="wd-settings-row">
              {cancelBtn}
              {view.kind === 'rotate' ? (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="确认结印存卷"
                  state={busyDisabled ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-cloud': 'confirm-rotate' }}
                  onIntent={() => store(true)}
                />
              ) : (
                <Action
                  tone="secondary"
                  size="compact"
                  verb="确认解绑"
                  loss="移除本机绑定"
                  state={busyDisabled ? 'disabled' : 'idle'}
                  dataAttrs={{ 'data-cloud': 'confirm-unbind' }}
                  onIntent={forget}
                />
              )}
            </div>
          </div>
        )}
      </div>

      <p ref={message} className="wd-settings-status" data-cloud="status" role="status">
        {busy || note}
      </p>
    </section>
  );
}
