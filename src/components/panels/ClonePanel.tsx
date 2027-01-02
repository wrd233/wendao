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
import { Action, JadeControl, ObjectSlot, OneLine, SceneSeal, SilkScroll } from '../system';
import { relicGlyph } from '../visuals/InkGlyph';
import { SheetItem } from '../visuals/ItemTile';
import { RedDotBadge } from '../gameUi';
import { JourneyVignette } from '../world/JourneyVignette';
import { jobRemaining, journeyLocation } from '../world/journeyLeg';
import '../../styles/scenes/clones.css';
import '../world/worldPanels.css';

const SEAT_NAMES = ['一', '二', '三'];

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
    <SceneFrame
      variant="clones"
      title="元婴分身"
      daoId={state.unlockedSystems.includes('sect') ? undefined : 'sect_court'}
      status={<span className="ink-tag">{capacity}/3 席</span>}
      tools={
        <>
          <button
            type="button"
            style={{ position: 'relative' }}
            className={`ink-action ${mail.length ? 'glow-jade-action' : ''}`}
            data-guide="journey-wait"
            onClick={() => openSheet('clones:letters')}
          >
            <Compass size={15} aria-hidden="true" />
            来信 {mail.length}{rescue !== null ? ' · 求援' : urgent && ' · 急报'}
            <RedDotBadge count={mail.length} show={mail.length > 0 || rescue !== null} />
          </button>
          <button
            type="button"
            style={{ position: 'relative' }}
            className={`ink-action ${forgeReady ? 'glow-jade-action' : ''}`}
            onClick={() => openSheet('clones:forge')}
          >
            <Gem size={15} aria-hidden="true" />
            合成 {state.clones.fragments}/{FRAGMENTS_PER_RELIC}
            <RedDotBadge show={forgeReady} />
          </button>
        </>
      }
    >
      <div className="wd-clones-root" data-ui="v16" data-scene="clones" data-local-scroll>
        <SceneSeal
          title="化身崖"
          location={`${capacity}/3 席可用`}
        />

        <section className="wd-clones-section" aria-label="分身派遣">
          <div className="wd-clones-head">
            <h3>分身派遣</h3>
            <p>{idle >= 0 ? '有分身正闲着。派去当差，还是下山走走？' : '全员干活中 · 点击查看进度'}</p>
          </div>

          <div className="wd-clones-seats" role="group" aria-label="分身岗位">
            {state.clones.slots.map((unit, index) => {
              const locked = index >= capacity;
              const unitJob = locked ? 'idle' : unit.job;
              const remaining = locked ? null : jobRemaining(state, unit);
              const progress = remaining === null ? 0 : Math.min(100, unit.progressSec / CLONE_JOBS[unitJob].seconds * 100);
              const detail = locked
                ? (index < 2 ? REALMS[5].name + '解锁' : REALMS[6].name + '或三心化身诀解锁')
                : remaining !== null
                  ? formatDuration(remaining) + ' 后回报'
                  : unitJob === 'tower'
                    ? '待拓印塔层'
                    : unitJob === 'furnace'
                      ? '自动盯丹炉'
                      : '点击派遣';
              return (
                <button
                  key={index}
                  type="button"
                  className="wd-clone-card"
                  data-clone-seat={index}
                  data-job={unitJob}
                  disabled={locked}
                  aria-label={`分身 ${SEAT_NAMES[index]} · ${locked ? '未解锁' : CLONE_JOBS[unitJob].name}`}
                  aria-describedby={`journey-progress-${index}`}
                  onClick={() => openSheet(`clones:job:${index}`)}
                >
                  <RedDotBadge show={!locked && unitJob === 'idle'} />
                  <div className="wd-clone-card-top">
                    <span className="wd-clone-ordinal">{SEAT_NAMES[index]}</span>
                    <ObjectSlot
                      id={`clone-seat-${index}`}
                      name={locked ? '未凝身' : CLONE_JOBS[unitJob].name}
                      shortName={locked ? '未凝身' : CLONE_JOBS[unitJob].name}
                      size={48}
                      state={locked ? 'locked' : unitJob === 'idle' ? 'empty' : 'equipped'}
                      stateLabel={locked ? '未开' : unitJob === 'idle' ? '空闲' : '当差'}
                      art={<JourneyVignette scene={unitJob} />}
                    />
                    <div style={{ minWidth: 0 }}>
                      <strong className="wd-t3" style={{ display: 'block' }}>{locked ? '未凝身' : CLONE_JOBS[unitJob].name}</strong>
                      {!locked && <small className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{journeyLocation(unit, index)}</small>}
                    </div>
                  </div>
                  <div id={`journey-progress-${index}`} className="wd-clone-progress wd-num">
                    <span className="wd-clone-track" aria-hidden="true">
                      <span style={{ width: progress + '%' }} />
                    </span>
                    <span>{detail}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="wd-clones-section" aria-label="山外来书">
          <div className="wd-clones-head">
            <h3>山外来书</h3>
            <p className="wd-num">游历 {state.clones.trips} 趟 · 见闻 {state.clones.memoirs}</p>
          </div>
          {rescue !== null ? (
            <button type="button" className="wd-clone-letter-btn is-urgent" onClick={() => openSheet('shell:rescue-duel')}>
              <Flame size={19} aria-hidden="true" />
              <strong>断潮古渡求援</strong>
              <span>老祖救场</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : readable[0] ? (
            <button type="button" className="wd-clone-letter-btn" onClick={() => readLetter(readable[0].serial)}>
              <Mail size={18} aria-hidden="true" />
              <strong>{JOURNEY_MAP[readable[0].eventId].name}</strong>
              <span>{urgent ? '急报' : '拆阅'}</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <OneLine
              kind="info"
              value={available.some(unit => unit.job === 'travel') ? '山水迢迢，且候雁来。' : '遣分身下山，归来可拆游历信札。'}
            />
          )}
        </section>
      </div>

      {sheet && slot && job && (
        <SilkScroll
          sheetId={sheet}
          title={`分身 ${SEAT_NAMES[jobIndex]}`}
          eyebrow={`${journeyLocation(slot, jobIndex)} · ${job.name}`}
          onClose={closeSheet}
        >
          <div data-ui="v16" data-scene="clones" className="wd-clone-sheet-body">
            <p className="wd-t2"><TermText text={job.description} /></p>
            {!!slot.progressSec && <OneLine kind="risk" value="改派将从头计时，已收好的收获保留。" />}

            <div data-guide={`clone-job-${jobIndex}`}>
              <JadeControl
                kind="single"
                label="派遣岗位"
                ariaLabel="派遣岗位"
                value={slot.job}
                options={(Object.keys(CLONE_JOBS) as CloneJob[]).map((id) => ({
                  value: id,
                  label: CLONE_JOBS[id].name,
                  subLabel: id === 'tower' && !state.imprintedSweepWave
                    ? '须先拓印'
                    : CLONE_JOBS[id].seconds
                      ? formatDuration(Math.ceil(CLONE_JOBS[id].seconds / cloneJobSpeed(state, id))) + ' 一趟'
                      : id === 'furnace'
                        ? '耗神识压炉'
                        : '暂停差事',
                  disabled: id === 'furnace' && slot.job !== id && state.clones.slots.slice(0, capacity).some((unit) => unit.job === id),
                  disabledReason: '已有分身正在看守丹炉',
                  dataAttrs: { 'data-clone-job': id },
                }))}
                onDraft={(id) => {
                  state.assignCloneJob(jobIndex, id);
                  if (guide?.anchor === `clone-job-${jobIndex}` && id !== 'idle') closeSheet();
                }}
              />
            </div>

            {slot.job === 'tower' && state.imprintedSweepWave === 0 ? (
              <Action tone="battle" size="compact" verb="前往锁妖塔拓印战绩" onIntent={() => navigateTo('combat')} />
            ) : job.seconds > 0 && (
              <>
                <div className="wd-clone-progress">
                  <span className="wd-clone-track" role="progressbar" aria-label="派遣进度" aria-valuenow={Math.floor(slot.progressSec / job.seconds * 100)}>
                    <span style={{ width: `${slot.progressSec / job.seconds * 100}%` }} />
                  </span>
                </div>
                <dl className="wd-clone-metrics wd-num">
                  <div>
                    <dt>下次回报</dt>
                    <dd>{formatDuration(Math.ceil((job.seconds - slot.progressSec) / cloneJobSpeed(state, slot.job)))}</dd>
                  </div>
                  <div>
                    <dt>已回报</dt>
                    <dd>{slot.cycles} 次</dd>
                  </div>
                </dl>
              </>
            )}
          </div>
        </SilkScroll>
      )}

      {sheet === 'clones:letters' && (
        <SilkScroll
          sheetId="clones:letters"
          title="游历信札"
          eyebrow={`${state.clones.notices.length}/${MAX_JOURNEY_NOTICES} 封${urgent ? ' · 另有急报' : ''}`}
          onClose={closeSheet}
        >
          <div data-ui="v16" data-scene="clones" className="wd-clone-sheet-body">
            {state.rescueEvent?.source === 'clones' && (
              <Action
                tone="rite"
                size="compact"
                verb="劫渡求援 · 老祖救场"
                dataAttrs={{ 'data-guide': guide?.anchor === 'journey-letter' && !readable.length ? 'journey-letter' : 'clone-rescue' }}
                onIntent={() => openSheet('shell:rescue-duel')}
              />
            )}

            <div className="wd-clone-choice-card" data-guide="clone-notices" tabIndex={-1}>
              <strong className="wd-t3 wd-num">游历见闻 {state.clones.memoirs}</strong>
              <div className="wd-clone-row">
                <Action
                  tone="secondary"
                  size="compact"
                  verb={`换仙坊刷新 · ${memoirExchangeCost(state)} 见闻`}
                  state={state.clones.memoirs < memoirExchangeCost(state) ? 'disabled' : 'idle'}
                  onIntent={() => state.exchangeMemoirs('refresh')}
                />
                <Action
                  tone="secondary"
                  size="compact"
                  verb={`换灵草包 · ${memoirExchangeCost(state)} 见闻`}
                  state={state.clones.memoirs < memoirExchangeCost(state) ? 'disabled' : 'idle'}
                  onIntent={() => state.exchangeMemoirs('herbs')}
                />
              </div>
            </div>

            <dl className="wd-clone-metrics wd-num">
              <div><dt>灵压</dt><dd>{spiritPressure(state)}</dd></div>
              <div><dt>心魔</dt><dd>{formatNumber(state.heartDemon)}</dd></div>
            </dl>

            {!mail.length && capacity > 0 && (
              <Action tone="secondary" size="compact" verb="派分身下山游历" onIntent={() => openSheet(`clones:job:${Math.max(0, idle)}`)} />
            )}

            <div className="wd-clone-sheet-body">
              {readable.map((item, index) => {
                const letter = JOURNEY_MAP[item.eventId];
                const auction = letter.kind === 'auction';
                const Icon = auction ? Gavel : Mail;
                return (
                  <button
                    type="button"
                    key={item.serial}
                    className={`wd-clone-letter-btn ${item === urgent ? 'is-urgent' : ''}`}
                    data-guide={index === 0 ? 'journey-letter' : undefined}
                    onClick={() => readLetter(item.serial)}
                  >
                    <Icon size={18} aria-hidden="true" />
                    <strong>{letter.name}</strong>
                    <span>{item === urgent ? '万里急报' : auction ? '赴拍' : '拆阅'}</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </SilkScroll>
      )}

      {sheet === 'clones:forge' && (
        <SilkScroll sheetId="clones:forge" title="古宝拼合" onClose={closeSheet}>
          <div data-ui="v16" data-scene="clones" className="wd-clone-sheet-body">
            <SheetItem glyph={relicGlyph(chosenForge)}>
              <p className="wd-t2">拓印第 12 层起可获碎片。巡天道印提高掉落与神识底蕴。</p>
            </SheetItem>
            <div className="wd-clone-progress wd-num">
              <span
                className="wd-clone-track"
                role="progressbar"
                aria-label="巡天道印碎片"
                aria-valuemax={FRAGMENTS_PER_RELIC}
                aria-valuenow={Math.min(state.clones.fragments, FRAGMENTS_PER_RELIC)}
              >
                <span style={{ width: `${Math.min(1, state.clones.fragments / FRAGMENTS_PER_RELIC) * 100}%` }} />
              </span>
              <span>{state.clones.fragments} / {FRAGMENTS_PER_RELIC} 枚碎片</span>
            </div>
            <Action
              tone={forgeReady ? 'rite' : 'battle'}
              size="compact"
              verb={holdsTrueRelic(state, FRAGMENT_RELIC) ? '已得巡天道印' : '合成巡天道印'}
              state={forgeReady ? 'idle' : 'disabled'}
              onIntent={state.forgeAncientRelic}
            />
          </div>
        </SilkScroll>
      )}

      {sheet === 'clones:letter' && event && notice && (
        <SilkScroll
          sheetId="clones:letter"
          title={event.name}
          eyebrow={event.kind === 'auction' ? '黑市拍卖' : '分身游历'}
          onClose={closeSheet}
        >
          <div data-ui="v16" data-scene="clones" className="wd-clone-sheet-body">
            <p className="wd-t2">{event.description}</p>

            {event.kind === 'journey' ? (
              <div className="wd-clone-sheet-body">
                {event.choices.map((choice) => {
                  const affordable = state.spiritStones >= (choice.cost ?? 0);
                  const authorized = !choice.authority || meetsAuthority(state, choice.authority);
                  return (
                    <div className="wd-clone-choice-card" key={choice.id}>
                      <div>
                        <strong className="wd-t3" style={{ display: 'block' }}>{choice.name}</strong>
                        <p className="wd-t2">{choice.description}</p>
                        {choice.authority && <p className="wd-t1" style={{ color: 'var(--wd-ochre)' }}>{authorityText(choice.authority)}</p>}
                      </div>
                      <Action
                        tone="battle"
                        size="compact"
                        verb="选择"
                        state={!authorized || !affordable ? 'disabled' : 'idle'}
                        onIntent={() => settle({ choice: choice.id })}
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <OneLine
                  kind="progress"
                  value={`当前最高价 ${formatNumber(minimumBid - event.increment)} 灵石 · 每次加价至少 ${event.increment}`}
                />
                <p className="wd-t2">
                  拍品：{event.reward.relicId
                    ? RELIC_MAP[event.reward.relicId].name
                    : Object.entries(event.reward.herbs ?? {}).map(([id, count]) => `${HERB_MAP[id].name} ×${count}`).join('、')}
                </p>
                {duplicateRelic ? (
                  <OneLine kind="info" value="已拥有这件法宝。" />
                ) : (
                  <>
                    <div className="wd-clone-row">
                      <JadeControl
                        kind="text"
                        inputType="number"
                        inputMode="numeric"
                        min={minimumBid}
                        label="竞价灵石"
                        placeholder={String(minimumBid)}
                        value={bid}
                        onDraft={setBid}
                      />
                      <Action
                        tone="battle"
                        size="compact"
                        verb={`出价 ${formatNumber(offer)}`}
                        state={!Number.isSafeInteger(offer) || offer < minimumBid || offer > state.spiritStones ? 'disabled' : 'idle'}
                        onIntent={() => settle({ bid: offer })}
                      />
                    </div>
                    <div className="wd-clone-choice-card">
                      <div>
                        <strong className="wd-t3" style={{ display: 'block' }}>威压半价截拍</strong>
                        <p className="wd-t2 wd-num">{Math.ceil(event.reserve / 2)} 灵石 · 心魔 +35</p>
                        <p className="wd-t1" style={{ color: 'var(--wd-ochre)' }}>{authorityText(event.authority)}</p>
                      </div>
                      <Action
                        tone="secondary"
                        size="compact"
                        verb="施压"
                        loss="心魔 +35"
                        state={!meetsAuthority(state, event.authority) || state.spiritStones < Math.ceil(event.reserve / 2) ? 'disabled' : 'idle'}
                        onIntent={() => settle({ pressure: true })}
                      />
                    </div>
                  </>
                )}
              </>
            )}

            <div className="wd-clone-row">
              <Action tone="secondary" size="compact" verb="辞去本帖" onIntent={() => settle({ pass: true })} />
              <Action tone="link" size="compact" verb="返回信札" onIntent={() => openSheet('clones:letters')} />
            </div>
          </div>
        </SilkScroll>
      )}
    </SceneFrame>
  );
}
