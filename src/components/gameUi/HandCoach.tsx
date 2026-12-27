interface HandCoachProps {
  /** 极简一句话提示（8～16字大白话） */
  tip?: string;
  className?: string;
}

/** 剑与远征式动画小手指轻引导：不截断界面，直接指向真实按钮 */
export function HandCoach({ tip, className = '' }: HandCoachProps) {
  return (
    <span className={`afk-hand-coach ${className}`.trim()} aria-hidden="true">
      <span className="afk-hand-ring" />
      <svg className="afk-hand-svg" width="38" height="38" viewBox="0 0 36 36" fill="none">
        <path
          d="M15.2 4.5a2.4 2.4 0 0 1 4.8 0v10.2l1.6-.6a2.3 2.3 0 0 1 3.1 1.5l.6 1.5 1.3-.3a2.2 2.2 0 0 1 2.7 2.1v4.4c0 5-3.6 8.7-8.8 8.7h-2.5c-4.3 0-7.5-2.6-8.6-6.7l-1.9-6.6a2.2 2.2 0 0 1 3.7-2.1l4 3.4Z"
          fill="#fff6e6"
          stroke="#2c1b0e"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M17.6 7.5v8.2" stroke="#e4b878" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      {tip && <span className="afk-hand-tip">{tip}</span>}
    </span>
  );
}
