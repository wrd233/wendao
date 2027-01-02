import { StarChart, BRANCH_STYLE } from '../visuals/StarChart';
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
import { Bookmark, Compass, Flame, RotateCcw, Sparkles } from 'lucide-react';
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
import { useViewSelection, useSceneUi } from '../layout/SceneUi';
import { Action, JadeControl, OneLine, SceneSeal, SilkScroll } from '../system';
import '../../styles/scenes/armory.css';

const WISH_OPTIONS: ReadonlyArray<{ value: string; raw: ArchetypeTag | null; label: string }> = [
  { value: 'none', raw: null, label: '随缘' },
  { value: 'sword', raw: 'sword', label: ARCHETYPE_LABEL.sword },
  { value: 'poison', raw: 'poison', label: ARCHETYPE_LABEL.poison },
  { value: 'formation', raw: 'formation', label: ARCHETYPE_LABEL.formation },
  { value: 'thunder', raw: 'thunder', label: ARCHETYPE_LABEL.thunder },
  { value: 'universal', raw: 'universal', label: ARCHETYPE_LABEL.universal },
];

const PRESET_NUMERALS = ['一', '二', '三'] as const;

const StarObservatory = lazy(() => import('./star/StarObservatory').then(m => ({ default: m.StarObservatory })));

type Reading = 'omens' | 'journal';

const MIST = {
  constellations: ['十二星宿', '到金丹、星道 1 阶后，可用两宫的星光点亮星宿。'],
  outer: ['外垣辅星', '到金丹、星道 1 阶后，可点亮四方辅星。'],
  hybrid: ['跨系融合', '到金丹、星道 2 阶后，两宫各点满 5 重即可融合。'],
  laws: ['法则星穹', '到合体后，可用道韵领悟法则。'],
} as const;

export function TalentsPanel() {
  const saveVer = useGameStore(state => state.saveEpoch);
  return <SkySession key={saveVer} />;
}

