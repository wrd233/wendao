import { useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, Crown, RefreshCw, Sparkles, UserMinus, UserPlus, Wand2 } from 'lucide-react';
import { JadeControl } from '../system';
import { inkSynth } from '../../audio/inkSynth';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import {
  DISCIPLE_JOBS,
  DISCIPLE_REALMS,
  DISCIPLE_TRAITS,
  MAX_DISCIPLE_RANK,
  MAX_FREE_RECRUIT_REFRESHES,
  SECT_CYCLE_SECONDS,
  SPIRIT_ROOTS,
} from '../../data/sect';
import {
  RTS_ARCHETYPE_DOCTRINE,
  RTS_DOCTRINES,
  RTS_ROOT_DOCTRINE,
  RTS_SECT_SEALS,
  RTS_TRAITS,
  type RtsRoot,
  type RtsTrait,
} from '../../data/sectRts';
import { buildRelicEffectForState, describeRelicBaseEffect, rtsRelicSoul } from '../../data/sectRtsRelics';
import { daoTier } from '../../engine/daoLadderEngine';
import { sectInfusionUnlocked } from '../../engine/progressionUnlocks';
import {
  disciplePower,
  discipleRankLimit,
  infusionCost,
  infusionStoneCost,
  innerDiscipleLimit,
  innerDisciples,
  isInnerDisciple,
  outerDisciples,
  recruitmentCost,
  recruitRefreshCost,
  rollTraitChoices,
  totalDiscipleLimit,
  traitRerollCost,
} from '../../engine/sectEngine';
import {
  canInscribeSectStele,
  sectGiftCandidates,
  sectSupplyChoices,
  sectSupplyName,
  sectTeachingUnlocked,
  teachableSectArts,
} from '../../engine/sectTeachingEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { Disciple, DiscipleJob, SectRoot } from '../../types/longLife';
import { formatDuration, formatNumber } from '../../utils/format';
import { DaoGate } from '../layout/SingularityEntry';
import { describeSupplyEffect } from '../sect/sectRtsPresentation';
import { InkGlyph, type InkTone } from '../visuals/InkGlyph';
import { COMMANDER_BRIEF } from './SectRtsBriefing';

export const ROOT_TONES = { metal: 'bone', wood: 'jade', water: 'frost', fire: 'red', earth: 'gold' } as const satisfies Record<
  keyof typeof SPIRIT_ROOTS,
  InkTone
>;

const DISCIPLE_JOB_ORDER: readonly DiscipleJob[] = ['guard', 'garden', 'expedition', 'mine'];
const DISCIPLE_JOB_META: Record<DiscipleJob, { short: string; cue: string }> = {
  guard: { short: '护宗', cue: '香火·合击' },
  garden: { short: '药园', cue: '灵草培育' },
  expedition: { short: '探险', cue: '灵材古宝' },
  mine: { short: '采掘', cue: '灵脉灵石' },
};

const ROOT_LIST: readonly SectRoot[] = ['metal', 'wood', 'water', 'fire', 'earth'];

function chiefStyleNote(root: keyof typeof SPIRIT_ROOTS) {
  if (root === 'water' || root === 'wood') return '入塔与论道时周期张盾回血护体';
  if (root === 'fire') return '入塔与论道时周期降落紫雷助战';
  return '入塔与论道时周期御剑合击破敌';
}

function rankMilestoneNote(nextRank: number): string {
  if (nextRank === 4) return ' · 金丹里程碑：开局祖庭 +2 兵';
  if (nextRank === 6) return ' · 化神里程碑：全军战意获取 +10%';
  if (nextRank === 7) return ' · 圆满里程碑：开局自带 50 战意、宗气 +10%';
  return '';
}

function artMasteryTip(score: 1 | 2 | 3): string {
  if (score === 3) return '大成：流派核心 +25%，开局宗气 +15';
  if (score === 2) return '小成：流派核心 +12%，宗气充能 +6%';
  return '入门：激活全效流派定式';
}

