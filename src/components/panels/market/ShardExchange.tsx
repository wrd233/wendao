import { HEAVEN_EXCHANGE_COST, MAX_ITEM_STARS, TREASURE_POOL } from '../../../data/gacha';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../../data/roguelike';
import { useWorldStore } from '../../../store/worldStore';
import type { TreasureKind } from '../../../types/market';
import { formatNumber } from '../../../utils/format';
import { TermText } from '../../glossary/TermText';
import { InkSheet } from '../../modals/InkSheet';
import { archetypeTones, InkGlyph, relicGlyph, type GlyphSpec } from '../../visuals/InkGlyph';
import { ItemStars } from '../../visuals/ItemTile';

export function ShardExchange({ handleExchange }: { handleExchange: (kind: TreasureKind, id: string) => void }) {
  const state = useWorldStore();
  const { gacha } = state;
  const canExchange = gacha.heavenShards >= HEAVEN_EXCHANGE_COST;
  const exchangePool = TREASURE_POOL.filter(entry => entry.rarity === 'mythic' && (!entry.upperRealm || state.ascensionCount > 0));
  return (
    <InkSheet
      id="market:exchange"
      title="天机碎片兑换"
      eyebrow={`持有 ${formatNumber(gacha.heavenShards)} · 需 ${HEAVEN_EXCHANGE_COST} 枚`}
      wide
    >
      <ul className="sheet-list exchange-list">
        {exchangePool.map((entry) => {
          const isRelic = entry.kind === 'relic';
          const relic = isRelic ? RELIC_MAP[entry.itemId] : undefined;
          const tech = !isRelic ? TECHNIQUE_MAP[entry.itemId] : undefined;
          const name = relic?.name ?? tech?.name ?? entry.itemId;
          const description = relic?.description ?? tech?.description ?? '';
          const owned = isRelic
            ? state.ownedRelics.includes(entry.itemId)
            : state.unlockedTechniques.includes(entry.itemId);
          const stars = owned
            ? (isRelic ? state.relicStars[entry.itemId] : state.techniqueStars[entry.itemId]) ?? 1
            : 0;
          const maxed = stars >= MAX_ITEM_STARS;
          const glyph: GlyphSpec = relic
            ? relicGlyph(relic)
            : { kind: 'book', tone: archetypeTones[entry.archetype] };

          return (
            <li key={`${entry.kind}:${entry.itemId}`} className="exchange-row" data-max={maxed ? 'true' : undefined}>
              <InkGlyph {...glyph} className="exchange-glyph" />
              <div className="exchange-copy">
                <div className="exchange-title">
                  <strong>{name}</strong>
                  <span className="ink-tag">{ARCHETYPE_LABEL[entry.archetype]}</span>
                  {owned ? <ItemStars stars={stars} compact /> : <span className="exchange-new-tag">未录</span>}
                </div>
                <p><TermText text={description} /></p>
              </div>
              <button
                type="button"
                className={canExchange && !maxed ? 'ink-primary' : 'ink-action'}
                disabled={!canExchange || maxed}
                onClick={() => handleExchange(entry.kind, entry.itemId)}
              >
                {maxed ? '满星' : owned ? `★${stars + 1}` : `兑换`}
              </button>
            </li>
          );
        })}
      </ul>
    </InkSheet>
  );
}
