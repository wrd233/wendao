import '../../styles/requirements.css';
import { ItemMark } from '../ItemMark';
import { getItemIdentity } from '../../engine/itemCatalog';
import { visibleCurrencies, visibleHerbs } from '../../engine/equipmentDisclosure';
import { readResourceEfficiency } from '../../engine/resourceDisclosure';
import { previewHerbImmediateUse } from '../../engine/herbImmediateUse';
import { daoPaths, type cultivationGoal } from '../../engine/attentionEngine';
import { gateRoute, type QuestRoute } from '../../engine/questEngine';
import '../panels/daoPaths.css';
import { GLOSSARY } from '../../data/glossary';
import { TermText } from '../glossary/TermText';
import { useState, type CSSProperties } from 'react';
import { Check, Flame, Orbit, Sword, Zap, ArrowUpRight, Award, Backpack, Compass, ScrollText, Sparkles } from 'lucide-react';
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
import { ActionForgeButton, JadePopover, LootGrid, PowerBadge, type LootSlot } from '../gameUi';
import { battlePower } from '../../engine/arenaRules';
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

type Paths = NonNullable<ReturnType<typeof daoPaths>>;

function PathSeals({ paths, onVisit }: { paths: Paths; onVisit: (system: SystemId) => void }) {
  const [picked, pick] = useState<string>();
  const current = paths.seals.find(s => s.id === picked) ?? paths.closest;
  return (
    <section className="dao-three" aria-label="诸道通天">
      <header>
        <b>三印择一</b>
        <span>{paths.proof ? `${paths.proof}已证` : `${paths.closest.name}最近`} · 点印细看</span>
      </header>
      <div className="dao-three-stage" role="group" aria-label="查看各道实证">
        <svg className="dao-three-ridge" viewBox="0 0 480 120" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#47605a" d="M0 58L41 45 64 51 125 26 145 30 198 61 224 53 248 57 303 37 320 41 373 14 390 18 460 60 480 55V120H0Z"/>
          <path fill="#253d3b" d="M0 43L34 62 67 69 151 54 179 56 235 83 268 78 307 61 341 63 419 43 434 48 480 24V120H0Z"/>
          <path fill="none" stroke="#d4ba83" d="M0 79q91-28 173 0t167-4 140 5"/>
          <path fill="#162a2c" d="M0 86L21 76 43 80 89 91 179 76 258 90 323 78 352 80 421 57 480 82V120H0Z"/>
        </svg>
        {paths.seals.map(seal => {
          const full = seal.progress === 1;
          const percent = Math.floor(100 * seal.progress);
          const Icon = seal.id === 'sword' ? Sword : seal.id === 'alchemy' ? Flame : Orbit;
          return (
            <button key={seal.id} type="button" data-dao-seal={seal.id} aria-pressed={current.id === seal.id}
              data-lit={full} onClick={() => pick(seal.id)} aria-label={`${seal.name} · ${full ? '已证' : percent + '%'}`}>
              <span className="dao-three-stamp">
                <svg viewBox="0 0 76 76" aria-hidden="true">
                  <circle cx="38" cy="38" r="34" strokeOpacity=".28" strokeDasharray="1 3"/>
                  <circle cx="38" cy="38" r="29" strokeOpacity=".26"/>
                  <circle cx="38" cy="38" r="29" strokeWidth="2.4" pathLength="100" strokeDasharray={`${percent} 100`} transform="rotate(-90 38 38)"/>
                </svg>
                <Icon size={24} strokeWidth={1.45} aria-hidden="true"/>
                {full && <Check size={15} className="dao-three-tick" aria-hidden="true"/>}
              </span>
              <b>{seal.name}</b>
              <small>{full ? '已证' : percent + '%'}</small>
            </button>
          );
        })}
      </div>
      <div className="dao-three-line">
        <b>{current.clue}</b>
        {current.progress < 1 && (
          <button type="button" onClick={() => onVisit(current.system)}>
            前往{current.system === 'sect' ? '宗门' : current.system === 'cave' ? '洞府' : current.system === 'combat' ? '登塔' : '丹房'}
            <ArrowUpRight size={14} aria-hidden="true"/>
          </button>
        )}
      </div>
      <p>{current.detail}</p>
    </section>
  );
}

