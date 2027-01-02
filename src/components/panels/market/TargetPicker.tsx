import { useState } from 'react';
import { X } from 'lucide-react';
import { TECHNIQUE_TREASURE_RARITIES, TREASURE_UP_RATE } from '../../../data/gacha';
import { RELIC_MAP, TECHNIQUE_MAP } from '../../../data/relicsAndTechniques';
import { equipmentTraining } from '../../../engine/equipmentCollection';
import { treasureUpStatus } from '../../../engine/gachaEngine';
import { useWorldStore } from '../../../store/worldStore';
import type { TreasureKind } from '../../../types/market';
import { useSceneUi } from '../../layout/SceneUi';
import { Action, JadeControl, SilkScroll } from '../../system';
import { CraftCueText } from '../crafts/CraftCueText';
import { archetypeTones, relicGlyph } from '../../visuals/InkGlyph';
import { ItemTile, RANK_NAMES } from '../../visuals/ItemTile';

type UpRarityFilter = 'all' | 'mythic' | 'epic' | 'rare' | 'common';
export const UP_LABEL = { relic: '法宝', technique: '功法' } as const;
const UP_RARITY_ORDER = { mythic: 3, epic: 2, rare: 1, common: 0 } as const;
const UP_RARITY_FILTERS: ReadonlyArray<{ id: UpRarityFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'mythic', label: '天品' },
  { id: 'epic', label: '玄品' },
  { id: 'rare', label: '灵品' },
  { id: 'common', label: '凡品' },
];

export function TargetPicker({ upKind }: { upKind: TreasureKind }) {
  const state = useWorldStore();
  const { closeSheet } = useSceneUi();
  const upTarget = treasureUpStatus(state, upKind);
  const [upRarityFilter, setUpRarityFilter] = useState<UpRarityFilter>('all');
  const [upQuery, setUpQuery] = useState('');
  const rawIds = upKind === 'relic' ? state.historicalRelics : state.historicalTechniques;
  const ownedSet = new Set(upKind === 'relic' ? state.ownedRelics : state.unlockedTechniques);
  const query = upQuery.trim();
  const entries = rawIds
    .map((id) => {
      const relic = upKind === 'relic' ? RELIC_MAP[id] : undefined;
      const item = relic ?? TECHNIQUE_MAP[id];
      const rarity = relic?.rarity ?? TECHNIQUE_TREASURE_RARITIES[id] ?? 'common';
      return { id, relic, item, rarity };
    })
    .filter(({ item, rarity }) => {
      if (!item) return false;
      if (upRarityFilter !== 'all' && rarity !== upRarityFilter) return false;
      if (query && !item.name.includes(query)) return false;
      return true;
    })
    .sort((a, b) =>
      Number(b.id === upTarget?.itemId) - Number(a.id === upTarget?.itemId) ||
      UP_RARITY_ORDER[b.rarity] - UP_RARITY_ORDER[a.rarity] ||
      a.item.name.localeCompare(b.item.name, 'zh-Hans-CN'),
    );

  return (
    <SilkScroll
      sheetId={`market:up:${upKind}`}
      title={`${UP_LABEL[upKind]} · 天命定轨`}
      eyebrow={`前世器谱 · 共 ${rawIds.length} 录`}
      wide
      onClose={closeSheet}
    >
      <div data-ui="v16" data-scene="market" className="wd-t2" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--wd-space-12)' }}>
        <p className="up-picker-rule">
          同阶 <CraftCueText kind="number">{Math.round(TREASURE_UP_RATE * 100)}%</CraftCueText> 应召。若错过，<CraftCueText kind="benefit">下次同阶必得</CraftCueText>。
          <CraftCueText kind="risk">更换或清空后重计</CraftCueText>。旧物保留星阶与淬锋。
        </p>

        {upTarget && (
          <div className="up-current-bar">
            <div className="up-current-info">
              <span className="ink-tag ink-tag-gold">{RANK_NAMES[upTarget.rarity]}</span>
              <strong>当前定轨：{upTarget.name}</strong>
              <small>{upTarget.missed ? '下次同阶必中' : '同阶至多两次'}</small>
            </div>
            <Action
              tone="secondary"
              size="compact"
              icon={<X size={14} aria-hidden="true" />}
              verb="清空定轨"
              onIntent={() => { if (state.setTreasureUp(upKind, null)) closeSheet(); }}
            />
          </div>
        )}

        <JadeControl
          kind="single"
          label="按品阶筛选"
          value={upRarityFilter}
          options={UP_RARITY_FILTERS.map((f) => ({ value: f.id, label: f.label }))}
          onDraft={setUpRarityFilter}
        />

        <JadeControl
          kind="text"
          inputType="search"
          label={`按名称筛选${UP_LABEL[upKind]}`}
          placeholder={`搜${UP_LABEL[upKind]}名…`}
          value={upQuery}
          onDraft={setUpQuery}
        />

        {rawIds.length === 0 ? (
          <p className="bag-empty">前世器谱尚空，历练所得{UP_LABEL[upKind]}将永久入谱并可在此定轨。</p>
        ) : entries.length === 0 ? (
          <p className="bag-empty">此间未见所寻{UP_LABEL[upKind]}。</p>
        ) : (
          <div className="tile-grid">
            {entries.map(({ id, relic, item, rarity }) => {
              const picked = upTarget?.itemId === id;
              const training = equipmentTraining(state, upKind, id);
              const inCurrentLife = ownedSet.has(id);
              const isPhantom = upKind === 'relic' && state.phantomRelicIds.includes(id);
              return (
                <ItemTile
                  key={id}
                  data-market-target={id}
                  name={item.name}
                  rank={rarity}
                  stars={training.stars}
                  phantom={isPhantom}
                  glyph={relic ? relicGlyph(relic) : { kind: 'book', tone: archetypeTones[item.archetype] }}
                  aria-pressed={picked}
                  badge={picked ? '定轨中' : isPhantom ? '可破影' : !inCurrentLife ? '可召回' : training.refinement > 0 ? `+${training.refinement}` : undefined}
                  onClick={() => { if (state.setTreasureUp(upKind, id)) closeSheet(); }}
                />
              );
            })}
          </div>
        )}
      </div>
    </SilkScroll>
  );
}
