import { REFORGE_AFFIXES, REFORGE_GRADES, TECHNIQUE_COMBOS, activeTechniqueCombos, affixValue, type RelicAffixes } from '../../data/gearDepth';
import { reforgeCost } from '../../engine/gearDepthEngine';
import { useState } from 'react';
import { BookOpen, Eye, Gem, Plus, ScrollText, Sword, Zap } from 'lucide-react';
import { MAX_ITEM_STARS, TECHNIQUE_TREASURE_RARITIES } from '../../data/gacha';
import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../../data/refining';
import { RELICS, RELIC_MAP, TECHNIQUES, TECHNIQUE_MAP } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { itemStarMultiplier } from '../../engine/attributeEngine';
import { evaluateGameCave } from '../../engine/caveGrid';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { canLearnTechnique, MAX_RELIC_LEVEL, relicSpiritLevel } from '../../engine/progressionEngine';
import { relicSlots, techniqueSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { formatNumber } from '../../utils/format';
import { TermText } from '../glossary/TermText';
import { CombatLedger } from '../layout/CombatLedger';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, relicGlyph } from '../visuals/InkGlyph';
import { ItemStars, ItemTile, RANK_NAMES, SheetItem } from '../visuals/ItemTile';

function StarPowerBanner({ stars }: { stars: number }) {
  const current = Math.max(1, Math.min(MAX_ITEM_STARS, stars));
  const bonusPct = Math.round((itemStarMultiplier(current) - 1) * 100);
  return (
    <div className="star-power-card" data-max={current >= MAX_ITEM_STARS ? 'true' : undefined}>
      <div className="star-power-head">
        <ItemStars stars={current} max={MAX_ITEM_STARS} />
        <strong className="num-tabular">{bonusPct > 0 ? `效能 +${bonusPct}%` : '一星初成'}</strong>
      </div>
      <p>{current < MAX_ITEM_STARS ? '问剑寻宝重复获取可升星。' : '已满五星，重复化为天机碎片。'}</p>
    </div>
  );
}

function RelicSpiritRing({ name, exp, rarity }: { name: string; exp: number; rarity: keyof typeof RANK_NAMES }) {
  const level = relicSpiritLevel(exp);
  const percent = level >= MAX_RELIC_LEVEL ? 100 : (exp - level ** 2 * 25) / ((2 * level + 1) * 25) * 100;
  return (
    <div className="relic-spirit-ring" data-rarity={rarity} role="progressbar" aria-label={`${name}器灵`}
      aria-valuenow={Math.floor(percent)} aria-valuetext={`器灵 ${level} 阶`}>
      <svg viewBox="0 0 58 58" aria-hidden="true">
        <circle cx="29" cy="29" r="26" pathLength="100" className="relic-ring-stars" />
        <circle cx="29" cy="29" r="20" className="relic-ring-track" />
        <circle cx="29" cy="29" r="20" pathLength="100" transform="rotate(-90 29 29)" strokeDasharray={`${percent} 100`} className="relic-ring-fill" />
      </svg>
      <span>{level}<small>阶</small></span>
    </div>
  );
}

