import { useState } from 'react';
import { BookOpen, Coins, Gift, ScrollText, Sparkles, Sword, Target } from 'lucide-react';
import { HEAVEN_EXCHANGE_COST, TREASURE_UP_RATE } from '../../../data/gacha';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { marketFortune, treasureDrawUnitCost, treasurePityLimits, treasureUpStatus } from '../../../engine/gachaEngine';
import { useWorldStore } from '../../../store/worldStore';
import type { DrawResultItem, TreasureCurrency, TreasureKind } from '../../../types/market';
import { formatNumber } from '../../../utils/format';
import { useSceneUi } from '../../layout/SceneUi';
import { GachaRevealModal } from '../../modals/GachaRevealModal';
import { archetypeTones, InkGlyph, relicGlyph, type GlyphSpec } from '../../visuals/InkGlyph';
import { RANK_NAMES } from '../../visuals/ItemTile';
import { CraftCueText } from '../crafts/CraftCueText';
import { ShardExchange } from './ShardExchange';
import { TargetPicker, UP_LABEL } from './TargetPicker';
import { WishSeal } from './WishSeal';

interface RevealSession {
  items: DrawResultItem[];
  count: 1 | 10;
  source: 'draw' | 'exchange';
}

function Calling({ kind }: { kind: TreasureKind }) {
  const state = useWorldStore();
  const { openSheet } = useSceneUi();
  const target = treasureUpStatus(state, kind);
  const relic = target && kind === 'relic' ? RELIC_MAP[target.itemId] : undefined;
  const tech = target && kind === 'technique' ? TECHNIQUE_MAP[target.itemId] : undefined;
  const poolCount = kind === 'relic' ? state.historicalRelics.length : state.historicalTechniques.length;
  const guaranteed = !!target && target.missed >= 1;
  const glyph: GlyphSpec | null = relic ? relicGlyph(relic) :
    tech ? { kind: 'book', tone: archetypeTones[tech.archetype] } : null;
  const Icon = kind === 'relic' ? Sword : BookOpen;

  return (
    <button type="button" data-market-up={kind} data-rank={target?.rarity}
      className={`gacha-up-slot ${target ? 'is-set' : ''} ${guaranteed ? 'is-guaranteed' : ''}`}
      onClick={() => openSheet(`market:up:${kind}`)}>
      <span className="gacha-up-icon">
        {glyph ? <InkGlyph {...glyph} className="gacha-up-glyph" /> : <Icon size={19} aria-hidden />}
      </span>
      <span className="gacha-up-copy">
        <span className="gacha-up-head">
          <span className="gacha-up-kind"><Target size={12} aria-hidden />{UP_LABEL[kind]}定轨</span>
          {target && <span className="gacha-up-rank">{RANK_NAMES[target.rarity]}</span>}
        </span>
        <strong className="gacha-up-name">{target ? target.name : `择定前世${UP_LABEL[kind]}`}</strong>
        {target ? (
          <span className="gacha-up-progress num-tabular">
            <span className="gacha-up-pips" aria-hidden><i className="is-lit" /><i className={guaranteed ? 'is-lit' : ''} /></span>
            {guaranteed ? <span className="gacha-up-guarantee-pill">下次同阶必得</span> :
              <small>同阶 {Math.round(TREASURE_UP_RATE * 100)}% · 两次必得</small>}
          </span>
        ) : <small className="gacha-up-empty num-tabular">可择 {poolCount} 件</small>}
      </span>
    </button>
  );
}

