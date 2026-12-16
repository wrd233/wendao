import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { clearPwaCache, installPwa, usePwa } from '../../pwa';
import { getPowerMode, getPowerPreference, setPowerMode, subscribePower, type PowerMode } from '../../utils/powerProfile';

const modes = [
  ['rich', '雅韵', '云动山明，保留完整剑光与墨色。'],
  ['eco', '清简省电', '云静墨淡，斗法少费电，修行照旧。'],
  ['still', '极静护眼', '收起震屏、闪光与过场动效，安心久看。'],
] as const;

export function PowerPwaSection({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore(subscribePower, getPowerMode);
  const preference = useSyncExternalStore(subscribePower, getPowerPreference);
  const { enabled, installed, canInstall, installHint } = usePwa();
  const description = preference && preference !== mode
    ? '已记下「' + modes.find(([key]) => key === preference)?.[1] + '」，本机减少动效时暂用极静。'
    : modes.find(([key]) => key === mode)?.[2];
  const [temporary, setTemporary] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');

  function choose(value: PowerMode | null) {
    setTemporary(!setPowerMode(value));
  }

  async function prompt(action: 'clear' | 'install') {
    if (working) return;
    setWorking(true);
    setMessage('');
    const clear = action === 'clear';
    const notDone = clear ? '暂未清理，稍后可再试。' : '未收于主屏，仍可在此修行。';
    try {
      const ok = clear ? await clearPwaCache() : await installPwa();
      setMessage(ok ? clear ? '已清理。存档、道印与手记如旧。' : '已应允收于主屏。' : notDone);
    } catch {
      setMessage(notDone);
    } finally {
      setWorking(false);
    }
  }

  return <>
    <section className="jade-power" aria-label="画质与省电">
      <header>
        <h3>画质与省电</h3>
        <button type="button" data-power="auto" aria-pressed={preference === null} onClick={() => choose(null)}>
          {preference === null ? '正随系统' : '随系统'}
        </button>
      </header>
      <div className="jade-modes" role="group" aria-label="画质">
        {modes.map(([key, title]) => <button key={key} type="button" data-power={key}
          aria-pressed={mode === key} onClick={() => choose(key)}>{title}</button>)}
      </div>
      <p role="status">{description}{temporary && ' 暂只在此页生效。'}</p>
    </section>
    {children}
    <section className="jade-pwa" aria-label="主屏与离线画卷">
      <header>
        <h3>主屏与离线画卷</h3>
        <span data-pwa="status">{enabled ? '已启用' : '未启用'}</span>
      </header>
      <p>{installed ? '已收于主屏。' : canInstall ? '收在主屏，往后轻点即可归山。' : installHint}</p>
      <div className="jade-actions">
        {!installed && canInstall && <button className="ink-action" data-pwa="install" type="button"
          disabled={working} onClick={() => void prompt('install')}>收于主屏</button>}
        <button className="ink-action" data-pwa="clear" type="button"
          disabled={working} onClick={() => void prompt('clear')}>清理画卷缓存</button>
      </div>
      <p role="status">{message || (working ? '请稍候…' : '只清图画，不动存档。联网后自会补齐。')}</p>
    </section>
  </>;
}
