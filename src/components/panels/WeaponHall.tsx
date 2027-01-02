import type { RelicSlot } from '../../data/gearSets';
import { lazy, Suspense } from 'react';
import { useWorldStore } from '../../store/worldStore';
const Stage = lazy(() => import('../relic/Stage'));

export function WeaponHall(props: {
  inspect?: (id: string) => void;
  library: (slot: RelicSlot, empty?: boolean) => void;
  openTechniques?: () => void;
}) {
  const epoch = useWorldStore((s) => s.saveEpoch);
  return (
    <Suspense
      fallback={
        <div style={{ flex: 1, display: 'grid', placeItems: 'center' }} role="status">
          <span className="wd-t2">正在开阁…</span>
        </div>
      }
    >
      <Stage key={epoch} {...props} />
    </Suspense>
  );
}
