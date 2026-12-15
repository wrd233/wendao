import { GLOSSARY } from '../../data/glossary';
import { TermText } from '../glossary/TermText';
import { type CSSProperties } from 'react';
import { ArrowUpRight, Award, Backpack, Compass, ScrollText, Sparkles } from 'lucide-react';
import { DESTINY_MAP } from '../../data/destinies';
import { getRealmByIndex } from '../../data/realms';
import { SCHOOL_LIST, SCHOOLS, type SchoolId } from '../../data/schools';
import { TALENT_BRANCHES, TALENT_MAP, TALENT_NODES, type TalentBranch } from '../../data/talents';
import { evaluateGameCave } from '../../engine/caveGrid';
import { SYSTEM_LABELS } from '../../engine/glossaryEngine';
import { specialtyInventory } from '../../engine/specialtyInventory';
import { sectFaithRate } from '../../engine/sectEngine';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { schoolAdmission } from '../../engine/schoolEngine';
import { activePracticeTrial } from '../../engine/trialEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { AttributeId } from '../../types/attributes';
import type { SystemId } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { CombatLedger } from '../layout/CombatLedger';
import { useViewSelection, useSceneUi } from '../layout/SceneUi';
import { SCHOOL_THEME } from '../visuals/schoolTheme';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER, SixAttrRadar } from '../visuals/SixAttrRadar';
import { InkSheet } from './InkSheet';

const ATTRIBUTE_TARGET_SYSTEM: Record<AttributeId, SystemId> = {
  qiPower: 'meridian',
  physique: 'meridian',
  swordDao: 'gear',
  spiritSense: 'talents',
  fortune: 'codex',
  karmaBane: 'alchemy',
};

function idleRateLabel(rate: number) {
  if (rate <= 0) return '暂无挂机产出';
  if (rate * 60 < .1) return `约 ${formatNumber(rate * 3600)}/时`;
  if (rate * 60 > 1000) return `约 ${formatNumber(rate)}/秒`;
  return `约 ${formatNumber(rate * 60)}/分`;
}

function primarySideBranch(unlockedTalents: string[]): { branch: Exclude<TalentBranch, 'path'>; count: number } | null {
  const counts = new Map<Exclude<TalentBranch, 'path'>, { cost: number; count: number }>();
  for (const id of unlockedTalents) {
    const node = TALENT_MAP[id];
    if (!node || node.branch === 'path') continue;
    const prev = counts.get(node.branch) ?? { cost: 0, count: 0 };
    counts.set(node.branch, { cost: prev.cost + node.cost, count: prev.count + 1 });
  }
  const best = [...counts.entries()].sort((a, b) => b[1].cost - a[1].cost)[0];
  return best ? { branch: best[0], count: best[1].count } : null;
}

