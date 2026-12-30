import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, RotateCw, Sparkles } from 'lucide-react';
import { inkSynth } from '../../audio/inkSynth';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { itemStarMultiplier } from '../../engine/attributeEngine';
import type { DrawResultItem, MarketRarity } from '../../types/market';
import { TermText } from '../glossary/TermText';
import { archetypeTones, InkGlyph, relicGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemStars, RANK_NAMES } from '../visuals/ItemTile';
import { InkDialog } from './InkDialog';

interface GachaRevealModalProps {
  items: DrawResultItem[];
  heading?: string;
  eyebrow?: string;
  drawAgainLabel?: string;
  drawAgainCost?: string;
  canDrawAgain?: boolean;
  onDrawAgain?: () => void;
  onClose: () => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function playRevealTone(rarity: MarketRarity) {
  if (rarity === 'mythic') inkSynth.playBreakthrough();
  else if (rarity === 'epic') inkSynth.playChime(4);
  else if (rarity === 'rare') inkSynth.playChime(2);
  else inkSynth.playChime(0);
}

function resolveTreasureMeta(item: DrawResultItem): {
  name: string;
  description: string;
  archetypeLabel: string;
  kindLabel: string;
  glyph: GlyphSpec;
} {
  if (item.kind === 'relic') {
    const relic = RELIC_MAP[item.itemId];
    return {
      name: relic?.name ?? item.itemId,
      description: relic?.description ?? '',
      archetypeLabel: relic ? ARCHETYPE_LABEL[relic.archetype] : '通用',
      kindLabel: '法宝',
      glyph: relic ? relicGlyph(relic) : { kind: 'charm', tone: 'gold' },
    };
  }
  const tech = TECHNIQUE_MAP[item.itemId];
  return {
    name: tech?.name ?? item.itemId,
    description: tech?.description ?? '',
    archetypeLabel: tech ? ARCHETYPE_LABEL[tech.archetype] : '通用',
    kindLabel: '功法',
    glyph: { item:{kind:'technique',id:item.itemId}, kind: 'book', tone: tech ? archetypeTones[tech.archetype] : 'gold' },
  };
}

export function GachaRevealModal({
  items,
  heading,
  eyebrow,
  drawAgainLabel,
  drawAgainCost,
  canDrawAgain = false,
  onDrawAgain,
  onClose,
}: GachaRevealModalProps) {
  const isSingle = items.length === 1;
  const instant = isSingle || prefersReducedMotion();
  const [revealed, setRevealed] = useState(instant ? items.length : 0);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const pending = useRef<number[]>([]);

  const summary = useMemo(() => {
    let mythic = 0;
    let epic = 0;
    let starUps = 0;
    let newCount = 0;
    let recalled = 0;
    let brokePhantom = 0;
    let refined = 0;
    let shards = 0;
    for (const item of items) {
      if (item.rarity === 'mythic') mythic += 1;
      else if (item.rarity === 'epic') epic += 1;
      if (item.recalled) recalled += 1;
      if (item.brokePhantom) brokePhantom += 1;
      if (item.toRefine > item.fromRefine) refined += 1;
      if (item.isNew && !item.recalled) newCount += 1;
      else if (item.toStar > item.fromStar) starUps += 1;
      shards += item.shardsGained;
    }
    return { mythic, epic, starUps, newCount, recalled, brokePhantom, refined, shards };
  }, [items]);

  // Reset reveal cadence whenever a new draw batch arrives.
  useEffect(() => {
    const immediate = items.length <= 1 || prefersReducedMotion();
    const highestIndex = items.reduce((best, entry, idx) => {
      const order: Record<MarketRarity, number> = { common: 0, rare: 1, epic: 2, mythic: 3 };
      return order[entry.rarity] > order[items[best].rarity] ? idx : best;
    }, 0);
    setSelectedIndex(highestIndex);

    if (immediate) {
      setRevealed(items.length);
      if (items.some((entry) => entry.rarity === 'mythic')) inkSynth.playBreakthrough();
      else if (items[0]) playRevealTone(items[0].rarity);
      return;
    }

    setRevealed(0);
    const timers: number[] = [];
    pending.current = timers;
    items.forEach((entry, index) => {
      const id = window.setTimeout(() => {
        setRevealed((count) => Math.max(count, index + 1));
        playRevealTone(entry.rarity);
      }, 90 + index * 135);
      timers.push(id);
    });
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [items]);

  const allRevealed = revealed >= items.length;
  const inspected = allRevealed ? items[selectedIndex] : undefined;
  const inspectedMeta = inspected ? resolveTreasureMeta(inspected) : null;

  function skipReveal() {
    pending.current.forEach(id => window.clearTimeout(id));
    setRevealed(items.length);
    if (items.some((entry) => entry.rarity === 'mythic')) inkSynth.playBreakthrough();
    else inkSynth.playChime(3);
  }

  return (
    <InkDialog
      title={heading ?? (isSingle ? '问剑开卷' : '问剑十连开卷')}
      eyebrow={eyebrow ?? (summary.mythic > 0 ? '天品降世 · 祥瑞贯穹' : summary.epic > 0 ? '玄光映卷 · 剑鸣清越' : '水墨启封 · 器物归匣')}
      wide={!isSingle}
      onClose={onClose}
    >
      <div className="ink-dialog-body gacha-reveal-body">
        <div className={`gacha-scroll-grid ${isSingle ? 'is-single' : ''}`} role="group" aria-label="本次寻宝所得">
          {items.map((item, index) => {
            const isOpen = index < revealed;
            const meta = resolveTreasureMeta(item);
            const isStarUp = !item.isNew && item.toStar > item.fromStar;
            const deltaPct = isStarUp
              ? Math.round((itemStarMultiplier(item.toStar) - itemStarMultiplier(item.fromStar)) * 100)
              : 0;
            const selected = allRevealed && index === selectedIndex;

            return (
              <button
                key={`${item.itemId}-${index}`}
                type="button"
                aria-pressed={selected}
                className={`gacha-card ${selected ? 'is-selected' : ''}`}
                data-rank={item.rarity}
                data-open={isOpen ? 'true' : 'false'}
                data-outcome={item.shardsGained > 0 ? 'shards' : isStarUp ? 'star-up' : item.isNew ? 'new' : 'plain'}
                aria-label={isOpen ? `${meta.name}，${RANK_NAMES[item.rarity]}${meta.kindLabel}` : '未翻开秘宝'}
                onClick={() => {
                  if (!isOpen) skipReveal();
                  else setSelectedIndex(index);
                }}
              >
                <span className="gacha-pillar" aria-hidden="true" />
                {isOpen ? (
                  <>
                    <div className="gacha-card-top">
                      <span className="gacha-rank-tag">{RANK_NAMES[item.rarity]}</span>
                      <div className="gacha-card-seals">
                        {item.onTarget && <span className="gacha-seal-target">定轨</span>}
                        {item.brokePhantom && <span className="gacha-seal-unseal">破影显真</span>}
                        {item.recalled && !item.brokePhantom && <span className="gacha-seal-recall">前世召回</span>}
                        {item.isNew && !item.recalled && <span className="gacha-seal-new">新</span>}
                        {isStarUp && <span className="gacha-seal-starup">升星</span>}
                        {item.toRefine > item.fromRefine && <span className="gacha-seal-refine">淬锋 +1</span>}
                        {item.shardsGained > 0 && item.toRefine === item.fromRefine && <span className="gacha-seal-shard">满星</span>}
                      </div>
                    </div>
                    <InkGlyph {...meta.glyph} className="gacha-card-glyph" />
                    <strong className="gacha-card-name">{meta.name}</strong>
                    <span className="gacha-card-sub">{meta.archetypeLabel} · {meta.kindLabel}</span>
                    {item.toRefine > item.fromRefine ? (
                      <span className="gacha-outcome-pill is-refine num-tabular">
                        淬锋 +{item.fromRefine} → +{item.toRefine}{item.shardsGained > 0 ? ` · 碎片 +${item.shardsGained}` : ''}
                      </span>
                    ) : item.brokePhantom ? (
                      <span className="gacha-outcome-pill is-unseal">破影显真 · 全力回归</span>
                    ) : item.recalled ? (
                      <span className="gacha-outcome-pill is-recall">
                        前世召回 · <ItemStars stars={item.toStar} compact />
                      </span>
                    ) : item.shardsGained > 0 ? (
                      <span className="gacha-outcome-pill is-shard num-tabular">
                        天机碎片 +{item.shardsGained}
                      </span>
                    ) : isStarUp ? (
                      <span className="gacha-outcome-pill is-starup num-tabular">
                        ★{item.fromStar} → ★{item.toStar}{deltaPct > 0 ? ` (+${deltaPct}%)` : ''}
                      </span>
                    ) : (
                      <span className="gacha-outcome-pill is-new"><ItemStars stars={item.toStar} compact /> 已收录</span>
                    )}
                  </>
                ) : (
                  <div className="gacha-card-back" aria-hidden="true">
                    <span className="gacha-back-rune">剑</span>
                    <small>待启封</small>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {inspected && inspectedMeta && (
          <div className="gacha-inspect-bar" data-rank={inspected.rarity}>
            <div className="gacha-inspect-head">
              <strong>{inspectedMeta.name}</strong>
              <span className="ink-tag">{RANK_NAMES[inspected.rarity]} · {inspectedMeta.archetypeLabel}{inspectedMeta.kindLabel}</span>
              <ItemStars stars={inspected.toStar} />
                {inspected.onTarget && <span className="ink-tag ink-tag-gold">天命定轨</span>}
                {inspected.recalled && <span className="ink-tag ink-tag-jade">前世召回</span>}
                {inspected.brokePhantom && <span className="ink-tag ink-tag-gold">破影显真</span>}
                {inspected.toRefine > inspected.fromRefine ? (
                  <span className="ink-tag ink-tag-violet">淬锋 +1（当前 +{inspected.toRefine}）</span>
                ) : inspected.toRefine > 0 ? (
                  <span className="ink-tag ink-tag-jade">淬锋 +{inspected.toRefine}</span>
                ) : null}
            </div>
            <p><TermText text={inspectedMeta.description} /></p>
          </div>
        )}

        <footer className="gacha-reveal-footer" data-playing={!allRevealed}>
          <div className="gacha-reveal-summary num-tabular">
            {allRevealed ? (
              <>
                {summary.mythic > 0 && <span className="is-mythic">天品 ×{summary.mythic}</span>}
                {summary.epic > 0 && <span className="is-epic">玄品 ×{summary.epic}</span>}
                {summary.recalled > 0 && <span className="is-recall">前世召回 ×{summary.recalled}</span>}
                {summary.brokePhantom > 0 && <span className="is-unseal">破影显真 ×{summary.brokePhantom}</span>}
                {summary.refined > 0 && <span className="is-refine">淬锋 +1 ×{summary.refined}</span>}
                {summary.newCount > 0 && <span className="is-new">新收录 ×{summary.newCount}</span>}
                {summary.starUps > 0 && <span className="is-starup">升星蜕变 ×{summary.starUps}</span>}
                {summary.shards > 0 && <span className="is-shard"><TermText text={`天机碎片 +${summary.shards}`} /></span>}
                {!summary.mythic && !summary.epic && !summary.recalled && !summary.brokePhantom && !summary.refined && !summary.newCount && !summary.starUps && !summary.shards && (
                  <span>共启封 {items.length} 枚器物</span>
                )}
              </>
            ) : (
              <span>水墨启封中 · {revealed} / {items.length}</span>
            )}
          </div>
          <div className="gacha-reveal-actions">
            {!allRevealed ? (
              <button type="button" className="ink-action" onClick={skipReveal}>
                <FastForward size={15} aria-hidden="true" /> 一键跳过
              </button>
            ) : (
              <>
                {onDrawAgain && (
                  <button type="button" className="ink-primary gacha-again-btn" disabled={!canDrawAgain} onClick={onDrawAgain}>
                    {isSingle ? <Sparkles size={15} aria-hidden="true" /> : <RotateCw size={15} aria-hidden="true" />}
                    {drawAgainLabel ?? (isSingle ? '再来一抽' : '再抽十连')}
                    {drawAgainCost && <small className="num-tabular">{drawAgainCost}</small>}
                  </button>
                )}
                <button type="button" className="ink-action" onClick={onClose}>收卷入囊</button>
              </>
            )}
          </div>
        </footer>
      </div>
    </InkDialog>
  );
}
