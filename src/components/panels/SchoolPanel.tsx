import { useEffect, useState, type CSSProperties } from 'react';
import { Award, Check, Compass, ScrollText, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { ATTRIBUTE_LABELS } from '../../data/attributes';
import { BAZAAR_PRODUCT_MAP } from '../../data/bazaar';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { SCHOOL_LIST, SCHOOLS, type SchoolId } from '../../data/schools';
import { computeSixAttributes } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { schoolAdmission, schoolTrialProgress } from '../../engine/schoolEngine';
import { useGameStore } from '../../store/useGameStore';
import { TermText } from '../glossary/TermText';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { InkGlyph, type GlyphSpec } from '../visuals/InkGlyph';

const GATE_LABELS = { ...ATTRIBUTE_LABELS, formations: '激活阵法', buildings: '洞府建筑' };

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
    short: '青云',
    sealChar: '剑',
    epithet: '青锋问道 · 剑意冲霄',
    pigment: '#7cd8ec',
    glow: '#5ac6e355',
    bgTint: '#163440b8',
    glyph: { kind: 'sword', tone: 'frost' },
  },
  baicao: {
    short: '百草',
    sealChar: '药',
    epithet: '百草通灵 · 丹香凝神',
    pigment: '#73d9a3',
    glow: '#53c88b55',
    bgTint: '#16382cb8',
    glyph: { kind: 'lotus', tone: 'jade' },
  },
  xuantian: {
    short: '玄天',
    sealChar: '阵',
    epithet: '周天星阵 · 洞天化域',
    pigment: '#f3cb72',
    glow: '#e4b34f55',
    bgTint: '#3a2d16b8',
    glyph: { kind: 'disc', tone: 'gold' },
  },
  wanbao: {
    short: '天机',
    sealChar: '宝',
    epithet: '纵横仙坊 · 天机筹算',
    pigment: '#c797f7',
    glow: '#b07aeb55',
    bgTint: '#2d1c42b8',
    glyph: { kind: 'basin', tone: 'violet' },
  },
  jiuyou: {
    short: '九幽',
    sealChar: '煞',
    epithet: '以煞养道 · 魔焰焚心',
    pigment: '#f08270',
    glow: '#df614e55',
    bgTint: '#3f1b1ab8',
    glyph: { kind: 'banner', tone: 'red' },
  },
};

const TIER_NAMES = ['一阶秘试', '二阶秘试', '三阶秘试'] as const;