export function SectDisciplesHallContent({
  simple = false,
  guideAnchor,
  onOpenDisciple,
  onCloseAfterRecruit,
}: {
  simple?: boolean;
  guideAnchor?: string;
  onOpenDisciple: (id: number) => void;
  onCloseAfterRecruit: () => void;
}) {
  const state = useGameStore();
  const { sect } = state;
  const inner = innerDisciples(state);
  const outer = outerDisciples(state);
  const innerLimit = innerDiscipleLimit(state);
  const totalLimit = totalDiscipleLimit(state);
  const sectTier = daoTier(state, 'sect_court');
  const forceRecruit = guideAnchor === 'sect-recruit' || sect.disciples.length === 0;
  const [tab, setTab] = useState<'inner' | 'outer' | 'recruit'>(forceRecruit ? 'recruit' : 'inner');
  const [rootFilter, setRootFilter] = useState<SectRoot | 'all'>('all');
  const [confirmDismissId, setConfirmDismissId] = useState<number | null>(null);
  const [biasRoot, setBiasRoot] = useState<SectRoot | null>(sect.recruitBiasRoot ?? null);

  useEffect(() => {
    if (forceRecruit) setTab('recruit');
  }, [forceRecruit]);

  useEffect(() => {
    if (tab === 'recruit' && (!sect.recruitPool || sect.recruitPool.length === 0)) {
      state.ensureSectRecruitPool();
    }
  }, [tab, sect.recruitPool, state]);

  const pool = sect.recruitPool ?? [];
  const recCost = recruitmentCost(state);
  const refCost = recruitRefreshCost(state);
  const fullTotal = sect.disciples.length >= totalLimit;
  const tournamentActive = state.sectTournament?.status === 'active';
  const filteredOuter = rootFilter === 'all' ? outer : outer.filter((d) => d.root === rootFilter);
  const outerHallCounts: Record<DiscipleJob, number> = { guard: 0, garden: 0, expedition: 0, mine: 0 };
  for (const d of outer) outerHallCounts[d.job]++;

  return (
    <div className="sect-hall-wrap" data-first-hall={simple} data-guide="sect-disciples">
      {(!simple || sect.disciples.length > 0) && (
        <div className="sect-hall-tabs" role="tablist" aria-label="弟子堂分区">
          <button type="button" role="tab" aria-selected={tab === 'inner'} className="ink-action" onClick={() => setTab('inner')}>
            内门真传 {inner.length}/{innerLimit}
          </button>
          {(!simple || outer.length > 0 || inner.length >= innerLimit) && <button type="button" role="tab" aria-selected={tab === 'outer'} className="ink-action" onClick={() => setTab('outer')}>
            外门执事 {outer.length}/{Math.max(0, totalLimit - innerLimit)}
          </button>}
          <button type="button" role="tab" aria-selected={tab === 'recruit'} className="ink-action" onClick={() => setTab('recruit')}>
            <UserPlus size={13} aria-hidden="true" />山门招贤榜
          </button>
        </div>
      )}

      {tab === 'inner' && (
        <div className="sect-hall-section">
          {inner.length === 0 ? (
            <p className="sect-roster-empty">暂无内门真传，可前往「山门招贤榜」择才收徒，或将外门弟子晋升真传。</p>
          ) : (
            <div className="sect-inner-grid" data-local-scroll>
              {inner.map((disciple) => {
                const isChief = state.chiefDiscipleId === disciple.id;
                const root = disciple.root as SectRoot;
                const trait = DISCIPLE_TRAITS[disciple.trait];
                const rtsTrait = RTS_TRAITS[disciple.trait as RtsTrait];
                const lesson = state.sectTeaching[disciple.id];
                const art = lesson?.art ? TECHNIQUE_MAP[lesson.art.techniqueId] : undefined;
                const doctrine = art ? RTS_ARCHETYPE_DOCTRINE[art.archetype] : RTS_ROOT_DOCTRINE[root];
                const relicMeta = lesson?.relicId ? buildRelicEffectForState(state, lesson.relicId, doctrine) : null;
                return (
                  <button
                    type="button"
                    key={disciple.id}
                    className="sect-inner-card"
                    data-root={root}
                    data-chief={isChief}
                    onClick={() => onOpenDisciple(disciple.id)}
                  >
                    <div className="sect-inner-top">
                      <span className="sect-commander-root" aria-hidden="true">{SPIRIT_ROOTS[root].name[0]}</span>
                      <div className="sect-inner-title">
                        <strong>
                          {disciple.name}
                          {isChief && <em className="sect-mini-badge gold">首席</em>}
                        </strong>
                        <small>{DISCIPLE_REALMS[disciple.rank - 1]} · {DISCIPLE_JOB_META[disciple.job].short} · 战力 {disciplePower(disciple, state.discipleTraining[disciple.id])}</small>
                      </div>
                      {relicMeta?.signatureActive && <span className="sect-mini-badge sig">★专武</span>}
                    </div>
                    <div className="sect-inner-traits">
                      <span className="sect-trait-name">{trait.name}</span>
                      <span className="sect-trait-rts">夺脉：{rtsTrait?.tip ?? '—'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          <div className="sheet-actions">
            <button type="button" className="ink-primary" onClick={() => setTab('recruit')}>
              <UserPlus size={14} aria-hidden="true" />前往山门招贤榜
            </button>
          </div>
        </div>
      )}

      {tab === 'outer' && (
        <div className="sect-hall-section">
          <div className="sect-outer-summary">
            <span>外门四堂（共 {outer.length} 人 · 护宗阵势 +{Math.min(16, Math.floor(outer.length / 6) * 4)}%）：</span>
            <div className="sect-outer-halls">
              {DISCIPLE_JOB_ORDER.map((job) => (
                <span key={job} className="sect-meta-pill">
                  {DISCIPLE_JOB_META[job].short} {outerHallCounts[job]}
                </span>
              ))}
            </div>
          </div>

          <div className="sect-outer-controls">
            <div className="sect-root-filters" role="group" aria-label="按灵根筛选外门弟子">
              <button type="button" className="ink-action" aria-pressed={rootFilter === 'all'} onClick={() => setRootFilter('all')}>全部</button>
              {ROOT_LIST.map((r) => (
                <button key={r} type="button" className="ink-action" aria-pressed={rootFilter === r} onClick={() => setRootFilter(r)}>
                  {SPIRIT_ROOTS[r].name[0]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="ink-action"
              disabled={outer.length === 0}
              onClick={() => state.autoAssignSectOuter()}
            >
              <Sparkles size={13} aria-hidden="true" />一键择优分派
            </button>
          </div>

          {filteredOuter.length === 0 ? (
            <p className="sect-roster-empty">
              {outer.length === 0 ? '暂无外门弟子。内门真传满席后，招贤榜收徒将自动归入外门执事。' : '当前灵根筛选下暂无外门弟子。'}
            </p>
          ) : (
            <div className="sect-outer-list" data-local-scroll>
              {filteredOuter.map((disciple) => {
                const root = disciple.root as SectRoot;
                const trait = DISCIPLE_TRAITS[disciple.trait];
                const rtsTrait = RTS_TRAITS[disciple.trait as RtsTrait];
                const busy = sect.expedition?.discipleId === disciple.id || tournamentActive;
                const confirming = confirmDismissId === disciple.id;
                return (
                  <div key={disciple.id} className="sect-outer-row" data-root={root}>
                    <span className="sect-commander-root" aria-hidden="true">{SPIRIT_ROOTS[root].name[0]}</span>
                    <div className="sect-outer-info">
                      <strong>{disciple.name} <small>{DISCIPLE_JOB_META[disciple.job].short} · {trait.name}</small></strong>
                      <span>山门：{trait.note} ｜ 夺脉：{rtsTrait?.tip}</span>
                    </div>
                    <div className="sect-outer-btns">
                      <button
                        type="button"
                        className="ink-action"
                        disabled={busy || inner.length >= innerLimit}
                        title={inner.length >= innerLimit ? '真传席位已满，可先将一名真传退居外门' : '晋升为内门真传'}
                        onClick={() => state.setSectDiscipleTier(disciple.id, 'inner')}
                      >
                        <ArrowUpFromLine size={12} aria-hidden="true" />晋真传
                      </button>
                      <button type="button" className="ink-action" onClick={() => onOpenDisciple(disciple.id)}>详览</button>
                      <button
                        type="button"
                        className="ink-action sect-danger-btn"
                        disabled={busy}
                        onClick={() => {
                          if (confirming) {
                            state.dismissSectDisciple(disciple.id);
                            setConfirmDismissId(null);
                          } else {
                            setConfirmDismissId(disciple.id);
                          }
                        }}
                      >
                        {confirming ? '确认放归' : '放归'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'recruit' && (
        <div className="sect-hall-section">
          {simple && !sect.disciples.length ? <p className="sect-hall-sub">择一人，便可领军夺脉。</p> : <div className="sect-recruit-bar">
            <span>
              门下 {sect.disciples.length}/{totalLimit}（{inner.length < innerLimit ? `招入列为内门真传 ${inner.length}/${innerLimit}` : '真传已满，招入列为外门执事'}）
            </span>
            <span className="sect-meta-pill">免费招贤帖 {refCost.freeCount}/{MAX_FREE_RECRUIT_REFRESHES}</span>
          </div>}

          {sectTier >= 3 && (
            <div className="sect-bias-row" role="group" aria-label="灵根偏向帖">
              <span>广发英雄帖，至少来一位此灵根：</span>
              <button type="button" className="ink-action" aria-pressed={biasRoot === null} onClick={() => setBiasRoot(null)}>不限</button>
              {ROOT_LIST.map((r) => (
                <button key={r} type="button" className="ink-action" aria-pressed={biasRoot === r} onClick={() => setBiasRoot(r)}>
                  {SPIRIT_ROOTS[r].name[0]}系
                </button>
              ))}
            </div>
          )}

          <div className="sect-recruit-cards" data-local-scroll>
            {pool.map((cand, index) => {
              const trait = DISCIPLE_TRAITS[cand.trait];
              const rtsTrait = RTS_TRAITS[cand.trait as RtsTrait];
              const rootBrief = COMMANDER_BRIEF[cand.root as RtsRoot];
              return (
                <article key={cand.uid} className="sect-recruit-card" data-root={cand.root}>
                  <div className="sect-recruit-head">
                    <span className="sect-commander-root" aria-hidden="true">{SPIRIT_ROOTS[cand.root].name[0]}</span>
                    <div>
                      <strong>{cand.name}</strong>
                      <small>{SPIRIT_ROOTS[cand.root].name} · {trait.name}</small>
                    </div>
                  </div>
                  {simple ? (
                    <JadeControl
                      kind="disclosure"
                      className="sect-brief-pupil"
                      label={rootBrief[0].split(' · ')[0]}
                      summary="看天赋"
                    >
                      <p className="sect-recruit-line">{trait.note}</p>
                      <p className="sect-recruit-line">夺脉：{rtsTrait?.tip}</p>
                    </JadeControl>
                  ) : <>
                    <p className="sect-recruit-line"><b>山门：</b>{trait.note}</p>
                    <p className="sect-recruit-line"><b>夺脉天赋：</b>{rtsTrait?.tip}</p>
                    <p className="sect-recruit-line muted"><b>挂帅所长：</b>{rootBrief[0]}</p>
                  </>}
                  <button
                    type="button"
                    className="ink-primary"
                    data-guide={index === 0 ? 'sect-recruit' : undefined}
                    disabled={fullTotal || state.spiritStones < recCost}
                    onClick={() => {
                      if (state.recruitFromSectPool(cand.uid) && (guideAnchor === 'sect-recruit' || (simple && !sect.disciples.length))) {
                        onCloseAfterRecruit();
                      }
                    }}
                  >
                    {inner.length < innerLimit ? '收为真传' : '收为外门'} · {formatNumber(recCost)} 灵石
                  </button>
                </article>
              );
            })}
          </div>

          <div className="sheet-actions">
            {refCost.free ? (
              <button type="button" className="ink-action" onClick={() => state.refreshSectRecruitPool('free', biasRoot)}>
                <RefreshCw size={13} aria-hidden="true" />广发英雄帖（免费 {refCost.freeCount}）
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="ink-action"
                  disabled={sect.faith < refCost.faith}
                  onClick={() => state.refreshSectRecruitPool('faith', biasRoot)}
                >
                  <RefreshCw size={13} aria-hidden="true" />香火刷新 · {refCost.faith}
                </button>
                <button
                  type="button"
                  className="ink-action"
                  disabled={state.spiritStones < refCost.stones}
                  onClick={() => state.refreshSectRecruitPool('stones', biasRoot)}
                >
                  <RefreshCw size={13} aria-hidden="true" />灵石刷新 · {formatNumber(refCost.stones)}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SectDiscipleDetailContent({
  simple = false,
  disciple,
  sheetId,
  guideAnchor,
  onBackToHall,
  onCloseAfterJob,
}: {
  disciple: Disciple;
  sheetId: string;
  simple?: boolean;
  guideAnchor?: string;
  onBackToHall: () => void;
  onCloseAfterJob: () => void;
}) {
  const state = useGameStore();
  const [expanded, expand] = useState(false);
  const [confirmDismiss, setConfirmDismiss] = useState(false);
  const [rerollChoices, setRerollChoices] = useState<string[] | null>(null);

  const { sect } = state;
  const id = disciple.id;
  const inner = isInnerDisciple(disciple);
  const innerCount = innerDisciples(state).length;
  const innerLimit = innerDiscipleLimit(state);
  const isChief = state.chiefDiscipleId === id;
  const root = disciple.root as SectRoot;
  const trait = DISCIPLE_TRAITS[disciple.trait];
  const rtsTrait = RTS_TRAITS[disciple.trait as RtsTrait];
  const lesson = state.sectTeaching[id] ?? {};
  const studentAway = sect.expedition?.discipleId === id;
  const tournamentActive = state.sectTournament?.status === 'active';
  const busy = studentAway || tournamentActive;
  const sectTier = daoTier(state, 'sect_court');
  const steles = state.sectSteles.filter(({ lifeNumber }) => lifeNumber <= state.reincarnationCount);
  const gifts = sectGiftCandidates(state);
  const training = Math.min(800, state.discipleTraining[id] ?? 0);
  const rankOffset = Math.min(disciple.rank, MAX_DISCIPLE_RANK) - 1;
  const currentDoctrine = lesson.art ? RTS_ARCHETYPE_DOCTRINE[TECHNIQUE_MAP[lesson.art.techniqueId].archetype] : RTS_ROOT_DOCTRINE[root];
  const currentRelicEffect = lesson.relicId ? buildRelicEffectForState(state, lesson.relicId, currentDoctrine) : null;
  const currentRelicSoul = lesson.relicId ? rtsRelicSoul(lesson.relicId) : null;
  const rerollCost = traitRerollCost(disciple);
  const canInfuse = disciple.rank < discipleRankLimit(state);
  const infCost = infusionCost(state, disciple);
  const infStone = infusionStoneCost(state, disciple);

  // A guided guard assignment and the chief quest still go directly to
  // their original live controls. This fold is a preference, never a gate.
  if (simple && !expanded) return <div className="sect-disciple-detail">
    <div className="sect-track-card">
      <header>
        <InkGlyph kind="figure" tone={ROOT_TONES[root]} />
        <div>
          <strong>{SPIRIT_ROOTS[root].name} · {trait.name}</strong>
          <small>{DISCIPLE_JOBS[disciple.job].name} · 战力 {disciplePower(disciple, training)}</small>
        </div>
      </header>
      <p>{COMMANDER_BRIEF[root][0]}</p>
      <p>{rtsTrait?.tip}</p>
    </div>
    <div className="sheet-actions">
      <button type="button" className="ink-action" onClick={() => expand(true)}>查看差事与修为</button>
      <button type="button" className="ink-action" onClick={onBackToHall}>回到弟子堂</button>
    </div>
  </div>;

  return (
    <div className="sect-disciple-detail">
      {/* Dual-track overview: Sect Economy vs RTS Battle */}
      <div className="sect-dual-track">
        <section className="sect-track-card">
          <header>
            <InkGlyph kind="figure" tone={ROOT_TONES[root]} />
            <div>
              <strong>山门差事 · {SPIRIT_ROOTS[root].name}</strong>
              <small>{inner ? '内门真传' : '外门执事'} · 战力 {disciplePower(disciple, training)}</small>
            </div>
          </header>
          <p><b>天赋「{trait.name}」：</b>{trait.note}</p>
          <p><b>首席护法：</b>{chiefStyleNote(root)}。</p>
          <p className="muted">
            丹堂修为 {training}/800 · 下次回报 {formatDuration(Math.ceil(SECT_CYCLE_SECONDS - disciple.progressSec))}
          </p>
        </section>

        <section className="sect-track-card rts">
          <header>
            <span className="sect-commander-root" data-root={root} aria-hidden="true">{SPIRIT_ROOTS[root].name[0]}</span>
            <div>
              <strong>夺脉统军 · {COMMANDER_BRIEF[root as RtsRoot][0]}</strong>
              <small>{COMMANDER_BRIEF[root as RtsRoot][1]}</small>
            </div>
          </header>
          <p><b>战场天赋：</b>{rtsTrait?.tip ?? '无'}</p>
          <p>
            <b>境界底蕴：</b>
            开局香火 +{4 * rankOffset} · 双技冷却 −{2 * rankOffset}%
            {disciple.rank >= 4 ? ' · 祖庭 +2兵' : ''}
            {disciple.rank >= 6 ? ' · 战意获取 +10%' : ''}
            {disciple.rank >= 7 ? ' · 开局50战意/宗气+10%' : ''}
          </p>
          <p className="muted">
            <b>丹堂修为加成：</b>祖庭 +{Math.floor(training / 200)} 兵 · 兵营产兵 +{Number(((training / 100) * 0.75).toFixed(1))}%
          </p>
        </section>
      </div>

      {/* Job Picker */}
      <div className="sect-job-picker" data-guide={sheetId === 'sect:first-disciple' ? 'sect-first-job' : undefined}>
        <span className="sect-job-label">{studentAway ? '争夺灵脉中' : '弟子差事'}</span>
        <div className="sect-job-strip" role="radiogroup" aria-label={`${disciple.name}差事`} data-local-scroll>
          {DISCIPLE_JOB_ORDER.map((job) => {
            const selected = disciple.job === job;
            const meta = DISCIPLE_JOB_META[job];
            return (
              <button
                key={job}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={DISCIPLE_JOBS[job].name}
                className="sect-job-seal"
                disabled={studentAway}
                onClick={() => {
                  state.assignDiscipleJob(id, job);
                  inkSynth.playChime(2);
                  if (guideAnchor === 'sect-first-job' && job === 'guard') onCloseAfterJob();
                }}
              >
                <strong>{meta.short}</strong>
                <small>{meta.cue}</small>
              </button>
            );
          })}
        </div>
        <p className="sect-job-note">{DISCIPLE_JOBS[disciple.job].note}</p>
      </div>

      {/* Inner-only Teaching, Signature Relics & Supplies */}
      {inner && sectTeachingUnlocked(state) && (
        <section className="sect-disciple-lesson" data-guide={`sect-disciple-${id}`} aria-label="授业与赐宝">
          <h3>授业与赐宝（夺脉流派 · 专武共鸣）</h3>

          <JadeControl
            kind="disclosure"
            label="授业"
            summary={lesson.art ? `${TECHNIQUE_MAP[lesson.art.techniqueId].name}（${lesson.art.score}级 → ${RTS_DOCTRINES[currentDoctrine].name}）` : '择授一项绝学'}
          >
            {!studentAway && (
              <div className="sect-lesson-list" data-local-scroll>
                {teachableSectArts(state).map(({ techniqueId, score }) => {
                  const tech = TECHNIQUE_MAP[techniqueId];
                  const doc = RTS_ARCHETYPE_DOCTRINE[tech.archetype];
                  const active = lesson.art?.techniqueId === techniqueId && !lesson.art.steleId;
                  return (
                    <button
                      type="button"
                      key={techniqueId}
                      className="sect-lesson-row"
                      aria-pressed={active}
                      onClick={() => state.setSectLesson(id, { kind: 'art', id: techniqueId })}
                    >
                      <strong>{tech.name} <em>{score}级</em></strong>
                      <span>流派：{RTS_DOCTRINES[doc].name} · 宗印【{RTS_SECT_SEALS[doc].name}】</span>
                      <small>{artMasteryTip(score)}</small>
                    </button>
                  );
                })}
              </div>
            )}
            {!studentAway && steles.length > 0 && (
              <div className="sheet-actions" aria-label="观碑继承">
                {steles.map((stele) => (
                  <button
                    key={stele.id}
                    type="button"
                    className="ink-action"
                    aria-pressed={lesson.art?.steleId === stele.id}
                    onClick={() => state.setSectLesson(id, { kind: 'stele', id: stele.id })}
                  >
                    观{stele.name}碑
                  </button>
                ))}
              </div>
            )}
            {state.sectLegacySupplies.pages > 0 && <p>授业可用绑定参悟页推进三分钟常规演练。</p>}
          </JadeControl>

          <JadeControl
            kind="disclosure"
            label="赐宝"
            summary={lesson.relicId ? `${RELIC_MAP[lesson.relicId].name}${currentRelicEffect?.signatureActive ? ' ★专武共鸣' : ''}` : '择赐一件真身法宝'}
          >
            {currentRelicEffect && (
              <div className="sect-current-relic">
                <p><b>器灵：</b>{describeRelicBaseEffect(currentRelicEffect)}</p>
                {currentRelicSoul && (
                  <p>
                    <b>上品器魂【{currentRelicSoul.name}】：</b>{currentRelicSoul.soulDesc}
                    {currentRelicSoul.signatureDesc && (
                      <>
                        <br />
                        <b className={currentRelicEffect.signatureActive ? 'sect-gold-text' : ''}>
                          {currentRelicEffect.signatureActive
                            ? `★专武共鸣已启${currentRelicEffect.awakened ? '（觉醒 +25%）' : '（3星/淬炼1阶觉醒 +25%）'}：`
                            : `专武共鸣（需配${RTS_DOCTRINES[currentRelicSoul.doctrine!].name}）：`}
                        </b>
                        {currentRelicSoul.signatureDesc}
                      </>
                    )}
                  </p>
                )}
              </div>
            )}
            {!studentAway && (
              <div className="sect-lesson-list" data-local-scroll>
                {gifts.map((relicId) => {
                  const item = RELIC_MAP[relicId];
                  const eff = buildRelicEffectForState(state, relicId, currentDoctrine)!;
                  const soul = rtsRelicSoul(relicId);
                  const stars = state.relicStars[relicId] ?? 1;
                  const forge = state.weaponForgeTier[relicId] ?? 0;
                  return (
                    <button
                      type="button"
                      key={relicId}
                      className="sect-lesson-row"
                      data-sig={eff.signatureActive}
                      onClick={() => state.setSectLesson(id, { kind: 'relic', id: relicId })}
                    >
                      <strong>
                        {item.name}
                        <em>{stars}星{forge > 0 ? `·淬${forge}` : ''}</em>
                        {eff.signatureActive && <b className="sect-mini-badge sig">★专武共鸣</b>}
                      </strong>
                      <span>{describeRelicBaseEffect(eff)}</span>
                      {soul && (
                        <small>
                          【{soul.name}】{soul.soulDesc}
                          {soul.signatureDesc ? ` ｜ 共鸣：${soul.signatureDesc}` : ''}
                        </small>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            {!studentAway && !gifts.length && <p>行囊暂无可赐的真身法宝。</p>}
            {!studentAway && lesson.relicId && (
              <button type="button" className="ink-action" onClick={() => state.setSectLesson(id, { kind: 'relic', id: null })}>
                收回法宝
              </button>
            )}
          </JadeControl>

          <JadeControl
            kind="disclosure"
            label="战备"
            summary={lesson.supply ? sectSupplyName(lesson.supply) : '择一枚丹药或奇珍'}
          >
            {!studentAway && (
              <div className="sect-lesson-list" data-local-scroll>
                {sectSupplyChoices(state).map((supply) => (
                  <button
                    type="button"
                    key={`${supply.kind}:${supply.id}`}
                    className="sect-lesson-row"
                    aria-pressed={lesson.supply?.id === supply.id}
                    onClick={() => state.setSectLesson(id, { kind: 'supply', supply })}
                  >
                    <strong>{sectSupplyName(supply)}</strong>
                    <span>{describeSupplyEffect(supply)}</span>
                  </button>
                ))}
                {lesson.supply && (
                  <button type="button" className="ink-action" onClick={() => state.setSectLesson(id, { kind: 'supply', supply: null })}>
                    撤下战备
                  </button>
                )}
              </div>
            )}
            <p className="muted">弟子实际出战时消耗一枚。</p>
          </JadeControl>

          {studentAway && <p className="muted">弟子回山后可更换授业、法宝和战备。</p>}
          {sectTier >= 4 && (
            <div className="sheet-actions">
              {state.sectSteles.some(({ id: steleId }) => steleId === `${state.reincarnationCount + 1}:${id}`) ? (
                <span className="ink-tag ink-tag-jade">已入祖庭英灵谱</span>
              ) : (
                <button
                  type="button"
                  className="ink-action"
                  disabled={studentAway || !canInscribeSectStele(state, disciple)}
                  onClick={() => state.inscribeDiscipleStele(id)}
                >
                  飞升留碑
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Trait Reroll (洗髓重悟) */}
      {sectTier >= 2 && (
        <section className="sect-reroll-box" aria-label="道心洗炼">
          <div className="sect-reroll-head">
            <span><strong>道心洗炼（洗髓重悟）</strong> · 保留境界修为，3 选 1 领悟新天赋</span>
            <button
              type="button"
              className="ink-action"
              disabled={busy || sect.faith < rerollCost || rerollChoices !== null}
              onClick={() => setRerollChoices(rollTraitChoices(disciple))}
            >
              <Wand2 size={13} aria-hidden="true" />洗髓重悟 · {rerollCost} 香火
            </button>
          </div>
          {rerollChoices && (
            <div className="sect-reroll-choices">
              {rerollChoices.map((key) => {
                const cand = DISCIPLE_TRAITS[key];
                const candRts = RTS_TRAITS[key as RtsTrait];
                return (
                  <button
                    type="button"
                    key={key}
                    className="sect-lesson-row"
                    onClick={() => {
                      if (state.rerollSectDiscipleTrait(id, key)) setRerollChoices(null);
                    }}
                  >
                    <strong>{cand.name}</strong>
                    <span>山门：{cand.note}</span>
                    <small>夺脉：{candRts?.tip}</small>
                  </button>
                );
              })}
              <button
                type="button"
                className="ink-action"
                onClick={() => {
                  state.rerollSectDiscipleTrait(id, null);
                  setRerollChoices(null);
                }}
              >
                维持原道心（仍扣 {rerollCost} 香火）
              </button>
            </div>
          )}
        </section>
      )}

      {/* Primary Actions: Chief / Infuse / Tier Promote-Demote / Dismiss */}
      {inner && canInfuse && (
        <p className="sect-infuse-preview">
          下阶灌顶（{DISCIPLE_REALMS[disciple.rank]}）：战力提升 · 夺脉开局香火 +4、冷却 −2%{rankMilestoneNote(disciple.rank + 1)}
        </p>
      )}

      <div className="sheet-actions">
        {inner && (
          <button
            type="button"
            data-guide={!sectTeachingUnlocked(state) ? `sect-disciple-${id}` : undefined}
            className={isChief ? 'ink-action' : 'ink-primary'}
            onClick={() => {
              if (state.appointChiefDisciple(isChief ? null : id)) {
                inkSynth.playChime(isChief ? 2 : 4);
              }
            }}
          >
            <Crown size={14} aria-hidden="true" />
            {isChief ? '卸任首席护法' : '任命首席护法'}
          </button>
        )}

        {inner && (disciple.rank >= 4 && !sectInfusionUnlocked(state) ? (
          <DaoGate id="sect_court" tier={3} />
        ) : (
          <button
            type="button"
            className="ink-action"
            disabled={!canInfuse || state.qi < infCost || state.spiritStones < infStone}
            onClick={() => state.infuseSectDisciple(id)}
          >
            醍醐灌顶 · {formatNumber(infCost)} 灵气
            {infStone > 0 && ` + ${formatNumber(infStone)} 灵石`}
          </button>
        ))}

        {inner ? (
          <button
            type="button"
            className="ink-action"
            disabled={busy}
            title="退居外门保留境界与修为，自动收回法宝与战备"
            onClick={() => state.setSectDiscipleTier(id, 'outer')}
          >
            <ArrowDownToLine size={13} aria-hidden="true" />退居外门
          </button>
        ) : (
          <button
            type="button"
            className="ink-primary"
            disabled={busy || innerCount >= innerLimit}
            onClick={() => state.setSectDiscipleTier(id, 'inner')}
          >
            <ArrowUpFromLine size={13} aria-hidden="true" />晋升内门真传（{innerCount}/{innerLimit}）
          </button>
        )}

        <button
          type="button"
          className="ink-action sect-danger-btn"
          disabled={busy}
          onClick={() => {
            if (confirmDismiss) {
              if (state.dismissSectDisciple(id)) onBackToHall();
            } else {
              setConfirmDismiss(true);
            }
          }}
        >
          <UserMinus size={13} aria-hidden="true" />
          {confirmDismiss ? '确认放归红尘（收回法宝）' : '放归红尘'}
        </button>

        <button type="button" className="ink-action" onClick={onBackToHall}>回到弟子堂</button>
      </div>
    </div>
  );
}
