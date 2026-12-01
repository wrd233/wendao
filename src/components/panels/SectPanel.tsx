import { useState } from 'react';
import { Crown, Flame, Mountain, UsersRound } from 'lucide-react';
import {
  DISCIPLE_JOBS, DISCIPLE_REALMS, DISCIPLE_TRAITS, FAITH_CAP, MAX_DISCIPLE_RANK, MAX_DISCIPLES,
  SECT_CYCLE_SECONDS, SECT_FOUNDING_COST, SPIRIT_ROOTS, SPIRIT_VEINS, VEIN_MAP,
} from '../../data/sect';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { availableVein, canManifestAtVein, disciplePower, infusionCost, manifestationCost, manifestationPower, recruitmentCost } from '../../engine/sectEngine';
import { useGameStore } from '../../store/useGameStore';
import type { DiscipleJob } from '../../types/longLife';
import { formatDuration, formatNumber } from '../../utils/format';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph, type InkTone } from '../visuals/InkGlyph';
import { ItemTile, SheetItem } from '../visuals/ItemTile';
import { SpiritVeinMap } from '../visuals/SpiritVeinMap';

const ROOT_TONES = { metal: 'bone', wood: 'jade', water: 'frost', fire: 'red', earth: 'gold' } as const satisfies Record<keyof typeof SPIRIT_ROOTS, InkTone>;

