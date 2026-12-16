import { useLayoutEffect, useRef, useState } from 'react';
import { Flame, Mountain, Swords, UsersRound } from 'lucide-react';
import type { Pupil } from '../../engine/chronicle/livesTypes';
import { InkDialog } from '../modals/InkDialog';
import { sectFocus, type SectOpening } from './sectRtsPresentation';
import type { sectWatch } from './sectWatch';

type Open = (sheet: `sect:${string}`) => void;
type Missive = ReturnType<typeof sectWatch>;

export function SectMissive({ tier, watch, offer, open, practice }: {
  tier: SectOpening;
  watch: Missive;
  offer: boolean;
  open: Open;
  practice: () => void;
}) {
  const focus = sectFocus(tier, watch, offer);
  const [seal, title, action] = focus === 'rehearse' ? ['演', '借三峰，试一回调兵', '夺脉演练'] :
    focus === 'march' ? ['征', '玉壶浅脉', '出征首脉'] :
      focus === 'recruit' ? ['门', '山门已立，谁愿同行？', '去招徒'] : [watch.seal, watch.title, watch.action];
  return <button className="sect-missive" type="button" data-urgent={watch.urgent}
    data-sect-main={focus} data-sect-watch={focus === 'rehearse' ? undefined : watch.sheet}
    onClick={() => focus === 'rehearse' ? practice() : open(watch.sheet)}>
    <span aria-hidden="true">{seal}</span>
    <strong>{title}</strong>
    <b>{action} ›</b>
  </button>;
}

export function SectDock({ tier, disciples, veins, open }: {
  tier: SectOpening;
  disciples: number;
  veins: number;
  open: Open;
}) {
  return <nav className="sect-dock" aria-label="山门各堂">
    <button type="button" data-sect-dock="disciples" onClick={() => open('sect:disciples')}>
      <UsersRound size={16} aria-hidden="true" />{disciples ? '弟子堂' : '招徒'}{disciples > 0 && <small>{disciples}</small>}
    </button>
    {tier >= 2 && <button type="button" data-sect-dock="income" onClick={() => open('sect:income')}>
      <Flame size={16} aria-hidden="true" />供奉<small>{veins}脉</small>
    </button>}
    {tier === 3 && <button type="button" data-sect-dock="contest" onClick={() => open('sect:contest')}>
      <Swords size={16} aria-hidden="true" />演武堂
    </button>}
    {tier === 1
      ? <button type="button" data-story="sect-lamp" onClick={() => open('sect:letters')}>亲传弟子</button>
      : <button type="button" data-sect-dock="halls" onClick={() => open('sect:halls')}>
        <Mountain size={16} aria-hidden="true" />宗务
      </button>}
  </nav>;
}

// One modal with a transparent cutout. Read the live control after layout;
// do not assume where the safe area, the world-return link or the dock sit.
function HallSpotlight({ finish }: { finish: (visit: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const target = dialog.closest('.game-scene')?.querySelector<HTMLElement>('[data-sect-dock="disciples"]');
    dialog.showModal();
    const measure = () => {
      if (!target) return;
      const { left, top, width, height } = target.getBoundingClientRect();
      dialog.style.setProperty('--hall-x', left + 'px');
      dialog.style.setProperty('--hall-y', top + 'px');
      dialog.style.setProperty('--hall-w', width + 'px');
      dialog.style.setProperty('--hall-h', height + 'px');
    };
    measure();
    const size = new ResizeObserver(measure);
    if (target) size.observe(target);
    window.addEventListener('resize', measure);
    return () => {
      size.disconnect();
      window.removeEventListener('resize', measure);
      dialog.close();
      target?.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} className="sect-spot" data-sect-report="spotlight" aria-label="首脉既立"
    onCancel={event => { event.preventDefault(); finish(false); }}>
    <section>
      <b>首脉既立</b>
      <p>在弟子堂分派差事、灌顶传功。临阵可换阵请法相，出山可访八大名门。</p>
      <button type="button" className="ink-action" data-report-next onClick={() => finish(false)}>知道了</button>
    </section>
    <button type="button" className="sect-spot-hole" aria-label="前往弟子堂" onClick={() => finish(true)} />
  </dialog>;
}

export function FirstVeinReport({ student, captain, place, finish }: {
  student?: Pupil;
  captain?: string;
  place: string;
  finish: (visit: boolean) => void;
}) {
  const [step, turn] = useState(0);
  const lines = [
    `师父，${place}的守灯，今夜归咱们点了。`,
    '下山时，有个孩子追了我半里，只问明夜还点不点。',
    '我说，往后你只管看山上。灯灭了，我去添油。',
  ];
  if (step === lines.length) return <HallSpotlight finish={finish} />;
  const persona = student?.persona ?? 'qingxuan';
  return <InkDialog title="一灯照山门" eyebrow="首脉捷报" sheetId="sect:first-report" onClose={() => finish(false)}>
    <div className="sect-letter" data-sect-report={step + 1}>
      <img src={import.meta.env.BASE_URL + 'art/portraits/' + persona + '.webp'} alt="" decoding="async" />
      <div className="sect-letter-ink">
        <b>{student?.name ?? captain ?? '报信弟子'}</b>
        <p key={step} aria-live="polite">{lines[step]}</p>
      </div>
      <footer>
        <button type="button" className="ink-action" data-report-skip onClick={() => finish(false)}>略过</button>
        <span aria-hidden="true">{lines.map((_, i) => <i key={i} data-lit={i <= step} />)}</span>
        <button type="button" className="ink-primary" data-report-next onClick={() => turn(step + 1)}>
          {step === lines.length - 1 ? '收下捷报' : '且听'}
        </button>
      </footer>
    </div>
  </InkDialog>;
}
