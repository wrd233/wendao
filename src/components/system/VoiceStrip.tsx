import { useState } from 'react';
import { Action } from './Action';

export interface VoiceStripProps {
  speaker?: string;
  portrait?: string;
  eventKey: string;
  line: string;
  expandable?: boolean;
  advanceLabel?: string;
  onAdvance?: () => void;
  onReplay?: () => void;
  onDismiss?: () => void;
  className?: string;
  testId?: string;
}

/**
 * P11 · VoiceStrip — Half-body character portrait peeking beside a 2-line warm parchment bubble.
 * Outer container uses pointer-events: none so background taps pass through cleanly.
 */
export function VoiceStrip({
  speaker,
  portrait,
  eventKey,
  line,
  expandable = false,
  advanceLabel = '继续',
  onAdvance,
  onReplay,
  onDismiss,
  className,
  testId,
}: VoiceStripProps) {
  const [expanded, setExpanded] = useState(false);
  const [portraitFailed, setPortraitFailed] = useState(false);

  return (
    <aside
      key={eventKey}
      className={className ? `wd-voice-strip ${className}` : 'wd-voice-strip'}
      data-primitive="P11"
      data-event-key={eventKey}
      data-testid={testId}
      aria-label={speaker ? `${speaker}的话` : '山中一语'}
    >
      {portrait && !portraitFailed && (
        <div className="wd-voice-portrait" aria-hidden="true">
          <img
            src={portrait}
            alt=""
            draggable={false}
            onError={() => setPortraitFailed(true)}
          />
        </div>
      )}

      <div className="wd-voice-bubble">
        {speaker && <span className="wd-voice-speaker">{speaker}</span>}
        <p className="wd-voice-line" data-expanded={expanded ? 'true' : undefined}>
          {line}
        </p>

        {(expandable || onReplay || onAdvance || onDismiss) && (
          <div className="wd-voice-actions">
            {expandable && (
              <Action
                tone="link"
                size="compact"
                verb={expanded ? '收起全文' : '展开全文'}
                onIntent={() => setExpanded((prev) => !prev)}
              />
            )}
            {onReplay && (
              <Action tone="link" size="compact" verb="重看" onIntent={onReplay} />
            )}
            {onDismiss && (
              <Action tone="link" size="compact" verb="收起" onIntent={onDismiss} />
            )}
            {onAdvance && (
              <Action tone="secondary" size="compact" verb={advanceLabel} onIntent={onAdvance} />
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
