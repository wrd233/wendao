import { useState } from 'react';
import { Compass, Gavel, Gem, Mail, ChevronRight, Flame } from 'lucide-react';
import { CLONE_JOBS, FRAGMENT_RELIC, FRAGMENTS_PER_RELIC, JOURNEY_MAP, MAX_JOURNEY_NOTICES } from '../../data/clones';
import type { AuthorityRequirement } from '../../data/clones';
import { HERB_MAP } from '../../data/herbs';
import { REALMS } from '../../data/realms';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { canForgeFragmentRelic, cloneCapacity, cloneJobSpeed, memoirExchangeCost, meetsAuthority, rivalBid, spiritPressure } from '../../engine/cloneEngine';
import { holdsTrueRelic } from '../../engine/equipmentCollection';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { CloneJob, JourneyDecision } from '../../types/longLife';
import { formatDuration, formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { relicGlyph, type InkTone } from '../visuals/InkGlyph';
import { SheetItem } from '../visuals/ItemTile';
import { RedDotBadge } from '../gameUi';
import { JourneyVignette } from '../world/JourneyVignette';
import { jobRemaining, journeyLocation } from '../world/journeyLeg';
import '../world/worldPanels.css';

const SEAT_NAMES = ['一', '二', '三'];

const JOB_TONES: Record<CloneJob, InkTone> = { idle: 'bone', tower: 'frost', furnace: 'red', travel: 'jade' };

function authorityText(rule: AuthorityRequirement) {
  return `${REALMS[rule.realm].name} · 神识 ${rule.spirit} · 灵压 ${rule.pressure}`;
}

export function ClonePanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const capacity = cloneCapacity(state);
  const available = state.clones.slots.slice(0, capacity);
  const idle = available.findIndex(unit => unit.job === 'idle');
  const [selectedSerial, setSelectedSerial] = useState<number | null>(null);
  const [bid, setBid] = useState('');
  const forgeReady = canForgeFragmentRelic(state);
  const urgent = state.clones.urgentNotice;
  const mail = urgent ? [urgent, ...state.clones.notices] : state.clones.notices;
  const rescue = state.rescueEvent?.source === 'clones' ? state.rescueEvent.serial : null;
  const readable = mail.filter(item => item.serial !== rescue);
  const notice = readable.find((item) => item.serial === selectedSerial);
  const event = notice ? JOURNEY_MAP[notice.eventId] : null;
  const duplicateRelic = event?.kind === 'auction' && event.reward.relicId && holdsTrueRelic(state, event.reward.relicId);
  const minimumBid = event?.kind === 'auction' && notice ? rivalBid(event, notice.serial) + event.increment : 0;
  const offer = Number(bid || minimumBid);
  const readLetter = (serial: number) => {
    setSelectedSerial(serial);
    setBid('');
    openSheet('clones:letter');
  };
  const settle = (decision: JourneyDecision) => {
    if (!notice) return;
    state.settleJourney(notice.serial, decision);
    const inbox = useGameStore.getState().clones;
    if (inbox.urgentNotice?.serial !== notice.serial && !inbox.notices.some((item) => item.serial === notice.serial)) {
      closeSheet();
      setSelectedSerial(null);
    }
  };

  const jobIndex = sheet?.startsWith('clones:job:') ? Number(sheet.slice('clones:job:'.length)) : -1;
  const slot = jobIndex >= 0 && jobIndex < capacity ? state.clones.slots[jobIndex] : undefined;
  const job = slot && CLONE_JOBS[slot.job];
  const chosenForge = RELIC_MAP[FRAGMENT_RELIC];

  return (
    <SceneFrame variant="clones" title="元婴分身" daoId={state.unlockedSystems.includes('sect') ? undefined : 'sect_court'}
      status={<span className="ink-tag">{capacity}/3 席</span>} tools={<>
      <button style={{ position: 'relative' }} className={`ink-action ${mail.length ? 'glow-jade-action' : ''}`} data-guide="journey-wait"
        onClick={() => openSheet('clones:letters')}><Compass size={15} aria-hidden="true" />来信 {mail.length}{rescue !== null ? ' · 求援' : urgent && ' · 急报'}<RedDotBadge count={mail.length} show={mail.length > 0 || rescue !== null} /></button>
      <button style={{ position: 'relative' }} className={`ink-action ${forgeReady ? 'glow-jade-action' : ''}`} onClick={() => openSheet('clones:forge')}>
        <Gem size={15} aria-hidden="true" />合成 {state.clones.fragments}/{FRAGMENTS_PER_RELIC}
        <RedDotBadge show={forgeReady} />
      </button>
    </>}>
      <div className="journey-scroll" data-local-scroll>
        <div className="journey-assembly">
          <div className="journey-heading">
            <h3>分身派遣</h3>
            <p>{idle >= 0 ? '有分身正闲着。派去当差，还是下山走走？' : '全员干活中 · 点击查看进度'}</p>
          </div>
          <div className="journey-seats" role="group" aria-label="分身岗位">
            {state.clones.slots.map((unit, index) => {
              const locked = index >= capacity;
              const job = locked ? 'idle' : unit.job;
              const remaining = locked ? null : jobRemaining(state, unit);
              const progress = remaining === null ? 0 : Math.min(100, unit.progressSec / CLONE_JOBS[job].seconds * 100);
              const detail = locked ? (index < 2 ? REALMS[5].name + '解锁' : REALMS[6].name + '或三心化身诀解锁')
                : remaining !== null ? formatDuration(remaining) + ' 后回报'
                : job === 'tower' ? '待拓印塔层' : job === 'furnace' ? '自动盯丹炉' : '点击派遣';
              return (
                <button key={index} type="button" style={{ position: 'relative' }} className="clone-tile journey-seal"
                  data-clone-seat={index} data-job={job} disabled={locked}
                  aria-label={`分身 ${SEAT_NAMES[index]} · ${locked ? '未解锁' : CLONE_JOBS[job].name}`}
                  aria-describedby={`journey-progress-${index}`}
                  onClick={() => openSheet(`clones:job:${index}`)}>
                  <RedDotBadge show={!locked && job === 'idle'} />
                  <span className="journey-paper"><JourneyVignette scene={job}/></span>
                  <span className="journey-ordinal">{SEAT_NAMES[index]}</span>
                  <span className="journey-name">
                    <strong>{locked ? '未凝身' : CLONE_JOBS[job].name}</strong>
                    {!locked && <small>{journeyLocation(unit, index)}</small>}
                  </span>
                  <span id={`journey-progress-${index}`} className="journey-progress num-tabular">
                    <span className="journey-track" aria-hidden="true"><span style={{ width: progress + '%' }} /></span>
                    {detail}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="journey-letters">
            <div className="journey-heading">
              <h3>山外来书</h3>
              <p>游历 {state.clones.trips} 趟 · 见闻 {state.clones.memoirs}</p>
            </div>
            {rescue !== null ? (
              <button type="button" className="journey-line is-urgent" onClick={() => openSheet('shell:rescue-duel')}>
                <Flame size={19} aria-hidden="true"/><strong>断潮古渡求援</strong><span>老祖救场</span><ChevronRight size={16}/>
              </button>
            ) : readable[0] ? (
              <button type="button" className="journey-line" onClick={() => readLetter(readable[0].serial)}>
                <Mail size={18} aria-hidden="true"/>
                <strong>{JOURNEY_MAP[readable[0].eventId].name}</strong>
                <span>{urgent ? '急报' : '拆阅'}</span><ChevronRight size={16}/>
              </button>
            ) : (
              <p className="journey-empty">{available.some(unit => unit.job === 'travel')
                ? '山水迢迢，且候雁来。' : '遣分身下山，归来可拆游历信札。'}</p>
            )}
          </div>
        </div>
      </div>
      {sheet && slot && job && <InkSheet id={sheet} title={`分身 ${SEAT_NAMES[jobIndex]}`} eyebrow={`${journeyLocation(slot, jobIndex)} · ${job.name}`}>
        <SheetItem glyph={{ kind: 'figure', tone: JOB_TONES[slot.job] }}><p><TermText text={job.description} /></p></SheetItem>
         {!!slot.progressSec && <p>改派将从头计时，已入囊的收获保留。</p>}
        <div className="sheet-actions clone-jobs" role="group" aria-label="派遣岗位" data-guide={`clone-job-${jobIndex}`}>
          {(Object.keys(CLONE_JOBS) as CloneJob[]).map((id) => <button type="button" key={id}
            className="ink-action" data-clone-job={id} aria-pressed={slot.job === id}
            disabled={id === 'furnace' && slot.job !== id && state.clones.slots.slice(0, capacity).some((unit) => unit.job === id)}
            onClick={() => {
              state.assignCloneJob(jobIndex, id);
              if (guide?.anchor === `clone-job-${jobIndex}` && id !== 'idle') closeSheet();
            }}><b>{CLONE_JOBS[id].name}</b><small>{id === 'tower' && !state.imprintedSweepWave ? '须先拓印' :
              CLONE_JOBS[id].seconds ? formatDuration(Math.ceil(CLONE_JOBS[id].seconds / cloneJobSpeed(state, id))) + ' 一趟' :
              id === 'furnace' ? '耗神识压炉' : '暂停差事'}</small></button>)}
        </div>
        {slot.job === 'tower' && state.imprintedSweepWave === 0 ? <button className="ink-primary" onClick={() => navigateTo('combat')}>前往锁妖塔拓印战绩</button> : job.seconds > 0 && <>
          <div className="ink-meter" role="progressbar" aria-label="派遣进度" aria-valuenow={Math.floor(slot.progressSec / job.seconds * 100)}>
            <div style={{ width: `${slot.progressSec / job.seconds * 100}%` }} />
          </div>
          <dl className="sheet-metrics">
            <div><dt>下次回报</dt><dd>{formatDuration(Math.ceil((job.seconds - slot.progressSec) / cloneJobSpeed(state, slot.job)))}</dd></div>
            <div><dt>已回报</dt><dd>{slot.cycles} 次</dd></div>
          </dl>
        </>}
      </InkSheet>}
      {sheet === 'clones:letters' && <InkSheet id="clones:letters" title="游历信札" eyebrow={`${state.clones.notices.length}/${MAX_JOURNEY_NOTICES} 封${urgent ? ' · 另有急报' : ''}`}>
        {state.rescueEvent?.source === 'clones' && <button className="ink-primary" data-guide={guide?.anchor === 'journey-letter' && !readable.length ? 'journey-letter' : 'clone-rescue'} onClick={() => openSheet('shell:rescue-duel')}>劫渡求援 · 老祖救场</button>}
        <div className="sink-preview" data-guide="clone-notices" tabIndex={-1}>
          <strong>游历见闻 {state.clones.memoirs}</strong>
          <div className="sheet-actions">
            <button className="ink-action" disabled={state.clones.memoirs < memoirExchangeCost(state)}
              onClick={() => state.exchangeMemoirs('refresh')}>换仙坊刷新 · {memoirExchangeCost(state)} 见闻</button>
            <button className="ink-action" disabled={state.clones.memoirs < memoirExchangeCost(state)}
              onClick={() => state.exchangeMemoirs('herbs')}>换灵草包 · {memoirExchangeCost(state)} 见闻</button>
          </div>
        </div>
        <dl className="sheet-metrics">
          <div><dt>灵压</dt><dd>{spiritPressure(state)}</dd></div><div><dt>心魔</dt><dd>{formatNumber(state.heartDemon)}</dd></div>
        </dl>
        {!mail.length && capacity > 0 && <button className="ink-action" onClick={() => openSheet(`clones:job:${Math.max(0, idle)}`)}>派分身下山游历</button>}
        <div className="journey-post">
          {readable.map((item, index) => {
            const letter = JOURNEY_MAP[item.eventId];
            const auction = letter.kind === 'auction';
            const Icon = auction ? Gavel : Mail;
            return (
              <button type="button" key={item.serial} className={`journey-line ${item === urgent ? 'is-urgent' : auction ? 'is-auction' : ''}`}
                data-guide={index === 0 ? 'journey-letter' : undefined} onClick={() => readLetter(item.serial)}>
                <Icon size={18} aria-hidden="true"/><strong>{letter.name}</strong>
                <span>{item === urgent ? '万里急报' : auction ? '赴拍' : '拆阅'}</span><ChevronRight size={16}/>
              </button>
            );
          })}
        </div>
      </InkSheet>}
      {sheet === 'clones:forge' && <InkSheet id="clones:forge" title="古宝拼合">
        <SheetItem glyph={relicGlyph(chosenForge)}><p>拓印第 12 层起可获碎片。巡天道印提高掉落与神识底蕴。</p></SheetItem>
        <div className="ink-meter" role="progressbar" aria-label="巡天道印碎片" aria-valuemax={FRAGMENTS_PER_RELIC} aria-valuenow={Math.min(state.clones.fragments, FRAGMENTS_PER_RELIC)}>
          <div style={{ width: `${Math.min(1, state.clones.fragments / FRAGMENTS_PER_RELIC) * 100}%` }} />
        </div>
        <div className="sheet-actions"><button className="ink-primary" disabled={!forgeReady} onClick={state.forgeAncientRelic}>
          {holdsTrueRelic(state, FRAGMENT_RELIC) ? '已得巡天道印' : '合成巡天道印'}
        </button></div>
      </InkSheet>}
      {sheet === 'clones:letter' && event && notice && (
        <InkSheet id="clones:letter" title={event.name} eyebrow={event.kind === 'auction' ? '黑市拍卖' : '分身游历'}>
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
          <button className="ink-action justify-self-start" onClick={() => openSheet('clones:letters')}>返回信札</button>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
