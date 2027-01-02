import { useEffect, useState, type CSSProperties } from 'react';
import { Award, Check, Compass, Crown, ScrollText, ShieldCheck, Sparkles, Store, Swords } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { getRealmByIndex } from '../../data/realms';
import { BAZAAR_PRODUCT_MAP } from '../../data/bazaar';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import {
  MAX_SCHOOL_RANK, SCHOOL_EXAM_RULES, SCHOOL_LIST, SCHOOL_RANK_DUELS, SCHOOL_RANK_PERKS, SCHOOL_RANK_TITLES, SCHOOLS, schoolMinRealm, schoolRankScale,
  type SchoolId, type SchoolRank,
} from '../../data/schools';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { nextSchoolDuel, schoolAdmission, schoolDuelStatus, schoolTrialProgress } from '../../engine/schoolEngine';
import { useGameStore } from '../../store/useGameStore';
import { DUEL_PATTERN_LABEL, DuelStage } from '../combat/DuelStage';
import { useSceneUi } from '../layout/SceneUi';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { SCHOOL_THEME } from '../visuals/schoolTheme';
import { InkGlyph } from '../visuals/InkGlyph';
import { Action, JadeLedger, OneLine, SceneSeal, SilkScroll } from '../system';
import '../../styles/scenes/world.css';

const GATE_LABELS = { ...ATTRIBUTE_LABELS, formations: '阵法', buildings: '建筑' };
const TIER_NAMES = ['一阶', '二阶', '三阶'] as const;

function pigments(id: SchoolId) {
  const theme = SCHOOL_THEME[id];
  return {
    '--school-pigment': theme.pigment,
    '--school-glow': theme.glow,
    '--school-tint': theme.bgTint,
  } as CSSProperties;
}

