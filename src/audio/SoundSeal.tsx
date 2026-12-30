// Share the mark, not the store: the eager mountain does not import the mixer.
// Its 36px circle still lines up with the other seals. The invisible border
// gives the finger 44px without covering the letter lamp on the next line.
export function SoundSeal({ at, enabled, toggle }: {
  at: 'hub' | 'avg'; enabled: boolean; toggle: () => void;
}) {
  const action = enabled ? '静音' : '开声';
  return <button type="button" data-ink-mute={at} onClick={toggle} title={action}
    aria-pressed={enabled} aria-label="游戏声音" aria-description={action}
    style={at === 'avg' ? { width: 44, padding: 0 } : undefined}>
    <span aria-hidden="true" className={at === 'hub' ? 'hub-circle-seal' : undefined}>
      <svg width="19" height="19" viewBox="0 0 24 24" stroke={enabled ? 'currentColor' : '#a7b8bd'}
        fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9h4l5-4v14l-5-4H3z" />
        <path d={enabled ? 'M16 9a5 5 0 0 1 0 6m2.7-9a9 9 0 0 1 0 12' : 'M15.5 9l6 6m0-6-6 6'} />
      </svg>
    </span>
  </button>;
}
