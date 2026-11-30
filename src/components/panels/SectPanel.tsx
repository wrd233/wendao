import { useState } from 'react';
import { Crown, Flame, Landmark, Mountain, Shield, UsersRound } from 'lucide-react';
import {
  DISCIPLE_JOBS, DISCIPLE_REALMS, DISCIPLE_TRAITS, FAITH_CAP, MAX_DISCIPLE_RANK, MAX_DISCIPLES,
  SECT_CYCLE_SECONDS, SECT_FOUNDING_COST, SPIRIT_ROOTS, SPIRIT_VEINS, VEIN_MAP,
} from '../../data/sect';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { availableVein, canManifestAtVein, disciplePower, infusionCost, manifestationCost, manifestationPower, recruitmentCost } from '../../engine/sectEngine';
import { useGameStore } from '../../store/useGameStore';
import type { DiscipleJob } from '../../types/longLife';
import { formatDuration, formatNumber } from '../../utils/format';

export function SectPanel() {
  const state = useGameStore();
  const [name, setName] = useState('问鼎宗');
  const [selectedGuard, setSelectedGuard] = useState(0);
  const [disciplesOpen] = useState(() => !state.sect.disciples.some((disciple) => disciple.job === 'guard'));
  const stats = computeDerivedStats(state);
  const { sect } = state;
  const guards = sect.disciples.filter((disciple) => disciple.job === 'guard');
  const guardId = guards.some((disciple) => disciple.id === selectedGuard) ? selectedGuard : guards[0]?.id ?? 0;
  const expedition = sect.expedition;
  const occupied = sect.controlledVeins.map((id) => VEIN_MAP[id]);
  const faithRate = occupied.reduce((sum, vein) => sum + vein.faithRate * 60, 0);
  const enemy = expedition ? VEIN_MAP[expedition.veinId] : null;
  const avatarPower = manifestationPower(state, stats);
  const avatarCost = manifestationCost(state);

  return (
    <section className="space-y-4">
      <header className="panel-heading">
        <div>
          <h2><Landmark size={20} /> {sect.name ?? '开宗立派'}</h2>
        </div>
        {sect.name && <dl className="longlife-stats">
          <div><dt>香火愿力</dt><dd>{formatNumber(sect.faith)} / {formatNumber(FAITH_CAP)}</dd></div>
          <div><dt>灵脉供奉</dt><dd>+{formatNumber(faithRate)} / 分</dd></div>
          <div><dt>护宗合击</dt><dd>{formatNumber(stats.sectFormationDps)} 真伤 / 秒</dd></div>
        </dl>}
      </header>

      {!sect.name ? (
        <form className="ink-panel longlife-card max-w-lg" onSubmit={(action) => { action.preventDefault(); state.establishSect(name); }}>
          <label className="grid gap-2 text-sm text-[#f1d49b]">山门名号
            <input className="ink-select" value={name} maxLength={16} onChange={(action) => setName(action.target.value)} />
          </label>
          <button className="ink-primary self-start" disabled={!name.trim() || state.spiritStones < SECT_FOUNDING_COST}>
            开山立宗 · {formatNumber(SECT_FOUNDING_COST)} 灵石
          </button>
        </form>
      ) : <>
        <section className="ink-panel longlife-card">
          <div className="flex items-center flex-wrap gap-2 justify-between">
            <h3><Mountain size={17} /> 灵脉版图 <span className="longlife-count">{occupied.length} / {SPIRIT_VEINS.length}</span></h3>
            {guards.length > 0 && <label className="flex items-center gap-2 text-xs text-[#ccbda2]">出征弟子
              <select className="ink-select" value={guardId} onChange={(action) => setSelectedGuard(Number(action.target.value))}>
                {guards.map((disciple) => <option key={disciple.id} value={disciple.id}>{disciple.name} · 战力 {disciplePower(disciple)}</option>)}
              </select>
            </label>}
          </div>
          {guards.length === 0 && <p className="text-xs text-[#c1b69d]">任命护宗战堂弟子后可发起争夺。</p>}
          {expedition && enemy && (
            <div className="longlife-option">
              <div>
                <p className="flex items-center gap-1 text-sm text-[#efbf97]"><Shield size={15} /> {enemy.name} · {expedition.contested ? '强敌拦路' : `余 ${formatDuration(Math.ceil(expedition.remainingSec))}`}</p>
                {expedition.contested && <p>法相需战力 {avatarPower} / {enemy.defense}、神识 {enemy.spiritMin}、灵气 {formatNumber(avatarCost)}。</p>}
              </div>
              <div className="flex gap-2 flex-wrap">
                {expedition.contested && <button className="ink-primary" disabled={!canManifestAtVein(state, stats)}
                  onClick={state.manifestSectAvatar}><Crown size={15} /> 法相降临</button>}
                <button className="ink-action" onClick={state.withdrawSectExpedition}>召回弟子</button>
              </div>
            </div>
          )}
          <div className="sect-veins">
            {SPIRIT_VEINS.map((vein) => {
              const owned = sect.controlledVeins.includes(vein.id);
              const canDispatch = availableVein(state, vein.id) && !expedition && guardId !== 0;
              return <article className={`sect-territory ${owned ? 'is-held' : ''}`} key={vein.id}>
                <h4><Flame size={15} /> {vein.name}</h4>
                <p>守关战力 {vein.defense} · 香火 +{formatNumber(vein.faithRate * 60)} / 分</p>
                <details className="folded-detail">
                  <summary>灵脉详情</summary>
                  <p>{vein.description}</p>
                  {vein.prerequisite.length > 0 && <p>前往路线 · {vein.prerequisite.map((id) => VEIN_MAP[id].name).join('、')}</p>}
                </details>
                {owned ? <span className="text-[#ade3cb]">✓ 宗门领地</span> : (
                  <button className="ink-action" disabled={!canDispatch} onClick={() => state.dispatchVeinExpedition(vein.id, guardId)}>出征 · {formatDuration(vein.seconds)}</button>
                )}
              </article>;
            })}
          </div>

        </section>
        <details className="folded-detail" open={disciplesOpen}>
          <summary><UsersRound size={17} aria-hidden="true" /> 弟子堂 <span className="longlife-count">{sect.disciples.length} / {MAX_DISCIPLES}</span></summary>
          <div className="flex justify-end items-center gap-2 flex-wrap mb-2">
            <button className="ink-action" disabled={sect.disciples.length >= MAX_DISCIPLES || state.spiritStones < recruitmentCost(state)} onClick={state.recruitSectDisciple}>
              招纳弟子 · {formatNumber(recruitmentCost(state))} 灵石
            </button>
          </div>
          {sect.disciples.length === 0 && <p className="text-xs text-[#c1b69d]">首位弟子入门后，可任命为护宗战堂弟子，派往玉壶浅脉。</p>}
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {sect.disciples.map((disciple) => {
              const root = SPIRIT_ROOTS[disciple.root as keyof typeof SPIRIT_ROOTS];
              const trait = DISCIPLE_TRAITS[disciple.trait];
              const cost = infusionCost(state, disciple);
              const deployed = expedition?.discipleId === disciple.id;
              const promotionLocked = disciple.rank >= Math.min(MAX_DISCIPLE_RANK, state.realmIndex);
              return <article key={disciple.id} className="sect-disciple">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <strong className="text-[#f1d49b]">{disciple.name}</strong>
                  <span className="text-xs text-[#b5dfc7]">{DISCIPLE_REALMS[disciple.rank - 1]} · 战力 {disciplePower(disciple)}</span>
                </div>
                <p className="text-xs text-[#d8c8a9]">{root.name} · {trait.name}</p>
                <label className="grid gap-1 text-xs text-[#c1b69d]">
                  {deployed ? '争夺灵脉中' : '弟子差事'}
                  <select aria-label={`${disciple.name}差事`} className="ink-select" disabled={deployed} value={disciple.job}
                    onChange={(action) => state.assignDiscipleJob(disciple.id, action.target.value as DiscipleJob)}>
                    {Object.entries(DISCIPLE_JOBS).map(([id, job]) => <option key={id} value={id}>{job.name}</option>)}
                  </select>
                </label>
                <details className="folded-detail">
                  <summary>禀赋与差事</summary>
                  <p>{trait.note}</p>
                  <p>{DISCIPLE_JOBS[disciple.job].note} · 下次回报 {formatDuration(Math.ceil(SECT_CYCLE_SECONDS - disciple.progressSec))}</p>
                </details>
                <button className="ink-action" disabled={promotionLocked || state.qi < cost} onClick={() => state.infuseSectDisciple(disciple.id)}>
                  {promotionLocked ? '已至当前灌顶上限' : `醍醐灌顶 · ${formatNumber(cost)} 灵气`}
                </button>
              </article>;
            })}
          </div>
        </details>
      </>}
    </section>
  );
}
