import { useEffect, useState, type CSSProperties } from 'react';
import { Award, Check, Compass, Crown, ScrollText, ShieldCheck, Sparkles, Store, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { getRealmByIndex } from '../../data/realms';
import { ItemTile } from '../visuals/ItemTile';
import { BAZAAR_PRODUCT_MAP } from '../../data/bazaar';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import {
  MAX_SCHOOL_RANK, SCHOOL_EXAM_RULES, SCHOOL_LIST, SCHOOL_RANK_PERKS, SCHOOL_RANK_TITLES, SCHOOLS, schoolMinRealm, schoolRankScale,
  type SchoolId, type SchoolRank,
} from '../../data/schools';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { nextSchoolDuel, schoolAdmission, schoolDuelStatus, schoolTrialProgress } from '../../engine/schoolEngine';
import { useGameStore } from '../../store/useGameStore';
import { DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph, type GlyphSpec } from '../visuals/InkGlyph';

const GATE_LABELS = { ...ATTRIBUTE_LABELS, formations: '阵法', buildings: '建筑' };

interface SchoolTheme {
  short: string;
  sealChar: string;
  epithet: string;
  pigment: string;
  glow: string;
  bgTint: string;
  glyph: GlyphSpec;
}

export const SCHOOL_THEME: Record<SchoolId, SchoolTheme> = {
  qingyun: {
    short: '青云', sealChar: '剑', epithet: '青锋问道',
    pigment: '#7cd8ec', glow: '#5ac6e355', bgTint: '#163440b8',
    glyph: { kind: 'sword', tone: 'frost' },
  },
  baicao: {
    short: '百草', sealChar: '药', epithet: '百草通灵',
    pigment: '#73d9a3', glow: '#53c88b55', bgTint: '#16382cb8',
    glyph: { kind: 'lotus', tone: 'jade' },
  },
  xuantian: {
    short: '玄天', sealChar: '阵', epithet: '周天星阵',
    pigment: '#f3cb72', glow: '#e4b34f55', bgTint: '#3a2d16b8',
    glyph: { kind: 'disc', tone: 'gold' },
  },
  wanbao: {
    short: '天机', sealChar: '宝', epithet: '天机筹算',
    pigment: '#c797f7', glow: '#b07aeb55', bgTint: '#2d1c42b8',
    glyph: { kind: 'basin', tone: 'violet' },
  },
  jingang: { short: '金刚', sealChar: '金', epithet: '不动如岳', pigment: '#e5b95c', glow: '#e5b95c55', bgTint: '#0d1118b8', glyph: { kind: 'stele', tone: 'gold' } },
  taixu: { short: '太虚', sealChar: '雷', epithet: '万雷朝阙', pigment: '#a855f7', glow: '#a855f755', bgTint: '#0d1118b8', glyph: { kind: 'sigil', tone: 'violet' } },
  xingqiong: { short: '星穹', sealChar: '星', epithet: '诸天垂象', pigment: '#4fd1c5', glow: '#4fd1c555', bgTint: '#0d1118b8', glyph: { kind: 'cosmos', tone: 'jade' } },
  jiuyou: {
    short: '九幽', sealChar: '煞', epithet: '以煞养道',
    pigment: '#f08270', glow: '#df614e55', bgTint: '#3f1b1ab8',
    glyph: { kind: 'banner', tone: 'red' },
  },
};

const TIER_NAMES = ['一阶', '二阶', '三阶'] as const;

interface ActiveSchoolDuel {
  runKey: number;
  gateId: string;
  gateName: string;
  nextRank: SchoolRank;
  talentPoints: number;
  tokens: number;
  prevScale: number;
  nextScale: number;
}

export function SchoolPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [justJoined, setJustJoined] = useState(false);
  const [justPromoted, setJustPromoted] = useState(false);
  const [activeDuel, setActiveDuel] = useState<ActiveSchoolDuel | null>(null);

  useEffect(() => {
    if (!justJoined) return;
    const timer = window.setTimeout(() => setJustJoined(false), 1200);
    return () => window.clearTimeout(timer);
  }, [justJoined]);

  useEffect(() => {
    if (!justPromoted) return;
    const timer = window.setTimeout(() => setJustPromoted(false), 1500);
    return () => window.clearTimeout(timer);
  }, [justPromoted]);

  const cave = evaluateGameCave(state);
  const attributes = computeSixAttributes(state, cave);
  const activeId = state.activeSchoolId;
  const activeSchool = activeId ? SCHOOLS[activeId] : null;
  const activeTheme = activeId ? SCHOOL_THEME[activeId] : null;
  const currentRank = state.schoolRank;
  const currentRankTitle = currentRank > 0 ? SCHOOL_RANK_TITLES[currentRank - 1] : '记名弟子';
  const currentScale = schoolRankScale(currentRank);
  const duelGate = schoolDuelStatus(state);
  const nextDuel = duelGate.gate;
  const examRule = activeId ? SCHOOL_EXAM_RULES[activeId] : null;
  const rankPerks = activeId ? SCHOOL_RANK_PERKS[activeId] : [];
  const nextPerk = nextDuel ? rankPerks.find((p) => p.rank === nextDuel.nextRank) : null;
  const trials = schoolTrialProgress(state, cave);
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;

  const detailId = sheet?.startsWith('school:detail:') ? (sheet.slice('school:detail:'.length) as SchoolId) : null;
  const detailSchool = detailId && Object.hasOwn(SCHOOLS, detailId) ? SCHOOLS[detailId] : null;
  const detailAdmission = detailId && detailSchool ? schoolAdmission(state, detailId, cave, attributes) : null;

  function handleJoin(id: SchoolId) {
    if (!state.joinSchool(id)) return;
    inkSynth.playBreakthrough();
    setJustJoined(true);
    closeSheet();
  }

  function handleClaimTrial(trialId: string) {
    if (!state.claimSchoolTrial(trialId)) return;
    inkSynth.playBreakthrough();
    if (useGameStore.getState().pendingCuratedPick) {
      openSheet('shell:curated');
    }
  }

  function handleStartRankDuel() {
    const gate = nextSchoolDuel(useGameStore.getState());
    if (!gate) return;
    const curRank = useGameStore.getState().schoolRank;
    setActiveDuel((prev) => ({
      runKey: (prev?.runKey ?? 0) + 1,
      gateId: gate.id,
      gateName: gate.name,
      nextRank: gate.nextRank,
      talentPoints: gate.talentPoints,
      tokens: gate.tokens,
      prevScale: schoolRankScale(curRank),
      nextScale: schoolRankScale(gate.nextRank),
    }));
  }

  function handleExitRankDuel() {
    setActiveDuel(null);
  }

  const sealsDock = (
    <div className="school-seals-dock" aria-label="跨世道印">
      <span className="school-seals-title">
        <Award size={13} aria-hidden="true" />道印 <b className="num-tabular">{state.earnedSchoolSeals.length}/{SCHOOL_LIST.length}</b>
      </span>
      <div ref={horizontalWheelRef} className="school-seals-row" data-local-scroll>
        {SCHOOL_LIST.map(([id, entry]) => {
          const theme = SCHOOL_THEME[id];
          const earned = state.earnedSchoolSeals.includes(id);
          return <ItemTile key={id} name={`${entry.name}道印`} short={theme.short} glyph={theme.glyph}
            rank={earned ? 'epic' : 'rare'} badge={earned ? '已刻' : '待拓'} onClick={() => openSheet(`school:detail:${id}`)} />;
        })}
      </div>
    </div>
  );

  const statusBar = (
    <>
      <span className={`ink-tag ${activeSchool ? 'ink-tag-gold' : ''}`}>
        {activeSchool ? `${activeSchool.name} · ${currentRankTitle}` : '未拜师'}
      </span>
      <span className="ink-tag num-tabular">道印 {state.earnedSchoolSeals.length}/{SCHOOL_LIST.length}</span>
      {pendingPicks > 0 && !activeDuel && (
        <button
          type="button"
          className="ink-action talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />择宝 ×{pendingPicks}
        </button>
      )}
    </>
  );

  if (activeDuel && activeSchool) {
    const nextRankTitle = SCHOOL_RANK_TITLES[activeDuel.nextRank - 1];
    return (
      <SceneFrame variant="school" title={`${activeSchool.name} · 门派大比`} status={statusBar}>
        <DuelStage
          battleKey={`${activeDuel.gateId}:${activeDuel.runKey}`}
          createEngine={(options) => useGameStore.getState().createSchoolDuel(options)}
          opponentName={activeDuel.gateName}
          opponentTitle={`${activeSchool.name}守关`}
          opponentTag={`晋升 ${nextRankTitle}`}
          victoryStamp="晋阶"
          victoryHeadline={`大比告捷 · 晋升「${nextRankTitle}」`}
          victorySubline={`本门特权倍率由 ×${activeDuel.prevScale.toFixed(2)} 跃升至 ×${activeDuel.nextScale.toFixed(2)}！`}
          victoryBadges={[
            `职阶：${nextRankTitle}`,
            `特权 ×${activeDuel.nextScale.toFixed(2)}`,
            `悟道点 +${activeDuel.talentPoints}`,
            `寻仙令 +${activeDuel.tokens}`,
          ]}
          defeatTip="守关同门招式颇急，可先归山淬体、调洞府剑阵或温养法宝后再来大比。"
          exitLabel="返回门派主殿"
          onRematch={handleStartRankDuel}
          onExit={handleExitRankDuel}
          onResult={(outcome) => {
            if (outcome === 'victory') setJustPromoted(true);
          }}
        />
      </SceneFrame>
    );
  }

  return (
    <SceneFrame variant="school" title="天下名门" status={statusBar} tools={sealsDock}>
      {!activeId || !activeSchool || !activeTheme ? (
        <div className="school-gates-stage" data-local-scroll aria-label="天下名门">
          {[false, true].map((hidden) => (
            <section key={String(hidden)} className="school-v5-group">
              <h3>{hidden ? '隐世大宗' : '初阶名门'}</h3>
              <div className="school-gates-grid">
                {SCHOOL_LIST.filter(([, entry]) => !!entry.minRealm === hidden).map(([id, entry]) => {
                  const theme = SCHOOL_THEME[id];
                  const { eligible, gates } = schoolAdmission(state, id, cave, attributes);
                  const veiled = hidden && state.realmIndex < schoolMinRealm(entry);
                  const missing = gates.filter(({ current, required }) => current < required).map(({ id }) => GATE_LABELS[id]);
                  return (
                    <button key={id} type="button" className={`ink-action school-v5-plaque ${veiled ? 'is-veiled' : ''}`}
                      onClick={() => openSheet(`school:detail:${id}`)}>
                      <InkGlyph {...theme.glyph} />
                      <strong>{entry.name}</strong>
                      <span>{eligible ? '可拜入' : veiled ? `需${getRealmByIndex(schoolMinRealm(entry)).name}` : `待修${missing.join('、')}`}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div
          className="school-hall-stage"
          data-local-scroll
          style={{
            '--school-pigment': activeTheme.pigment,
            '--school-glow': activeTheme.glow,
            '--school-tint': activeTheme.bgTint,
          } as CSSProperties}
        >
          <section className="school-hall-hero" aria-label={`${activeSchool.name}主殿`}>
            <div className="school-hall-crest">
              <div className="school-hall-glyph-box">
                <InkGlyph {...activeTheme.glyph} className="school-hall-glyph" />
              </div>
              <div className="school-hall-heading">
                <div className="school-hall-title-row">
                  <h3>{activeSchool.name}</h3>
                  <span className={`school-joined-stamp ${justJoined || justPromoted ? 'is-stamping' : ''}`}>
                    {currentRankTitle}
                  </span>
                  <span className="ink-tag ink-tag-gold num-tabular">特权 ×{currentScale.toFixed(2)}</span>
                  {state.earnedSchoolSeals.includes(activeId) && (
                    <span className="ink-tag ink-tag-jade">道印成</span>
                  )}
                  {state.schoolGrandmasterCleared?.includes(activeId) && (
                    <span className="ink-tag ink-tag-gold">镇派圣印</span>
                  )}
                </div>
                <p className="school-hall-epithet">{activeTheme.epithet}</p>
              </div>
              <button
                type="button"
                className="ink-action school-directory-btn"
                onClick={() => openSheet('school:directory')}
              >
                <Compass size={14} aria-hidden="true" />八门录
              </button>
            </div>
          </section>

          <section className="school-rank-section" aria-label="门派六阶考校">
            <div className="school-rank-head">
              <h4><Crown size={14} aria-hidden="true" />六阶考校</h4>
              {examRule && <button type="button" className="ink-action" onClick={() => openSheet('school:exam')}>查看门规</button>}
            </div>

            {sheet === 'school:exam' && examRule && (
              <InkSheet id="school:exam" title={examRule.title} eyebrow="考校门规">
                <p>{examRule.desc}</p>
                {nextPerk && <p>晋升所得 · {nextPerk.label}</p>}
              </InkSheet>
            )}

            <ol className="school-rank-ladder" aria-label="职阶阶梯">
              {SCHOOL_RANK_TITLES.map((title, idx) => {
                const rankNum = (idx + 1) as SchoolRank;
                const reached = currentRank >= rankNum;
                const isCurrent = currentRank === rankNum;
                const isNext = nextDuel?.nextRank === rankNum;
                const perk = rankPerks.find((p) => p.rank === rankNum);
                return (
                  <li
                    key={title}
                    title={perk?.label}
                    className={`school-rank-step ${reached ? 'is-reached' : ''} ${isCurrent ? 'is-current' : ''} ${isNext ? 'is-next' : ''}`}
                  >
                    <span className="school-rank-node" aria-hidden="true">
                      {reached ? <Check size={12} /> : rankNum}
                    </span>
                    <strong>{title}</strong>
                    <small className="num-tabular">{rankNum === 6 ? '法相' : `×${schoolRankScale(rankNum).toFixed(2)}`}</small>
                  </li>
                );
              })}
            </ol>

            {nextDuel ? (
              <div className="school-duel-bar">
                <div className="school-duel-copy">
                  <div className="school-duel-meta">
                    <span className="school-duel-next-tag">
                      晋升 {SCHOOL_RANK_TITLES[nextDuel.nextRank - 1]}
                    </span>
                    <strong>守关：{nextDuel.name}</strong>
                    {nextDuel.isGrandmaster && <span className="ink-tag ink-tag-gold">掌门法相 · 二阶段</span>}
                  </div>
                  {duelGate.missingTrialLabel && <p className="v9-depth-note">先领秘试奖励 · {duelGate.missingTrialLabel}</p>}
                  <div className="school-duel-sub">
                    <span className="school-duel-rewards num-tabular">
                      首胜：悟道点 +{nextDuel.talentPoints} · 寻仙令 +{nextDuel.tokens}
                      {nextDuel.isGrandmaster ? ' · 跨世镇派绝学印记' : ''}
                    </span>
                    <div className="school-duel-patterns">
                      {nextDuel.patterns.map((p) => (
                        <span key={p} className="school-duel-pattern">{DUEL_PATTERN_LABEL[p]}</span>
                      ))}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!duelGate.unlocked}
                  className={`ink-primary school-duel-btn ${duelGate.unlocked ? 'glow-gold-ready' : ''}`}
                  onClick={handleStartRankDuel}
                >
                  <Swords size={15} aria-hidden="true" />
                  {duelGate.unlocked
                    ? (nextDuel.isGrandmaster ? '迎战法相' : '登台考校')
                    : duelGate.missingRealm !== null
                      ? `需${getRealmByIndex(duelGate.missingRealm).name}`
                      : '先完前阶秘试'}
                </button>
              </div>
            ) : (
              <div className="school-duel-bar is-maxed">
                <span className="school-rank-max-seal">
                  <Crown size={14} aria-hidden="true" />
                  已证「{SCHOOL_RANK_TITLES[MAX_SCHOOL_RANK - 1]}」· {activeSchool.grandmasterMark}
                </span>
              </div>
            )}
          </section>

          <section className="school-trials-section" aria-label="三阶秘试">
            <div className="school-trials-head">
              <h4><ScrollText size={14} aria-hidden="true" />师门秘试</h4>
            </div>

            <div className="school-trials-grid">
              {trials.map((trial, index) => {
                const pct = Math.min(100, Math.round((trial.current / Math.max(1, trial.target)) * 100));
                const prevDone = index === 0 || trials[index - 1].claimed;
                const isFinal = index === trials.length - 1;

                return (
                  <article
                    key={trial.id}
                    className={`school-trial-card ${trial.claimed ? 'is-claimed' : trial.claimable ? 'is-claimable' : ''}`}
                  >
                    <div className="school-trial-top">
                      <span className="school-trial-tier">{TIER_NAMES[index]}</span>
                      <span className="school-trial-reward num-tabular">
                        {isFinal ? `悟道+1 · 择宝 · ${activeTheme.short}印` : '悟道+1 · 择宝'}
                      </span>
                    </div>

                    <p className="school-trial-desc">{trial.label}</p>

                    <div className="school-trial-progress num-tabular">
                      <div className="school-trial-meter" role="progressbar" aria-valuenow={Math.min(trial.target, Math.floor(trial.current))} aria-valuemax={trial.target}>
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <small>{Math.floor(trial.current)}/{trial.target}{trial.trades !== null && ` · 鉴合 ${trial.trades}/2`}</small>
                    </div>

                    <div className="school-trial-action">
                      {trial.claimed ? (
                        <span className="school-trial-done"><Check size={14} aria-hidden="true" /> 已领赏</span>
                      ) : (
                        <button
                          type="button"
                          className={trial.claimable ? 'ink-primary' : 'ink-action'}
                          disabled={!trial.claimable}
                          onClick={() => handleClaimTrial(trial.id)}
                        >
                          <Sparkles size={14} aria-hidden="true" />
                          {trial.claimable ? '领赏' : !prevDone ? '先领前阶' : '历练中'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {sheet && detailId && detailSchool && detailAdmission && (
        <InkSheet
          id={sheet}
          title={detailSchool.name}
          eyebrow={`${SCHOOL_THEME[detailId].epithet} · ${ARCHETYPE_LABEL[detailSchool.archetype]}`}
          wide
        >
          <div
            className="school-sheet-hero"
            style={{
              '--school-pigment': SCHOOL_THEME[detailId].pigment,
              '--school-tint': SCHOOL_THEME[detailId].bgTint,
            } as CSSProperties}
          >
            <div className="school-sheet-glyph-wrap">
              <InkGlyph {...SCHOOL_THEME[detailId].glyph} className="school-sheet-glyph" />
            </div>
            <div className="school-sheet-copy">
              <div className="ink-tags">
                <span className="ink-tag ink-tag-gold">{ARCHETYPE_LABEL[detailSchool.archetype]}</span>
                {activeId === detailId && <span className="ink-tag ink-tag-jade">已拜入</span>}
                {state.earnedSchoolSeals.includes(detailId) && <span className="ink-tag ink-tag-gold">道印已刻</span>}
              </div>
              <p>{detailSchool.privileges}</p>
            </div>
          </div>

          <div className="school-sheet-sections">
            <div className="school-sheet-block">
              <h4><ShieldCheck size={13} aria-hidden="true" /> 准入门槛</h4>
              {state.realmIndex < schoolMinRealm(detailSchool) && <p className="school-sheet-warn">需{getRealmByIndex(schoolMinRealm(detailSchool)).name}。</p>}
              <div className="school-sheet-gates num-tabular">
                {detailAdmission.gates.map(({ id: gateId, current, required }) => {
                  const met = current >= required;
                  const pct = Math.min(100, Math.round((current / Math.max(1, required)) * 100));
                  return (
                    <div key={gateId} className={`school-gate-row ${met ? 'is-met' : ''}`}>
                      <div className="school-gate-meta">
                        <span>{GATE_LABELS[gateId]}</span>
                        <strong>{Math.floor(current)}/{required} {met ? '✓' : ''}</strong>
                      </div>
                      <div className="school-gate-track" aria-hidden="true">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="school-sheet-block">
              <h4><Store size={13} aria-hidden="true" /> 仙坊特供</h4>
              <div className="school-stock-tags">
                {detailSchool.stock.map((stockId) => {
                  const product = BAZAAR_PRODUCT_MAP[stockId];
                  return <span key={stockId} className="ink-tag">{product ? product.name : stockId}</span>;
                })}
              </div>
            </div>

            <div className="school-sheet-block">
              <h4>跨世道印</h4>
              <p className="school-sheet-seal-note">{detailSchool.seal}</p>
            </div>
          </div>

          <div className="sheet-actions">
            {!activeId ? (
              <button
                type="button"
                className={detailAdmission.eligible ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={!detailAdmission.eligible}
                onClick={() => handleJoin(detailId)}
              >
                {detailAdmission.eligible ? `拜入 ${detailSchool.name}` : '门槛未达'}
              </button>
            ) : (
              <button type="button" className="ink-action" onClick={closeSheet}>
                {activeId === detailId ? '本世已拜入' : '下世可改拜'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'school:directory' && (
        <InkSheet id="school:directory" title="天下五门" eyebrow="每世一门，五印跨世叠加" wide>
          <ul className="sheet-list school-directory-list">
            {SCHOOL_LIST.map(([id, entry]) => {
              const theme = SCHOOL_THEME[id];
              const earned = state.earnedSchoolSeals.includes(id);
              const isCurrent = activeId === id;
              return (
                <li key={id} className="school-directory-row">
                  <span
                    className="school-directory-seal"
                    style={{ '--school-pigment': theme.pigment } as CSSProperties}
                    aria-hidden="true"
                  >
                    {theme.sealChar}
                  </span>
                  <div className="school-directory-copy">
                    <div className="school-directory-title">
                      <strong>{entry.name}</strong>
                      {isCurrent && <span className="ink-tag ink-tag-jade">归宗</span>}
                      {earned && <span className="ink-tag ink-tag-gold">已印</span>}
                    </div>
                    <p>{entry.privileges}</p>
                    <small>道印：{entry.seal}</small>
                  </div>
                  <button type="button" className="ink-action" onClick={() => openSheet(`school:detail:${id}`)}>
                    详览
                  </button>
                </li>
              );
            })}
          </ul>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
