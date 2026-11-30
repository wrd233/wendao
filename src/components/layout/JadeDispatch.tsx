import { ChevronDown, Scroll } from 'lucide-react';
import type { LogEntry } from '../../types/game';

export function JadeDispatch({ logs }: { logs: readonly LogEntry[] }) {
  return (
    <footer>
      <details className="jade-dispatch">
        <summary>
          <Scroll size={16} aria-hidden="true" />
          <span className="jade-dispatch-title">玉简传书</span>
          <span className="jade-dispatch-latest" data-kind={logs[0]?.kind}>{logs[0]?.text ?? '暂无传书'}</span>
          <ChevronDown size={15} className="jade-dispatch-chevron" aria-hidden="true" />
        </summary>
        {logs.length > 0 && (
          <ul className="jade-dispatch-history" aria-label="最近二十条传书">
            {logs.slice(0, 20).map((log) => {
              const time = new Date(log.timestamp);
              return (
                <li key={log.id} data-kind={log.kind}>
                  {Number.isFinite(time.getTime()) && (
                    <time className="num-tabular" dateTime={time.toISOString()}>
                      {time.toLocaleTimeString('zh-CN', { hour12: false })}
                    </time>
                  )}
                  {log.text}
                </li>
              );
            })}
          </ul>
        )}
      </details>
    </footer>
  );
}
