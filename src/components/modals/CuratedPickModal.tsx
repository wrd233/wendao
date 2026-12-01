import { Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { CAVE_BUILDING_MAP } from '../../data/buildings';
import { CODEX_MAP } from '../../data/codex';
import { DUPLICATE_SHARDS, MAX_ITEM_STARS } from '../../data/gacha';
import { HERB_MAP } from '../../data/herbs';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { itemStarMultiplier } from '../../engine/attributeEngine';
import { CURATED_OPTION_MAP } from '../../engine/curatedPickEngine';
import { primaryTalentWish } from '../../engine/talentEngine';
import { useGameStore } from '../../store/useGameStore';
import type { GameState } from '../../types/game';
import { formatDuration } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { useSceneUi } from '../layout/SceneUi';
import { archetypeTones, buildingGlyph, herbGlyph, InkGlyph, relicGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemStars, RANK_NAMES } from '../visuals/ItemTile';
import { InkDialog } from './InkDialog';

interface CuratedCardMeta {
  kindLabel: string;
  title: string;
  description: string;
  statusTag: string;
  statusTone: 'new' | 'star' | 'owned' | 'shard';
  stars?: number;
  glyph: GlyphSpec;
}

function describeCuratedOption(optionId: string, state: GameState): CuratedCardMeta {
  const option = CURATED_OPTION_MAP[optionId];
  const tone = archetypeTones[option.archetype];

  switch (option.kind) {
    case 'relic': {
      const relic = RELIC_MAP[option.targetId];
      const owned = state.ownedRelics.includes(option.targetId);
      const curStars = owned ? (state.relicStars[option.targetId] ?? 1) : 0;
      const maxed = curStars >= MAX_ITEM_STARS;
      const deltaPct = !maxed && owned
        ? Math.round((itemStarMultiplier(curStars + 1) - itemStarMultiplier(curStars)) * 100)
        : 0;
      return {
        kindLabel: '法宝秘藏',
        title: relic.name,
        description: relic.description,
        statusTag: !owned
          ? '未收录 · 直接解锁 ★1'
          : maxed
            ? `已满五星 · 转天机碎片 +${DUPLICATE_SHARDS[option.rarity]}`
            : `★${curStars} → ★${curStars + 1}（+${deltaPct}%）`,
        statusTone: !owned ? 'new' : maxed ? 'shard' : 'star',
        stars: curStars,
        glyph: relicGlyph(relic),
      };
    }
    case 'technique': {
      const tech = TECHNIQUE_MAP[option.targetId];
      const owned = state.unlockedTechniques.includes(option.targetId);
      const curStars = owned ? (state.techniqueStars[option.targetId] ?? 1) : 0;
      const maxed = curStars >= MAX_ITEM_STARS;
      const deltaPct = !maxed && owned
        ? Math.round((itemStarMultiplier(curStars + 1) - itemStarMultiplier(curStars)) * 100)
        : 0;
      return {
        kindLabel: '功法典籍',
        title: tech.name,
        description: tech.description,
        statusTag: !owned
          ? '未收录 · 直接参悟 ★1'
          : maxed
            ? `已满五星 · 转天机碎片 +${DUPLICATE_SHARDS[option.rarity]}`
            : `★${curStars} → ★${curStars + 1}（+${deltaPct}%）`,
        statusTone: !owned ? 'new' : maxed ? 'shard' : 'star',
        stars: curStars,
        glyph: { kind: 'book', tone },
      };
    }
    case 'blueprint': {
      const building = CAVE_BUILDING_MAP[option.targetId];
      const count = state.bazaar.blueprints[option.targetId] ?? 0;
      return {
        kindLabel: '奇观图纸',
        title: option.name,
        description: building ? building.description : '洞府稀世奇观图纸，跨世永久保留。',
        statusTag: count > 0 ? `已藏 ${count} 份 · 再添 1 份` : '未收录 · 跨世永久保留',
        statusTone: count > 0 ? 'owned' : 'new',
        glyph: building ? buildingGlyph(building) : { kind: 'peak', tone },
      };
    }
    case 'seed': {
      const herb = HERB_MAP[option.targetId];
      const count = state.bazaar.seeds[option.targetId] ?? 0;
      return {
        kindLabel: '灵草奇种',
        title: option.name,
        description: herb
          ? `在洞府灵田免灵石播下【${herb.name}】（成熟需 ${formatDuration(herb.growthSec)}）。`
          : '洞府灵田稀有灵草种子，免灵石播种。',
        statusTag: count > 0 ? `灵囊已有 ${count} 枚` : '初得奇种 · 灵囊 +1',
        statusTone: count > 0 ? 'owned' : 'new',
        glyph: herb ? herbGlyph(herb) : { kind: 'grass', tone: 'jade' },
      };
    }
    case 'codex': {
      const codex = CODEX_MAP[option.targetId];
      const discovered = state.discoveredCodex.includes(option.targetId);
      return {
        kindLabel: '万象图鉴',
        title: codex ? codex.name : option.name,
        description: codex ? codex.description : '收录《万象仙录》，历世常驻被动增益。',
        statusTag: discovered ? '已收录 · 转天机碎片 +3' : '未收录 · 永久启封图鉴',
        statusTone: discovered ? 'shard' : 'new',
        glyph: { kind: 'sigil', tone },
      };
    }
  }
}

export function CuratedPickModal() {
  const state = useGameStore();
  const { closeSheet } = useSceneUi();
  const pick = state.pendingCuratedPick;
  if (!pick) return null;

  const remaining = 1 + state.queuedCuratedPicks.length;
  const activeDirection = state.wishArchetype ?? primaryTalentWish(state);
  const directionLabel = state.wishArchetype
    ? `本世道心牵引：${ARCHETYPE_LABEL[state.wishArchetype]}`
    : activeDirection
      ? `星盘主修感应：${ARCHETYPE_LABEL[activeDirection]}`
      : '天机随缘显化';

  function handleSelect(optionId: string) {
    const option = CURATED_OPTION_MAP[optionId];
    const ok = state.resolveCuratedPick(optionId);
    if (!ok) return;
    if (option.rarity === 'mythic') inkSynth.playBreakthrough();
    else inkSynth.playChime(4);
    if (!useGameStore.getState().pendingCuratedPick) closeSheet();
  }

  return (
    <InkDialog
      title="天机择宝 · 三选一"
      eyebrow={`${directionLabel} · 尚余 ${remaining} 匣待择`}
      sheetId="shell:curated"
      wide
      onClose={closeSheet}
    >
      <div className="ink-dialog-body curated-modal-body">
        <p className="curated-modal-lead">
          <TermText text="天机垂象，三枚秘宝齐现墨卷。择定其一即刻入囊，定向积攒本世流派优势。" />
        </p>

        <div className="curated-pick-grid" role="list" aria-label="天机择宝三枚候选秘宝">
          {pick.optionIds.map((optionId) => {
            const option = CURATED_OPTION_MAP[optionId];
            if (!option) return null;
            const meta = describeCuratedOption(optionId, state);
            const matchedWish = activeDirection !== null && option.archetype === activeDirection;

            return (
              <article
                key={optionId}
                role="listitem"
                className={`curated-card ${matchedWish ? 'is-wish-match' : ''}`}
                data-rank={option.rarity}
              >
                <span className="curated-card-beam" aria-hidden="true" />
                <div className="curated-card-top">
                  <span className="curated-rank-badge">{RANK_NAMES[option.rarity]}</span>
                  <span className="curated-arch-badge">{ARCHETYPE_LABEL[option.archetype]}</span>
                  {matchedWish && (
                    <span className="curated-wish-badge">
                      <Sparkles size={11} aria-hidden="true" />心愿契合
                    </span>
                  )}
                </div>

                <div className="curated-glyph-seal">
                  <InkGlyph {...meta.glyph} className="curated-glyph" />
                </div>

                <div className="curated-card-title">
                  <h3>{meta.title}</h3>
                  <span className="curated-kind-label">{meta.kindLabel}</span>
                </div>

                {meta.stars !== undefined && meta.stars > 0 && (
                  <div className="curated-stars-row">
                    <ItemStars stars={meta.stars} compact />
                  </div>
                )}

                <span className={`curated-status-pill is-${meta.statusTone} num-tabular`}>
                  {meta.statusTag}
                </span>

                <p className="curated-card-desc">
                  <TermText text={meta.description} />
                </p>

                <button
                  type="button"
                  className={option.rarity === 'mythic' ? 'ink-primary curated-choose-btn glow-gold-ready' : 'ink-primary curated-choose-btn'}
                  onClick={() => handleSelect(optionId)}
                >
                  择定此宝
                </button>
              </article>
            );
          })}
        </div>

        <footer className="curated-modal-footer">
          <span className="ink-caption">
            可暂合玉卷查勘洞府与剑匣，稍后点击顶栏「择宝」印记再启。
          </span>
          <button type="button" className="ink-action" onClick={closeSheet}>暂缓择取</button>
        </footer>
      </div>
    </InkDialog>
  );
}