export function SectPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [name, setName] = useState('问鼎宗');
  const [selectedGuard, setSelectedGuard] = useState(0);
  const stats = computeDerivedStats(state);
  const { sect } = state;
  const guards = sect.disciples.filter((disciple) => disciple.job === 'guard');
  const guardId = guards.some((disciple) => disciple.id === selectedGuard) ? selectedGuard : guards[0]?.id ?? 0;
  const expedition = sect.expedition;
  const enemy = expedition && VEIN_MAP[expedition.veinId];
  const chosenVein = sheet?.startsWith('sect:vein:') ? VEIN_MAP[sheet.slice('sect:vein:'.length)] : undefined;
  const chosenHeld = !!chosenVein && sect.controlledVeins.includes(chosenVein.id);
  const chosenDeployed = !!chosenVein && expedition?.veinId === chosenVein.id;
  const chosenDisciple = sheet === 'sect:first-disciple' ? sect.disciples[0] :
    sheet?.startsWith('sect:disciple:') ? sect.disciples.find((item) => item.id === Number(sheet.slice('sect:disciple:'.length))) : undefined;
  const root = chosenDisciple ? chosenDisciple.root as keyof typeof SPIRIT_ROOTS : undefined;
  const trait = chosenDisciple && DISCIPLE_TRAITS[chosenDisciple.trait];
  const avatarReady = canManifestAtVein(state, stats);

  return (
    <SceneFrame variant="sect" title={sect.name ?? '开宗立派'} status={sect.name && <span className="ink-tag ink-tag-gold">
      <Flame size={14} aria-hidden="true" />香火 {formatNumber(sect.faith)}
    </span>} tools={sect.name && <>
      <button className="ink-action" onClick={() => openSheet('sect:disciples')}><UsersRound size={15} aria-hidden="true" />弟子 {sect.disciples.length}/{MAX_DISCIPLES}</button>
      <button className="ink-action" onClick={() => openSheet('sect:income')}><Mountain size={15} aria-hidden="true" />灵脉 {sect.controlledVeins.length}/{SPIRIT_VEINS.length}</button>
      {expedition && <button className={`ink-action ${avatarReady ? 'glow-gold-ready' : ''}`} onClick={() => openSheet('sect:expedition')}>
        <Crown size={15} aria-hidden="true" />{expedition.contested ? '法相降临' : '出征中'}
      </button>}
    </>}>
      {!sect.name ? (
        <div className="sect-foundation">
          <InkGlyph kind="peak" tone="gold" />
          <form onSubmit={(event) => { event.preventDefault(); state.establishSect(name); }}>
            <label data-guide="sect-found" className="sheet-field">山门名号
              <input className="ink-select" value={name} maxLength={16} onChange={(event) => setName(event.target.value)} />
            </label>
            <button className="ink-primary" disabled={!name.trim() || state.spiritStones < SECT_FOUNDING_COST}>
              开山立宗 · {formatNumber(SECT_FOUNDING_COST)} 灵石
            </button>
          </form>
        </div>
      ) : (
        <div className="sect-map-stage">
          <SpiritVeinMap sect={sect} selected={chosenVein?.id ?? expedition?.veinId ?? ''}
            onSelect={(id) => openSheet(expedition?.veinId === id ? 'sect:expedition' : `sect:vein:${id}`)} />
        </div>
      )}
      {sheet === 'sect:disciples' && <InkSheet id="sect:disciples" title="宗门弟子" eyebrow={`${sect.disciples.length}/${MAX_DISCIPLES} 席`}>
        <div className="tile-grid">
          {sect.disciples.map((disciple) => <ItemTile key={disciple.id} name={disciple.name}
            glyph={{ kind: 'figure', tone: ROOT_TONES[disciple.root as keyof typeof ROOT_TONES] }}
            badge={DISCIPLE_REALMS[disciple.rank - 1]} marked={disciple.job === 'guard' ? 'active' : undefined}
            onClick={() => openSheet(`sect:disciple:${disciple.id}`)} />)}
        </div>
        <div className="sheet-actions">
          <button className="ink-primary" data-guide="sect-recruit" disabled={sect.disciples.length >= MAX_DISCIPLES || state.spiritStones < recruitmentCost(state)}
            onClick={() => {
              state.recruitSectDisciple();
              if (guide?.anchor === 'sect-recruit') closeSheet();
            }}>招纳弟子 · {formatNumber(recruitmentCost(state))} 灵石</button>
        </div>
      </InkSheet>}
      {sheet && chosenDisciple && root && trait && <InkSheet id={sheet} title={chosenDisciple.name} eyebrow={DISCIPLE_REALMS[chosenDisciple.rank - 1]}>
        <SheetItem glyph={{ kind: 'figure', tone: ROOT_TONES[root] }}>
          <strong>{SPIRIT_ROOTS[root].name} · {trait.name}</strong><p>{trait.note}</p>
        </SheetItem>
        <dl className="sheet-metrics"><div><dt>战力</dt><dd>{disciplePower(chosenDisciple)}</dd></div>
          <div><dt>下次回报</dt><dd>{formatDuration(Math.ceil(SECT_CYCLE_SECONDS - chosenDisciple.progressSec))}</dd></div></dl>
        <label className="sheet-field" data-guide={sheet === 'sect:first-disciple' ? 'sect-first-job' : undefined}>
          {expedition?.discipleId === chosenDisciple.id ? '争夺灵脉中' : '弟子差事'}
          <select className="ink-select" aria-label={`${chosenDisciple.name}差事`} disabled={expedition?.discipleId === chosenDisciple.id}
            value={chosenDisciple.job} onChange={(event) => {
              const job = event.target.value as DiscipleJob;
              state.assignDiscipleJob(chosenDisciple.id, job);
              if (guide?.anchor === 'sect-first-job' && job === 'guard') closeSheet();
            }}>
            {Object.entries(DISCIPLE_JOBS).map(([id, role]) => <option key={id} value={id}>{role.name}</option>)}
          </select>
        </label>
        <p>{DISCIPLE_JOBS[chosenDisciple.job].note}</p>
        <div className="sheet-actions">
          <button className="ink-primary" disabled={chosenDisciple.rank >= Math.min(MAX_DISCIPLE_RANK, state.realmIndex) || state.qi < infusionCost(state, chosenDisciple)}
            onClick={() => state.infuseSectDisciple(chosenDisciple.id)}>醍醐灌顶 · {formatNumber(infusionCost(state, chosenDisciple))} 灵气</button>
          <button className="ink-action" onClick={() => openSheet('sect:disciples')}>回到弟子堂</button>
        </div>
      </InkSheet>}
      {sheet && chosenVein && <InkSheet id={sheet} title={chosenVein.name} eyebrow={chosenHeld ? '宗门领地' : '灵脉'}>
        <SheetItem glyph={{ kind: 'peak', tone: chosenHeld ? 'gold' : 'jade' }}><p>{chosenVein.description}</p></SheetItem>
        <dl className="sheet-metrics"><div><dt>守关战力</dt><dd>{chosenVein.defense}</dd></div>
          <div><dt>香火</dt><dd>+{formatNumber(chosenVein.faithRate * 60)}/分</dd></div></dl>
        {chosenVein.prerequisite.length > 0 && <p>前路 · {chosenVein.prerequisite.map((id) => VEIN_MAP[id].name).join('、')}</p>}
        {!chosenHeld && <>
          {guards.length > 0 ? <label className="sheet-field">出征弟子
            <select className="ink-select" value={guardId} onChange={(event) => setSelectedGuard(Number(event.target.value))}>
              {guards.map((disciple) => <option key={disciple.id} value={disciple.id}>{disciple.name} · 战力 {disciplePower(disciple)}</option>)}
            </select>
          </label> : <p>出征前须任命一位护宗战堂弟子。</p>}
          <div className="sheet-actions"><button className="ink-primary" disabled={!availableVein(state, chosenVein.id) || !!expedition || guardId === 0}
            onClick={() => { state.dispatchVeinExpedition(chosenVein.id, guardId); closeSheet(); }}>出征 · {formatDuration(chosenVein.seconds)}</button>
            {chosenDeployed && <button className="ink-action" onClick={() => openSheet('sect:expedition')}>出征战况</button>}
            {!guards.length && <button className="ink-action" onClick={() => openSheet('sect:disciples')}>前往弟子堂</button>}
          </div>
        </>}
      </InkSheet>}
      {sheet === 'sect:expedition' && state.rescueEvent?.source === 'sect' && <InkSheet id="sect:expedition" title="禁地遇险">
        <p>弟子求援。劫修仍在灵脉关口。</p>
        <button className="ink-primary" onClick={() => openSheet('shell:rescue-duel')}>老祖救场</button>
      </InkSheet>}
      {sheet === 'sect:expedition' && state.rescueEvent?.source !== 'sect' && <InkSheet id="sect:expedition" title={enemy?.name ?? '出征战况'} eyebrow={expedition?.contested ? '强敌拦路' : '宗门出征'}>
        {expedition && enemy ? <>
          {expedition.contested ? <dl className="sheet-metrics">
            <div><dt>法相战力</dt><dd>{manifestationPower(state, stats)} / {enemy.defense}</dd></div>
            <div><dt>神识需求</dt><dd>{enemy.spiritMin}</dd></div>
            <div><dt>灵气消耗</dt><dd>{formatNumber(manifestationCost(state))}</dd></div>
          </dl> : <p>余 {formatDuration(Math.ceil(expedition.remainingSec))}</p>}
          <div className="sheet-actions" data-guide={expedition.contested ? 'sect-manifest' : undefined}>
            {expedition.contested && <button className="ink-primary" disabled={!avatarReady} onClick={() => {
              state.manifestSectAvatar();
              closeSheet();
            }}>法相降临</button>}
            <button className="ink-action" onClick={() => { state.withdrawSectExpedition(); closeSheet(); }}>召回弟子</button>
          </div>
        </> : <p>出征已结算。</p>}
      </InkSheet>}
      {sheet === 'sect:income' && <InkSheet id="sect:income" title="宗门供奉">
        <dl className="sheet-metrics">
          <div><dt>香火愿力</dt><dd>{formatNumber(sect.faith)} / {formatNumber(FAITH_CAP)}</dd></div>
          <div><dt>灵脉供奉</dt><dd>+{formatNumber(sect.controlledVeins.reduce((total, id) => total + VEIN_MAP[id].faithRate * 60, 0))}/分</dd></div>
          <div><dt>护宗合击</dt><dd>{formatNumber(stats.sectFormationDps)} 真伤/秒</dd></div>
        </dl>
      </InkSheet>}
    </SceneFrame>
  );
}
