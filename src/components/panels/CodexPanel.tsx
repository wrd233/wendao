import '../../styles/requirements.css';
import { DaoGate } from '../layout/SingularityEntry';
import { curioRackUnlocked, curioSynthesisUnlocked } from '../../engine/progressionUnlocks';
import { useEffect, useState } from 'react';
import { Award, BookMarked, Eye, Flame, Link2, Lock, Plus, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { CODEX_ENTRIES, CODEX_MAP, CODEX_SYNERGIES, getActiveSynergies } from '../../data/codex';
import {
  CURIOS,
  CURIO_MAP,
  CURIO_RESONANCES,
  CURIO_SOURCES,
  SYNTHESIS_MAP,
  SYNTHESIS_RECIPES,
  type CurioId,
  type SynthesisRecipeId,
} from '../../data/curios';
import { HERBS, HERB_MAP } from '../../data/herbs';
import { CONCORD_REALM_INDEX, getRealmByIndex } from '../../data/realms';
import { RELICS, RELIC_MAP, TECHNIQUES } from '../../data/relicsAndTechniques';
import { STAR_CORE_MAP, type StarCoreId } from '../../data/starCores';
import { towerKingAt } from '../../data/towerBestiary';
import {
  activeCurioResonances,
  codexMilestones,
  curioSlots,
} from '../../engine/curioEngine';
import { holdsTrueRelic } from '../../engine/equipmentCollection';
import { legacyUnsealScale } from '../../engine/phantomEngine';
import { achievedTowerMilestone, towerChronicleCount, towerChronicleWave } from '../../engine/towerProgress';
import { useWorldStore as useGameStore } from '../../store/worldStore';
import type { CodexEntryConfig, GameState } from '../../types/game';
import type { StatId } from '../../types/modifiers';
import { formatNumber } from '../../utils/format';
import { horizontalWheelRef } from '../layout/horizontalWheelRef';
import { SceneFrame, useViewSelection, useSceneUi } from '../layout/SceneUi';
import { RedDotBadge } from '../gameUi';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, herbGlyph, relicGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemTile, RANK_NAMES, SheetItem } from '../visuals/ItemTile';

type CodexMode = 'encyclopedia' | 'cabinet' | 'synthesis';

const VOLUMES: Record<CodexEntryConfig['category'], string> = {
  herb: '百草',
  relic: '法宝',
  technique: '功法',
  event: '奇遇',
  recipe: '丹方',
  trial: '道果',
  law: '天道',
  upper: '上界',
};

const ART_BY_CODEX: Record<string, GlyphSpec> = Object.fromEntries([
  ...HERBS.map((herb) => [herb.codexId, herbGlyph(herb)] as const),
  ...RELICS.map((relic) => [relic.codexId, relicGlyph(relic)] as const),
  ...TECHNIQUES.map((technique) => [technique.codexId, { item:{kind:'technique',id:technique.id}, kind: 'book', tone: archetypeTones[technique.archetype] }] as const),
]);

const CURIO_SLOT_HINTS = [
  '',
  '',
  '筑基 · 录20条',
  '金丹 · 录40条',
  '化神 · 录60条',
  '炼虚 · 录80条',
] as const;

const STAT_LABELS: Partial<Record<StatId, string>> = {
  swordTrueFraction: '飞剑真伤',
  swordDamage: '飞剑伤害',
  swordAttackSpeed: '出剑速度',
  breakthroughSuccessBonus: '破境机缘',
  critMultiplier: '暴伤',
  critChance: '暴击',
  ultimateDamageMultiplier: '神通威力',
  dropRateMultiplier: '寻珍掉率',
  spiritMax: '神识上限',
  qiPerSec: '吐纳灵气',
  spiritPerSec: '神识产出',
  caveLaserDps: '星轨威力',
  thunderDamageMultiplier: '落雷伤害',
  herbGrowthSpeed: '灵草生长',
  alchemyQualityBonus: '成丹品质',
  poisonDamageMultiplier: '毒伤',
};

