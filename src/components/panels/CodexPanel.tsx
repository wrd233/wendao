import '../../styles/requirements.css';
import '../../styles/scenes/codex.css';
import { DaoGate } from '../layout/SingularityEntry';
import { curioRackUnlocked, curioSynthesisUnlocked } from '../../engine/progressionUnlocks';
import { useEffect, useState } from 'react';
import { Award, BookMarked, Eye, Flame, Link2, Lock, Plus, RotateCw, Sparkles } from 'lucide-react';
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
import { Action, JadeControl, OneLine, SilkScroll } from '../system';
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

const CODEX_ALIAS_MAP: Partial<Record<string, readonly string[]>> = {
  codex_herb_green: ['青灵', '灵草', '入门草'],
  codex_herb_jade_orchid: ['玉兰', '露兰', '凝露'],
  codex_relic_bamboo: ['青竹剑', '木剑', '本命初剑', 'relic_wooden_sword'],
};

const CODEX_TRIVIA_NOTES: Partial<Record<string, string>> = {
  codex_herb_green: '药圃里最早醒的那株，叶背还挂着昨夜的月亮。',
  codex_herb_jade_orchid: '花瓣上的小水珠总向泉眼那边偏。山里人说，它开花以前，先学会了听水。',
  codex_relic_bamboo: '剑柄内侧有道极浅的指甲印，是头一回握紧时留下的。',
};

function codexTriviaFor(entry: CodexEntryConfig): string {
  if (CODEX_TRIVIA_NOTES[entry.id]) return CODEX_TRIVIA_NOTES[entry.id]!;
  switch (entry.category) {
    case 'herb': return '采药人记在页角的批注：露水未干时采摘，叶脉气色最明。';
    case 'relic': return '器底留有一道极细的旧刻痕，似曾易过几任山中故主。';
    case 'technique': return '卷尾墨色比开头略淡，可见前人抄到此处时灯油将尽。';
    case 'recipe': return '炉边手札批着「宁慢半息，莫急一分」，旁画了一小朵青火。';
    case 'law': return '星图边缘标了三处空点，待后来者亲证补全。';
    default: return '守卷人曾在此页折过一角，旁注「物在人在，留待后观」。';
  }
}

function matchesCodexQuery(entry: CodexEntryConfig, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (entry.name.toLowerCase().includes(q)) return true;
  if (entry.id.toLowerCase().includes(q)) return true;
  if (VOLUMES[entry.category].toLowerCase().includes(q)) return true;
  if (entry.description.toLowerCase().includes(q)) return true;
  if (entry.acquisition?.toLowerCase().includes(q)) return true;
  const aliases = CODEX_ALIAS_MAP[entry.id];
  return Boolean(aliases?.some((a) => a.toLowerCase().includes(q)));
}

function TowerChronicles({ onClose }: { onClose: () => void }) {
  const count = useGameStore((state) => towerChronicleCount(achievedTowerMilestone(state)));
  const [offset, setOffset] = useState(0);
  const pageSize = 6;
  const end = Math.max(0, count - offset);
  const entries = Array.from({ length: Math.min(pageSize, end) }, (_, i) => towerChronicleWave(end - i - 1));
  return (
    <SilkScroll sheetId="codex:tower-kings" title="妖王录" eyebrow={`镇妖碑 · ${count} 尊`} onClose={onClose}>
      <div data-ui="v16" data-scene="codex" className="wd-codex-list">
        {entries.length === 0 && <OneLine kind="info" value="首破第 50 层妖王后开卷。" />}
        <ul className="wd-codex-list">
          {entries.map((wave) => {
            const king = towerKingAt(wave);
            return (
              <li key={wave}>
                <div className="wd-codex-row">
                  <strong>{king.name}</strong>
                  <span className="wd-t1 wd-num">第 {wave} 层</span>
                </div>
                <p className="wd-t2">{king.verse}</p>
              </li>
            );
          })}
        </ul>
        {count > pageSize && (
          <div className="wd-codex-row">
            <Action tone="secondary" size="compact" verb="较近" state={offset === 0 ? 'disabled' : 'idle'} onIntent={() => setOffset(offset - pageSize)} />
            <Action tone="secondary" size="compact" verb="更早" state={end <= pageSize ? 'disabled' : 'idle'} onIntent={() => setOffset(offset + pageSize)} />
          </div>
        )}
      </div>
    </SilkScroll>
  );
}