export function GearPanel() {
  const state = useGameStore();
  const { sheet, guide, openSheet, closeSheet } = useSceneUi();
  const [tab, setTab] = useState<'relic' | 'technique'>('relic');
  const [showUnobtained, setShowUnobtained] = useState(false);
  const cave = evaluateGameCave(state);
  const stats = computeDerivedStats(state, cave);
  const relicLimit = relicSlots(state);
  const techniqueLimit = techniqueSlots(state);
  const inspectId = state.equippedRelics[0] ?? state.ownedRelics[0];
  const library = guide?.anchor === 'gear-inspect' ? 'relic' : tab;
  const combos = activeTechniqueCombos(state.equippedTechniques);
  const selectedCombo = TECHNIQUE_COMBOS.find(({ id }) => sheet === `gear:combo:${id}`);
  const relic = sheet?.startsWith('gear:relic:') ? RELIC_MAP[sheet.slice('gear:relic:'.length)] : undefined;
  const pendingRoll = state.pendingRelicRoll;
  const comparison = relic && pendingRoll?.relicId === relic.id ? pendingRoll.affixes : null;
  const reforgePrice = relic ? reforgeCost(relic.id) : null;
  const canReforge = reforgePrice && state.spirit >= reforgePrice.spirit && state.spiritStones >= reforgePrice.stones;
  const technique = sheet?.startsWith('gear:technique:') ? TECHNIQUE_MAP[sheet.slice('gear:technique:'.length)] : undefined;

  // Prioritize owned & currently learnable items; hide distant locked items unless toggled
  const sortedRelics = [...RELICS].sort((a, b) => Number(state.ownedRelics.includes(b.id)) - Number(state.ownedRelics.includes(a.id)));
  const visibleRelics = showUnobtained
    ? sortedRelics
    : sortedRelics.filter((item) => state.ownedRelics.includes(item.id) || (item.dropWave !== undefined && item.dropWave <= state.bestTowerWave + 10));
  const hiddenRelicCount = sortedRelics.length - visibleRelics.length;

  const sortedTechniques = [...TECHNIQUES].sort((a, b) => Number(canLearnTechnique(state, b)) - Number(canLearnTechnique(state, a)) ||
    Number(state.unlockedTechniques.includes(b.id)) - Number(state.unlockedTechniques.includes(a.id)));
  const visibleTechniques = showUnobtained
    ? sortedTechniques
    : sortedTechniques.filter((item) =>
      state.unlockedTechniques.includes(item.id) ||
      canLearnTechnique(state, item) ||
      (!item.treasureOnly && (item.minRealmIndex ?? 2) <= state.realmIndex + 1),
    );
  const hiddenTechCount = sortedTechniques.length - visibleTechniques.length;

  function inspect(id: string) {
    state.inspectRelic(id);
    openSheet(`gear:relic:${id}`);
  }

  const owned = relic && state.ownedRelics.includes(relic.id);
  const equippedRelic = relic && state.equippedRelics.includes(relic.id);
  const relicStars = relic ? (state.relicStars[relic.id] ?? 1) : 1;
  const exp = relic ? state.relicSpiritExp[relic.id] ?? 0 : 0;
  const level = relicSpiritLevel(exp);
  const inscription = relic && state.relicInscriptions[relic.id];
  const learned = technique && state.unlockedTechniques.includes(technique.id);
  const equippedTechnique = technique && state.equippedTechniques.includes(technique.id);
  const techStars = technique ? (state.techniqueStars[technique.id] ?? 1) : 1;
  const techRank = technique ? TECHNIQUE_TREASURE_RARITIES[technique.id] : undefined;
  const canLearn = !!technique && canLearnTechnique(state, technique);
  const canRun = equippedTechnique || state.equippedTechniques.length < techniqueLimit;
  const hiddenCount = library === 'relic' ? hiddenRelicCount : hiddenTechCount;

  return (
    <SceneFrame variant="gear" title="藏剑阁" status={<>
      <span className="ink-tag num-tabular"><Gem size={13} aria-hidden="true" />{formatNumber(state.spiritStones)}</span>
      <span className="ink-tag num-tabular">剑池 {cave.swordPoolCount}</span>
    </>} tools={<>
      {pendingRoll && <button className="ink-action" onClick={() => openSheet(`gear:relic:${pendingRoll.relicId}`)}>待定洗练</button>}
      {hiddenCount > 0 && (
        <button type="button" className="ink-action" aria-pressed={showUnobtained} onClick={() => setShowUnobtained((v) => !v)}>
          <Eye size={14} aria-hidden="true" />{showUnobtained ? '仅看已得' : `未得 (${hiddenCount})`}
        </button>
      )}
      <button className="ink-action" onClick={() => openSheet('gear:ledger')}><ScrollText size={15} aria-hidden="true" />战力明细</button>
    </>}>
      <div className={`gear-stage ${combos.length ? 'has-combos' : ''}`}>
        {combos.length > 0 && <div className="v5-combo-dock" role="group" aria-label="运转中的合击">
          {combos.map((combo) => <ItemTile key={combo.id} name={combo.name} short={combo.name.slice(0, 4)} rank="epic"
            glyph={{ kind: 'sigil', tone: 'jade' }} badge="合击" marked="active" onClick={() => openSheet(`gear:combo:${combo.id}`)} />)}
        </div>}
        <div className="loadout-rack" aria-label="当前装配">
          <div className="loadout-group" aria-label="法宝槽">
            {Array.from({ length: relicLimit }, (_, index) => {
              const item = RELIC_MAP[state.equippedRelics[index]];
              return item ? <ItemTile key={index} name={item.name} glyph={relicGlyph(item)} rank={item.rarity} marked="active"
                stars={state.relicStars[item.id] ?? 1}
                badge={state.relicInscriptions[item.id] ? <Zap size={13} aria-label="天劫铭文" /> : undefined}
                data-guide={index === 0 ? 'gear-inspect' : undefined} onClick={() => inspect(item.id)} /> :
                <button key={index} className="empty-slot" aria-label={`空法宝槽 ${index + 1}`} onClick={() => setTab('relic')}><Plus size={20} aria-hidden="true" /></button>;
            })}
          </div>
          <div className="loadout-group" aria-label="功法槽">
            {Array.from({ length: techniqueLimit }, (_, index) => {
              const item = TECHNIQUE_MAP[state.equippedTechniques[index]];
              return item ? <ItemTile key={index} name={item.name} glyph={{ kind: 'book', tone: archetypeTones[item.archetype] }}
                rank={TECHNIQUE_TREASURE_RARITIES[item.id]} stars={state.techniqueStars[item.id] ?? 1}
                marked="active" onClick={() => openSheet(`gear:technique:${item.id}`)} /> :
                <button key={index} className="empty-slot" aria-label={`空功法槽 ${index + 1}`} onClick={() => setTab('technique')}><Plus size={20} aria-hidden="true" /></button>;
            })}
          </div>
        </div>
        <div className="scene-tool-row" role="group" aria-label="藏剑藏经">
          <button className="ink-action" aria-pressed={library === 'relic'} onClick={() => setTab('relic')}><Sword size={14} aria-hidden="true" />法宝</button>
          <button className="ink-action" aria-pressed={library === 'technique'} onClick={() => setTab('technique')}><BookOpen size={14} aria-hidden="true" />功法</button>
        </div>
        <div className="tile-grid scene-library" data-local-scroll aria-label={library === 'relic' ? '法宝图录' : '功法图录'}>
          {library === 'relic' ? visibleRelics.map((item) => {
            const has = state.ownedRelics.includes(item.id);
            const active = state.equippedRelics.includes(item.id);
            return <ItemTile key={item.id} name={item.name} glyph={relicGlyph(item)} rank={item.rarity}
              stars={has ? (state.relicStars[item.id] ?? 1) : undefined}
              marked={active ? 'active' : has ? state.equippedRelics.length < relicLimit ? 'ready' : undefined : 'locked'}
              badge={has ? `阶${relicSpiritLevel(state.relicSpiritExp[item.id] ?? 0)}` : undefined}
              data-guide={!state.equippedRelics.length && item.id === inspectId ? 'gear-inspect' : undefined} onClick={() => inspect(item.id)} />;
          }) : visibleTechniques.map((item) => {
            const active = state.equippedTechniques.includes(item.id);
            const ready = canLearnTechnique(state, item);
            const has = state.unlockedTechniques.includes(item.id);
            return <ItemTile key={item.id} name={item.name} glyph={{ kind: 'book', tone: archetypeTones[item.archetype] }}
              rank={TECHNIQUE_TREASURE_RARITIES[item.id]} stars={has ? (state.techniqueStars[item.id] ?? 1) : undefined}
              marked={active ? 'active' : ready ? 'ready' : has ? undefined : 'locked'}
              badge={active ? '运转' : ready ? '可悟' : undefined} onClick={() => openSheet(`gear:technique:${item.id}`)} />;
          })}
        </div>
      </div>

      {sheet && selectedCombo && <InkSheet id={sheet} title={selectedCombo.name} eyebrow="功法合击">
        <p>{selectedCombo.effect}</p>
        <p>{selectedCombo.pair.map((id) => TECHNIQUE_MAP[id].name).join(' · ')}</p>
      </InkSheet>}
      {sheet && relic && <InkSheet id={sheet} title={relic.name} eyebrow={`${RANK_NAMES[relic.rarity]} · ${ARCHETYPE_LABEL[relic.archetype]}`}>
        <SheetItem glyph={relicGlyph(relic)}><p><TermText text={relic.description} /></p></SheetItem>
        {owned ? <>
          <StarPowerBanner stars={relicStars} />
          <div className="relic-detail-level">
            <RelicSpiritRing name={relic.name} exp={exp} rarity={relic.rarity} />
            <span>灵性 {Math.floor(exp)}{level < MAX_RELIC_LEVEL ? ` / ${(level + 1) ** 2 * 25}` : ' · 圆满'}</span>
          </div>
          {comparison ? (
            <>
              <div className="reforge-v5-comparison">
                <AffixStrip title="原副词条" affixes={state.relicAffixes[relic.id]} />
                <AffixStrip title="新副词条" affixes={comparison} />
              </div>
              <div className="sheet-actions">
                <button className="ink-action" onClick={() => state.settleRelicReforge(false)}>保留原词条</button>
                <button className="ink-primary" onClick={() => state.settleRelicReforge(true)}>换用新词条</button>
              </div>
            </>
          ) : (
            <>
              <AffixStrip title="副词条" affixes={state.relicAffixes[relic.id]} />
              <div className="sheet-actions">
                <button className="ink-action" disabled={!canReforge || !!pendingRoll}
                  onClick={() => state.rollRelicReforge(relic.id)}>洗练 · {reforgePrice?.stones} 灵石 / {reforgePrice?.spirit} 神识</button>
                {state.reforgeStones > 0 && <button className="ink-action" disabled={!canReforge || !!pendingRoll}
                  onClick={() => state.rollRelicReforge(relic.id, true)}>加用洗练石 · {state.reforgeStones}</button>}
              </div>
            </>
          )}
          {inscription && <div className="sheet-inscription">
            <strong><Zap size={15} aria-hidden="true" />{INSCRIPTION_MAP[inscription.id].name} · {REFINING_TIER_MAP[inscription.tierId].name}</strong>
            <p><TermText text={INSCRIPTION_MAP[inscription.id].description} /></p>
          </div>}
          <div className="sheet-actions">
            <button className="ink-primary" disabled={!equippedRelic && state.equippedRelics.length >= relicLimit}
              onClick={() => state.toggleEquipRelic(relic.id)}>{equippedRelic ? '卸下' : '穿戴'}</button>
            {!equippedRelic && state.equippedRelics.length >= relicLimit && <span>法宝槽已满</span>}
          </div>
        </> : <p>{relic.acquisition ?? (relic.sweepMinWave ? `拓印 ${relic.sweepMinWave} 层扫荡` : `第 ${relic.dropWave} 层掉落`)}</p>}
      </InkSheet>}

      {sheet && technique && <InkSheet id={sheet} title={technique.name}
        eyebrow={`${techRank ? `${RANK_NAMES[techRank]} · ` : ''}${ARCHETYPE_LABEL[technique.archetype]}`}>
        <SheetItem glyph={{ kind: 'book', tone: archetypeTones[technique.archetype] }}><p><TermText text={technique.description} /></p></SheetItem>
        {learned ? <StarPowerBanner stars={techStars} /> : <dl className="sheet-metrics">
          <div><dt>获取</dt><dd>{technique.treasureOnly ? '问剑寻宝' : `${technique.unlockCostStones} 灵石`}</dd></div>
          {technique.unlockWave && <div><dt>塔层</dt><dd>{technique.unlockWave} 层</dd></div>}
        </dl>}
        <div className="sheet-actions">
          <button data-guide={`gear-technique-${technique.id}`} className="ink-primary"
            disabled={learned ? !canRun : !canLearn}
            onClick={() => {
              if (learned) state.toggleEquipTechnique(technique.id);
              else state.unlockTechnique(technique.id);
              if (guide?.anchor === `gear-technique-${technique.id}` && useGameStore.getState().equippedTechniques.includes(technique.id)) closeSheet();
            }}>
            {learned ? equippedTechnique ? '卸下' : '运转' : technique.treasureOnly ? '问剑寻宝获取' : `参悟 · ${technique.unlockCostStones} 灵石`}
          </button>
          {learned && !canRun && <span>功法槽已满</span>}
        </div>
      </InkSheet>}

      {sheet === 'gear:ledger' && <InkSheet id="gear:ledger" title="战力明细"><CombatLedger stats={stats} /></InkSheet>}
    </SceneFrame>
  );
}

function AffixStrip({ title, affixes }: { title: string; affixes: RelicAffixes | undefined }) {
  return <section className="reforge-v5-strip">
    <h3>{title}</h3>
    {affixes ? <ul className="sheet-list">
      {affixes.map((affix) => {
        const rule = REFORGE_AFFIXES[affix.id];
        const grade = REFORGE_GRADES[affix.grade];
        const value = affixValue(affix);
        return <li key={affix.id} data-grade={affix.grade}><strong>{grade.name} · {rule.name}</strong>
          <span>{rule.effect} +{value < 1 ? `${(value * 100).toFixed(1)}%` : value.toFixed(0)}</span></li>;
      })}
    </ul> : <p>尚无副词条</p>}
  </section>;
}
