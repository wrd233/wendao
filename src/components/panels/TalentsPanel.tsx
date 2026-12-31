import '../../styles/requirements.css';
import './star/starGuardians.css';
import { StarChart, BRANCH_STYLE } from '../visuals/StarChart';
import { StarCallAltar } from './star/StarCallAltar';
import { StarGuardianRoster } from './star/StarGuardianRoster';
import { StarReflectionHall } from './star/StarReflectionHall';
import { consumeStarHallTab } from './star/starTabIntent';
import { readStarGuardians, starPoolUnlocked } from '../../engine/starGuardians/engine';
import { GUARDIAN_RANKS, MAX_GUARDIAN_RANK, STAR_GUARDIAN_MAP, type GuardianId } from '../../data/starGuardians';
import { LevelSinkSheet } from '../layout/RetreatActions';
import { DaoGate } from '../layout/SingularityEntry';
import { starExtensionsUnlocked, starFusionUnlocked } from '../../engine/progressionUnlocks';
import { lazy, Suspense, useEffect, useLayoutEffect, useState, useRef, type CSSProperties } from 'react';
import { ChartCompass, type DialAction } from './star/ChartCompass';
import { RichRuleText } from '../glossary/RichRuleText';
import { starDisclosure } from '../../engine/cultivationDisclosure';
import { coreBenefit, enlightenment, starBenefit } from './star/starReading';
import type { StarView } from './star/chartGeometry';
import { readStars, starWait } from '../../engine/starDao';
import { Bookmark, Compass, Flame, RotateCcw, Sparkles, Star, Users } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { DEDUCTION_SPIRIT_COST } from '../../data/attributes';
import { SINK_CURVES } from '../../data/balance';
import {
  CONSTELLATION_MAP,
  CONSTELLATION_POINT_COST,
  type ConstellationId,
} from '../../data/constellations';
import { getRealmByIndex } from '../../data/realms';
import { lawName } from '../../data/starDao/laws';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { STAR_CORES, STAR_CORE_MAP, STAR_CORE_REALMS, type StarCoreId } from '../../data/starCores';
import {
  DEDUCTION_EXCHANGE_LIMIT,
  TALENT_BRANCHES,
  TALENT_MAP,
  TALENT_NODES,
  WISH_CHANGE_SPIRIT,
  type TalentNode,
} from '../../data/talents';
import {
  constellationAffinity,
  constellationSlots,
  hasConstellation,
  hasStarCore,
  palaceInvestment,
  starRank,
  talentPointLimit,
  TALENT_PRESET_LIMIT,
} from '../../engine/constellationEngine';
import {
  deductionTalentCost,
  hasTalent,
  starIdleStatus,
  talentRespecCost,
  talentUnlockStatus,
} from '../../engine/talentEngine';
import { sinkLevelCost } from '../../engine/sinkEngine';
import { BuildChanges } from './BuildChanges';
import { unlockTalent, applyTalentPreset, respecTalents } from '../../engine/talentEngine';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { ArchetypeTag } from '../../types/game';
import { formatNumber } from '../../utils/format';
import { SceneFrame, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { RedDotBadge } from '../gameUi';
import { InkSheet } from '../modals/InkSheet';

const WISH_OPTIONS: ReadonlyArray<{ value: ArchetypeTag | null; label: string }> = [
  { value: null, label: '随缘' },
  { value: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', label: ARCHETYPE_LABEL.universal },
];

const PRESET_NUMERALS = ['一', '二', '三'] as const;

const StarObservatory = lazy(() => import('./star/StarObservatory').then(m => ({ default: m.StarObservatory })));

type Reading = 'omens' | 'journal';
type StarHallTab = 'chart' | 'call' | 'roster' | 'reflection';

const MIST = {
  constellations: ['十二星宿', '到金丹、星道 1 阶后，可用两宫的星光点亮星宿。'],
  outer: ['外垣辅星', '到金丹、星道 1 阶后，可点亮四方辅星。'],
  hybrid: ['跨系融合', '到金丹、星道 2 阶后，两宫各点满 5 重即可融合。'],
  laws: ['法则星穹', '到合体后，可用道韵领悟法则。'],
} as const;

export function TalentsPanel() {
  const epoch = useGameStore(state => state.saveEpoch);
  return <SkySession key={epoch} />;
}

function SkySession() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo, followGuide, dismissGuide } = useSceneUi();
  const [selectedView, setView] = useViewSelection<StarView>('star-view', 'path');
  const [selected, select] = useViewSelection('sky-selection', '');
  const sg = readStarGuardians(state);
  const [hallTab, setHallTab] = useState<StarHallTab>(() => {
    const requested = consumeStarHallTab();
    if (requested) return requested;
    // 600 关开启请星台后，若尚无护道人或手里握着 10 连，直接默认落在「请星」抽卡台，不再藏在星盘天赋后面
    if (
      starPoolUnlocked(state, 'standard') &&
      (Object.keys(sg.owned).length === 0 || state.immortalSeekTokens >= 10)
    ) {
      return 'call';
    }
    return 'chart';
  });
  const [focusGuardian, setFocusGuardian] = useState<GuardianId | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  useEffect(() => {
    const requested = consumeStarHallTab();
    if (requested) setHallTab(requested);
  });
  const firstTenGiftReady =
    state.grandTowerScale === 600 &&
    !state.starterGuardianPicked &&
    (state.realmIndex >= 1 || state.bestTowerWave >= 10);
  const callReady =
    starPoolUnlocked(state, 'standard') &&
    (firstTenGiftReady ||
      (state.grandTowerScale !== 600 && !sg.starterGiftClaimed) ||
      state.immortalSeekTokens >= 1 ||
      sg.materials.factionTickets >= 1 ||
      sg.materials.starJade >= 1);
  const rosterReady = Object.values(sg.owned).some((o) => {
    if (!o || o.rank >= MAX_GUARDIAN_RANK) return false;
    const cfg = STAR_GUARDIAN_MAP[o.id];
    const cost = cfg.rarity === 'venerable' ? GUARDIAN_RANKS[o.rank + 1].venerableCost : GUARDIAN_RANKS[o.rank + 1].eliteCost;
    if (o.copies < cost.copies) return false;
    if (cost.traces > 0 && cfg.faction !== 'venerable' && sg.materials.traces[cfg.faction] < cost.traces) return false;
    return true;
  });
  const sky = useRef<HTMLDivElement>(null);
  const [compare, setCompare] = useState<number | null>(null);
  const [overwrite, setOverwrite] = useState<number | null>(null);
  const visible = starDisclosure(state);
  const extensions = starExtensionsUnlocked(state);
  const fusion = starFusionUnlocked(state);
  const blocked = (id: StarView) => id === 'hybrid' ? !fusion : (id === 'constellations' || id === 'outer') && !extensions;
  const view = blocked(selectedView) ? 'path' : selectedView;
  const book = readStars(state);
  const omen = book.pending ? starWait(state, book).ready ? '星兆已应' : '候星' : book.broken ? '破妄已明' : '推演台';
  const echo = book.entries.find(entry => entry.lawIds.some(id => state.equippedLaws.includes(id)));
  const mist = sheet?.startsWith('talents:mist:') ? sheet.slice('talents:mist:'.length) as keyof typeof MIST : null;

  useLayoutEffect(() => {
    if (guide?.system !== 'talents') return;
    if (guide.anchor === 'read-first-ten') setHallTab('call');
    setReading(null);
    if (guide.anchor === 'talents-constellations' && extensions) setView('constellations');
    else if (guide.anchor === 'talents-hybrid' && fusion) setView('hybrid');
    else setView('path');
  }, [guide, extensions, fusion]);

  useLayoutEffect(() => {
    if (sheet || !selected) return;
    const target = sky.current?.querySelector<HTMLElement>('.sky-point[aria-pressed=true]');
    const list = target?.closest<HTMLElement>('.sky-scroll');
    if (target && list) {
      const area = list.getBoundingClientRect();
      const box = target.getBoundingClientRect();
      if (box.top < area.top || box.bottom > area.bottom) list.scrollTop += box.top - area.top - 12;
    }
  }, [view, sheet, selected]);

  function choose(id: StarView) {
    dismissGuide();
    if (blocked(id)) {
      openSheet(`talents:mist:${id}`);
      return;
    }
    setView(id);
    inkSynth.playChime(1);
    // On a narrow screen the map replaces the instrument. Never leave
    // keyboard focus in the disappearing half or behind a dialog.
    requestAnimationFrame(() => {
      if (!sky.current || document.querySelector('dialog[open]')) return;
      const from = document.activeElement;
      const back = sky.current.querySelector<HTMLButtonElement>('[data-star-action=back]');
      if (id === 'path') {
        sky.current.querySelector<HTMLButtonElement>('[data-palace="' + view + '"]')?.focus({ preventScroll: true });
      } else if (from?.closest('.armillary-frame') && back && getComputedStyle(sky.current).getPropertyValue('--sky-compact').trim() === 'yes') {
        back.focus({ preventScroll: true });
      }
    });
  }

  function open(id: DialAction) {
    dismissGuide();
    if (id === 'laws') {
      if (state.unlockedSystems.includes('laws')) navigateTo('laws');
      else openSheet('talents:mist:laws');
    } else if (id === 'cores') openSheet('talents:cores');
    else setReading(id);
  }

  function closeReading() {
    setReading(null);
    requestAnimationFrame(() => {
      sky.current?.querySelector<HTMLButtonElement>('[data-star-action="' + reading + '"]')?.focus({ preventScroll: true });
    });
  }
  const [litPulseId, setLitPulseId] = useState<string | null>(null);
  const [statusFlash, setStatusFlash] = useState<string | null>(null);
  const [activeSocketIndex, setActiveSocketIndex] = useState<number>(0);
  const [presetNames, setPresetNames] = useState<string[]>(() =>
    Array.from({ length: TALENT_PRESET_LIMIT }, (_, i) => state.talentPresets[i]?.name ?? `方案${PRESET_NUMERALS[i]}`),
  );

  useEffect(() => {
    if (!litPulseId) return;
    const timer = window.setTimeout(() => setLitPulseId(null), 1450);
    return () => window.clearTimeout(timer);
  }, [litPulseId]);

  useEffect(() => {
    if (!statusFlash) return;
    const timer = window.setTimeout(() => setStatusFlash(null), 2200);
    return () => window.clearTimeout(timer);
  }, [statusFlash]);

  const insight = enlightenment(state);

  useEffect(() => {
    if (sheet !== 'talents:presets') {
      setCompare(null);
      setOverwrite(null);
    }
  }, [sheet]);
  const reset = sheet==='talents:respec' ? respecTalents(state) : null;
  const respecCost = talentRespecCost(state);
  const canRespec = state.unlockedTalents.length > 0 && state.spirit >= respecCost;
  const pendingPicks = state.pendingCuratedPick ? 1 + state.queuedCuratedPicks.length : 0;

  const unlockedCoreSlots = STAR_CORE_REALMS.filter((realm) => state.realmIndex >= realm).length;
  const maxConstellations = constellationSlots(state);
  const affinityMap = constellationAffinity(state);

  const activeNodeId = sheet?.startsWith('talents:node:') ? sheet.slice('talents:node:'.length) : null;
  const activeNode = activeNodeId ? TALENT_MAP[activeNodeId] : null;
  const preview = activeNode && unlockTalent(state, activeNode.id);
  const linked = activeNode ? TALENT_NODES.filter(n => n.requires === activeNode.id || n.requiresAny?.includes(activeNode.id)) : [];
  const activeNodeStatus = activeNode ? talentUnlockStatus(state, activeNode) : null;

  const activeStarId = sheet?.startsWith('talents:star:') ? (sheet.slice('talents:star:'.length) as ConstellationId) : null;
  const activeStar = activeStarId ? CONSTELLATION_MAP[activeStarId] : null;

  function handleEnlighten() {
    let burned = false;
    let gainedPoint = false;
    const beforeDeduce = useGameStore.getState().deductionPoints;

    if (useGameStore.getState().spirit >= DEDUCTION_SPIRIT_COST) {
      burned = state.myriadDeduce(1);
    }

    const fresh = useGameStore.getState();
    const cost = deductionTalentCost(fresh);
    if (
      fresh.realmIndex >= 1 &&
      fresh.deductionPoints >= cost &&
      fresh.deductionTalentExchanges < DEDUCTION_EXCHANGE_LIMIT &&
      fresh.talentPointsEarned < talentPointLimit(fresh)
    ) {
      gainedPoint = state.convertDeductionToTalentPoint();
    }

    if (!burned && !gainedPoint) return;

    if (gainedPoint) {
      inkSynth.playBreakthrough();
      setStatusFlash('星光凝成 · 悟道点 +1');
    } else {
      inkSynth.playChime(4);
      const after = useGameStore.getState();
      const delta = after.deductionPoints - beforeDeduce;
      setStatusFlash(`神识化星 +${delta.toFixed(1)}`);
    }
  }

  function handleWish(next: ArchetypeTag | null) {
    if (state.wishArchetype === next) return;
    if (state.setWishArchetype(next)) inkSynth.playChime(next ? 3 : 1);
  }

  function handleUnlock(node: TalentNode) {
    if (!state.unlockTalent(node.id)) return;
    setView(node.branch);
    select(node.id);
    setLitPulseId(node.id);
    inkSynth.playChime(4);
    if (node.keystone || node.apex) inkSynth.playBreakthrough();
    const nextRank = starRank(useGameStore.getState(), node.id);
    if (nextRank >= node.maxRank) closeSheet();
  }

  function handleRespec() {
    if (!state.respecTalents()) return;
    inkSynth.playChime(2);
    closeSheet();
  }

  function inspect(node:TalentNode) {
    select(node.id);
    setView(node.branch);
    openSheet(`talents:node:${node.id}`);
  }

  const idle = starIdleStatus(state);
  const wait = Math.max(1, Math.ceil(idle.interval - state.starIdleProgressSec));
  const statusBar = (
    <>
      <span className="talent-points-pill num-tabular"
        title={idle.remaining > 0 ? `观星每 ${idle.interval / 60} 分钟得 1 点，还可得 ${idle.remaining} 点（${wait < 60 ? wait + ' 秒' : Math.ceil(wait / 60) + ' 分'}后 +1）` : '观星已满，继续积攒星辉'}>
        <Sparkles size={14} aria-hidden="true" />
        悟道点 <RichRuleText tone="number">{state.talentPoints}</RichRuleText>
      </span>
      <span className="sky-spirit num-tabular">神识 <RichRuleText tone="number">{formatNumber(state.spirit)}</RichRuleText></span>
      {pendingPicks > 0 && (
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

  const wishLabel = state.wishArchetype ? ARCHETYPE_LABEL[state.wishArchetype] : '随缘';
  const activeNodeRank = activeNode ? starRank(state, activeNode.id) : 0;
  const dustLevel = state.starDustLevel;
  const dustCost = sinkLevelCost('starDust', dustLevel);
  const canUpgradeDust = state.realmIndex >= SINK_CURVES.starDust.realm && state.starDust >= dustCost;
  const toolsBar = (
    <>
      <button type="button" className="ink-action talent-convert-btn"
        data-guide="talent-enlighten" disabled={!insight.canUse} onClick={handleEnlighten}>
        <Flame size={15} aria-hidden="true" />
        <span>{insight.burnsAll || !insight.canUse ? '燃念悟道' : '星光换点'}</span>
        <small className="num-tabular">
          {insight.burnsAll && <RichRuleText tone="cost">耗尽神识 · </RichRuleText>}
          {insight.canUse ? <RichRuleText text={insight.benefit} /> : <RichRuleText text={`需 ${DEDUCTION_SPIRIT_COST} 神识`} />}
        </small>
      </button>
      {(state.starDust > 0 || dustLevel > 0 || idle.remaining <= 0 || visible.extensions) &&
        <button type="button"
          style={{ position: 'relative' }}
          className={`ink-action sink-level-btn talent-dust-btn num-tabular ${canUpgradeDust ? 'has-upgrade-dot' : ''}`}
          aria-label={`星辉余悟，第 ${dustLevel} 重，持有 ${state.starDust} 星辉${canUpgradeDust ? '，可升级' : ''}`}
          onClick={() => openSheet('talents:dust')}>
          星辉 <RichRuleText tone="number">{state.starDust}</RichRuleText>
          <RedDotBadge show={canUpgradeDust} />
        </button>}
      <button type="button" className="ink-action talent-preset-btn" onClick={() => openSheet('talents:presets')}
        title="保存星图，选择道心">
        <Bookmark size={14} aria-hidden="true" />
        <span>星图与道心</span>
      </button>
      {state.unlockedTalents.length > 0 &&
        <button type="button" className="ink-action talent-respec-btn" onClick={() => openSheet('talents:respec')}
          title={respecCost ? `洗点需 ${respecCost} 神识` : '本次免费'}>
          <RotateCcw size={13} aria-hidden="true" />
          <span>洗点</span>
        </button>}
    </>
  );

  return (
    <SceneFrame variant="talents" title="问道星盘" status={statusBar} tools={hallTab === 'chart' ? toolsBar : undefined}>
      <div className="star-hall-shell">
        <nav className="star-top-tabs" data-local-scroll role="tablist" aria-label="星道模块切换">
          <button type="button" role="tab" style={{ position: 'relative' }} className="star-top-tab" data-star-tab="chart" aria-selected={hallTab === 'chart'} onClick={() => setHallTab('chart')}>
            <Compass size={14} aria-hidden />星盘
            <RedDotBadge count={state.talentPoints} show={state.talentPoints > 0} />
          </button>
          <button type="button" role="tab" style={{ position: 'relative' }} className="star-top-tab" data-star-tab="call" aria-selected={hallTab === 'call'} onClick={() => setHallTab('call')}>
            <Star size={14} aria-hidden />请星
            <RedDotBadge show={callReady} />
          </button>
          <button type="button" role="tab" style={{ position: 'relative' }} className="star-top-tab" data-star-tab="roster" aria-selected={hallTab === 'roster'} onClick={() => setHallTab('roster')}>
            <Users size={14} aria-hidden />护道 {Object.keys(sg.owned).length}/15
            <RedDotBadge show={rosterReady} />
          </button>
          <button type="button" role="tab" className="star-top-tab" data-star-tab="reflection" aria-selected={hallTab === 'reflection'} onClick={() => setHallTab('reflection')}>
            <Sparkles size={14} aria-hidden />映星
          </button>
        </nav>
        <div className="star-hall-body">
          {reading && (
            <Suspense fallback={<p role="status" className="sky-waiting">水面渐平…</p>}>
              <StarObservatory initial={reading} onClose={closeReading} />
            </Suspense>
          )}
          {hallTab === 'call' && (
            <StarCallAltar onOpenRoster={(gid) => { setFocusGuardian(gid ?? null); setHallTab('roster'); }} />
          )}
          {hallTab === 'roster' && (
            <StarGuardianRoster initialGuardianId={focusGuardian} onGoCall={() => setHallTab('call')} />
          )}
          {hallTab === 'reflection' && <StarReflectionHall />}
          {hallTab === 'chart' && (
            <div ref={sky} className="talent-chart-stage" data-focused={view !== 'path'} data-local-scroll>
              <ChartCompass state={state} visible={visible} guide={guide?.system === 'talents' ? guide.anchor : undefined} view={view} onChoose={choose} onOpen={open} omen={omen}
                lawEcho={echo ? '星兆相应' : book.broken ? '破妄初明' : undefined} />
              <StarChart branch={view} selected={selected} litPulseId={litPulseId}
                state={state} inspect={inspect} choose={choose} inspectStar={id => openSheet(`talents:star:${id}`)}
                message={statusFlash} />
            </div>
          )}
        </div>
      </div>
      {sheet === 'talents:dust' && <LevelSinkSheet id="starDust" sheet={sheet} />}

      {sheet && mist && <InkSheet id={sheet} title={MIST[mist][0]} eyebrow="星雾未开">
        <p><RichRuleText text={MIST[mist][1]} /></p>
        {mist === 'laws' && state.learnedLaws.length > 0 && <p>已悟：{state.learnedLaws.map(lawName).join('、')}</p>}
        {mist === 'constellations' && state.litConstellations.length > 0 &&
          <p>已点亮：{state.litConstellations.map(id => CONSTELLATION_MAP[id].name).join('、')}</p>}
        {mist !== 'laws' && <DaoGate id="talent_sovereign" tier={mist === 'hybrid' ? 2 : 1} />}
      </InkSheet>}

      {/* 星印详情抽屉 */}
      {sheet && activeNode && activeNodeStatus && (
        <InkSheet
          id={sheet}
          title={activeNode.name}
          eyebrow={`${TALENT_BRANCHES[activeNode.branch].name} · ${getRealmByIndex(activeNode.minRealm).name}`}
        >
          <div
            className={`talent-sheet-hero ${activeNode.keystone || activeNode.apex ? 'is-keystone' : ''}`}
            style={{ '--branch-pigment': BRANCH_STYLE[activeNode.branch].pigment } as CSSProperties}
          >
            <div className={`talent-sheet-emblem ${activeNode.keystone || activeNode.apex ? 'is-keystone' : ''} ${activeNodeRank > 0 ? 'is-lit' : ''}`}>
              <span>{activeNode.apex ? '极' : BRANCH_STYLE[activeNode.branch].rune}</span>
            </div>
            <div className="talent-sheet-copy">
              <p className="talent-sheet-desc"><RichRuleText text={starBenefit(activeNode)} /></p>
              {activeNode.id === 'body_rage' && <p><RichRuleText tone="cost">气血上限降至 70%</RichRuleText></p>}
              <div className="sky-tags">
                {activeNode.apex ? '镇宫星印' : activeNode.keystone ? '要诀星印' : null}
                {activeNode.maxRank > 1 && <RichRuleText text={`${activeNodeRank} / ${activeNode.maxRank} 重`} />}
                {activeNodeStatus === 'unlocked' && <RichRuleText tone="gain">已圆满</RichRuleText>}
                {activeNode.exclusiveGroup && <RichRuleText tone="cost">二选一</RichRuleText>}
              </div>
            </div>
          </div>

          {preview && <p className="sky-spend">
            <RichRuleText tone="cost">消耗 {activeNode.cost} 悟道点</RichRuleText>
            <span><RichRuleText text={`${state.talentPoints} → ${preview.talentPoints}`} /></span>
          </p>}
          <ul className="talent-req-list num-tabular">
            {activeNode.requires && (
              <li className={hasTalent(state, activeNode.requires) ? 'is-met' : 'is-short'}>
                <span>前一星印</span>
                <button className="ink-action" onClick={() => inspect(TALENT_MAP[activeNode.requires!])}>{TALENT_MAP[activeNode.requires].name}</button>
              </li>
            )}
            {activeNode.requiresAny && (
              <li className={activeNode.requiresAny.some((id) => hasTalent(state, id)) ? 'is-met' : 'is-short'}>
                <span>任一星轨</span>
                <span>{activeNode.requiresAny.map(id=><button key={id} className="ink-action" onClick={()=>inspect(TALENT_MAP[id])}>{TALENT_MAP[id].name}{hasTalent(state,id)?' ✓':''}</button>)}</span>
              </li>
            )}
            {activeNode.requiresEarlierFork && (
              <li className={state.unlockedTalents.some((id) => TALENT_MAP[id]?.exclusiveGroup === activeNode.requiresEarlierFork) ? 'is-met' : 'is-short'}>
                <span>中段抉择</span>
                <strong>先选本宫中段的一条路</strong>
              </li>
            )}
            {activeNode.hybridBranches?.map((id) => {
              const invested = palaceInvestment(state, id);
              return (
                <li key={id} className={invested >= 5 ? 'is-met' : 'is-short'}>
                  <span>{TALENT_BRANCHES[id].name}</span>
                  <strong>{invested} / 5 重</strong>
                </li>
              );
            })}
            {hasStarCore(state, 'boundary_core') && !activeNode.apex && activeNodeStatus === 'available' && activeNode.requires && !hasTalent(state, activeNode.requires) && (
              <li className="is-met">
                <span>破界星核</span>
                <strong>这次可跳过上一颗</strong>
              </li>
            )}
            {activeNodeStatus === 'sealed' && <li className="is-short"><span>已选另一颗</span><strong>洗点后可重选</strong></li>}
            {!preview && activeNodeStatus !== 'unlocked' && <li
              className={state.talentPoints >= activeNode.cost ? 'is-met' : 'is-short'}>
              <span>悟道点</span>
              <strong>{state.talentPoints} / {activeNode.cost}</strong>
            </li>}
          </ul>

          {activeNodeStatus !== 'unlocked' && <div className="sheet-actions">
            {activeNodeStatus === 'dao-apex' || activeNodeStatus === 'dao-fusion' ? (
              <DaoGate id="talent_sovereign" tier={activeNodeStatus === 'dao-apex' ? 3 : 2} />
            ) : (
              <button
                type="button"
                className={activeNodeStatus === 'available' ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={activeNodeStatus !== 'available'}
                onClick={() => handleUnlock(activeNode)}
              >
                <Sparkles size={15} aria-hidden="true" />
                {activeNodeStatus === 'available'
                  ? activeNodeRank > 0
                    ? `升至第 ${activeNodeRank + 1} 重`
                    : '参悟点亮'
                  : activeNodeStatus === 'realm'
                    ? `需${getRealmByIndex(activeNode.minRealm).name}`
                    : activeNodeStatus === 'prerequisite'
                      ? '先点亮上一颗'
                      : activeNodeStatus === 'sealed'
                        ? '已选另一颗'
                        : activeNodeStatus === 'fusion'
                          ? '两宫各需五重'
                          : '悟道点不足'}
              </button>
            )}
          </div>}
          {preview && <details className="sky-later">
            <summary>点亮后，实力怎么变？</summary>
            <BuildChanges state={state} patch={preview} />
          </details>}
          {linked.length > 0 && <details className="sky-later">
            <summary>后续星印 · {linked.length} 颗</summary>
            <div className="star-links">
              {linked.map(n => <button key={n.id} className="ink-action" onClick={() => inspect(n)}>{n.name}</button>)}
            </div>
          </details>}
          {activeNode.branch === 'path' ? (
            <button type="button" className="sky-thread-link" data-guide-link="talents-palace" onClick={() =>
              followGuide({ system: 'talents', anchor: 'talents-palace', hint: '轻拨星盘择一宫，循金色星印参悟。' })}>
              去其他星宫 ›
            </button>
          ) : visible.fusion && activeNode.branch !== 'outer' && activeNode.branch !== 'hybrid' && (
            <button type="button" className="sky-thread-link" data-guide-link="talents-hybrid" onClick={() =>
              followGuide({ system: 'talents', anchor: 'talents-hybrid',
                hint: fusion ? '两宫各入五重，便能合参一印。' : '星道二阶，双宫方可合参。' })}>
              去看跨系融合 ›
            </button>
          )}
        </InkSheet>
      )}

      {/* 上古星宿详情抽屉 */}
      {sheet && activeStar && (
        <InkSheet
          id={sheet}
          title={activeStar.name}
          eyebrow={`十二星宿`}
        >
          <div className="talent-sheet-hero is-keystone" style={{ '--branch-pigment': '#e5b95c' } as CSSProperties}>
            <div className={`talent-sheet-emblem is-keystone ${hasConstellation(state, activeStar.id) ? 'is-lit' : ''}`}>
              <span>{activeStar.name[0]}</span>
            </div>
            <div className="talent-sheet-copy">
              <p className="talent-sheet-desc">
                {activeStar.id === 'qisha'
                  ? <><RichRuleText tone="cost">飞剑减半</RichRuleText>，<RichRuleText tone="gain">出剑更快，更易穿甲</RichRuleText></>
                  : <RichRuleText text={activeStar.description} />}
              </p>
              <div className="sky-tags">
                {activeStar.palaces.map((p) => BRANCH_STYLE[p].short).join(' · ')}
                {hasConstellation(state, activeStar.id)
                  ? <RichRuleText tone="gain">使用中</RichRuleText>
                  : state.litConstellations.includes(activeStar.id)
                    ? '已点亮' : <RichRuleText tone="cost">消耗 {CONSTELLATION_POINT_COST} 悟道点</RichRuleText>}
              </div>
            </div>
          </div>

          <ul className="talent-req-list num-tabular">
            {activeStar.palaces.map((p) => (
              <li key={p} className="is-met">
                <span>{TALENT_BRANCHES[p].name}</span>
                <strong>{palaceInvestment(state, p)} 重</strong>
              </li>
            ))}
            <li className={affinityMap[activeStar.id] >= activeStar.affinity ? 'is-met' : 'is-short'}>
              <span>两宫合计</span>
              <strong>{affinityMap[activeStar.id]} / {activeStar.affinity}</strong>
            </li>
            <li className="is-met">
              <span>星宿席位</span>
              <strong>{state.activeConstellations.length} / {maxConstellations} 席</strong>
            </li>
          </ul>

          <div className="sheet-actions">
            {!state.litConstellations.includes(activeStar.id) ? (
              <button
                type="button"
                className={affinityMap[activeStar.id] >= activeStar.affinity && state.talentPoints >= CONSTELLATION_POINT_COST ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={affinityMap[activeStar.id] < activeStar.affinity || state.talentPoints < CONSTELLATION_POINT_COST}
                onClick={() => {
                  if (state.lightConstellation(activeStar.id)) {
                    setLitPulseId(activeStar.id);
                    inkSynth.playBreakthrough();
                  }
                }}
              >
                <Sparkles size={15} aria-hidden="true" />
                {affinityMap[activeStar.id] < activeStar.affinity
                  ? `两宫合计需 ${activeStar.affinity} 重`
                  : state.talentPoints < CONSTELLATION_POINT_COST
                    ? `需 ${CONSTELLATION_POINT_COST} 悟道点`
                    : `点亮星宿`}
              </button>
            ) : hasConstellation(state, activeStar.id) ? (
              <button
                type="button"
                className="ink-action"
                onClick={() => {
                  if (state.setConstellationActive(activeStar.id, false)) {
                    inkSynth.playChime(2);
                    closeSheet();
                  }
                }}
              >
                暂卸星宿
              </button>
            ) : (
              <button
                type="button"
                className={state.activeConstellations.length < maxConstellations ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                disabled={state.activeConstellations.length >= maxConstellations}
                onClick={() => {
                  if (state.setConstellationActive(activeStar.id, true)) {
                    setLitPulseId(activeStar.id);
                    inkSynth.playChime(4);
                    closeSheet();
                  }
                }}
              >
                {state.activeConstellations.length >= maxConstellations ? `星位已满 · ${maxConstellations} 席` : '迎入星位'}
              </button>
            )}
          </div>
        </InkSheet>
      )}

      {/* 六枚虚空星孔抽屉 */}
      {sheet === 'talents:cores' && (
        <InkSheet id="talents:cores" title="虚空星孔" eyebrow={extensions ? `已启 ${unlockedCoreSlots}/6 孔 · 已藏 ${state.ownedStarCores.length}/${STAR_CORES.length} 枚星核` : undefined}>
          {extensions ? <>
          <div className="star-core-socket-grid" data-guide="talents-cores">
            {STAR_CORE_REALMS.map((realmIdx, index) => {
              const unlocked = state.realmIndex >= realmIdx;
              const coreId = state.starCoreSockets[index];
              const core = coreId ? STAR_CORE_MAP[coreId] : null;
              const selected = activeSocketIndex === index;
              return (
                <button
                  key={index}
                  type="button"
                  disabled={!unlocked}
                  aria-pressed={selected}
                  className={`ink-action star-socket-card ${core ? 'is-filled' : ''} ${selected ? 'is-selected' : ''}`}
                  onClick={() => setActiveSocketIndex(index)}
                >
                  <span className="star-socket-idx">第 {index + 1} 孔</span>
                  <strong>{!unlocked ? `${getRealmByIndex(realmIdx).name}开` : core ? core.name : '空孔'}</strong>
                </button>
              );
            })}
          </div>

          <div className="star-core-tray">
            <div className="star-core-tray-head">
              <strong>第 {activeSocketIndex + 1} 孔 · 选星核</strong>
              {state.starCoreSockets[activeSocketIndex] && (
                <button
                  type="button"
                  className="ink-action"
                  onClick={() => {
                    if (state.socketStarCore(activeSocketIndex, null)) inkSynth.playChime(2);
                  }}
                >
                  取下当前星核
                </button>
              )}
            </div>
            {state.ownedStarCores.length === 0 ? (
              <p className="sheet-empty">打锁妖塔高层、论道连胜或合炼奇珍可得星核。</p>
            ) : (
              <div className="star-core-list">
                {state.ownedStarCores.map((coreId: StarCoreId) => {
                  const core = STAR_CORE_MAP[coreId];
                  const inSlot = state.starCoreSockets.indexOf(coreId);
                  const isCurrent = inSlot === activeSocketIndex;
                  const unlocked = state.realmIndex >= STAR_CORE_REALMS[activeSocketIndex];
                  return (
                    <button
                      key={coreId}
                      type="button"
                      disabled={!unlocked || isCurrent}
                      className={`ink-action star-core-item ${isCurrent ? 'is-current' : ''}`}
                      onClick={() => {
                        if (state.socketStarCore(activeSocketIndex, coreId)) {
                          inkSynth.playChime(4);
                        }
                      }}
                    >
                      <div className="star-core-item-top">
                        <strong>{core.name}</strong>
                        <span>
                          {isCurrent ? '当前' : inSlot >= 0 ? `第 ${inSlot + 1} 孔` : '镶嵌'}
                        </span>
                      </div>
                      <p><RichRuleText text={coreBenefit(core)} /></p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          </> : <div data-guide="talents-cores">
            <DaoGate id="talent_sovereign" tier={1} />
            {state.ownedStarCores.length > 0 && <p>已藏：{state.ownedStarCores.map(id => STAR_CORE_MAP[id].name).join('、')}</p>}
          </div>}
        </InkSheet>
      )}

      {/* 三套星图方案与道心抽屉 */}
      {sheet === 'talents:presets' && (
        <InkSheet id="talents:presets" title="星图与道心" eyebrow="战斗外可切换星图">
          <section className="wish-sheet-section" aria-label="道心牵引">
            <div className="wish-sheet-head">
              <strong><Compass size={14} aria-hidden="true" />道心 · {wishLabel}</strong>
              <small className="num-tabular">
                {state.wishArchetype ? <RichRuleText tone="cost">更换需 {WISH_CHANGE_SPIRIT} 神识</RichRuleText> : '更容易遇到所选流派的机缘'}
              </small>
            </div>
            <div className="wish-pills wish-sheet-pills" role="group" aria-label="选择道心流派">
              {WISH_OPTIONS.map((option) => {
                const active = state.wishArchetype === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    className="ink-action wish-pill"
                    data-archetype={option.value ?? 'none'}
                    aria-pressed={active}
                    disabled={!active && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT}
                    onClick={() => handleWish(option.value)}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="preset-sheet-list">
            {Array.from({ length: TALENT_PRESET_LIMIT }, (_, slot) => {
              const preset = state.talentPresets[slot];
              const patch = compare===slot && preset ? applyTalentPreset(state,slot) : null;
              const count = preset ? Object.values(preset.talentRanks).reduce((a, b) => a + b, 0) : 0;
              return (
                <div key={slot} className="preset-slot-card">
                  {compare===slot && preset && (patch ? <>
                    <p>悟道点 {state.talentPoints} → {patch.talentPoints} · 星宿 {patch.activeConstellations.map(id=>CONSTELLATION_MAP[id].name).join('、')||'无'} · 星核 {patch.starCoreSockets.map(id=>id?STAR_CORE_MAP[id].name:'空').join('、')}</p>
                    {TALENT_NODES.filter(n=>starRank(state,n.id)!==(patch.talentRanks[n.id]??0)).map(n=><span key={n.id}>{n.name} {starRank(state,n.id)} → {patch.talentRanks[n.id]??0}　</span>)}
                    <BuildChanges state={state} patch={patch}/>
                  </>:<p>悟道点、星孔或星路尚不相合，星图未换。</p>)}
                  <div className="preset-slot-row">
                    <input
                      type="text"
                      maxLength={16}
                      className="ink-input preset-name-input"
                      aria-label={`方案 ${slot + 1} 名称`}
                      value={presetNames[slot] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPresetNames((prev) => prev.map((name, i) => (i === slot ? val : name)));
                      }}
                      onBlur={() => {
                        if (preset && presetNames[slot]?.trim()) {
                          state.renameTalentPreset(slot, presetNames[slot]);
                        }
                      }}
                    />
                    <span className="ink-tag num-tabular">
                      {preset ? `${count} 重 · ${preset.activeConstellations.length} 宿` : '空白'}
                    </span>
                  </div>
                  <div className="sheet-actions">
                    <button
                      type="button"
                      className="ink-action"
                      onClick={() => {
                        const label = presetNames[slot]?.trim() || `方案${PRESET_NUMERALS[slot]}`;
                        if (preset && overwrite !== slot) {
                          setCompare(null);
                          setOverwrite(slot);
                          return;
                        }
                        if (state.saveTalentPreset(slot, label)) {
                          setCompare(null);
                          setOverwrite(null);
                          inkSynth.playChime(3);
                          setStatusFlash(`已存「${label}」`);
                        }
                      }}
                    >
                      {overwrite === slot ? '确认覆盖，旧方案将丢失' : preset ? '覆盖此方案' : '存入当前星盘'}
                    </button>
                    {preset && (
                      <button
                        type="button"
                        className="ink-primary" disabled={compare===slot && !patch}
                        onClick={() => {
                          if (overwrite === slot) {
                            setOverwrite(null);
                            return;
                          }
                          setOverwrite(null);
                          if (compare !== slot) {
                            setCompare(slot);
                            return;
                          }
                          if (state.applyTalentPreset(slot)) {
                            setCompare(null);
                            inkSynth.playChime(4);
                            setStatusFlash(`已切至「${preset.name}」`);
                            closeSheet();
                          }
                        }}
                      >
                        {overwrite === slot ? '取消' : compare === slot ? '确认切换' : '比较方案'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </InkSheet>
      )}

      {/* 归元洗点抽屉 */}
      {sheet === 'talents:respec' && (
        <InkSheet id="talents:respec" title="归元洗点" eyebrow={`洗点后持有 ${state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST} 悟道点`}>
          {reset && <BuildChanges state={state} patch={reset}/>}
          <p><RichRuleText text="清空星印，返还悟道点。" />{state.litConstellations.length > 0 && <RichRuleText tone="gain">星宿保留。</RichRuleText>}</p>
          <dl className="sheet-metrics num-tabular">
            <div><dt>已点亮星印</dt><dd>{state.unlockedTalents.length} 枚</dd></div>
            <div><dt>消耗</dt><dd>{respecCost === 0 ? <RichRuleText tone="gain">免费</RichRuleText> : <RichRuleText tone="cost">{formatNumber(respecCost)} 神识</RichRuleText>}</dd></div>
          </dl>
          <div className="sheet-actions">
            <button type="button" className="ink-primary" disabled={!canRespec} onClick={handleRespec}>
              <RotateCcw size={14} aria-hidden="true" />
              {canRespec ? '确认洗点' : '神识不足'}
            </button>
            <button type="button" className="ink-action" onClick={closeSheet}>保留</button>
          </div>
        </InkSheet>
      )}
    </SceneFrame>
  );
}