function formatStatEffect(stat: StatId, bucket: 'flat' | 'more' | 'additive', value: number) {
  const label = STAT_LABELS[stat] ?? '修为';
  if (bucket === 'more') return `${label} +${Math.round((value - 1) * 100)}%`;
  if (stat === 'spiritMax') return `${label} +${value}`;
  return `${label} +${Math.round(value * 1000) / 10}%`;
}

function codexGlyph(entry: CodexEntryConfig): GlyphSpec {
  return (
    ART_BY_CODEX[entry.id] ??
    (entry.category === 'recipe'
      ? { kind: 'bottle', tone: 'violet' }
      : entry.category === 'trial'
        ? { kind: 'seal', tone: 'gold' }
        : entry.category === 'law'
          ? { kind: 'sigil', tone: 'violet' }
          : entry.category === 'upper'
            ? { kind: 'heavenGate', tone: 'frost' }
            : { kind: 'scroll', tone: 'jade' })
  );
}

function curioGlyph(source: keyof typeof CURIO_SOURCES): GlyphSpec {
  switch (source) {
    case 'tower': return { kind: 'sword', tone: 'gold' };
    case 'arena': return { kind: 'seal', tone: 'red' };
    case 'market': return { kind: 'charm', tone: 'gold' };
    case 'sect': return { kind: 'peak', tone: 'jade' };
    case 'journey': return { kind: 'scroll', tone: 'jade' };
    case 'mutation': return { kind: 'lotus', tone: 'jade' };
    case 'alchemy': return { kind: 'bottle', tone: 'violet' };
    case 'abyss': return { kind: 'heavenGate', tone: 'violet' };
  }
}

const RECIPE_SHORT_NAMES: Partial<Record<SynthesisRecipeId, string>> = {
  sword_robe: '青冥剑衣',
  venom_blade: '九幽蛊刺',
  storm_armor: '紫霄雷甲',
  lotus_beads: '莲心火珠',
  vault_key: '秘库铜钥',
  old_bell: '远山古钟',
  rare_reforge: '精炼磨石',
  mythic_reforge: '重炼磨石',
  taiji_plan: '太极池图',
  thunder_plan: '引雷殿图',
};

function recipeGlyph(kind: (typeof SYNTHESIS_RECIPES)[number]['output'][0]): GlyphSpec {
  switch (kind) {
    case 'core': return { kind: 'sigil', tone: 'gold' };
    case 'relic': return { kind: 'sword', tone: 'violet' };
    case 'curio': return { kind: 'seal', tone: 'jade' };
    case 'blueprint': return { kind: 'scroll', tone: 'gold' };
    case 'reforge': return { kind: 'disc', tone: 'jade' };
  }
}

function recipeOutputLabel(output: (typeof SYNTHESIS_RECIPES)[number]['output']): string {
  const [kind, target] = output;
  if (kind === 'core') return STAR_CORE_MAP[target as StarCoreId]?.name ?? String(target);
  if (kind === 'relic') return RELIC_MAP[target as string]?.name ?? String(target);
  if (kind === 'curio') return CURIO_MAP[target as CurioId]?.name ?? String(target);
  if (kind === 'blueprint') return `${CAVE_BUILDING_MAP[target as string]?.name ?? target}图纸`;
  return `洗练石 ×${target}`;
}