/** 山门、经脉共用同一张总览。查看其他印不改已得的实证，也不修改主修。 */
export function DaoPathSheet({ goal, onGuide, onBreakthrough }: {
  goal: ReturnType<typeof cultivationGoal>;
  onGuide: (route: QuestRoute) => void;
  onBreakthrough: () => void;
}) {
  const state = useGameStore();
  const paths = goal.paths ?? daoPaths(state);
  if (!paths) return null;
  const visit = (system: SystemId) => onGuide({ system, anchor: '', hint: SYSTEM_LABELS[system] });
  const missing = paths.legacy.filter(g => g.current < g.required).length;
  const common = goal.minor ? goal.gates : paths.common;
  const name = getRealmByIndex(state.realmIndex + 1).name;
  return (
    <InkSheet id="shell:dao-paths" title={goal.title} eyebrow="破境总览 · 诸道通天">
      <div className="dao-path-panel">
        {goal.detail && <p>{goal.detail}</p>}
        {goal.trialGate && <button type="button" className="ink-action" onClick={() => goal.trialGate && onGuide(gateRoute(state, goal.trialGate))}>
          {goal.trialGate.label} · {goal.trialGate.current}/{goal.trialGate.required}{goal.trialGate.unit}
        </button>}
        <div className="dao-roots-heading">
          <b>{goal.minor ? '境内根基' : '共同根基'}</b>
          <span>{goal.minor ? '本阶只需灵气' : '破境成功才扣灵石'}</span>
        </div>
        <div className="dao-roots" aria-label="共同根基">
          {common.map(gate => {
            const met = gate.current >= gate.required;
            const gap = Math.ceil(gate.required - gate.current);
            return (
              <button key={gate.id} type="button" disabled={met} data-met={met}
                onClick={() => onGuide(gateRoute(state, gate))}
                title={`${Math.floor(gate.current)} / ${gate.required}`}>
                <b>{met ? <Check size={14} aria-label="已足"/> : <ArrowUpRight size={14} aria-hidden="true"/>}{gate.label}</b>
                <span className="num-tabular">{formatNumber(gate.current)} / {formatNumber(gate.required)}</span>
                {!met && <small>差 {formatNumber(gap)}</small>}
              </button>
            );
          })}
        </div>
        {goal.minor && <p>下方三印，入{name}时再择一。</p>}
        <PathSeals paths={paths} onVisit={visit} />
        {goal.ready && (
          <ActionForgeButton tone="gold" className="dao-rite" data-dao-rite onClick={onBreakthrough}>
            <Zap size={16} aria-hidden="true" />
            {goal.minor ? '境内冲关' : goal.requiresLightning ? '问心引雷' : '凝气破境'}
            {!goal.minor && ` · ${name}`}
          </ActionForgeButton>
        )}
        {!goal.minor && goal.requiresLightning && <p className="dao-thunder-note">根基足，一印成，仍须亲过心魔与九雷。</p>}
        <div className="dao-legacy-wrap">
          <JadePopover
            title="通才兼修 · 旧路条件"
            trigger={`通才兼修 · ${missing ? '也可沿旧路' : '旧路已圆满'}`}
          >
            <div className="dao-legacy">
              <p>下列各项齐备也能破境。已有一印，无需再补。</p>
              {paths.legacy.map(gate => (
                <button type="button" key={gate.id} disabled={gate.current >= gate.required} onClick={() => onGuide(gateRoute(state, gate))}>
                  <span>{gate.label}</span>
                  <span>{formatNumber(gate.current)} / {formatNumber(gate.required)} {gate.unit}</span>
                  {gate.current >= gate.required ? <Check size={15} aria-label="已足"/> : <ArrowUpRight size={14} aria-hidden="true"/>}
                </button>
              ))}
            </div>
          </JadePopover>
        </div>
      </div>
    </InkSheet>
  );
}

