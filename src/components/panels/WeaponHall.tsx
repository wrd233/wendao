import type { RelicSlot } from '../../data/gearSets';
import { lazy, Suspense } from 'react';
import { useWorldStore } from '../../store/worldStore';
const Stage = lazy(() => import('../relic/Stage'));
export function WeaponHall(props: { inspect?: (id: string) => void; library: (slot: RelicSlot, empty?: boolean) => void }) {
  const epoch = useWorldStore((s) => s.saveEpoch);
  return (
    <Suspense fallback={<p role="status">正在开阁…</p>}>
      <Stage key={epoch} {...props} />
    </Suspense>
  );
}
