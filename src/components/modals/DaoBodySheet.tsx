import '../../styles/requirements.css';
import '../../styles/gear-redesign.css';
import '../../styles/bag-redesign.css';
import { readLifetime } from '../../engine/natalCraft/lifetime/core';
import { grades, relicOrigin } from '../relic/NextRelic';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { techniqueMasteryInfo } from '../../engine/gearDepthEngine';
import { GrandLootBoxModal } from '../panels/tower/GrandTowerWidgets';
import { patchOpening } from '../opening';
import { totalLongevityChests } from '../../engine/glossaryEngine';
import type { ItemKind } from '../../engine/itemCatalog';
import { ItemMark } from '../ItemMark';
import { getItemIdentity, ITEM_RESOURCES } from '../../engine/itemCatalog';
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
import { activeDestinies } from '../../data/destinies';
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
import { ActionForgeButton, JadePopover, PowerBadge } from '../gameUi';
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
  const { followGuide, openSheet, memory } = useSceneUi();
  const [filter, select] = useState<string>('全部');
  const [boxes, showBoxes] = useState(false);
  const show = (name: string) => filter === '全部' || filter === name;
  const chests = totalLongevityChests(state.longevityChests);
  const picks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;
  const mysteries = state.heartDemonPool?.pendingBoxes.length ?? 0;
  const currencies = visibleCurrencies(state).filter(entry => entry.id !== 'reforgeStones');
  const bag = viewBag();
  function viewBag() {
    if (!show('装备功法')) return;
    const book = readLifetime(state);
    return book.items.filter(o => o.owner === 'self' && o.phase !== 'absent' && RELIC_MAP[o.species]).map(o => {
      const r = RELIC_MAP[o.species];
      return { ...o, worn: Object.values(book.slots).includes(o.id), r };
    });
  }

  function gear(id: string, original?: string) {
    if (original) memory.current.set('exact-original', original);
    patchOpening({ inspectId: id });
    onNavigate('gear');
  }

  const stock = (values: Record<string, number>) => Object.entries(values).filter(([, n]) => n > 0);
  function herbUse(id: string) {
    const qi = previewHerbImmediateUse(state, id, 'qi', 1);
    const stones = previewHerbImmediateUse(state, id, 'stones', 1);
    return <>
      <p>{qi.alchemyUnlocked ? '可在控火丹房炼丹，急用时也可汲灵或换石。'
        : '筑基可直接汲灵或换石，金丹开炉炼丹价值约 ×' + qi.alchemyValueMultiplier + '。'}</p>
      <div className="flex flex-wrap gap-2">
        {qi.ok && <button className="ink-action" onClick={() => state.convertHerb(id, 'qi', 1)}>汲灵 +{formatNumber(qi.qiGain)} 灵气</button>}
        {stones.ok && <button className="ink-action" onClick={() => state.convertHerb(id, 'stones', 1)}>换石 +{formatNumber(stones.stonesGain)} 灵石</button>}
      </div>
    </>;
  }

  function group(label: string, kind: ItemKind, entries: [string, number][]) {
    if (!entries.length) return null;
    const efficiency = kind === 'herb' ? readResourceEfficiency(state, 'herb') : null;
    return <section className="gb-assets" aria-label={label}>
      <h3>{label}{efficiency?.unlocked && <small> · 效率 ×{efficiency.totalEfficiency.toFixed(2)}</small>}</h3><div>{entries.map(([id,n]) => {
        const info = getItemIdentity(kind, id);
        const tech = kind === 'technique' || kind === 'scroll' ? TECHNIQUE_MAP[id] : undefined;
        const labels: Record<string,string> = { fragments:'古宝碎片', reforgeStones:'洗炼石', starCoreShards:'星核碎片', memoirs:'游历手札', pillRefinedEssence:'丹药精华', faith:'香火', deductionPoints:'推演点', daoFruits:'历世道果' };
        const name = labels[id] ?? info?.name ?? tech?.name ?? id;
        const destination = info?.system;
        const badge = kind === 'scroll' ? n + '/3 卷' : kind === 'technique'
          ? (state.equippedTechniques.includes(id) ? '运转中 · ' : '') + techniqueMasteryInfo(state,id).rank + '重'
          : '×' + formatNumber(n);
        const rank = info?.rarity ?? 'common';
        return <JadePopover key={id} title={name + ' · ' + badge} className="gb-cell"
          trigger={<span data-grade={rank} data-asset={kind + ':' + id}>
            <ItemMark kind={kind} id={id} size={44}/><b>{name}</b><small>{badge}</small>
          </span>}>
          <div className="gb-detail">
            <ItemMark kind={kind} id={id} size={68}/>
            <p>{name} · {badge}</p>
            {kind === 'pill' && <p>可在控火丹房服用或装配为战备丹。</p>}
            {id === 'reforgeStones' && <p>万宝仙坊与秘匣所得，用于铭纹殿定向洗练高阶词条。</p>}
            {kind === 'herb' ? herbUse(id) : tech ? <><p>{tech.description}</p>{kind === 'scroll' && <p>集齐三卷，自动合卷。</p>}
              <button className="ink-primary" onClick={() => gear(id)}>前往藏剑阁 · 功法秘籍</button></> :
              destination && <><p>可在{SYSTEM_LABELS[destination]}查看用途。</p>
                {state.unlockedSystems.includes(destination) && <button className="ink-action" onClick={() => jumpTo(destination)}>前往{SYSTEM_LABELS[destination]}</button>}</>}
          </div>
        </JadePopover>;
      })}</div>
    </section>;
  }
  const [query, search] = useViewSelection('term-query', '');
  const matches = Object.values(GLOSSARY).filter(e => state.unlockedSystems.includes(e.system) &&
    (e.term + e.summary + e.howToGain).includes(query.trim()));
  const [view, setView] = useViewSelection<'bag' | 'attributes' | 'ledger'>('bag-tab', 'bag');
  const [selected, setSelected] = useViewSelection<AttributeId>('bag-stat', 'qiPower');

  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const paths = view === 'attributes' ? daoPaths(state, cave) : null;
  const realm = getRealmByIndex(state.realmIndex);
  const destinies = activeDestinies(state);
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

          <nav className="gb-categories" aria-label="行囊分类">
            {['全部','灵资','装备功法','丹草种子','奇珍图纸'].map(name =>
              <button key={name} aria-pressed={filter === name} onClick={() => select(name)}>{name}</button>)}
          </nav>
          {show('灵资') && <>
            {(chests > 0 || picks > 0 || mysteries > 0) && <div className="gb-chests">
              {chests > 0 && <button onClick={() => openSheet('shell:chests')}><ItemMark id="longevityChests" size={30}/>长生宝匣 ×{chests}　开启 ›</button>}
              {picks > 0 && <button onClick={() => openSheet('shell:curated')}><ItemMark id="pendingCuratedPicks" size={30}/>天机择宝 ×{picks}　择宝 ›</button>}
              {mysteries > 0 && <button onClick={() => showBoxes(true)}><ItemMark id="longevityChests" size={30}/>奇遇秘匣 ×{mysteries}　启封 ›</button>}
            </div>}
            {boxes && <GrandLootBoxModal onClose={() => showBoxes(false)}/>}
          {currencies.length > 0 && <section className="daobody-bag-section" aria-label="随身灵资">
            <h3 className="daobody-section-title">随身灵资</h3>
            <div className="daobody-res-grid num-tabular">
              {currencies.map(({ id, label, amount, oneLiner }) => {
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
                    <p className="daobody-res-detail">{oneLiner}</p>
                    <p className="text-xs">
                      当前效率 <strong>×{eff.totalEfficiency.toFixed(2)}</strong>
                      {eff.ratePerSec > 0 && ` · ${idleRateLabel(eff.ratePerSec)}`}
                    </p>
                    {eff.factors.length > 0 && (
                      <ul className="my-1.5 space-y-1 text-xs">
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
          </section>}
          {group('其他灵资', 'resource', (['starCoreShards','deductionPoints','daoFruits','starDust','memoirs','faith','pillRefinedEssence'] as const)
            .flatMap(id => ITEM_RESOURCES[id].read(state) > 0 ? [[id, ITEM_RESOURCES[id].read(state)] as [string, number]] : []))}
          </>}
          {show('装备功法') && <>
            {!!bag?.length && <section className="gb-assets" aria-label="兵刃与法宝">
              <h3>兵刃与法宝</h3><div>{bag.map(({id, r, name, enhance, stars, worn, phase, holder}) =>
                <JadePopover key={id} title={(name || r.name) + ' · ' + grades[r.rarity]} className="gb-cell"
                  trigger={<span data-grade={r.rarity} data-asset={'relic:' + r.id}>
                    <ItemMark id={r.id} size={46}/><b>{name || r.name}</b>
                    <small>★{stars}　+{enhance ?? 0}</small>
                    {worn && <em>已佩</em>}
                  </span>}>
                  <div className="gb-detail">
                    <ItemMark id={r.id} size={80}/>
                    <p>★{stars} · 强化 +{enhance ?? 0} · {worn ? '已佩' : holder !== 'self' ? '借出' : phase === 'body' ? '真品' : '虚影'}</p>
                    <p>{r.description}</p><p>出处 · {relicOrigin(r)}</p>
                    <button className="ink-primary" onClick={() => gear(r.id, id)}>前往藏剑阁</button>
                  </div>
                </JadePopover>)}</div>
            </section>}
            {group('已参悟功法','technique',state.unlockedTechniques.map(id => [id,1]))}
            {group('功法残卷','scroll',stock(state.bazaar.scrolls))}
          </>}
          {show('丹草种子') && <>
            {group('灵草', 'herb', visibleHerbs(state).map(({id,amount}) => [id,amount]))}
            {group('丹药', 'pill', stock(state.pills))}
          </>}
          {show('丹草种子') && group('洞府种子袋','seed',stock(state.bazaar.seeds))}
          {show('奇珍图纸') && <>
            {group('奇观图纸','blueprint',stock(state.bazaar.blueprints))}
            {group('奇珍','curio',state.ownedCurios.map(id => [id,1]))}
            {group('星核','star-core',state.ownedStarCores.map(id => [id,1]))}
            {group('异火','spirit-fire',state.spiritFires.map(id => [id,1]))}
            {group('洗炼石与古宝碎片','resource',stock({reforgeStones:state.reforgeStones,fragments:state.clones.fragments}))}
          </>}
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
                {destinies.map((d, idx) => (
                  <span key={d.id} className={idx === 0 ? 'ink-tag' : 'ink-tag ink-tag-gold'}>
                    {idx === 0 ? d.name : `长生录·${d.name}`}
                  </span>
                ))}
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
