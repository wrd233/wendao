import { useEffect, useRef, useState } from 'react';

const STAGES = [
  { name: '萌芽', path: 'M16 25c-2-6-3-8-7-10 1-5 8-3 8 2 2-4 4-5 8-4-1 5-4 7-8 8' },
  { name: '抽叶', path: 'M16 25v-8m0 3C10 20 6 16 5 11c6-1 11 1 11 9zm0-3c1-7 5-10 12-11-1 7-5 11-12 11z' },
  { name: '含苞', path: 'M16 25V14m0 7c-5 0-8-3-10-7 5-1 9 2 10 7zm0-3c3-4 7-6 11-5-1 4-6 7-11 7zm0-4c-6-3-5-8 0-11 5 3 6 8 0 11z' },
  { name: '绽放', path: 'M16 25V13m0 8c-5 0-8-3-10-7 5-1 9 2 10 7zm0-3c3-4 7-6 11-5-1 4-6 7-11 7z' },
];

export function FarmSprout({ fraction, herb, plantedAt }: { fraction: number; herb: string; plantedAt: number }) {
  const previous = useRef({ fraction, plantedAt });
  const [harvest, setHarvest] = useState(0);
  const didHarvest = previous.current.plantedAt === plantedAt && previous.current.fraction > fraction;
  useEffect(() => {
    previous.current = { fraction, plantedAt };
    if (didHarvest) setHarvest((count) => count + 1);
  }, [fraction, plantedAt, didHarvest]);
  useEffect(() => {
    if (!harvest) return;
    const timer = window.setTimeout(() => setHarvest(0), 1600);
    return () => window.clearTimeout(timer);
  }, [harvest]);

  const stage = harvest || fraction >= .82 ? 3 : fraction >= .55 ? 2 : fraction >= .24 ? 1 : 0;
  const label = harvest ? '成熟已收' : STAGES[stage].name;
  const percent = Math.min(100, Math.round(fraction * 100));
  return (
    <span className={`farm-sprout ${stage === 3 ? 'in-bloom' : ''}`} data-growth={label}
      title={`${herb} · ${label} · ${percent}%`}>
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M4 26q12-4 24 0M8 28q8-2 16 0" fill="none" stroke="#bd9b66" strokeOpacity=".66" strokeLinecap="round" />
        <path d={STAGES[stage].path} className="farm-plant" />
        {stage === 3 && <path className="farm-blossom" d="M16 4c4-6 7 0 5 3 7-1 7 5 0 5 1 5-6 5-6 0-6 3-9-2-4-5-2-5 3-6 5-3z" />}
      </svg>
      <span className="sr-only">，{herb}，{label}，生长 {percent}%</span>
    </span>
  );
}