function SkySession() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo, followGuide, dismissGuide, embeddedInDomain, returnToHub } = useSceneUi();
  const [selectedView, setView] = useViewSelection<StarView>('star-view', 'path');
  const [selected, select] = useViewSelection('sky-selection', '');
  const [reading, setReading] = useState<Reading | null>(null);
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

  const reset = sheet === 'talents:respec' ? respecTalents(state) : null;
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

  function inspect(node: TalentNode) {
    select(node.id);
    setView(node.branch);
    openSheet(`talents:node:${node.id}`);
  }

  const idle = starIdleStatus(state);
  const wait = Math.max(1, Math.ceil(idle.interval - state.starIdleProgressSec));
  const wishLabel = state.wishArchetype ? ARCHETYPE_LABEL[state.wishArchetype] : '随缘';
  const activeNodeRank = activeNode ? starRank(state, activeNode.id) : 0;
  const dustLevel = state.starDustLevel;
  const dustCost = sinkLevelCost('starDust', dustLevel);
  const canUpgradeDust = state.realmIndex >= SINK_CURVES.starDust.realm && state.starDust >= dustCost;

  return (
    <section className="wd-subhall-stage" data-ui="v16" data-scene="armory" data-subhall="talents" aria-label="问道星盘">
      {!embeddedInDomain && (
        <SceneSeal title="问道星盘" back={{ label: '返回', onBack: returnToHub }} />
      )}

      <div className="wd-subhall-backdrop" aria-hidden="true">
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet="/art/scene-alchemy-p.webp" />
          <img className="wd-subhall-backdrop-art" src="/art/scene-alchemy.webp" alt="" />
        </picture>
        <div className="wd-subhall-backdrop-veil" />
      </div>

      <div className="wd-subhall-scroll" data-local-scroll="">
        <div className="wd-subhall-card">
          <div className="wd-subhall-card-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
              <span
                className="wd-subhall-tag wd-num"
                data-tone="gold"
                title={idle.remaining > 0 ? `观星每 ${idle.interval / 60} 分钟得 1 点，还可得 ${idle.remaining} 点（${wait < 60 ? wait + ' 秒' : Math.ceil(wait / 60) + ' 分'}后 +1）` : '观星已满，继续积攒星辉'}
              >
                <Sparkles size={13} aria-hidden="true" />悟道点 {state.talentPoints}
              </span>
              <span className="wd-subhall-tag wd-num">神识 {formatNumber(state.spirit)}</span>
              {pendingPicks > 0 && (
                <Action
                  tone="rite"
                  size="compact"
                  icon={<Sparkles size={13} aria-hidden="true" />}
                  verb={`择宝 ×${pendingPicks}`}
                  onIntent={() => openSheet('shell:curated')}
                />
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-4)', flexWrap: 'wrap' }}>
              <Action
                tone={insight.canUse ? 'battle' : 'secondary'}
                size="compact"
                icon={<Flame size={14} aria-hidden="true" />}
                verb={insight.burnsAll || !insight.canUse ? '燃念悟道' : '星光换点'}
                price={insight.canUse ? undefined : `需 ${DEDUCTION_SPIRIT_COST} 神识`}
                state={insight.canUse ? 'idle' : 'disabled'}
                dataAttrs={{ 'data-guide': 'talent-enlighten' }}
                onIntent={handleEnlighten}
              />
              {(state.starDust > 0 || dustLevel > 0 || idle.remaining <= 0 || visible.extensions) && (
                <Action
                  tone={canUpgradeDust ? 'rite' : 'secondary'}
                  size="compact"
                  verb={`星辉 ${state.starDust}`}
                  ariaLabel={`星辉余悟，第 ${dustLevel} 重，持有 ${state.starDust} 星辉${canUpgradeDust ? '，可升级' : ''}`}
                  onIntent={() => openSheet('talents:dust')}
                />
              )}
              <Action
                tone="secondary"
                size="compact"
                icon={<Bookmark size={14} aria-hidden="true" />}
                verb="星图与道心"
                onIntent={() => openSheet('talents:presets')}
              />
              {state.unlockedTalents.length > 0 && (
                <Action
                  tone="secondary"
                  size="compact"
                  icon={<RotateCcw size={13} aria-hidden="true" />}
                  verb="洗点"
                  onIntent={() => openSheet('talents:respec')}
                />
              )}
            </div>
          </div>

          {statusFlash && <OneLine kind="progress" value={statusFlash} />}
        </div>

        {reading && (
          <Suspense fallback={<p role="status" className="wd-t2">水面渐平…</p>}>
            <StarObservatory initial={reading} onClose={closeReading} />
          </Suspense>
        )}

        <div
          ref={sky}
          className="wd-subhall-chart-frame talent-chart-stage"
          data-surface-mode="plinth"
          data-focused={view !== 'path'}
        >
          <ChartCompass
            state={state}
            visible={visible}
            guide={guide?.system === 'talents' ? guide.anchor : undefined}
            view={view}
            onChoose={choose}
            onOpen={open}
            omen={omen}
            lawEcho={echo ? '星兆相应' : book.broken ? '破妄初明' : undefined}
          />
          <StarChart
            branch={view}
            selected={selected}
            litPulseId={litPulseId}
            state={state}
            inspect={inspect}
            choose={choose}
            inspectStar={id => openSheet(`talents:star:${id}`)}
            message={statusFlash}
          />
        </div>
      </div>

      {sheet === 'talents:dust' && <LevelSinkSheet id="starDust" sheet={sheet} />}

      {sheet && mist && (
        <SilkScroll
          sheetId={sheet}
          title={MIST[mist][0]}
          eyebrow="星雾未开"
          purpose="brief"
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} className="wd-t2">
            <p style={{ margin: 0 }}><RichRuleText text={MIST[mist][1]} /></p>
            {mist === 'laws' && state.learnedLaws.length > 0 && <p style={{ margin: 0 }}>已悟：{state.learnedLaws.map(lawName).join('、')}</p>}
            {mist === 'constellations' && state.litConstellations.length > 0 && (
              <p style={{ margin: 0 }}>已点亮：{state.litConstellations.map(id => CONSTELLATION_MAP[id].name).join('、')}</p>
            )}
            {mist !== 'laws' && <DaoGate id="talent_sovereign" tier={mist === 'hybrid' ? 2 : 1} />}
          </div>
        </SilkScroll>
      )}

      {sheet && activeNode && activeNodeStatus && (
        <SilkScroll
          sheetId={sheet}
          title={activeNode.name}
          eyebrow={`${TALENT_BRANCHES[activeNode.branch].name} · ${getRealmByIndex(activeNode.minRealm).name}`}
          purpose="confirm"
          onClose={closeSheet}
          actions={
            activeNodeStatus !== 'unlocked' ? (
              activeNodeStatus === 'dao-apex' || activeNodeStatus === 'dao-fusion' ? (
                <DaoGate id="talent_sovereign" tier={activeNodeStatus === 'dao-apex' ? 3 : 2} />
              ) : (
                <Action
                  tone={activeNodeStatus === 'available' ? 'rite' : 'battle'}
                  size="compact"
                  icon={<Sparkles size={15} aria-hidden="true" />}
                  verb={
                    activeNodeStatus === 'available'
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
                              : '悟道点不足'
                  }
                  state={activeNodeStatus === 'available' ? 'idle' : 'disabled'}
                  onIntent={() => handleUnlock(activeNode)}
                />
              )
            ) : (
              <Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />
            )
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--wd-space-12)', '--branch-pigment': BRANCH_STYLE[activeNode.branch].pigment } as CSSProperties}>
              <span className="wd-subhall-tag" data-tone="gold" style={{ fontSize: 'var(--wd-t4)', padding: '8px 12px' }}>
                {activeNode.apex ? '极' : BRANCH_STYLE[activeNode.branch].rune}
              </span>
              <div style={{ display: 'grid', gap: 4 }}>
                <p className="wd-t2" style={{ margin: 0 }}><RichRuleText text={starBenefit(activeNode)} /></p>
                {activeNode.id === 'body_rage' && <p className="wd-t1" style={{ margin: 0, color: 'var(--wd-loss)' }}>气血上限降至 70%</p>}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(activeNode.apex || activeNode.keystone) && (
                    <span className="wd-subhall-tag" data-tone="gold">{activeNode.apex ? '镇宫星印' : '要诀星印'}</span>
                  )}
                  {activeNode.maxRank > 1 && <span className="wd-subhall-tag wd-num">{activeNodeRank} / {activeNode.maxRank} 重</span>}
                  {activeNodeStatus === 'unlocked' && <span className="wd-subhall-tag" data-tone="jade">已圆满</span>}
                  {activeNode.exclusiveGroup && <span className="wd-subhall-tag">二选一</span>}
                </div>
              </div>
            </div>

            {preview && (
              <p className="wd-t2 wd-num" style={{ margin: 0, color: 'var(--wd-ochre)' }}>
                消耗 {activeNode.cost} 悟道点（{state.talentPoints} → {preview.talentPoints}）
              </p>
            )}

            <div className="wd-subhall-list wd-num">
              {activeNode.requires && (
                <div className="wd-subhall-row">
                  <span className="wd-t2">前一星印</span>
                  <Action tone="secondary" size="compact" verb={TALENT_MAP[activeNode.requires].name} onIntent={() => inspect(TALENT_MAP[activeNode.requires!])} />
                </div>
              )}
              {activeNode.requiresAny && (
                <div className="wd-subhall-row">
                  <span className="wd-t2">任一星轨</span>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {activeNode.requiresAny.map(id => (
                      <Action key={id} tone="secondary" size="compact" verb={`${TALENT_MAP[id].name}${hasTalent(state, id) ? ' ✓' : ''}`} onIntent={() => inspect(TALENT_MAP[id])} />
                    ))}
                  </div>
                </div>
              )}
              {activeNode.requiresEarlierFork && (
                <div className="wd-subhall-row">
                  <span className="wd-t2">中段抉择</span>
                  <strong className="wd-t2">先选本宫中段的一条路</strong>
                </div>
              )}
              {activeNode.hybridBranches?.map((id) => {
                const invested = palaceInvestment(state, id);
                return (
                  <div key={id} className="wd-subhall-row">
                    <span className="wd-t2">{TALENT_BRANCHES[id].name}</span>
                    <strong className="wd-t2">{invested} / 5 重</strong>
                  </div>
                );
              })}
              {hasStarCore(state, 'boundary_core') && !activeNode.apex && activeNodeStatus === 'available' && activeNode.requires && !hasTalent(state, activeNode.requires) && (
                <div className="wd-subhall-row">
                  <span className="wd-t2">破界星核</span>
                  <strong className="wd-t2" style={{ color: 'var(--wd-jade)' }}>这次可跳过上一颗</strong>
                </div>
              )}
              {activeNodeStatus === 'sealed' && (
                <div className="wd-subhall-row">
                  <span className="wd-t2">已选另一颗</span>
                  <strong className="wd-t2">洗点后可重选</strong>
                </div>
              )}
              {!preview && activeNodeStatus !== 'unlocked' && (
                <div className="wd-subhall-row">
                  <span className="wd-t2">悟道点</span>
                  <strong className="wd-t2">{state.talentPoints} / {activeNode.cost}</strong>
                </div>
              )}
            </div>

            {preview && (
              <JadeControl kind="disclosure" label="点亮后，实力怎么变？">
                <BuildChanges state={state} patch={preview} />
              </JadeControl>
            )}
            {linked.length > 0 && (
              <JadeControl kind="disclosure" label="后续星印" summary={`${linked.length} 颗`}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {linked.map(n => (
                    <Action key={n.id} tone="secondary" size="compact" verb={n.name} onIntent={() => inspect(n)} />
                  ))}
                </div>
              </JadeControl>
            )}
            {activeNode.branch === 'path' ? (
              <Action
                tone="link"
                size="compact"
                verb="去其他星宫 ›"
                dataAttrs={{ 'data-guide-link': 'talents-palace' }}
                onIntent={() => followGuide({ system: 'talents', anchor: 'talents-palace', hint: '轻拨星盘择一宫，循金色星印参悟。' })}
              />
            ) : visible.fusion && activeNode.branch !== 'outer' && activeNode.branch !== 'hybrid' && (
              <Action
                tone="link"
                size="compact"
                verb="去看跨系融合 ›"
                dataAttrs={{ 'data-guide-link': 'talents-hybrid' }}
                onIntent={() => followGuide({
                  system: 'talents',
                  anchor: 'talents-hybrid',
                  hint: fusion ? '两宫各入五重，便能合参一印。' : '星道二阶，双宫方可合参。',
                })}
              />
            )}
          </div>
        </SilkScroll>
      )}

      {sheet && activeStar && (
        <SilkScroll
          sheetId={sheet}
          title={activeStar.name}
          eyebrow="十二星宿"
          purpose="confirm"
          onClose={closeSheet}
          actions={
            !state.litConstellations.includes(activeStar.id) ? (
              <Action
                tone={affinityMap[activeStar.id] >= activeStar.affinity && state.talentPoints >= CONSTELLATION_POINT_COST ? 'rite' : 'battle'}
                size="compact"
                icon={<Sparkles size={15} aria-hidden="true" />}
                verb={
                  affinityMap[activeStar.id] < activeStar.affinity
                    ? `两宫合计需 ${activeStar.affinity} 重`
                    : state.talentPoints < CONSTELLATION_POINT_COST
                      ? `需 ${CONSTELLATION_POINT_COST} 悟道点`
                      : '点亮星宿'
                }
                state={affinityMap[activeStar.id] < activeStar.affinity || state.talentPoints < CONSTELLATION_POINT_COST ? 'disabled' : 'idle'}
                onIntent={() => {
                  if (state.lightConstellation(activeStar.id)) {
                    setLitPulseId(activeStar.id);
                    inkSynth.playBreakthrough();
                  }
                }}
              />
            ) : hasConstellation(state, activeStar.id) ? (
              <Action
                tone="secondary"
                size="compact"
                verb="暂卸星宿"
                onIntent={() => {
                  if (state.setConstellationActive(activeStar.id, false)) {
                    inkSynth.playChime(2);
                    closeSheet();
                  }
                }}
              />
            ) : (
              <Action
                tone="rite"
                size="compact"
                verb={state.activeConstellations.length >= maxConstellations ? `星位已满 · ${maxConstellations} 席` : '迎入星位'}
                state={state.activeConstellations.length >= maxConstellations ? 'disabled' : 'idle'}
                onIntent={() => {
                  if (state.setConstellationActive(activeStar.id, true)) {
                    setLitPulseId(activeStar.id);
                    inkSynth.playChime(4);
                    closeSheet();
                  }
                }}
              />
            )
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <p className="wd-t2" style={{ margin: 0 }}>
              {activeStar.id === 'qisha'
                ? <><RichRuleText tone="cost">飞剑减半</RichRuleText>，<RichRuleText tone="gain">出剑更快，更易穿甲</RichRuleText></>
                : <RichRuleText text={activeStar.description} />}
            </p>
            <div className="wd-subhall-list wd-num">
              {activeStar.palaces.map((p) => (
                <div key={p} className="wd-subhall-row">
                  <span className="wd-t2">{TALENT_BRANCHES[p].name}</span>
                  <strong className="wd-t2">{palaceInvestment(state, p)} 重</strong>
                </div>
              ))}
              <div className="wd-subhall-row">
                <span className="wd-t2">两宫合计</span>
                <strong className="wd-t2">{affinityMap[activeStar.id]} / {activeStar.affinity}</strong>
              </div>
              <div className="wd-subhall-row">
                <span className="wd-t2">星宿席位</span>
                <strong className="wd-t2">{state.activeConstellations.length} / {maxConstellations} 席</strong>
              </div>
            </div>
          </div>
        </SilkScroll>
      )}

      {sheet === 'talents:cores' && (
        <SilkScroll
          sheetId="talents:cores"
          title="虚空星孔"
          eyebrow={extensions ? `已启 ${unlockedCoreSlots}/6 孔 · 已藏 ${state.ownedStarCores.length}/${STAR_CORES.length} 枚星核` : undefined}
          purpose="choice"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          {extensions ? (
            <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }} data-guide="talents-cores">
              <div className="wd-subhall-grid-2">
                {STAR_CORE_REALMS.map((realmIdx, index) => {
                  const unlocked = state.realmIndex >= realmIdx;
                  const coreId = state.starCoreSockets[index];
                  const core = coreId ? STAR_CORE_MAP[coreId] : null;
                  const isSel = activeSocketIndex === index;
                  return (
                    <Action
                      key={index}
                      tone={isSel ? 'battle' : 'secondary'}
                      size="compact"
                      fullWidth
                      verb={`第 ${index + 1} 孔 · ${!unlocked ? `${getRealmByIndex(realmIdx).name}开` : core ? core.name : '空孔'}`}
                      state={unlocked ? 'idle' : 'disabled'}
                      pressed={isSel}
                      onIntent={() => setActiveSocketIndex(index)}
                    />
                  );
                })}
              </div>

              <div className="wd-subhall-card-head">
                <strong className="wd-t2">第 {activeSocketIndex + 1} 孔 · 选星核</strong>
                {state.starCoreSockets[activeSocketIndex] && (
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="取下当前星核"
                    onIntent={() => {
                      if (state.socketStarCore(activeSocketIndex, null)) inkSynth.playChime(2);
                    }}
                  />
                )}
              </div>

              {state.ownedStarCores.length === 0 ? (
                <p className="wd-t2" style={{ color: 'var(--wd-quiet)', margin: 0 }}>打锁妖塔高层、论道连胜或合炼奇珍可得星核。</p>
              ) : (
                <div className="wd-subhall-list">
                  {state.ownedStarCores.map((coreId: StarCoreId) => {
                    const core = STAR_CORE_MAP[coreId];
                    const inSlot = state.starCoreSockets.indexOf(coreId);
                    const isCurrent = inSlot === activeSocketIndex;
                    const unlocked = state.realmIndex >= STAR_CORE_REALMS[activeSocketIndex];
                    return (
                      <div key={coreId} className="wd-subhall-row">
                        <div className="wd-subhall-row-meta">
                          <strong className="wd-t2">{core.name}</strong>
                          <span className="wd-t1" style={{ color: 'var(--wd-quiet)' }}><RichRuleText text={coreBenefit(core)} /></span>
                        </div>
                        <Action
                          tone={isCurrent ? 'battle' : 'secondary'}
                          size="compact"
                          verb={isCurrent ? '当前' : inSlot >= 0 ? `第 ${inSlot + 1} 孔` : '镶嵌'}
                          state={!unlocked || isCurrent ? 'disabled' : 'idle'}
                          onIntent={() => {
                            if (state.socketStarCore(activeSocketIndex, coreId)) inkSynth.playChime(4);
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 'var(--wd-space-8)' }} data-guide="talents-cores">
              <DaoGate id="talent_sovereign" tier={1} />
              {state.ownedStarCores.length > 0 && <p className="wd-t2">已藏：{state.ownedStarCores.map(id => STAR_CORE_MAP[id].name).join('、')}</p>}
            </div>
          )}
        </SilkScroll>
      )}

      {sheet === 'talents:presets' && (
        <SilkScroll
          sheetId="talents:presets"
          title="星图与道心"
          eyebrow="战斗外可切换星图"
          purpose="choice"
          wide
          onClose={closeSheet}
          actions={<Action tone="secondary" size="compact" verb="收起" onIntent={closeSheet} />}
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }}>
            <JadeControl
              kind="single"
              label={`道心牵引 · ${wishLabel}`}
              hint={state.wishArchetype ? `更换需 ${WISH_CHANGE_SPIRIT} 神识` : '更容易遇到所选流派的机缘'}
              value={state.wishArchetype ?? 'none'}
              options={WISH_OPTIONS.map((opt) => ({
                value: opt.value,
                label: opt.label,
                disabled: opt.raw !== state.wishArchetype && !!state.wishArchetype && state.spirit < WISH_CHANGE_SPIRIT,
              }))}
              onDraft={(val) => {
                const opt = WISH_OPTIONS.find((o) => o.value === val);
                if (opt) handleWish(opt.raw);
              }}
            />

            <div className="wd-subhall-list">
              {Array.from({ length: TALENT_PRESET_LIMIT }, (_, slot) => {
                const preset = state.talentPresets[slot];
                const patch = compare === slot && preset ? applyTalentPreset(state, slot) : null;
                const count = preset ? Object.values(preset.talentRanks).reduce((a, b) => a + b, 0) : 0;
                return (
                  <div key={slot} className="wd-subhall-card" style={{ background: 'var(--wd-silk)', padding: 'var(--wd-space-12)' }}>
                    {compare === slot && preset && (patch ? (
                      <div className="wd-t1" style={{ display: 'grid', gap: 4 }}>
                        <p style={{ margin: 0 }}>
                          悟道点 {state.talentPoints} → {patch.talentPoints} · 星宿 {patch.activeConstellations.map(id => CONSTELLATION_MAP[id].name).join('、') || '无'} · 星核 {patch.starCoreSockets.map(id => id ? STAR_CORE_MAP[id].name : '空').join('、')}
                        </p>
                        <BuildChanges state={state} patch={patch} />
                      </div>
                    ) : (
                      <p className="wd-t2" style={{ color: 'var(--wd-loss)', margin: 0 }}>悟道点、星孔或星路尚不相合，星图未换。</p>
                    ))}

                    <div className="wd-subhall-card-head">
                      <span className="wd-t2" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Compass size={14} aria-hidden="true" />方案 {PRESET_NUMERALS[slot]}
                      </span>
                      <span className="wd-subhall-tag wd-num">
                        {preset ? `${count} 重 · ${preset.activeConstellations.length} 宿` : '空白'}
                      </span>
                    </div>

                    <JadeControl
                      kind="text"
                      label={`方案 ${slot + 1} 名称`}
                      value={presetNames[slot] ?? ''}
                      onDraft={(val) => {
                        const trimmed = val.slice(0, 16);
                        setPresetNames((prev) => prev.map((name, i) => (i === slot ? trimmed : name)));
                        if (preset && trimmed.trim()) {
                          state.renameTalentPreset(slot, trimmed);
                        }
                      }}
                    />

                    <div style={{ display: 'flex', gap: 'var(--wd-space-8)', flexWrap: 'wrap' }}>
                      <Action
                        tone="secondary"
                        size="compact"
                        verb={overwrite === slot ? '确认覆盖' : preset ? '覆盖此方案' : '存入当前星盘'}
                        onIntent={() => {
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
                      />
                      {preset && (
                        <Action
                          tone={compare === slot ? 'rite' : 'battle'}
                          size="compact"
                          verb={overwrite === slot ? '取消' : compare === slot ? '确认切换' : '比较方案'}
                          state={compare === slot && !patch ? 'disabled' : 'idle'}
                          onIntent={() => {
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
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </SilkScroll>
      )}

      {sheet === 'talents:respec' && (
        <SilkScroll
          sheetId="talents:respec"
          title="归元洗点"
          eyebrow={`洗点后持有 ${state.talentPointsEarned - state.litConstellations.length * CONSTELLATION_POINT_COST} 悟道点`}
          purpose="confirm"
          onClose={closeSheet}
          actions={
            <>
              <Action tone="secondary" size="compact" verb="保留" onIntent={closeSheet} />
              <Action
                tone="battle"
                size="compact"
                icon={<RotateCcw size={14} aria-hidden="true" />}
                verb={canRespec ? '确认洗点' : '神识不足'}
                price={respecCost === 0 ? '免费' : `${formatNumber(respecCost)} 神识`}
                state={canRespec ? 'idle' : 'disabled'}
                onIntent={handleRespec}
              />
            </>
          }
        >
          <div style={{ display: 'grid', gap: 'var(--wd-space-12)' }} className="wd-t2">
            {reset && <BuildChanges state={state} patch={reset} />}
            <p style={{ margin: 0 }}>
              清空星印，返还悟道点。{state.litConstellations.length > 0 && '星宿保留。'}
            </p>
            <div className="wd-subhall-grid-2 wd-num">
              <span className="wd-subhall-tag">已点亮星印 {state.unlockedTalents.length} 枚</span>
              <span className="wd-subhall-tag" data-tone={respecCost === 0 ? 'jade' : 'gold'}>
                消耗 {respecCost === 0 ? '免费' : `${formatNumber(respecCost)} 神识`}
              </span>
            </div>
          </div>
        </SilkScroll>
      )}
    </section>
  );
}
