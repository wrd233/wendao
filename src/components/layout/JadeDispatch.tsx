import './dispatch.css';
import type { LogEntry } from '../../types/game';
import { InkSheet } from '../modals/InkSheet';

export function JadeDispatch({ logs, recap }: { logs: readonly LogEntry[]; recap?: () => void }) {
  return (
    <InkSheet id="shell:dispatch" title="玉简传书">
        {recap && <button className="ink-action" onClick={recap}>回看出关简报</button>}
        {logs.length > 0 ? (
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
        ) : <p>暂无传书。</p>}
    </InkSheet>
  );
}