export default function SeekingMarket() {
  const state = useWorldStore();
  const { gacha } = state;
  const { sheet, openSheet, closeSheet } = useSceneUi();
  const [currency, setCurrency] = useState<TreasureCurrency>('token');
  const [reveal, setReveal] = useState<RevealSession | null>(null);
  const upKind = sheet === 'market:up:relic' ? 'relic' : sheet === 'market:up:technique' ? 'technique' : null;
  const pity = treasurePityLimits(state);
  const unit = treasureDrawUnitCost(state, currency);
  const wallet = currency === 'token' ? state.immortalSeekTokens : state.spiritStones;
  const canExchange = gacha.heavenShards >= HEAVEN_EXCHANGE_COST;
  const money = currency === 'token' ? '寻仙令' : '灵石';

  function handleDraw(count: 1 | 10) {
    const items = state.drawTreasurePool(count, currency);
    if (items.length) setReveal({ items, count, source: 'draw' });
  }
  function handleExchange(kind: TreasureKind, itemId: string) {
    const result = state.exchangeHeavenShards(kind, itemId);
    if (!result) return;
    closeSheet();
    setReveal({ items: [result], count: 1, source: 'exchange' });
  }

  return (
    <div className="hall-seek" data-local-scroll>
      <section className="gacha-altar" data-guide="market-gacha" aria-label="问剑寻宝祭坛">
        <header className="hall-stall">
          <div>
            <h3>问剑 · {formatNumber(gacha.totalDraws)} 回</h3>
            <p><CraftCueText kind="benefit">气运 +{Math.round(marketFortune(state) * 100)}%</CraftCueText></p>
          </div>
          <WishSeal />
        </header>
        <div className="gacha-up-altar" role="group" aria-label="天命定轨">
          <Calling kind="relic" />
          <Calling kind="technique" />
        </div>
        <div className="gacha-pity-grid">
          {([
            ['玄品', gacha.pityEpic, pity.epic, 'ink-meter-violet'],
            ['天品', gacha.pityMythic, pity.mythic, 'gacha-meter-gold'],
          ] as const).map(([name, current, limit, tone]) => (
            <div key={name} className="gacha-pity-card">
              <div className="gacha-pity-label num-tabular">
                <span>{name}保底 · 余 <strong>{Math.max(1, limit - current)}</strong> 抽</span>
              </div>
              <div className="ink-meter" role="progressbar" aria-label={`${name}保底`} aria-valuenow={current} aria-valuemax={limit}>
                <div className={tone} style={{ width: `${(current / limit) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="gacha-currency-switch" role="group" aria-label="以何物问剑">
          <button type="button" className="gacha-currency-pill" aria-pressed={currency === 'token'} onClick={() => setCurrency('token')}>
            <ScrollText size={14} aria-hidden />寻仙令 <small>{formatNumber(state.immortalSeekTokens)}</small>
          </button>
          <button type="button" className="gacha-currency-pill" aria-pressed={currency === 'stones'} onClick={() => setCurrency('stones')}>
            <Coins size={14} aria-hidden />灵石 <small>{formatNumber(state.spiritStones)}</small>
          </button>
        </div>
        <div className="gacha-draw-actions">
          {([1, 10] as const).map(count => {
            const main = count === (wallet >= unit * 10 ? 10 : 1);
            return (
              <button type="button" data-market-draw={count} key={count}
                className={`gacha-draw-btn ${main ? 'ink-primary' : 'ink-action'}`}
                disabled={wallet < unit * count} onClick={() => handleDraw(count)}>
                {count === 1 ? <Sparkles size={16} aria-hidden /> : <Sword size={18} aria-hidden />}
                <span className="gacha-btn-text">
                  <strong>{count === 1 ? '单抽问剑' : '十连寻宝'}</strong>
                  <small>{formatNumber(unit * count)} {money}{count === 10 && ' · 至少玄品'}</small>
                </span>
              </button>
            );
          })}
        </div>
        <button type="button" className="hall-exchange" data-ready={canExchange} onClick={() => openSheet('market:exchange')}>
          <Gift size={15} aria-hidden />碎片兑换 · <CraftCueText kind="number">{gacha.heavenShards}/{HEAVEN_EXCHANGE_COST}</CraftCueText>
        </button>
      </section>
      {upKind && <TargetPicker upKind={upKind} />}
      {sheet === 'market:exchange' && <ShardExchange handleExchange={handleExchange} />}
      {reveal && <GachaRevealModal items={reveal.items}
        heading={reveal.source === 'exchange' ? '天机换宝' : undefined}
        eyebrow={reveal.source === 'exchange' ? '天机显化' : undefined}
        drawAgainLabel={reveal.count === 10 ? '再抽十连' : '再来一抽'}
        drawAgainCost={`${formatNumber(reveal.count * unit)} ${money}`}
        canDrawAgain={wallet >= reveal.count * unit}
        onDrawAgain={reveal.source === 'draw' ? () => handleDraw(reveal.count) : undefined}
        onClose={() => setReveal(null)} />}
    </div>
  );
}
