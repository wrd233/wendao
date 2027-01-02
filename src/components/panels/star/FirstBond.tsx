import { useState } from 'react';
import {
  ELITE_GUARDIAN_IDS,
  GUARDIAN_FACTIONS,
  GUARDIAN_ROLES,
  STAR_GUARDIAN_MAP,
  type GuardianId,
} from '../../../data/starGuardians';
import { guardianPortraitAsset } from '../../../data/towerEcology';
import { readStarGuardians, starPoolUnlocked } from '../../../engine/starGuardians/engine';
import { useWorldStore } from '../../../store/worldStore';
import { arrivals } from './GuardianArrival';
import { Action, ObjectSlot } from '../../system';
import '../../../styles/scenes/armory.css';

export function FirstBond() {
  const state = useWorldStore();
  const { owned, firstBond } = readStarGuardians(state);
  const [draft, choose] = useState<GuardianId[]>(() => firstBond ?? []);
  const [message, say] = useState('');

  if (!starPoolUnlocked(state, 'standard')) return null;

  const filled = firstBond?.filter((id) => owned[id]).length ?? 0;
  const eligible = ELITE_GUARDIAN_IDS.filter((id) => !owned[id]);
  const available = !filled && eligible.length >= 2;
  const selected = draft.filter((id) => !owned[id]);
  const unchanged = selected.length === 2 && selected.every((id, i) => id === firstBond?.[i]);

  return (
    <section
      className="first-bond wd-first-bond"
      data-ui="v16"
      data-testid="first-bond"
      aria-label="双人初缘"
    >
      <div style={{ display: 'grid', gap: 'var(--wd-space-4)' }}>
        <h3 className="wd-t4">
          双人初缘 ·{' '}
          {filled === 2
            ? '齐备，已回归心愿单'
            : filled
              ? '已有一人赴约，两席已锁'
              : available
                ? '首次赴约前可换'
                : '未持有的普通大能不足两位'}
        </h3>
        {filled < 2 && (
          <p className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>
            普通池抽到普通大能时，优先请来尚缺的那一位。品阶、张数与保底不变，其他途径请来也算。定下两席不会代抽，也不会扣请星令。
          </p>
        )}
      </div>

      {/* Two explicit seat boxes */}
      <div className="wd-bond-seats" aria-label="初缘两席">
        {[0, 1].map((idx) => {
          const seatId = (available ? selected[idx] : firstBond?.[idx]) as GuardianId | undefined;
          const cfg = seatId ? STAR_GUARDIAN_MAP[seatId] : null;
          const isOwned = seatId ? Boolean(owned[seatId]) : false;
          return (
            <div key={idx} className="wd-bond-seat" data-filled={seatId ? 'true' : undefined}>
              <span className="wd-t1" style={{ color: 'var(--wd-ochre)', fontWeight: 700 }}>
                {idx === 0 ? '第一席' : '第二席'}
              </span>
              {cfg ? (
                <>
                  <strong className="wd-t3">
                    {cfg.name}
                    {firstBond ? (isOwned ? '（已得）' : '（候缘）') : ''}
                  </strong>
                  <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                    {GUARDIAN_FACTIONS[cfg.faction].short} · {GUARDIAN_ROLES[cfg.role].short} · {cfg.ultimateName}<br />{arrivals[cfg.id].use}
                  </span>
                </>
              ) : (
                <span className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>空席待选</span>
              )}
            </div>
          );
        })}
      </div>

      {available && (
        <>
          <div className="bond-roster wd-bond-roster-grid" role="group" aria-label="选两位未持有的普通大能">
            {eligible.map((id) => {
              const picked = selected.includes(id);
              const guardian = STAR_GUARDIAN_MAP[id];
              return (
                <ObjectSlot
                  key={id}
                  id={id}
                  name={`${guardian.name}（${GUARDIAN_FACTIONS[guardian.faction].short} · ${GUARDIAN_ROLES[guardian.role].short}）`}
                  shortName={guardian.name}
                  art={guardianPortraitAsset(id, false)}
                  grade="epic"
                  size={64}
                  selected={picked}
                  state={picked ? 'pending' : 'unowned'}
                  stateLabel={picked ? `第${selected.indexOf(id) + 1}席` : GUARDIAN_ROLES[guardian.role].short}
                  disabled={!picked && selected.length === 2}
                  onSelect={() => {
                    say('');
                    choose((prev) => {
                      const clean = prev.filter((x) => !owned[x]);
                      if (clean.includes(id)) return clean.filter((x) => x !== id);
                      if (clean.length >= 2) return clean;
                      return [...clean, id];
                    });
                  }}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
            <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
              {selected.length < 2 ? `还需再选 ${2 - selected.length} 位` : '两席已齐，点右侧定下（不消耗请星令）'}
            </span>
            <Action
              tone="battle"
              size="compact"
              verb={`定下两席 · ${selected.length}/2`}
              state={selected.length !== 2 || unchanged ? 'disabled' : 'idle'}
              testId="first-bond-confirm"
              onIntent={() =>
                say(
                  useWorldStore.getState().setFirstBond(selected)
                    ? '初缘已定。只定目标，尚未请星。'
                    : '初缘没定下。人选有变，或没能保存，请重选。',
                )
              }
            />
          </div>
        </>
      )}

      {message && (
        <span role="status" className="wd-t2" style={{ color: message.includes('已定') ? 'var(--wd-jade)' : 'var(--wd-loss)' }}>
          {message}
        </span>
      )}
    </section>
  );
}