function materialStatus(state: GameState, mat: (typeof SYNTHESIS_RECIPES)[number]['materials'][number]) {
  const [kind, target, amount] = mat;
  if (kind === 'herb') {
    const need = amount!;
    const have = state.herbs[target as string] ?? 0;
    return { label: HERB_MAP[target as string]?.name ?? String(target), have, need, met: have >= need };
  }
  if (kind === 'blueprint') {
    const need = amount!;
    const have = Math.max(0, (state.bazaar.blueprints[target as string] ?? 0) - 1);
    return { label: `多余${CAVE_BUILDING_MAP[target as string]?.name ?? target}图纸`, have, need, met: have >= need };
  }
  const need = target as number;
  if (kind === 'fragments') return { label: '器胚残片', have: state.clones.fragments, need, met: state.clones.fragments >= need };
  if (kind === 'stones') return { label: '灵石', have: state.spiritStones, need, met: state.spiritStones >= need };
  if (kind === 'tokens') return { label: '寻仙令', have: state.immortalSeekTokens, need, met: state.immortalSeekTokens >= need };
  if (kind === 'star-shards') return { label: '星核碎片', have: state.starCoreShards, need, met: state.starCoreShards >= need };
  return { label: '神识', have: state.spirit, need, met: state.spirit >= need };
}

function recipeAlreadyOwned(state: GameState, output: (typeof SYNTHESIS_RECIPES)[number]['output']) {
  const [kind, target] = output;
  if (kind === 'core') return state.ownedStarCores.includes(target as StarCoreId);
  if (kind === 'relic') return holdsTrueRelic(state, target as string);
  if (kind === 'curio') return (state.daoEvidence.craftedCurios ?? 0) >= 2 && state.ownedCurios.includes(target as CurioId);
  return false;
}

function TowerChronicles() {
  const count = useGameStore((state) => towerChronicleCount(achievedTowerMilestone(state)));
  const [offset, setOffset] = useState(0);
  const pageSize = 6;
  const end = Math.max(0, count - offset);
  const entries = Array.from({ length: Math.min(pageSize, end) }, (_, i) => towerChronicleWave(end - i - 1));
  return (
    <InkSheet id="codex:tower-kings" title="妖王录" eyebrow={`镇妖碑 · ${count} 尊`}>
      {entries.length === 0 && <p>首破第 50 层妖王后开卷。</p>}
      <ul className="sheet-list">
        {entries.map((wave) => {
          const king = towerKingAt(wave);
          return (
            <li key={wave}>
              <span className="ink-tag ink-tag-gold">第 {wave} 层</span>
              <strong> {king.name}</strong>
              <p>{king.verse}</p>
            </li>
          );
        })}
      </ul>
      {count > pageSize && (
        <div className="sheet-actions">
          <button type="button" className="ink-action" disabled={offset === 0} onClick={() => setOffset(offset - pageSize)}>较近</button>
          <button type="button" className="ink-action" disabled={end <= pageSize} onClick={() => setOffset(offset + pageSize)}>更早</button>
        </div>
      )}
    </InkSheet>
  );
}