export function SchoolPanel() {
  const state = useGameStore();
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [justJoined, setJustJoined] = useState(false);

  useEffect(() => {
    if (!justJoined) return;
    const timer = window.setTimeout(() => setJustJoined(false), 1200);
    return () => window.clearTimeout(timer);
  }, [justJoined]);

  const cave = evaluateGameCave(state);
  const attributes = computeSixAttributes(state, cave);
  const activeId = state.activeSchoolId;
  const activeSchool = activeId ? SCHOOLS[activeId] : null;
  const activeTheme = activeId ? SCHOOL_THEME[activeId] : null;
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

  const sealsDock = (
    <div className="school-seals-dock" aria-label="跨世师门道印槽位">
      <div className="school-seals-head">
        <span className="school-seals-title">
          <Award size={14} aria-hidden="true" />
          <TermText text="跨世师门道印" />
        </span>
        <strong className="num-tabular">{state.earnedSchoolSeals.length} / {SCHOOL_LIST.length}</strong>
      </div>
      <div className="school-seals-row">
        {SCHOOL_LIST.map(([id, entry]) => {
          const theme = SCHOOL_THEME[id];
          const earned = state.earnedSchoolSeals.includes(id);
          const isCurrent = activeId === id;
          return (
            <button
              key={id}
              type="button"
              className={`school-seal-slot ${earned ? 'is-earned' : 'is-unearned'} ${isCurrent ? 'is-current' : ''}`}
              style={{ '--school-pigment': theme.pigment, '--school-glow': theme.glow } as CSSProperties}
              onClick={() => openSheet(`school:detail:${id}`)}
              title={`${entry.name}道印：${entry.seal}${earned ? '（已刻录）' : '（未刻录）'}`}
              aria-label={`${entry.name}道印，${earned ? '已刻录，' : '未刻录，'}${entry.seal}`}
            >
              <span className="school-seal-carve" aria-hidden="true">{theme.sealChar}</span>
              <span className="school-seal-copy">
                <strong>{theme.short}印</strong>
                <small>{earned ? '已刻' : '待拓'}</small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const statusBar = (
    <>
      <span className={`ink-tag ${activeSchool ? 'ink-tag-gold' : ''}`}>
        {activeSchool ? `本世归宗 · ${activeSchool.name}` : '尚未拜师 · 每世唯一'}
      </span>
      <span className="ink-tag num-tabular">
        道印 {state.earnedSchoolSeals.length}/{SCHOOL_LIST.length}
      </span>
      {pendingPicks > 0 && (
        <button
          type="button"
          className="ink-action glow-gold-ready talent-curated-btn num-tabular"
          onClick={() => openSheet('shell:curated')}
        >
          <Sparkles size={13} aria-hidden="true" />
          天机择宝 ×{pendingPicks}
        </button>
      )}
    </>
  );

  return (
    <SceneFrame variant="school" title="天下名门" status={statusBar} tools={sealsDock}>
      {!activeId || !activeSchool || !activeTheme ? (
        <div className="school-gates-stage" data-local-scroll aria-label="五大名门山门匾额">
          <div className="school-gates-grid">
            {SCHOOL_LIST.map(([id, entry]) => {
              const theme = SCHOOL_THEME[id];
              const { eligible, gates } = schoolAdmission(state, id, cave, attributes);
              const earned = state.earnedSchoolSeals.includes(id);

              return (
                <button
                  key={id}
                  type="button"
                  className={`school-plaque-card ${eligible ? 'is-eligible' : ''}`}
                  style={{
                    '--school-pigment': theme.pigment,
                    '--school-glow': theme.glow,
                    '--school-tint': theme.bgTint,
                  } as CSSProperties}
                  onClick={() => openSheet(`school:detail:${id}`)}
                  aria-label={`${entry.name}，${eligible ? '准入已达，点击查看并拜师' : '查看准入门槛与特权'}`}
                >
                  <div className="school-plaque-top">
                    <span className="school-plaque-seal" aria-hidden="true">{theme.sealChar}</span>
                    <div className="school-plaque-badges">
                      {eligible ? (
                        <span className="school-eligible-pill">可拜入</span>
                      ) : (
                        <span className="school-arch-pill">{ARCHETYPE_LABEL[entry.archetype]}</span>
                      )}
                      {earned && <span className="school-seal-done-tag">已刻印</span>}
                    </div>
                  </div>

                  <div className="school-plaque-emblem">
                    <InkGlyph {...theme.glyph} className="school-plaque-glyph" />
                  </div>

                  <div className="school-plaque-title">
                    <h3>{entry.name}</h3>
                    <p>{theme.epithet}</p>
                  </div>

                  <div className="school-gate-bars num-tabular">
                    {gates.map(({ id: gateId, current, required }) => {
                      const pct = Math.min(100, Math.round((current / Math.max(1, required)) * 100));
                      const met = current >= required;
                      return (
                        <div key={gateId} className={`school-gate-row ${met ? 'is-met' : ''}`}>
                          <div className="school-gate-meta">
                            <span>{GATE_LABELS[gateId]}</span>
                            <strong>{Math.floor(current)}/{required}</strong>
                          </div>
                          <div className="school-gate-track" aria-hidden="true">
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="school-plaque-perk">{entry.privileges}</p>
                </button>
              );
            })}
          </div>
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
          <section className="school-hall-hero" aria-label={`${activeSchool.name}山门主殿`}>
            <div className="school-hall-crest">
              <div className="school-hall-glyph-box">
                <InkGlyph {...activeTheme.glyph} className="school-hall-glyph" />
              </div>
              <div className="school-hall-heading">
                <div className="school-hall-title-row">
                  <h3>{activeSchool.name}</h3>
                  <span className={`school-joined-stamp ${justJoined ? 'is-stamping' : ''}`}>本世归宗</span>
                  {state.earnedSchoolSeals.includes(activeId) && (
                    <span className="ink-tag ink-tag-gold">道印已成</span>
                  )}
                </div>
                <p className="school-hall-epithet">{activeTheme.epithet}</p>
              </div>
              <button
                type="button"
                className="ink-action school-directory-btn"
                onClick={() => openSheet('school:directory')}
              >
                <Compass size={14} aria-hidden="true" />
                参看天下五门
              </button>
            </div>

            <div className="school-hall-perks">
              <div className="school-perk-box">
                <span className="school-box-eyebrow">
                  <ShieldCheck size={13} aria-hidden="true" />师门特权（已生效）
                </span>
                <p><TermText text={activeSchool.privileges} /></p>
              </div>
              <div className="school-stock-box">
                <span className="school-box-eyebrow">
                  <Store size={13} aria-hidden="true" />万宝仙坊第 6 格师门特供池
                </span>
                <div className="school-stock-tags">
                  {activeSchool.stock.map((stockId) => {
                    const product = BAZAAR_PRODUCT_MAP[stockId];
                    return (
                      <span key={stockId} className="ink-tag">
                        {product ? product.name : stockId}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className="school-trials-section" aria-label="三阶师门秘试">
            <div className="school-trials-head">
              <h4>
                <ScrollText size={15} aria-hidden="true" />
                师门秘试 · 三阶证道
              </h4>
              <span className="ink-caption">
                每阶赠 <strong>悟道点 +1</strong> 与 <strong>天机择宝 ×1</strong>；三阶圆满永久刻录跨世道印
              </span>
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
                        {isFinal ? `悟道+1 · 择宝 · ${activeTheme.short}印` : '悟道+1 · 天机择宝'}
                      </span>
                    </div>

                    <p className="school-trial-desc">
                      <TermText text={trial.label} />
                    </p>

                    <div className="school-trial-progress num-tabular">
                      <div className="school-trial-meter" role="progressbar" aria-valuenow={Math.min(trial.target, Math.floor(trial.current))} aria-valuemax={trial.target}>
                        <span style={{ width: `${pct}%` }} />
                      </div>
                      <small>{Math.floor(trial.current)} / {trial.target}</small>
                    </div>

                    <div className="school-trial-action">
                      {trial.claimed ? (
                        <span className="school-trial-done">
                          <Check size={14} aria-hidden="true" /> 已证道领赏
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={trial.claimable ? 'ink-primary glow-gold-ready' : 'ink-action'}
                          disabled={!trial.claimable}
                          onClick={() => handleClaimTrial(trial.id)}
                        >
                          <Sparkles size={14} aria-hidden="true" />
                          {trial.claimable
                            ? '领取秘试赏赐'
                            : !prevDone
                              ? '需先领前阶秘试'
                              : '历练未满'}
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
          eyebrow={`${SCHOOL_THEME[detailId].epithet} · ${ARCHETYPE_LABEL[detailSchool.archetype]}名门`}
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
                <span className="ink-tag ink-tag-gold">{ARCHETYPE_LABEL[detailSchool.archetype]}流派</span>
                {activeId === detailId && <span className="ink-tag ink-tag-jade">本世已拜入</span>}
                {state.earnedSchoolSeals.includes(detailId) && <span className="ink-tag ink-tag-gold">跨世道印已刻</span>}
              </div>
              <p><TermText text={detailSchool.privileges} /></p>
            </div>
          </div>

          <div className="school-sheet-sections">
            <div className="school-sheet-block">
              <h4>拜师准入门槛</h4>
              {state.realmIndex < 2 && <p className="school-sheet-warn">需先突破至筑基初期方可叩拜名门。</p>}
              <div className="school-sheet-gates num-tabular">
                {detailAdmission.gates.map(({ id: gateId, current, required }) => {
                  const met = current >= required;
                  const pct = Math.min(100, Math.round((current / Math.max(1, required)) * 100));
                  return (
                    <div key={gateId} className={`school-gate-row ${met ? 'is-met' : ''}`}>
                      <div className="school-gate-meta">
                        <span>{GATE_LABELS[gateId]}</span>
                        <strong>{Math.floor(current)} / {required} {met ? '✓' : ''}</strong>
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
              <h4>仙坊第 6 格师门特供池</h4>
              <div className="school-stock-tags">
                {detailSchool.stock.map((stockId) => {
                  const product = BAZAAR_PRODUCT_MAP[stockId];
                  return <span key={stockId} className="ink-tag">{product ? product.name : stockId}</span>;
                })}
              </div>
            </div>

            <div className="school-sheet-block">
              <h4>三阶秘试与跨世道印</h4>
              <ol className="school-sheet-trials">
                {detailSchool.trials.map((trial, idx) => (
                  <li key={trial.id}>
                    <b>{TIER_NAMES[idx]}</b>
                    <span><TermText text={trial.label} /></span>
                  </li>
                ))}
              </ol>
              <p className="school-sheet-seal-note">
                <strong>跨世道印：</strong>
                <TermText text={detailSchool.seal} />
                {state.earnedSchoolSeals.includes(detailId) ? '（已永久生效）' : '（完成三阶秘试永久刻录）'}
              </p>
            </div>
          </div>

          <p className="ink-caption school-once-warning">
            ※ 每世仅可拜入一座名门，兵解重修后可改投他派，历世集齐五枚【师门道印】永久叠加！
          </p>

          <div className="sheet-actions">
            {!activeId ? (
              <button
                type="button"
                className={detailAdmission.eligible ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={!detailAdmission.eligible}
                onClick={() => handleJoin(detailId)}
              >
                {detailAdmission.eligible ? `行礼拜入 · ${detailSchool.name}` : '尚未满足准入门槛'}
              </button>
            ) : (
              <button type="button" className="ink-action" onClick={closeSheet}>
                {activeId === detailId ? '本世已拜入此门' : '本世已投他门，下世可改拜'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {sheet === 'school:directory' && (
        <InkSheet id="school:directory" title="天下五门图录" eyebrow="兵解重修后可改投他派，历世集齐五枚师门道印" wide>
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
                      {isCurrent && <span className="ink-tag ink-tag-jade">本世归宗</span>}
                      {earned && <span className="ink-tag ink-tag-gold">道印已刻</span>}
                    </div>
                    <p><TermText text={entry.privileges} /></p>
                    <small>跨世道印：<TermText text={entry.seal} /></small>
                  </div>
                  <button
                    type="button"
                    className="ink-action"
                    onClick={() => openSheet(`school:detail:${id}`)}
                  >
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