export function DaoBodySheet({ onNavigate }: { onNavigate: (system: SystemId) => void }) {
  const state = useGameStore();
  const { followGuide } = useSceneUi();
  const [query, search] = useViewSelection('term-query', '');
  const matches = Object.values(GLOSSARY).filter(e => state.unlockedSystems.includes(e.system) &&
    (e.term + e.summary + e.howToGain).includes(query.trim()));
  const [view, setView] = useViewSelection<'bag' | 'attributes' | 'ledger'>('bag-tab', 'bag');
  const [selected, setSelected] = useViewSelection<AttributeId>('bag-stat', 'qiPower');

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const paths = view === 'attributes' ? daoPaths(state, cave) : null;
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

  const combatPower = battlePower(stats);

  return (
    <InkSheet id="shell:daobody" title="背包与角色" eyebrow={`${realm.name} · 第 ${state.reincarnationCount + 1} 世`} wide>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
        <PowerBadge power={combatPower} />
      </div>
      <div className="ui-tabs daobody-tabs" role="group" aria-label="视图切换">
        <button type="button" aria-pressed={view === 'bag'} onClick={() => setView('bag')}>
          <Backpack size={14} aria-hidden="true" />背包
        </button>
        <button
          type="button"
          aria-pressed={view === 'attributes'}
          onClick={() => setView('attributes')}
        >
          <Sparkles size={14} aria-hidden="true" />六维属性
        </button>
        <button
          type="button"
          aria-pressed={view === 'ledger'}
          onClick={() => setView('ledger')}
        >
          <ScrollText size={14} aria-hidden="true" />战力明细
        </button>
      </div>

      {view === 'bag' ? (
        <div className="daobody-bag-panel">
          <div className="daobody-bag-tools">
            <JadePopover title="查词 · 来源与用法" trigger="查词 · 来源与用法">
              <div className="term-book">
                <input
                  type="search"
                  aria-label="查词"
                  placeholder="输入名称或用途"
                  value={query}
                  onChange={e => search(e.target.value)}
                />
                <div data-local-scroll className="term-book-list">
                  {matches.map(e => <TermText key={e.id} text={e.term} />)}
                  {!matches.length && <p>已开卷中未找到相关词条</p>}
                </div>
              </div>
            </JadePopover>
            <JadePopover title="收支、去处与托管" trigger="收支与去处">
              <div className="specialty-slip-grid">
                {specialtyInventory(state, stats, cave).map(({ name, count, source, usage, jump, rate }) => (
                  <section key={name} className="specialty-slip">
                    <h3><TermText text={name} />{name === '悟道点' && state.unlockedSystems.includes('sect') && ' / 香火'}</h3>
                    <strong className="num-tabular">{formatNumber(count)}</strong>
                    <p>{source}<small> · {idleRateLabel(rate)}</small></p>
                    <p>{usage}</p>
                    {jump === 'alchemy' ? (
                      <button
                        type="button"
                        className="ink-action"
                        onClick={() => followGuide({
                          system: jump,
                          anchor: name === '丹药' ? 'alchemy-pills' : 'furnace-ingredients',
                          hint: name === '丹药' ? '选择丹药查看用途与服用条件' : '选择丹方核对所需灵草',
                        })}
                      >
                        {name === '丹药' ? '查看玉瓶' : '挑选丹方'}
                      </button>
                    ) : jump && (
                      <button type="button" className="ink-action" onClick={() => jumpTo(jump)}>
                        前往{SYSTEM_LABELS[jump]}
                      </button>
                    )}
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
            </JadePopover>
          </div>

          <section className="daobody-bag-section" aria-label="随身灵资">
            <h3 className="daobody-section-title">随身灵资</h3>
            <div className="daobody-res-grid num-tabular">
              {visibleCurrencies(state).map(({ id, label, amount, oneLiner }) => {
                const eff = readResourceEfficiency(state, id);
                return (
                  <JadePopover
                    key={id}
                    title={`${label} · 效率与去处`}
                    trigger={
                      <span className="daobody-res-chip">
                        <ItemMark id={id} size={28} />
                        <span>
                          <small>{label}</small>
                          <strong>{formatNumber(amount)}</strong>
                        </span>
                      </span>
                    }
                  >
                    <p>{oneLiner}</p>
                    <p className="text-xs text-[#b8ddd0]">
                      当前效率 <strong>×{eff.totalEfficiency.toFixed(2)}</strong>
                      {eff.ratePerSec > 0 && ` · ${idleRateLabel(eff.ratePerSec)}`}
                    </p>
                    {eff.factors.length > 0 && (
                      <ul className="my-1.5 space-y-1 text-xs text-[#d6ceb9]">
                        {eff.factors.map((f) => (
                          <li key={f.id}>
                            {f.active ? '✓ ' : '○ '}
                            {f.shortLabel} ×{f.multiplier.toFixed(2)}
                            {!f.active && '（下一提效点）'}
                          </li>
                        ))}
                      </ul>
                    )}
                    {state.unlockedSystems.includes(eff.primarySinkSystem) && (
                      <button
                        type="button"
                        className="ink-action mt-1"
                        onClick={() => followGuide({
                          system: eff.primarySinkSystem,
                          anchor: eff.primarySinkAnchor,
                          hint: `${label} · 前往${SYSTEM_LABELS[eff.primarySinkSystem]}`,
                        })}
                      >
                        前往{SYSTEM_LABELS[eff.primarySinkSystem]}
                      </button>
                    )}
                  </JadePopover>
                );
              })}
            </div>
          </section>

          {(() => {
            const heldHerbs = visibleHerbs(state);
            const herbEff = readResourceEfficiency(state, 'herb');
            const herbSlots: LootSlot[] = heldHerbs.map(({ id, amount: n }) => {
              const info = getItemIdentity('herb', id);
              const name = info?.name ?? id;
              const qiPrev = previewHerbImmediateUse(state, id, 'qi', 1);
              const stonePrev = previewHerbImmediateUse(state, id, 'stones', 1);
              return {
                id: `herb:${id}`,
                name,
                badge: `×${n}`,
                rank: info?.rarity ?? 'common',
                icon: <ItemMark kind="herb" id={id} size={42} />,
                detail: (
                  <>
                    <p>{name} · 持有 {n} 株</p>
                    <p>
                      {qiPrev.alchemyUnlocked
                        ? '已开控火丹房：入炉压上品丹收益约为直用 ×3；急用时亦可立刻汲灵或换石。'
                        : `筑基期当下即可汲灵或换石；留至金丹开丹房炼丹价值约 ×${qiPrev.alchemyValueMultiplier}。`}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {qiPrev.ok && (
                        <button
                          type="button"
                          className="ink-action"
                          onClick={() => useGameStore.getState().convertHerb(id, 'qi', 1)}
                        >
                          汲灵 +{formatNumber(qiPrev.qiGain)} 灵气
                        </button>
                      )}
                      {stonePrev.ok && (
                        <button
                          type="button"
                          className="ink-action"
                          onClick={() => useGameStore.getState().convertHerb(id, 'stones', 1)}
                        >
                          换石 +{formatNumber(stonePrev.stonesGain)} 灵石
                        </button>
                      )}
                    </div>
                  </>
                ),
              };
            });
            const heldPills = Object.entries(state.pills).filter(([, n]) => n > 0);
            const pillSlots: LootSlot[] = heldPills.map(([id, n]) => {
              const info = getItemIdentity('pill', id);
              const name = info?.name ?? id;
              return {
                id: `pill:${id}`,
                name,
                badge: `×${n}`,
                rank: info?.rarity ?? 'rare',
                icon: <ItemMark kind="pill" id={id} size={42} />,
                detail: (
                  <>
                    <p>{name} · 持有 {n}</p>
                    <p>可在控火丹房服用或装配为战备丹。</p>
                    <ItemMark kind="pill" id={id} size={56} interactive />
                  </>
                ),
              };
            });
            return (
              <>
                {herbSlots.length > 0 && (
                  <section className="daobody-bag-section" aria-label="灵草">
                    <h3 className="daobody-section-title">
                      灵草
                      <small className="num-tabular">
                        {herbSlots.length} 种{herbEff.unlocked ? ` · 效率 ×${herbEff.totalEfficiency.toFixed(2)}` : ''}
                      </small>
                    </h3>
                    <LootGrid items={herbSlots} columns={Math.min(Math.max(herbSlots.length, 3), 5)} />
                  </section>
                )}
                {pillSlots.length > 0 && (
                  <section className="daobody-bag-section" aria-label="丹药">
                    <h3 className="daobody-section-title">
                      丹药
                      <small className="num-tabular">{pillSlots.length} 种</small>
                    </h3>
                    <LootGrid items={pillSlots} columns={Math.min(Math.max(pillSlots.length, 3), 5)} />
                  </section>
                )}
              </>
            );
          })()}
        </div>
      ) : view === 'ledger' ? (
        <CombatLedger stats={stats} />
      ) : (
        <div className="daobody-layout">
          <div className="daobody-overview">
            {paths && <PathSeals paths={paths} onVisit={jumpTo} />}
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