export function DaoBodySheet({ onNavigate }: { onNavigate: (system: SystemId) => void }) {
  const state = useGameStore();
  const { followGuide } = useSceneUi();
  const [query, search] = useViewSelection('term-query', '');
  const [bookOpen, setReading] = useViewSelection('term-open', false);
  const matches = Object.values(GLOSSARY).filter(e => state.unlockedSystems.includes(e.system) &&
    (e.term + e.summary + e.howToGain).includes(query.trim()));
  const [view, setView] = useViewSelection<'bag' | 'attributes' | 'ledger'>('bag-tab', 'bag');
  const [selected, setSelected] = useViewSelection<AttributeId>('bag-stat', 'qiPower');

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const realm = getRealmByIndex(state.realmIndex);
  const destiny = state.activeDestinyId ? DESTINY_MAP[state.activeDestinyId] : null;
  const trial = activePracticeTrial(state);

  const totalDaoPower = Math.round(
    ATTRIBUTE_ORDER.reduce((sum, key) => sum + stats.attributes[key].value, 0),
  );
  const reading = stats.attributes[selected];
  const meta = ATTRIBUTE_META[selected];
  const positiveSources = reading.sources.filter((source) => source.value > 0.05);
  const positiveSum = positiveSources.reduce((sum, source) => sum + source.value, 0) || 1;
  const targetSystem = ATTRIBUTE_TARGET_SYSTEM[selected];
  const canJumpSystem = state.unlockedSystems.includes(targetSystem);
  const canJumpSchool = state.unlockedSystems.includes('school');
  const canJumpTalents = state.unlockedSystems.includes('talents');

  const activeSchool = state.activeSchoolId ? SCHOOLS[state.activeSchoolId] : null;
  const activeSchoolTheme = state.activeSchoolId ? SCHOOL_THEME[state.activeSchoolId] : null;
  const sideMajor = primarySideBranch(state.unlockedTalents);

  const admissionsBySchool = Object.fromEntries(
    (view === 'attributes' && canJumpSchool && !state.activeSchoolId ? SCHOOL_LIST : []).map(([id]) => [id, schoolAdmission(state, id, cave, stats.attributes)]),
  ) as Record<SchoolId, ReturnType<typeof schoolAdmission>>;

  const eligibleSchoolCount = view === 'attributes' && canJumpSchool && !state.activeSchoolId
    ? SCHOOL_LIST.filter(([id]) => admissionsBySchool[id].eligible).length
    : 0;

  const relatedSchools = canJumpSchool && !state.activeSchoolId
    ? SCHOOL_LIST.filter(([, entry]) => entry.requirements[selected] !== undefined)
    : [];

  function jumpTo(system: SystemId) {
    onNavigate(system);
  }

  return (
    <InkSheet id="shell:daobody" title="行囊与道体" eyebrow={`${realm.name} · 第 ${state.reincarnationCount + 1} 世`} wide>
      <div className="daobody-tabs" role="group" aria-label="玉简视图">
        <button type="button" aria-pressed={view === 'bag'} className="ink-action" onClick={() => setView('bag')}>
          <Backpack size={14} aria-hidden="true" />特产行囊
        </button>
        <button
          type="button"
          aria-pressed={view === 'attributes'}
          className="ink-action"
          onClick={() => setView('attributes')}
        >
          <Sparkles size={14} aria-hidden="true" />道体六维
        </button>
        <button
          type="button"
          aria-pressed={view === 'ledger'}
          className="ink-action"
          onClick={() => setView('ledger')}
        >
          <ScrollText size={14} aria-hidden="true" />战力明细
        </button>
      </div>

      {view === 'bag' ? (
        <>
        <details className="practice-note term-book" open={bookOpen} onToggle={e=>setReading(e.currentTarget.open)}>
          <summary>查词 · 来源与用法</summary>
          <input type="search" aria-label="查词" placeholder="输入名称或用途" value={query} onChange={e=>search(e.target.value)}/>
          <div data-local-scroll>{matches.map(e=><TermText key={e.id} text={e.term}/>)}{!matches.length && '已开卷中未找到相关词条'}</div>
        </details>
        <div className="specialty-slip-grid">
          {specialtyInventory(state, stats, cave).map(({ name, count, source, usage, jump, rate }) => (
            <section key={name} className="specialty-slip">
              <h3><TermText text={name}/>{name === '悟道点' && state.unlockedSystems.includes('sect') && ' / 香火'}</h3>
              <strong className="num-tabular">{formatNumber(count)}</strong>
              <p>{source}<small> · {idleRateLabel(rate)}</small></p>
              <p>{usage}</p>
              {jump === 'alchemy' ? <button className="ink-action" onClick={() => followGuide({
                system: jump, anchor: name === '丹药' ? 'alchemy-pills' : 'furnace-ingredients',
                hint: name === '丹药' ? '选择丹药查看用途与服用条件' : '选择丹方核对所需灵草',
              })}>{name === '丹药' ? '查看玉瓶' : '挑选丹方'}</button> : jump && <button type="button" className="ink-action" onClick={() => jumpTo(jump)}>前往{SYSTEM_LABELS[jump]}</button>}
              {name === '悟道点' && state.unlockedSystems.includes('sect') && (
                <div className="specialty-incense">
                  <strong>香火 {formatNumber(state.sect.faith)}</strong>
                  <p>灵脉与护宗弟子 · {idleRateLabel(sectFaithRate(state))}</p>
                  <p>可支撑法相降临</p>
                  <button type="button" className="ink-action" onClick={() => jumpTo('sect')}>前往宗门</button>
                </div>
              )}
            </section>
          ))}
        </div>
        </>
      ) : view === 'ledger' ? (
        <CombatLedger stats={stats} />
      ) : (
        <div className="daobody-layout">
          <div className="daobody-overview">
            <SixAttrRadar attributes={stats.attributes} selected={selected} onSelect={setSelected} />
            <div className="daobody-summary">
              <div className="daobody-rating">
                <span className="daobody-rating-label">综合道行</span>
                <strong className="num-tabular">{formatNumber(totalDaoPower)}</strong>
              </div>
              <div className="ink-tags">
                {state.goldenCoreGrade > 0 && <span className="ink-tag ink-tag-gold">{state.goldenCoreGrade}品金丹</span>}
                {state.ascensionCount > 0 && <span className="ink-tag ink-tag-violet">第 {state.ascensionCount} 纪元</span>}
                {destiny && <span className="ink-tag">{destiny.name}</span>}
                {trial && <span className="ink-tag ink-tag-violet">{trial.name}</span>}
              </div>

              {(canJumpSchool || canJumpTalents) && (
                <div className="daobody-build-strip" aria-label="师门与星盘摘要">
                  {canJumpSchool && (
                    <button
                      type="button"
                      className={`daobody-build-chip ${eligibleSchoolCount > 0 ? 'is-ready' : ''}`}
                      style={activeSchoolTheme ? ({ '--chip-pigment': activeSchoolTheme.pigment } as CSSProperties) : undefined}
                      onClick={() => jumpTo('school')}
                    >
                      <span className="daobody-chip-eyebrow"><Award size={12} aria-hidden="true" />门派</span>
                      <strong>{activeSchool ? activeSchool.name : eligibleSchoolCount > 0 ? `可入 ${eligibleSchoolCount} 门` : '未拜师'}</strong>
                    </button>
                  )}
                  {canJumpTalents && (
                    <button
                      type="button"
                      className={`daobody-build-chip ${state.talentPoints > 0 ? 'is-ready' : ''}`}
                      onClick={() => jumpTo('talents')}
                    >
                      <span className="daobody-chip-eyebrow"><Compass size={12} aria-hidden="true" />星盘</span>
                      <strong>
                        {sideMajor ? TALENT_BRANCHES[sideMajor.branch].name : `${state.unlockedTalents.length}/${TALENT_NODES.length} 星`}
                      </strong>
                    </button>
                  )}
                </div>
              )}

              <div className="daobody-grid" role="group" aria-label="选择道体属性">
                {ATTRIBUTE_ORDER.map((id) => {
                  const item = stats.attributes[id];
                  const isSelected = id === selected;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`daobody-attr-pill ${isSelected ? 'is-selected' : ''}`}
                      aria-pressed={isSelected}
                      style={{ '--attr-color': ATTRIBUTE_META[id].color } as CSSProperties}
                      onClick={() => setSelected(id)}
                    >
                      <span className="daobody-attr-name">{item.label}</span>
                      <strong className="num-tabular">{Math.round(item.value)}</strong>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <section className="daobody-detail" aria-live="polite" aria-label={`${reading.label}详情`}>
            <header className="daobody-detail-head">
              <h3 style={{ color: meta.color }}>
                {reading.label}
                <span>{meta.subtitle}</span>
              </h3>
              <strong className="daobody-detail-score num-tabular">{formatNumber(Math.round(reading.value))}</strong>
            </header>

            <p className="daobody-effect-line">{reading.summary}</p>

            {relatedSchools.length > 0 && (
              <div className="daobody-school-gate-list">
                {relatedSchools.map(([schoolId, entry]) => {
                  const req = entry.requirements[selected]!;
                  const pct = Math.min(100, Math.round((reading.value / Math.max(1, req)) * 100));
                  const admission = admissionsBySchool[schoolId];
                  const theme = SCHOOL_THEME[schoolId];
                  return (
                    <div
                      key={schoolId}
                      className={`daobody-school-gate-row ${admission.eligible ? 'is-eligible' : ''}`}
                      style={{ '--school-pigment': theme.pigment } as CSSProperties}
                    >
                      <div className="daobody-school-gate-copy">
                        <div className="daobody-school-gate-top">
                          <strong>{entry.name}</strong>
                          <span className="num-tabular">{Math.floor(reading.value)}/{req}</span>
                        </div>
                        <div className="school-gate-track" aria-hidden="true">
                          <span style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      {admission.eligible && (
                        <button type="button" className="ink-primary daobody-join-jump" onClick={() => jumpTo('school')}>
                          拜师 <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <ul className="daobody-source-list num-tabular">
              {positiveSources.slice(0, 6).map((source) => {
                const share = Math.max(1, Math.round((source.value / positiveSum) * 100));
                return (
                  <li key={source.label} className="daobody-source-row">
                    <div className="daobody-source-meta">
                      <span className="daobody-source-name">{source.label}</span>
                      <span className="daobody-source-val">+{formatNumber(source.value)} <b>{share}%</b></span>
                    </div>
                    <div className="daobody-source-track" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, share)}%`, backgroundColor: meta.color }} />
                    </div>
                  </li>
                );
              })}
            </ul>

            {canJumpSystem && (
              <div className="sheet-actions">
                <button type="button" className="ink-action" onClick={() => jumpTo(targetSystem)}>
                  前往{SYSTEM_LABELS[targetSystem]} <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </InkSheet>
  );
}