export function CodexPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const [mode, setMode] = useViewSelection<CodexMode>('codex-mode', 'encyclopedia');
  const [volume, setVolume] = useViewSelection<CodexEntryConfig['category']>('codex-volume', 'herb');
  const [showMissing, setShowMissing] = useViewSelection('codex-missing', true);

  useEffect(() => {
    if (guide?.anchor === 'codex-curios' && curioRackUnlocked(state)) setMode('cabinet');
    else if (guide?.anchor === 'codex-synthesis' && curioSynthesisUnlocked(state)) setMode('synthesis');
  }, [guide]);

  const discoveredSet = new Set(state.discoveredCodex);
  const showUpper = state.ascensionCount > 0;
  const showLaws = state.realmIndex >= CONCORD_REALM_INDEX || state.learnedLaws.length > 0;
  const volumes = Object.entries(VOLUMES).filter(([id]) => (id !== 'law' || showLaws) && (id !== 'upper' || showUpper));

  const allEntries = CODEX_ENTRIES.filter((entry) => entry.category === volume);
  const discoveredEntries = allEntries.filter((entry) => discoveredSet.has(entry.id));
  const missingEntries = allEntries.filter((entry) => !discoveredSet.has(entry.id));
  const entries = showMissing || discoveredEntries.length === 0 ? [...discoveredEntries, ...missingEntries] : discoveredEntries;

  const milestones = codexMilestones(state);
  const claimableMilestones = milestones.filter((m) => m.reached && !m.claimed).length;
  const synergies = getActiveSynergies(state.discoveredCodex, state.realmIndex).length;

  const rackLimit = curioSlots(state);
  const resonances = activeCurioResonances(state);
  const resonanceIdSet = new Set(resonances.map((r) => r.id));

  const selectedEntry = sheet?.startsWith('codex:entry:') ? CODEX_MAP[sheet.slice('codex:entry:'.length)] : undefined;
  const destination = selectedEntry && ({
    herb: 'cave', recipe: 'alchemy', law: 'laws', relic: 'gear', technique: 'gear',
    trial: 'prestige', upper: 'prestige', event: 'clones',
  } as const)[selectedEntry.category];

  const selectedCurio = sheet?.startsWith('codex:curio:') ? CURIO_MAP[sheet.slice('codex:curio:'.length) as CurioId] : undefined;
  const selectedRecipe = sheet?.startsWith('codex:recipe:')
    ? SYNTHESIS_MAP[sheet.slice('codex:recipe:'.length) as SynthesisRecipeId]
    : undefined;

  const sortedCurios = [...CURIOS].sort(
    (a, b) =>
      Number(state.equippedCurios.includes(b.id)) - Number(state.equippedCurios.includes(a.id)) ||
      Number(state.ownedCurios.includes(b.id)) - Number(state.ownedCurios.includes(a.id)),
  );

  return (
    <SceneFrame
      variant="codex"
      title="万象仙录"
      status={
        <>
          <span className="ink-tag num-tabular">{state.discoveredCodex.length}/{CODEX_ENTRIES.length}</span>
          <span className="ink-tag ink-tag-jade num-tabular">奇珍 {state.ownedCurios.length}/{CURIOS.length}</span>
        </>
      }
      tools={
        <>
          {mode === 'encyclopedia' && missingEntries.length > 0 && discoveredEntries.length > 0 && (
            <button type="button" className="ink-action" aria-pressed={showMissing} onClick={() => setShowMissing(!showMissing)}>
              <Eye size={14} aria-hidden="true" />{showMissing ? '收起未录' : `未录 (${missingEntries.length})`}
            </button>
          )}
          <button
            type="button"
            style={{ position: 'relative' }}
            className={`ink-action ${claimableMilestones > 0 ? 'glow-jade-action' : ''}`}
            onClick={() => openSheet('codex:milestones')}
          >
            <Award size={14} aria-hidden="true" />
            里程碑
            <RedDotBadge count={claimableMilestones} show={claimableMilestones > 0} />
          </button>
          <button type="button" className="ink-action" onClick={() => openSheet('codex:synergies')}>
            <Link2 size={14} aria-hidden="true" />羁绊 {synergies}/{CODEX_SYNERGIES.length}
          </button>
          <button type="button" className="ink-action" onClick={() => openSheet('codex:tower-kings')}>
            <BookMarked size={14} aria-hidden="true" />妖王录
          </button>
        </>
      }
    >
      <div className="codex-stage" data-guide="codex-collection">
        <div className="codex-topbar">
          <div className="codex-mode-bar" role="tablist" aria-label="图鉴分页">
            <button type="button" role="tab" className="codex-mode-pill" aria-selected={mode === 'encyclopedia'} onClick={() => setMode('encyclopedia')}>
              图鉴收集
            </button>
            {curioRackUnlocked(state) && <button type="button" role="tab" className="codex-mode-pill" aria-selected={mode === 'cabinet'} onClick={() => setMode('cabinet')}>
              奇珍架 <small className="num-tabular">{state.equippedCurios.length}/{rackLimit}</small>
            </button>}
            {curioSynthesisUnlocked(state) && <button type="button" role="tab" className="codex-mode-pill" aria-selected={mode === 'synthesis'} onClick={() => setMode('synthesis')}>
              <Flame size={13} aria-hidden="true" />奇珍合成
            </button>}
          </div>

          {!curioRackUnlocked(state) ? <span data-guide="codex-curios"><DaoGate id="market_tycoon" tier={1} /></span>
            : !curioSynthesisUnlocked(state) ? <span data-guide="codex-synthesis"><DaoGate id="market_tycoon" tier={2} /></span> : null}

          {mode === 'cabinet' && (
            <button
              type="button"
              className={`codex-resonance-trigger num-tabular ${resonances.length > 0 ? 'has-lit' : ''}`}
              onClick={() => openSheet('codex:resonances')}
            >
              <Sparkles size={12} aria-hidden="true" />
              <span>古董共鸣</span>
              <strong>{resonances.length}/{CURIO_RESONANCES.length}</strong>
            </button>
          )}
        </div>

        {mode === 'encyclopedia' && (
          <>
            <div ref={horizontalWheelRef} className="codex-volumes" role="group" aria-label="图鉴分卷" data-local-scroll>
              {volumes.map(([id, title]) => (
                <button
                  key={id}
                  type="button"
                  className="codex-volume-pill"
                  aria-pressed={id === volume}
                  onClick={() => setVolume(id as CodexEntryConfig['category'])}
                >
                  {title}{id === volume && ' ' + discoveredEntries.length + '/' + allEntries.length}
                </button>
              ))}
            </div>
            <div key={volume} className="tile-grid scene-library" data-local-scroll aria-label={VOLUMES[volume]}>
              {entries.map((entry) => {
                const unlocked = discoveredSet.has(entry.id);
                return (
                  <ItemTile
                    key={entry.id}
                    name={entry.name}
                    glyph={codexGlyph(entry)}
                    rank={entry.rarity}
                    marked={unlocked ? 'active' : 'locked'}
                    badge={unlocked ? '✓' : '寻踪'}
                    onClick={() => openSheet(`codex:entry:${entry.id}`)}
                  />
                );
              })}
            </div>
          </>
        )}

        {mode === 'cabinet' && (
          <div className="cabinet-stage">
            <div className="cabinet-rack" data-guide="codex-curios" aria-label="六格博古展柜">
              {Array.from({ length: 6 }, (_, index) => {
                const unlocked = index < rackLimit;
                const curioId = state.equippedCurios[index];
                const curio = curioId ? CURIO_MAP[curioId] : undefined;
                return curio ? (
                  <ItemTile
                    key={index}
                    name={curio.name}
                    glyph={curioGlyph(curio.source)}
                    rank="epic"
                    marked="active"
                    badge="陈列"
                    onClick={() => openSheet(`codex:curio:${curio.id}`)}
                  />
                ) : unlocked ? (
                  <div key={index} className="empty-slot" aria-label={`空展格 ${index + 1}`}>
                    <Plus size={16} aria-hidden="true" />
                    <small>可陈列</small>
                  </div>
                ) : (
                  <div key={index} className="empty-slot is-sealed" aria-label={`未启展格，${CURIO_SLOT_HINTS[index]}`}>
                    <Lock size={13} aria-hidden="true" />
                    <small>{CURIO_SLOT_HINTS[index]}</small>
                  </div>
                );
              })}
            </div>

            <div className="tile-grid scene-library" data-local-scroll aria-label="奇珍藏匣">
              {sortedCurios.map((curio) => {
                const has = state.ownedCurios.includes(curio.id);
                const displayed = state.equippedCurios.includes(curio.id);
                return (
                  <ItemTile
                    key={curio.id}
                    name={curio.name}
                    glyph={curioGlyph(curio.source)}
                    rank={has ? 'epic' : 'rare'}
                    marked={displayed ? 'active' : has && state.equippedCurios.length < rackLimit ? 'ready' : has ? undefined : 'locked'}
                    badge={displayed ? '已展' : CURIO_SOURCES[curio.source].slice(0, 2)}
                    onClick={() => openSheet(`codex:curio:${curio.id}`)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {mode === 'synthesis' && (
          <div className="tile-grid scene-library" data-guide="codex-synthesis" data-local-scroll aria-label="奇珍合炼配方">
            {SYNTHESIS_RECIPES.map((recipe) => {
              const owned = recipeAlreadyOwned(state, recipe.output);
              const realmOk = state.realmIndex >= recipe.realm;
              const mats = recipe.materials.map((m) => materialStatus(state, m));
              const canCraft = !owned && realmOk && mats.every((m) => m.met);
              return (
                <ItemTile
                  key={recipe.id}
                  name={recipe.name}
                  short={RECIPE_SHORT_NAMES[recipe.id] ?? recipe.name}
                  glyph={recipeGlyph(recipe.output[0])}
                  rank={recipe.output[0] === 'core' ? 'mythic' : recipe.output[0] === 'relic' || recipe.output[0] === 'curio' ? 'epic' : 'rare'}
                  marked={owned ? 'active' : canCraft ? 'ready' : !realmOk ? 'locked' : undefined}
                  badge={owned ? '已成' : canCraft ? '可炼' : getRealmByIndex(recipe.realm).name.slice(0, 2)}
                  onClick={() => openSheet(`codex:recipe:${recipe.id}`)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* 图鉴词条详情 */}
      {sheet && selectedEntry && (
        <InkSheet
          id={sheet}
          title={selectedEntry.name}
          eyebrow={`${RANK_NAMES[selectedEntry.rarity]} · ${discoveredSet.has(selectedEntry.id) ? '已收录' : '未收录'}`}
        >
          <SheetItem glyph={codexGlyph(selectedEntry)}>
            <p>{discoveredSet.has(selectedEntry.id) ? selectedEntry.description : selectedEntry.acquisition ?? '有缘可遇。'}</p>
          </SheetItem>
          {ART_BY_CODEX[selectedEntry.id]?.item?.kind==='relic' && <p>
            {holdsTrueRelic(state, ART_BY_CODEX[selectedEntry.id].item!.id) ? '本世持有真器' : '本世未持有真器'}
          </p>}
          {discoveredSet.has(selectedEntry.id) && selectedEntry.acquisition && <p>出处 · {selectedEntry.acquisition}</p>}
          {destination && state.unlockedSystems.includes(destination) && <button className="ink-action"
            onClick={() => navigateTo(destination)}>前往{{ cave: '洞府', alchemy: '丹房', laws: '法则星盘', gear: '藏剑阁', prestige: '轮回飞升', clones: '分身' }[destination]}</button>}
        </InkSheet>
      )}

      {/* 图鉴里程碑阶梯领奖 */}
      {sheet === 'codex:milestones' && (
        <InkSheet id="codex:milestones" title="仙录里程碑" eyebrow={`已录 ${state.discoveredCodex.length} 条 · 博古架 ${rackLimit}/6 格`}>
          <p>收录达标可领永久道果，并随境界开启更多洞天博古展格。</p>
          <ul className="sheet-list" data-guide="codex-milestones">
            {milestones.map((goal) => (
              <li key={goal.entries} className="milestone-row">
                <div>
                  <strong>收录满 {goal.entries} 条</strong>
                  <p>永久道果 +{goal.daoFruits}{goal.entries <= 80 ? ' · 可启博古展格' : ''}</p>
                </div>
                {goal.claimed ? (
                  <span className="ink-tag ink-tag-jade">已领</span>
                ) : goal.reached ? (
                  <button
                    type="button"
                    className="ink-primary"
                    onClick={() => {
                      if (state.claimCodexMilestone(goal.entries)) inkSynth.playBreakthrough();
                    }}
                  >
                    领赏
                  </button>
                ) : (
                  <span className="ink-tag num-tabular">{state.discoveredCodex.length}/{goal.entries}</span>
                )}
              </li>
            ))}
          </ul>
        </InkSheet>
      )}

      {/* 图鉴羁绊 */}
      {sheet === 'codex:synergies' && (
        <InkSheet id="codex:synergies" title="图鉴羁绊" eyebrow={`已激活 ${synergies}/${CODEX_SYNERGIES.length} 组`}>
          <p>每条仙录圆满时增加 0.04 暴伤。当世境界已唤醒 {Math.round(100 * legacyUnsealScale(state.realmIndex))}% 底蕴。</p>
          <ul className="sheet-list" data-guide="codex-synergies">
            {CODEX_SYNERGIES.map((link) => (
              <li key={link.id}>
                <strong>{link.name}</strong>
                {link.minRealm !== undefined && state.realmIndex < link.minRealm && <span className="ink-tag">元婴唤醒</span>}
                <p>{link.description}</p>
                <div className="ink-tags mt-1">
                  {link.requiredCodexIds.map((id) => (
                    <span className={`ink-tag ${discoveredSet.has(id) ? 'ink-tag-jade' : ''}`} key={id}>
                      {discoveredSet.has(id) ? '✓' : '○'} {CODEX_MAP[id]?.name}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </InkSheet>
      )}

      {/* 奇珍详情抽屉 */}
      {sheet && selectedCurio && (() => {
        const has = state.ownedCurios.includes(selectedCurio.id);
        const displayed = state.equippedCurios.includes(selectedCurio.id);
        const relatedResonances = CURIO_RESONANCES.filter((r) => (r.members as readonly CurioId[]).includes(selectedCurio.id));
        return (
          <InkSheet id={sheet} title={selectedCurio.name} eyebrow={`稀世奇珍 · ${CURIO_SOURCES[selectedCurio.source]}`}>
            <SheetItem glyph={curioGlyph(selectedCurio.source)}>
              <p>陈列效用：{formatStatEffect(selectedCurio.modifier.stat, selectedCurio.modifier.bucket, selectedCurio.modifier.value)}</p>
              <p>出处：{CURIO_SOURCES[selectedCurio.source]}{selectedCurio.threshold > 0 ? `（历练达 ${selectedCurio.threshold}）` : '（奇货偶遇或合炼）'}</p>
            </SheetItem>
            {relatedResonances.length > 0 && (
              <ul className="sheet-list">
                {relatedResonances.map((r) => (
                  <li key={r.id}>
                    <strong>共鸣 · {r.name} {resonanceIdSet.has(r.id) ? '（已启）' : ''}</strong>
                    <p>同陈：{r.members.map((m) => CURIO_MAP[m].name).join(' + ')} → {formatStatEffect(r.stat, 'more', r.value)}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="sheet-actions">
              {!has ? (
                <span className="ink-tag">尚未藏得</span>
              ) : displayed ? (
                <button
                  type="button"
                  className="ink-action"
                  onClick={() => {
                    if (state.displayCurio(selectedCurio.id, false)) {
                      inkSynth.playChime(2);
                      closeSheet();
                    }
                  }}
                >
                  撤下展柜
                </button>
              ) : (
                <button
                  type="button"
                  className="ink-primary"
                  disabled={state.equippedCurios.length >= rackLimit}
                  onClick={() => {
                    if (state.displayCurio(selectedCurio.id, true)) {
                      inkSynth.playChime(4);
                      closeSheet();
                    }
                  }}
                >
                  {state.equippedCurios.length >= rackLimit ? `展柜已满 (${rackLimit}格)` : '移入博古架'}
                </button>
              )}
            </div>
          </InkSheet>
        );
      })()}

      {/* 全套古董共鸣总览抽屉 */}
      {sheet === 'codex:resonances' && (
        <InkSheet
          id="codex:resonances"
          title="古董共鸣"
          eyebrow={`已激活 ${resonances.length} / ${CURIO_RESONANCES.length} 组`}
          wide
        >
          <p>同时陈列同组奇珍于洞天博古架，立即触发永久独立乘区增益。</p>
          <ul className="sheet-list resonance-sheet-list" data-guide="codex-resonances">
            {CURIO_RESONANCES.map((res) => {
              const lit = resonanceIdSet.has(res.id);
              return (
                <li key={res.id} className={lit ? 'is-lit' : undefined}>
                  <div className="resonance-sheet-head">
                    <strong><Sparkles size={13} aria-hidden="true" />{res.name}</strong>
                    <span className={`ink-tag ${lit ? 'ink-tag-jade' : ''}`}>
                      {lit ? '已激活' : formatStatEffect(res.stat, 'more', res.value)}
                    </span>
                  </div>
                  {lit && <p className="resonance-sheet-effect">{formatStatEffect(res.stat, 'more', res.value)}</p>}
                  <div className="ink-tags mt-1">
                    {res.members.map((id) => {
                      const item = CURIO_MAP[id];
                      const onRack = state.equippedCurios.includes(id);
                      const has = state.ownedCurios.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          className={`ink-tag resonance-member-chip ${onRack ? 'ink-tag-jade' : has ? 'ink-tag-gold' : ''}`}
                          onClick={() => openSheet(`codex:curio:${id}`)}
                        >
                          {onRack ? '✓ ' : has ? '◎ ' : '○ '}{item.name}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </InkSheet>
      )}

      {/* 奇珍合炼配方抽屉 */}
      {sheet && selectedRecipe && (() => {
        const owned = recipeAlreadyOwned(state, selectedRecipe.output);
        const realmOk = state.realmIndex >= selectedRecipe.realm;
        const mats = selectedRecipe.materials.map((m) => materialStatus(state, m));
        const canCraft = !owned && realmOk && mats.every((m) => m.met);
        return (
          <InkSheet
            id={sheet}
            title={selectedRecipe.name}
            eyebrow={`奇珍合炼 · 需${getRealmByIndex(selectedRecipe.realm).name}`}
          >
            <SheetItem glyph={recipeGlyph(selectedRecipe.output[0])}>
              <strong>成物：{recipeOutputLabel(selectedRecipe.output)}</strong>
              {selectedRecipe.output[0] === 'curio' && !owned && state.ownedCurios.includes(selectedRecipe.output[1]) &&
                <p>此物已经入藏。可耗用材料复炼，计入本世证道。</p>}
              {selectedRecipe.output[0] === 'core' && (
                <p>{STAR_CORE_MAP[selectedRecipe.output[1] as StarCoreId]?.description}</p>
              )}
            </SheetItem>
            <ul className="talent-req-list num-tabular">
              <li className={realmOk ? 'is-met' : 'is-short'}>
                <span>境界</span>
                <strong>{getRealmByIndex(selectedRecipe.realm).name}</strong>
              </li>
              {mats.map((m, idx) => (
                <li key={idx} className={m.met ? 'is-met' : 'is-short'}>
                  <span>{m.label}</span>
                  <strong>{formatNumber(m.have)} / {formatNumber(m.need)}</strong>
                </li>
              ))}
            </ul>
            <div className="sheet-actions">
              {owned ? (
                <button type="button" className="ink-action" disabled>已炼成入库</button>
              ) : (
                <button
                  type="button"
                  className={canCraft ? 'ink-primary glow-gold-ready' : 'ink-primary'}
                  disabled={!canCraft}
                  onClick={() => {
                    if (state.synthesizeRecipe(selectedRecipe.id)) {
                      inkSynth.playBreakthrough();
                      closeSheet();
                    }
                  }}
                >
                  <Flame size={14} aria-hidden="true" />
                  {canCraft ? '开炉合炼' : !realmOk ? `需${getRealmByIndex(selectedRecipe.realm).name}` : '材料不足'}
                </button>
              )}
            </div>
          </InkSheet>
        );
      })()}

      {sheet === 'codex:tower-kings' && <TowerChronicles />}
    </SceneFrame>
  );
}