function GuardianTrail({ id, rank }: { id: SchoolId; rank?: SchoolRank | 0 }) {
  const guardians = SCHOOL_RANK_DUELS[id];
  return (
    <ol className="wd-school-ladder" aria-label="职阶与守关者" style={pigments(id)}>
      {SCHOOL_RANK_TITLES.map((title, idx) => {
        const rankNum = (idx + 1) as SchoolRank;
        const gate = guardians.find((entry) => entry.nextRank === rankNum);
        const reached = rank !== undefined && rank >= rankNum;
        const perk = SCHOOL_RANK_PERKS[id].find((p) => p.rank === rankNum);
        return (
          <li
            key={title}
            title={[gate?.name, perk?.label].filter(Boolean).join(' · ')}
            aria-current={rank === rankNum ? 'step' : undefined}
            className={`wd-school-step${reached ? ' is-reached' : ''}${rank === rankNum ? ' is-current' : ''}`}
          >
            <strong className="wd-t2">
              {reached ? <Check size={12} style={{ verticalAlign: '-1px', marginRight: 2 }} aria-hidden="true" /> : `${rankNum}. `}
              {title}
            </strong>
            <span style={{ color: 'var(--wd-quiet)' }} aria-label={gate?.name}>
              {gate ? gate.name.split('·').at(-1) : '拜入即授'}
            </span>
            <span className="wd-num" style={{ color: 'var(--wd-ochre)' }}>
              {gate?.isGrandmaster ? '镇派印' : `×${schoolRankScale(rankNum).toFixed(2)}`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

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
  const { sheet, openSheet, closeSheet, returnToHub } = useSceneUi();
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

  if (activeDuel && activeSchool) {
    const nextRankTitle = SCHOOL_RANK_TITLES[activeDuel.nextRank - 1];
    return (
      <section className="wd-school-scene" data-ui="v16" data-scene="school" aria-label="门派大比">
        <SceneSeal
          title={`${activeSchool.name} · 大比`}
          location={`晋升${nextRankTitle}`}
          back={{ label: '主殿', onBack: handleExitRankDuel }}
        />
        <div className="wd-school-duel-host">
          <DuelStage
            battleKey={`${activeDuel.gateId}:${activeDuel.runKey}`}
            createEngine={(options) => useGameStore.getState().createSchoolDuel(options)}
            opponentName={activeDuel.gateName}
            opponentTitle={`${activeSchool.name}守关`}
            opponentTag={`晋升 ${nextRankTitle}`}
            victoryStamp="晋阶"
            victoryHeadline={`大比告捷 · 晋升「${nextRankTitle}」`}
            victorySubline={`本门特权由 ×${activeDuel.prevScale.toFixed(2)} 跃升至 ×${activeDuel.nextScale.toFixed(2)}！`}
            victoryBadges={[
              `职阶：${nextRankTitle}`,
              `特权 ×${activeDuel.nextScale.toFixed(2)}`,
              `悟道点 +${activeDuel.talentPoints}`,
              `请星令 +${activeDuel.tokens}`,
            ]}
            defeatTip="守关同门招式颇急，可先归山淬体、调洞府剑阵或温养法宝后再来大比。"
            exitLabel="返回门派主殿"
            onRematch={handleStartRankDuel}
            onExit={handleExitRankDuel}
            onResult={(outcome) => {
              if (outcome === 'victory') setJustPromoted(true);
            }}
          />
        </div>
      </section>
    );
  }

  const sealsBar = (
    <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} aria-label="跨世道印">
      <div className="wd-scene-card-head">
        <span className="wd-t2" style={{ fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Award size={14} aria-hidden="true" />跨世道印
        </span>
        <span className="wd-scene-tag wd-num" data-tone="gold">{state.earnedSchoolSeals.length}/{SCHOOL_LIST.length}</span>
      </div>
      <div ref={horizontalWheelRef} className="wd-school-seals-row" data-local-scroll="">
        {SCHOOL_LIST.map(([id, entry]) => {
          const theme = SCHOOL_THEME[id];
          const earned = state.earnedSchoolSeals.includes(id);
          return (
            <button
              type="button"
              key={id}
              className={`wd-school-imprint${earned ? ' is-earned' : ''}`}
              aria-label={`${entry.name}道印 · ${earned ? '已刻' : '待拓'}`}
              title={`${entry.name} · ${entry.seal}`}
              data-seal={id}
              style={pigments(id)}
              onClick={() => openSheet(`school:detail:${id}`)}
            >
              <span>{theme.sealChar}</span>
              <small>{theme.short}</small>
              {earned && <Check size={13} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section className="wd-school-scene" data-ui="v16" data-scene="school" aria-label="天下名门">
      <SceneSeal
        title="天下名门"
        location={activeSchool ? activeSchool.name : '拜师'}
        back={{ label: '山河', onBack: returnToHub }}
        trailing={
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--wd-space-4)' }}>
            <Action
              tone="secondary"
              size="compact"
              icon={<Compass size={15} aria-hidden="true" />}
              verb="八门录"
              onIntent={() => openSheet('school:directory')}
            />
            {pendingPicks > 0 && (
              <Action
                tone="rite"
                size="compact"
                icon={<Sparkles size={14} aria-hidden="true" />}
                verb={`择宝 ×${pendingPicks}`}
                onIntent={() => openSheet('shell:curated')}
              />
            )}
          </div>
        }
      />

      <div className="wd-scroll-layout">
        <div className="wd-world-backdrop" aria-hidden="true">
          <img className="wd-world-backdrop-art" src="/art/scene-sanctuary.webp" alt="" />
          <div className="wd-world-backdrop-veil" />
        </div>

        <aside className="wd-scroll-left wd-scene-rail-offset" data-local-scroll="" aria-label="门派道印与八门录">
          <div className="wd-scene-card">
            {sealsBar}
            <Action tone="secondary" size="compact" fullWidth verb="展开八门录" onIntent={() => openSheet('school:directory')} />
          </div>
        </aside>

        <div className="wd-scroll-center">
          <div className="wd-scene-scroll-stage" data-local-scroll="">
            {!activeId || !activeSchool || !activeTheme ? (
              <>
                <div className="wd-scene-card">
                  {sealsBar}
                </div>
                {[false, true].map((hidden) => (
                  <section key={String(hidden)} className="wd-scene-card">
                    <div className="wd-scene-card-head">
                      <h3 className="wd-t4" style={{ margin: 0 }}>{hidden ? '隐世大宗' : '天下名门'}</h3>
                      <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                        {hidden ? '先过叩门试，再闯五关' : '此生只拜一门 · 三试齐成拓道印'}
                      </span>
                    </div>
                    <div className="wd-school-grid">
                      {SCHOOL_LIST.filter(([, entry]) => !!entry.minRealm === hidden).map(([id, entry]) => {
                        const theme = SCHOOL_THEME[id];
                        const { eligible, gates } = schoolAdmission(state, id, cave, attributes);
                        const veiled = hidden && state.realmIndex < schoolMinRealm(entry);
                        const missing = gates.filter(({ current, required }) => current < required).map(({ id: gid }) => GATE_LABELS[gid]);
                        return (
                          <button
                            key={id}
                            type="button"
                            data-school-id={id}
                            className={`wd-school-plaque${veiled ? ' is-veiled' : ''}${eligible ? ' is-open' : ''}`}
                            style={pigments(id)}
                            onClick={() => openSheet(`school:detail:${id}`)}
                          >
                            <InkGlyph {...theme.glyph} />
                            <strong className="wd-t3">{entry.name}</strong>
                            <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>{theme.epithet}</span>
                            <span className="wd-scene-tag" data-tone={eligible ? 'jade' : undefined}>
                              {eligible ? '可拜入' : veiled || state.realmIndex < schoolMinRealm(entry)
                                ? `需${getRealmByIndex(schoolMinRealm(entry)).name}` : `待修${missing.join('、')}`}
                            </span>
                            {state.earnedSchoolSeals.includes(id) && <i className="wd-school-mark">印</i>}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </>
            ) : (
              <>
                <section className="wd-scene-card" style={pigments(activeId)} aria-label={`${activeSchool.name}主殿`}>
                  <div className="wd-scene-card-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-12)' }}>
                      <InkGlyph {...activeTheme.glyph} />
                      <div style={{ display: 'grid', gap: 4 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <h3 className="wd-t4" style={{ margin: 0 }}>{activeSchool.name}</h3>
                          <span className="wd-scene-tag" data-tone={justJoined || justPromoted ? 'gold' : 'jade'}>
                            {currentRankTitle}
                          </span>
                          <span className="wd-scene-tag wd-num" data-tone="gold">特权 ×{currentScale.toFixed(2)}</span>
                          {state.earnedSchoolSeals.includes(activeId) && <span className="wd-scene-tag" data-tone="jade">道印成</span>}
                          {state.schoolGrandmasterCleared?.includes(activeId) && <span className="wd-scene-tag" data-tone="gold">镇派圣印</span>}
                        </div>
                        <span className="wd-t2" style={{ color: 'var(--wd-quiet)' }}>{activeTheme.epithet}</span>
                      </div>
                    </div>
                    {examRule && (
                      <Action tone="secondary" size="compact" verb="查看门规" onIntent={() => openSheet('school:exam')} />
                    )}
                  </div>
                </section>

                <section className="wd-scene-card" aria-label="门派六阶考校">
                  <div className="wd-scene-card-head">
                    <h4 className="wd-t3" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Crown size={15} aria-hidden="true" />
                      守关者 · 已胜 {SCHOOL_RANK_DUELS[activeId].filter(gate => gate.nextRank <= currentRank).length}/{SCHOOL_RANK_DUELS[activeId].length}
                    </h4>
                  </div>

                  <GuardianTrail id={activeId} rank={currentRank} />

                  {nextDuel ? (
                    <div style={{ display: 'grid', gap: 'var(--wd-space-8)', padding: 'var(--wd-space-12)', borderRadius: 'var(--wd-radius-small)', background: 'var(--wd-silk)', border: 'var(--wd-border) solid var(--wd-line-soft)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="wd-scene-tag" data-tone="gold">晋升 {SCHOOL_RANK_TITLES[nextDuel.nextRank - 1]}</span>
                        <strong className="wd-t3">守关：{nextDuel.name}</strong>
                        {nextDuel.isGrandmaster && <span className="wd-scene-tag" data-tone="gold">掌门法相 · 二阶段</span>}
                      </div>
                      {duelGate.missingTrialLabel && <OneLine kind="blocker" value={`先领秘试奖励 · ${duelGate.missingTrialLabel}`} />}
                      <p className="wd-t2 wd-num" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                        首胜：悟道点 +{nextDuel.talentPoints} · 请星令 +{nextDuel.tokens}
                        {nextDuel.isGrandmaster ? ' · 跨世镇派绝学印记' : ''}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {nextDuel.patterns.map((p) => (
                          <span key={p} className="wd-scene-tag">{DUEL_PATTERN_LABEL[p]}</span>
                        ))}
                      </div>
                      <Action
                        tone={duelGate.unlocked ? 'rite' : 'battle'}
                        fullWidth
                        icon={<Swords size={16} aria-hidden="true" />}
                        verb={
                          duelGate.unlocked
                            ? (nextDuel.isGrandmaster ? '迎战法相' : '登台考校')
                            : duelGate.missingRealm !== null
                              ? `需${getRealmByIndex(duelGate.missingRealm).name}`
                              : '先完前阶秘试'
                        }
                        state={duelGate.unlocked ? 'idle' : 'disabled'}
                        onIntent={handleStartRankDuel}
                      />
                    </div>
                  ) : (
                    <OneLine kind="progress" value={`已证「${SCHOOL_RANK_TITLES[MAX_SCHOOL_RANK - 1]}」· ${activeSchool.grandmasterMark}`} />
                  )}
                </section>

                <section className="wd-scene-card" aria-label="三阶秘试">
                  <div className="wd-scene-card-head">
                    <h4 className="wd-t3" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <ScrollText size={15} aria-hidden="true" />师门秘试
                    </h4>
                    <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                      {state.earnedSchoolSeals.includes(activeId) ? `${activeTheme.short}印已刻 · ${activeSchool.seal}` : '三试领赏，拓印传世'}
                    </span>
                  </div>

                  <div className="wd-school-trials-grid">
                    {trials.map((trial, index) => {
                      const viaTrade = trial.trades !== null && trial.trades / 2 > trial.current / trial.target;
                      const done = viaTrade ? trial.trades ?? 0 : trial.current;
                      const needed = viaTrade ? 2 : trial.target;
                      const pct = Math.min(100, Math.floor((done / needed) * 100));
                      const prevDone = index === 0 || trials[index - 1].claimed;
                      const isFinal = index === trials.length - 1;

                      return (
                        <article
                          key={trial.id}
                          className={`wd-school-trial-card${trial.claimable ? ' is-claimable' : ''}`}
                        >
                          <div className="wd-scene-card-head">
                            <span className="wd-scene-tag" data-tone="gold">{TIER_NAMES[index]}</span>
                            <span className="wd-t1 wd-num" style={{ color: 'var(--wd-ochre)' }}>
                              {isFinal ? `悟道+1 · 择宝 · ${activeTheme.short}印` : '悟道+1 · 择宝'}
                            </span>
                          </div>
                          <p className="wd-t2" style={{ margin: 0 }}>{trial.label}</p>
                          {!trial.claimed && (
                            <div style={{ display: 'grid', gap: 4 }} className="wd-num">
                              <div className="wd-school-meter" role="progressbar" aria-label={viaTrade ? '鉴真与合炼' : trial.label} aria-valuenow={Math.min(needed, Math.floor(done))} aria-valuemax={needed}>
                                <span style={{ width: `${pct}%` }} />
                              </div>
                              <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>
                                {Math.floor(trial.current)}/{trial.target}{trial.trades !== null && ` · 鉴合 ${trial.trades}/2`}
                              </span>
                            </div>
                          )}
                          {trial.claimed ? (
                            <span className="wd-scene-tag" data-tone="jade"><Check size={13} aria-hidden="true" /> 已领赏</span>
                          ) : (
                            <Action
                              tone={trial.claimable ? 'rite' : 'secondary'}
                              size="compact"
                              fullWidth
                              icon={<Sparkles size={14} aria-hidden="true" />}
                              verb={trial.claimable ? '领赏' : !prevDone ? '先领前阶' : '历练中'}
                              state={trial.claimable ? 'idle' : 'disabled'}
                              dataAttrs={{ 'data-school-trial': trial.id }}
                              onIntent={() => handleClaimTrial(trial.id)}
                            />
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              </>
            )}
          </div>
        </div>

        <aside className="wd-scroll-right wd-scene-rail-offset" data-local-scroll="" aria-label="名门概要">
          <JadeLedger
            mode="inline"
            subject={activeSchool ? activeSchool.name : '名门总览'}
            snapshot={`已刻道印 ${state.earnedSchoolSeals.length}/${SCHOOL_LIST.length}`}
            sections={[
              {
                id: 'school-info',
                title: activeSchool ? '本门特权' : '拜师须知',
                content: (
                  <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
                    <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>
                      {activeSchool ? activeSchool.privileges : '每世择一门拜入，三试皆成后道印跨世永存。'}
                    </p>
                    {nextPerk && (
                      <p className="wd-t2" style={{ color: 'var(--wd-jade)', margin: 0 }}>
                        下阶特权：{nextPerk.label}
                      </p>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </aside>
      </div>

      {sheet === 'school:exam' && examRule && (
        <SilkScroll
          sheetId="school:exam"
          title={examRule.title}
          eyebrow="考校门规"
          purpose="brief"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
            <p style={{ margin: 0 }}>{examRule.desc}</p>
            {nextPerk && <p style={{ margin: 0, color: 'var(--wd-jade)' }}>晋升所得 · {nextPerk.label}</p>}
          </div>
        </SilkScroll>
      )}

      {sheet && detailId && detailSchool && detailAdmission && (
        <SilkScroll
          sheetId={sheet}
          title={detailSchool.name}
          eyebrow={`${SCHOOL_THEME[detailId].epithet} · 此生只拜一门`}
          purpose="choice"
          wide
          onClose={closeSheet}
          actions={
            !activeId ? (
              <>
                <Action tone="secondary" size="compact" verb="再看看" onIntent={closeSheet} />
                <Action
                  tone={detailAdmission.eligible ? 'rite' : 'battle'}
                  size="compact"
                  verb={detailAdmission.eligible ? `拜入 ${detailSchool.name}` : '门槛未达'}
                  state={detailAdmission.eligible ? 'idle' : 'disabled'}
                  dataAttrs={{ 'data-school-join': detailId }}
                  onIntent={() => handleJoin(detailId)}
                />
              </>
            ) : (
              <Action
                tone="secondary"
                size="compact"
                verb={activeId === detailId ? '本世已拜入' : '下世可改拜'}
                onIntent={closeSheet}
              />
            )
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-12)' }}>
              <InkGlyph {...SCHOOL_THEME[detailId].glyph} />
              <div style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="wd-scene-tag" data-tone="gold">{ARCHETYPE_LABEL[detailSchool.archetype]}</span>
                  {activeId === detailId && <span className="wd-scene-tag" data-tone="jade">已拜入</span>}
                  {state.earnedSchoolSeals.includes(detailId) && <span className="wd-scene-tag" data-tone="gold">道印已刻</span>}
                </div>
                <p className="wd-t2" style={{ margin: 0 }}>{detailSchool.privileges}</p>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
              <strong className="wd-t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ShieldCheck size={14} aria-hidden="true" />拜师所需
              </strong>
              {state.realmIndex < schoolMinRealm(detailSchool) && (
                <OneLine kind="blocker" value={`需${getRealmByIndex(schoolMinRealm(detailSchool)).name}`} />
              )}
              <div style={{ display: 'grid', gap: 6 }} className="wd-num">
                {detailAdmission.gates.map(({ id: gateId, current, required }) => {
                  const met = current >= required;
                  const pct = Math.min(100, Math.round((current / Math.max(1, required)) * 100));
                  return (
                    <div key={gateId} style={{ display: 'grid', gap: 2 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--wd-t2)' }}>
                        <span>{GATE_LABELS[gateId]}</span>
                        <strong style={{ color: met ? 'var(--wd-jade)' : 'var(--wd-loss)' }}>
                          {Math.floor(current)}/{required} {met ? '✓' : ''}
                        </strong>
                      </div>
                      <div className="wd-school-meter" aria-hidden="true">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'grid', gap: 6 }}>
              <strong className="wd-t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Store size={14} aria-hidden="true" />仙坊特供
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {detailSchool.stock.map((stockId) => {
                  const product = BAZAAR_PRODUCT_MAP[stockId];
                  return <span key={stockId} className="wd-scene-tag">{product ? product.name : stockId}</span>;
                })}
              </div>
            </div>

            <p className="wd-t2" style={{ margin: 0, color: 'var(--wd-quiet)' }}>
              三试皆成 · 道印传世：{detailSchool.seal}
            </p>

            <GuardianTrail id={detailId} rank={activeId === detailId ? currentRank : undefined} />
          </div>
        </SilkScroll>
      )}

      {sheet === 'school:directory' && (
        <SilkScroll
          sheetId="school:directory"
          title="八大名门"
          eyebrow="每世一门，八印相承"
          purpose="directory"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }}>
            {SCHOOL_LIST.map(([id, entry]) => {
              const theme = SCHOOL_THEME[id];
              const earned = state.earnedSchoolSeals.includes(id);
              const isCurrent = activeId === id;
              return (
                <div
                  key={id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 'var(--wd-space-12)',
                    padding: 'var(--wd-space-12)',
                    borderRadius: 'var(--wd-radius-small)',
                    border: 'var(--wd-border) solid var(--wd-line-soft)',
                    background: 'var(--wd-silk)',
                  }}
                >
                  <div style={{ display: 'grid', gap: 4, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className="wd-scene-tag">{theme.sealChar}</span>
                      <strong className="wd-t3">{entry.name}</strong>
                      {isCurrent && <span className="wd-scene-tag" data-tone="jade">归宗</span>}
                      {earned && <span className="wd-scene-tag" data-tone="gold">已印</span>}
                    </div>
                    <p className="wd-t2" style={{ margin: 0 }}>{entry.privileges}</p>
                    <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}>道印：{entry.seal}</span>
                  </div>
                  <Action tone="secondary" size="compact" verb="详览" onIntent={() => openSheet(`school:detail:${id}`)} />
                </div>
              );
            })}
          </div>
        </SilkScroll>
      )}
    </section>
  );
}