export function CodexPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet, navigateTo } = useSceneUi();
  const [mode, setMode] = useViewSelection<CodexMode>('codex-mode', 'encyclopedia');
  const [volume, setVolume] = useViewSelection<CodexEntryConfig['category']>('codex-volume', 'herb');
  const [showMissing, setShowMissing] = useViewSelection('codex-missing', true);
  const [searchQuery, setSearchQuery] = useState('');
  const [flippedCard, setFlippedCard] = useState(false);

  useEffect(() => {
    setFlippedCard(false);
  }, [sheet]);

  useEffect(() => {
    if (guide?.anchor === 'codex-curios' && curioRackUnlocked(state)) setMode('cabinet');
    else if (guide?.anchor === 'codex-synthesis' && curioSynthesisUnlocked(state)) setMode('synthesis');
  }, [guide]);

  const discoveredSet = new Set(state.discoveredCodex);
  const showUpper = state.ascensionCount > 0;
  const showLaws = state.realmIndex >= CONCORD_REALM_INDEX || state.learnedLaws.length > 0;
  const volumes = Object.entries(VOLUMES).filter(([id]) => (id !== 'law' || showLaws) && (id !== 'upper' || showUpper));

  const trimmedQuery = searchQuery.trim();
  const allEntries = trimmedQuery
    ? CODEX_ENTRIES.filter((entry) =>
        (entry.category !== 'law' || showLaws) &&
        (entry.category !== 'upper' || showUpper) &&
        matchesCodexQuery(entry, trimmedQuery),
      )
    : CODEX_ENTRIES.filter((entry) => entry.category === volume);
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
      <div className="codex-stage wd-codex-root" data-ui="v16" data-scene="codex" data-guide="codex-collection">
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
            <div className="wd-codex-search-bar">
              <JadeControl
                kind="text"
                inputType="search"
                label="查图鉴"
                placeholder="输入本名、别名或出处检索"
                value={searchQuery}
                testId="codex-search-input"
                onDraft={setSearchQuery}
              />
              {trimmedQuery && (
                <Action tone="link" size="compact" verb="清空" onIntent={() => setSearchQuery('')} />
              )}
            </div>
            <div ref={horizontalWheelRef} className="codex-volumes" role="group" aria-label="图鉴分卷" data-local-scroll>
              {volumes.map(([id, title]) => (
                <button
                  key={id}
                  type="button"
                  className="codex-volume-pill"
                  aria-pressed={!trimmedQuery && id === volume}
                  onClick={() => {
                    setSearchQuery('');
                    setVolume(id as CodexEntryConfig['category']);
                  }}
                >
                  {title}{!trimmedQuery && id === volume && ' ' + discoveredEntries.length + '/' + allEntries.length}
                </button>
              ))}
            </div>
            <div key={trimmedQuery || volume} className="tile-grid scene-library" data-local-scroll aria-label={trimmedQuery ? '检索结果' : VOLUMES[volume]}>
              {entries.length === 0 && (
                <OneLine kind="info" value={`未找到与「${trimmedQuery}」相符的条目`} />
              )}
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

      {/* 图鉴词条详情（支持已收录条目冷知识翻面，见闻与用处分列，零消耗无额外领奖） */}
      {sheet && selectedEntry && (
        <SilkScroll
          sheetId={sheet}
          title={selectedEntry.name}
          eyebrow={`${RANK_NAMES[selectedEntry.rarity]} · ${discoveredSet.has(selectedEntry.id) ? '已收录' : '未收录'}`}
          onClose={closeSheet}
        >
          <div data-ui="v16" data-scene="codex" className="wd-codex-flip-card" data-flipped={flippedCard ? 'true' : 'false'}>
            {!flippedCard ? (
              <>
                <SheetItem glyph={codexGlyph(selectedEntry)}>
                  <p className="wd-t2">{discoveredSet.has(selectedEntry.id) ? selectedEntry.description : selectedEntry.acquisition ?? '有缘可遇。'}</p>
                </SheetItem>
                {ART_BY_CODEX[selectedEntry.id]?.item?.kind === 'relic' && (
                  <OneLine
                    kind="info"
                    value={holdsTrueRelic(state, ART_BY_CODEX[selectedEntry.id].item!.id) ? '本世持有真器' : '本世未持有真器'}
                  />
                )}
                {discoveredSet.has(selectedEntry.id) && selectedEntry.acquisition && (
                  <p className="wd-t1">出处 · {selectedEntry.acquisition}</p>
                )}
              </>
            ) : (
              <>
                <div className="wd-codex-trivia-block" data-codex-trivia="note">
                  <span className="wd-codex-trivia-label">山中见闻</span>
                  <p className="wd-t2">{codexTriviaFor(selectedEntry)}</p>
                </div>
                <div className="wd-codex-trivia-block" data-codex-trivia="use">
                  <span className="wd-codex-trivia-label">实处用场</span>
                  <p className="wd-t2">{selectedEntry.description}</p>
                </div>
              </>
            )}

            <div className="wd-codex-row">
              {discoveredSet.has(selectedEntry.id) && (
                <Action
                  tone="secondary"
                  size="compact"
                  icon={<RotateCw size={14} aria-hidden="true" />}
                  verb={flippedCard ? '翻回本纪' : '翻面看冷知识'}
                  pressed={flippedCard}
                  dataAttrs={{ 'data-codex-flip': selectedEntry.id }}
                  onIntent={() => setFlippedCard((prev) => !prev)}
                />
              )}
              {destination && state.unlockedSystems.includes(destination) && (
                <Action
                  tone="battle"
                  size="compact"
                  verb={`前往${{ cave: '洞府', alchemy: '丹房', laws: '法则星盘', gear: '藏剑阁', prestige: '轮回飞升', clones: '分身' }[destination]}`}
                  onIntent={() => navigateTo(destination)}
                />
              )}
            </div>
          </div>
        </SilkScroll>
      )}

      {/* 图鉴里程碑阶梯领奖 */}
      {sheet === 'codex:milestones' && (
        <SilkScroll sheetId="codex:milestones" title="仙录里程碑" eyebrow={`已录 ${state.discoveredCodex.length} 条 · 博古架 ${rackLimit}/6 格`} onClose={closeSheet}>
          <div data-ui="v16" data-scene="codex" className="wd-codex-list">
            <p className="wd-t2">收录达标可领永久道果，并随境界开启更多洞天博古展格。</p>
            <ul className="wd-codex-list" data-guide="codex-milestones">
              {milestones.map((goal) => (
                <li key={goal.entries} className="milestone-row">
                  <div className="wd-codex-row">
                    <div>
                      <strong>收录满 {goal.entries} 条</strong>
                      <p className="wd-t1">永久道果 +{goal.daoFruits}{goal.entries <= 80 ? ' · 可启博古展格' : ''}</p>
                    </div>
                    {goal.claimed ? (
                      <span className="wd-t1">已领</span>
                    ) : goal.reached ? (
                      <Action
                        tone="rite"
                        size="compact"
                        verb="领赏"
                        onIntent={() => {
                          if (state.claimCodexMilestone(goal.entries)) inkSynth.playBreakthrough();
                        }}
                      />
                    ) : (
                      <span className="wd-t1 wd-num">{state.discoveredCodex.length}/{goal.entries}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </SilkScroll>
      )}

      {/* 图鉴羁绊 */}
      {sheet === 'codex:synergies' && (
        <SilkScroll sheetId="codex:synergies" title="图鉴羁绊" eyebrow={`已激活 ${synergies}/${CODEX_SYNERGIES.length} 组`} onClose={closeSheet}>
          <div data-ui="v16" data-scene="codex" className="wd-codex-list">
            <p className="wd-t2">每条仙录圆满时增加 0.04 暴伤。当世境界已唤醒 {Math.round(100 * legacyUnsealScale(state.realmIndex))}% 底蕴。</p>
            <ul className="wd-codex-list" data-guide="codex-synergies">
              {CODEX_SYNERGIES.map((link) => (
                <li key={link.id}>
                  <div className="wd-codex-row">
                    <strong>{link.name}</strong>
                    {link.minRealm !== undefined && state.realmIndex < link.minRealm && <span className="wd-t1">元婴唤醒</span>}
                  </div>
                  <p className="wd-t2">{link.description}</p>
                  <div className="wd-codex-row">
                    {link.requiredCodexIds.map((id) => (
                      <span className="wd-t1" key={id}>
                        {discoveredSet.has(id) ? '✓' : '○'} {CODEX_MAP[id]?.name}
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </SilkScroll>
      )}

      {/* 奇珍详情抽屉（支持器底冷知识翻面） */}
      {sheet && selectedCurio && (() => {
        const has = state.ownedCurios.includes(selectedCurio.id);
        const displayed = state.equippedCurios.includes(selectedCurio.id);
        const relatedResonances = CURIO_RESONANCES.filter((r) => (r.members as readonly CurioId[]).includes(selectedCurio.id));
        return (
          <SilkScroll sheetId={sheet} title={selectedCurio.name} eyebrow={`稀世奇珍 · ${CURIO_SOURCES[selectedCurio.source]}`} onClose={closeSheet}>
            <div data-ui="v16" data-scene="codex" className="wd-codex-flip-card" data-flipped={flippedCard ? 'true' : 'false'}>
              {!flippedCard ? (
                <>
                  <SheetItem glyph={curioGlyph(selectedCurio.source)}>
                    <p className="wd-t2">陈列效用：{formatStatEffect(selectedCurio.modifier.stat, selectedCurio.modifier.bucket, selectedCurio.modifier.value)}</p>
                    <p className="wd-t1">出处：{CURIO_SOURCES[selectedCurio.source]}{selectedCurio.threshold > 0 ? `（历练达 ${selectedCurio.threshold}）` : '（奇货偶遇或合炼）'}</p>
                  </SheetItem>
                  {relatedResonances.length > 0 && (
                    <ul className="wd-codex-list">
                      {relatedResonances.map((r) => (
                        <li key={r.id}>
                          <strong>共鸣 · {r.name} {resonanceIdSet.has(r.id) ? '（已启）' : ''}</strong>
                          <p className="wd-t1">同陈：{r.members.map((m) => CURIO_MAP[m].name).join(' + ')} → {formatStatEffect(r.stat, 'more', r.value)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <>
                  <div className="wd-codex-trivia-block" data-codex-trivia="note">
                    <span className="wd-codex-trivia-label">器底见闻</span>
                    <p className="wd-t2">翻过器底，看见极小的刻字：前一位藏主写着「勿借」。下面另有三个人签了名。</p>
                  </div>
                  <div className="wd-codex-trivia-block" data-codex-trivia="use">
                    <span className="wd-codex-trivia-label">实处用场</span>
                    <p className="wd-t2">{formatStatEffect(selectedCurio.modifier.stat, selectedCurio.modifier.bucket, selectedCurio.modifier.value)}</p>
                  </div>
                </>
              )}

              <div className="wd-codex-row">
                {has && (
                  <Action
                    tone="secondary"
                    size="compact"
                    icon={<RotateCw size={14} aria-hidden="true" />}
                    verb={flippedCard ? '翻回器面' : '翻看器底冷知识'}
                    pressed={flippedCard}
                    dataAttrs={{ 'data-codex-flip': selectedCurio.id }}
                    onIntent={() => setFlippedCard((prev) => !prev)}
                  />
                )}
                {!has ? (
                  <span className="wd-t2">尚未藏得</span>
                ) : displayed ? (
                  <Action
                    tone="secondary"
                    size="compact"
                    verb="撤下展柜"
                    onIntent={() => {
                      if (state.displayCurio(selectedCurio.id, false)) {
                        inkSynth.playChime(2);
                        closeSheet();
                      }
                    }}
                  />
                ) : (
                  <Action
                    tone="battle"
                    size="compact"
                    verb={state.equippedCurios.length >= rackLimit ? `展柜已满 (${rackLimit}格)` : '移入博古架'}
                    state={state.equippedCurios.length >= rackLimit ? 'disabled' : 'idle'}
                    onIntent={() => {
                      if (state.displayCurio(selectedCurio.id, true)) {
                        inkSynth.playChime(4);
                        closeSheet();
                      }
                    }}
                  />
                )}
              </div>
            </div>
          </SilkScroll>
        );
      })()}

      {/* 全套古董共鸣总览抽屉 */}
      {sheet === 'codex:resonances' && (
        <SilkScroll
          sheetId="codex:resonances"
          title="古董共鸣"
          eyebrow={`已激活 ${resonances.length} / ${CURIO_RESONANCES.length} 组`}
          wide
          onClose={closeSheet}
        >
          <div data-ui="v16" data-scene="codex" className="wd-codex-list">
            <p className="wd-t2">同时陈列同组奇珍于洞天博古架，立即触发永久独立乘区增益。</p>
            <ul className="wd-codex-list" data-guide="codex-resonances">
              {CURIO_RESONANCES.map((res) => {
                const lit = resonanceIdSet.has(res.id);
                return (
                  <li key={res.id}>
                    <div className="wd-codex-row">
                      <strong><Sparkles size={13} aria-hidden="true" /> {res.name}</strong>
                      <span className="wd-t1">{lit ? '已激活' : formatStatEffect(res.stat, 'more', res.value)}</span>
                    </div>
                    {lit && <p className="wd-t2">{formatStatEffect(res.stat, 'more', res.value)}</p>}
                    <div className="wd-codex-row">
                      {res.members.map((id) => {
                        const item = CURIO_MAP[id];
                        const onRack = state.equippedCurios.includes(id);
                        const has = state.ownedCurios.includes(id);
                        return (
                          <Action
                            key={id}
                            tone={onRack ? 'battle' : 'secondary'}
                            size="compact"
                            verb={`${onRack ? '✓ ' : has ? '◎ ' : '○ '}${item.name}`}
                            onIntent={() => openSheet(`codex:curio:${id}`)}
                          />
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </SilkScroll>
      )}

      {/* 奇珍合炼配方抽屉 */}
      {sheet && selectedRecipe && (() => {
        const owned = recipeAlreadyOwned(state, selectedRecipe.output);
        const realmOk = state.realmIndex >= selectedRecipe.realm;
        const mats = selectedRecipe.materials.map((m) => materialStatus(state, m));
        const canCraft = !owned && realmOk && mats.every((m) => m.met);
        return (
          <SilkScroll
            sheetId={sheet}
            title={selectedRecipe.name}
            eyebrow={`奇珍合炼 · 需${getRealmByIndex(selectedRecipe.realm).name}`}
            onClose={closeSheet}
          >
            <div data-ui="v16" data-scene="codex" className="wd-codex-list">
              <SheetItem glyph={recipeGlyph(selectedRecipe.output[0])}>
                <strong>成物：{recipeOutputLabel(selectedRecipe.output)}</strong>
                {selectedRecipe.output[0] === 'curio' && !owned && state.ownedCurios.includes(selectedRecipe.output[1]) &&
                  <p className="wd-t2">已入藏。再炼要用材料，算在这一世的证道里。</p>}
                {selectedRecipe.output[0] === 'core' && (
                  <p className="wd-t2">{STAR_CORE_MAP[selectedRecipe.output[1] as StarCoreId]?.description}</p>
                )}
              </SheetItem>
              <ul className="talent-req-list wd-num">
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
              <div className="wd-codex-row">
                {owned ? (
                  <Action tone="secondary" size="compact" verb="已炼成入库" state="disabled" />
                ) : (
                  <Action
                    tone={canCraft ? 'rite' : 'battle'}
                    size="compact"
                    icon={<Flame size={14} aria-hidden="true" />}
                    verb={canCraft ? '开炉合炼' : !realmOk ? `需${getRealmByIndex(selectedRecipe.realm).name}` : '材料不足'}
                    state={canCraft ? 'idle' : 'disabled'}
                    onIntent={() => {
                      if (state.synthesizeRecipe(selectedRecipe.id)) {
                        inkSynth.playBreakthrough();
                        closeSheet();
                      }
                    }}
                  />
                )}
              </div>
            </div>
          </SilkScroll>
        );
      })()}

      {sheet === 'codex:tower-kings' && <TowerChronicles onClose={closeSheet} />}
    </SceneFrame>
  );
}
