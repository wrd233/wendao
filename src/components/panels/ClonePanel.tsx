import { useState } from 'react';
import { Clock, Compass, Gavel, Gem, UsersRound } from 'lucide-react';
import { CLONE_JOBS, FRAGMENT_RELIC, FRAGMENTS_PER_RELIC, JOURNEY_MAP, MAX_JOURNEY_NOTICES } from '../../data/clones';
import type { AuthorityRequirement } from '../../data/clones';
import { HERB_MAP } from '../../data/herbs';
import { REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { canForgeFragmentRelic, cloneCapacity, cloneJobSpeed, meetsAuthority, rivalBid, spiritPressure } from '../../engine/cloneEngine';
import { useGameStore } from '../../store/useGameStore';
import type { CloneJob, JourneyDecision } from '../../types/longLife';
import { formatDuration, formatNumber } from '../../utils/format';
import { InkDialog } from '../modals/InkDialog';

function authorityText(rule: AuthorityRequirement) {
  return `${REALMS[rule.realm].name} · 神识 ${rule.spirit} · 灵压 ${rule.pressure}`;
}

export function ClonePanel() {
  const state = useGameStore();
  const capacity = cloneCapacity(state);
  const [selectedSerial, setSelectedSerial] = useState<number | null>(null);
  const [bid, setBid] = useState('');
  const forgeReady = canForgeFragmentRelic(state);
  const notice = state.clones.notices.find((item) => item.serial === selectedSerial);
  const event = notice ? JOURNEY_MAP[notice.eventId] : null;
  const duplicateRelic = event?.kind === 'auction' && event.reward.relicId && state.ownedRelics.includes(event.reward.relicId);
  const minimumBid = event?.kind === 'auction' && notice ? rivalBid(event, notice.serial) + event.increment : 0;
  const offer = Number(bid || minimumBid);
  const settle = (decision: JourneyDecision) => {
    if (notice) state.settleJourney(notice.serial, decision);
  };

  return (
    <section className="ink-panel rounded-xl p-4 sm:p-5 space-y-4">
      <header className="panel-heading">
        <div>
          <h2><UsersRound size={20} aria-hidden="true" /> 元婴分身</h2>
          <p className="ink-intent">派分身代管杂务。</p>
        </div>
        <dl className="longlife-stats">
          <div><dt>分身席位</dt><dd>{capacity} / 3</dd></div>
          <div><dt>灵压</dt><dd>{spiritPressure(state)}</dd></div>
          <div><dt>心魔</dt><dd>{formatNumber(state.heartDemon)}</dd></div>
        </dl>
      </header>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {state.clones.slots.slice(0, capacity).map((slot, index) => {
          const job = CLONE_JOBS[slot.job];
          const needsImprint = slot.job === 'tower' && state.imprintedSweepWave === 0;
          const label = `分身 ${['一', '二', '三'][index]}`;
          return (
            <article key={label} className="longlife-card panel-rail">
              <label className="grid gap-2 text-sm text-[#f1d49b]" data-guide={`clone-job-${index}`}>{label}
                <select className="ink-select w-full" value={slot.job} onChange={(action) => state.assignCloneJob(index, action.target.value as CloneJob)}>
                  {Object.entries(CLONE_JOBS).map(([id, role]) => (
                    <option key={id} value={id} disabled={id === 'furnace' && slot.job !== id && state.clones.slots.slice(0, capacity).some((unit) => unit.job === id)}>{role.name}</option>
                  ))}
                </select>
              </label>
              {slot.job !== 'idle' && <details className="folded-detail">
                <summary>岗位说明</summary>
                <p>{job.description}</p>
              </details>}
              {needsImprint ? <p className="text-xs text-[#fec7a4]">先在秘境试剑拓印战绩。</p> : job.seconds > 0 && (
                <div className="space-y-2 text-xs text-[#c1b69d] num-tabular">
                  <div className="ink-meter" role="progressbar" aria-label={`${label}派遣进度`} aria-valuenow={Math.floor(slot.progressSec / job.seconds * 100)}>
                    <div style={{ width: `${slot.progressSec / job.seconds * 100}%` }} />
                  </div>
                  <div className="ink-tags">
                    <span className="ink-tag"><Clock size={14} aria-hidden="true" /> 余 {formatDuration(Math.ceil((job.seconds - slot.progressSec) / cloneJobSpeed(state, slot.job)))}</span>
                    <span className="ink-tag">已结算 {slot.cycles} 次</span>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-[1.55fr_1fr]">
        <section className="longlife-card panel-rail self-start" data-guide="journey-wait" tabIndex={-1}>
          <h3><Compass size={16} /> 游历信札 <span className="longlife-count">{state.clones.notices.length} / {MAX_JOURNEY_NOTICES}</span></h3>
          {state.clones.notices.length === 0 && <p className="ink-intent">游历归来会留下信札。</p>}
          <div className="space-y-2">
            {state.clones.notices.map((item, index) => {
              const pending = JOURNEY_MAP[item.eventId];
              return <button key={item.serial} data-guide={index === 0 ? 'journey-letter' : undefined}
                onClick={() => { setSelectedSerial(item.serial); setBid(''); }} className="longlife-row glow-jade-action">
                {pending.kind === 'auction' ? <Gavel size={15} /> : <Compass size={15} />}
                <span>{pending.name}</span><span className="ml-auto ink-tag">待处理</span>
              </button>;
            })}
          </div>
        </section>
        <details className={`folded-detail self-start ${forgeReady ? 'glow-jade-action' : ''}`}>
          <summary><Gem size={16} aria-hidden="true" /> 古宝拼合 · {state.clones.fragments}/{FRAGMENTS_PER_RELIC} {forgeReady && '· 可合成'}</summary>
          <p>拓印第 12 层起可获碎片。巡天道印提高掉落与神识上限。</p>
          <button className="ink-action mt-2" disabled={!forgeReady}
            onClick={state.forgeAncientRelic}>{state.ownedRelics.includes(FRAGMENT_RELIC) ? '已得巡天道印' : '合成巡天道印'}</button>
        </details>
      </div>

      {event && notice && (
        <InkDialog title={event.name} eyebrow="分身游历" onClose={() => setSelectedSerial(null)}>
          <div className="ink-dialog-body space-y-4">
            <p className="text-sm text-[#eae3d2]">{event.description}</p>
            {event.kind === 'journey' ? <div className="space-y-2">
              {event.choices.map((choice) => {
                const affordable = state.spiritStones >= (choice.cost ?? 0);
                const authorized = !choice.authority || meetsAuthority(state, choice.authority);
                return <div className="longlife-option" key={choice.id}>
                  <div><p className="text-sm text-[#f1d49b]">{choice.name}</p><p>{choice.description}</p>
                    {choice.authority && <p className="text-[#d7a98a]">{authorityText(choice.authority)}</p>}</div>
                  <button className="ink-action" disabled={!authorized || !affordable} onClick={() => settle({ choice: choice.id })}>选择</button>
                </div>;
              })}
            </div> : <>
              <p className="text-sm text-[#d8bf87]">当前最高价 {formatNumber(minimumBid - event.increment)} 灵石 · 每次加价至少 {event.increment}</p>
              <p className="text-xs text-[#c1b69d]">
                {event.reward.relicId ? RELIC_MAP[event.reward.relicId].name : Object.entries(event.reward.herbs ?? {}).map(([id, count]) => `${HERB_MAP[id].name} ×${count}`).join('、')}
              </p>
              {duplicateRelic ? <p className="text-xs text-[#c1b69d]">已拥有这件法宝。</p> : <>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="grid gap-1 text-xs text-[#eae3d2]">竞价灵石
                    <input className="ink-select w-full" inputMode="numeric" type="number" min={minimumBid} placeholder={String(minimumBid)}
                      value={bid} onChange={(action) => setBid(action.target.value)} />
                  </label>
                  <button className="ink-primary" disabled={!Number.isSafeInteger(offer) || offer < minimumBid || offer > state.spiritStones}
                    onClick={() => settle({ bid: offer })}>出价 {formatNumber(offer)}</button>
                </div>
                <div className="longlife-option">
                  <div><p className="text-sm text-[#f1d49b]">威压半价截拍</p><p>{Math.ceil(event.reserve / 2)} 灵石 · 心魔 +35</p>
                    <p>{authorityText(event.authority)}</p></div>
                  <button className="ink-action" disabled={!meetsAuthority(state, event.authority) || state.spiritStones < Math.ceil(event.reserve / 2)}
                    onClick={() => settle({ pressure: true })}>施压</button>
                </div>
              </>}
            </>}
            <button className="ink-action" onClick={() => settle({ pass: true })}>辞去本帖</button>
          </div>
        </InkDialog>
      )}
    </section>
  );
}
