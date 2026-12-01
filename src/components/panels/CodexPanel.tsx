import { useState } from 'react';
import { BookMarked, Eye, Link2 } from 'lucide-react';
import { CODEX_ENTRIES, CODEX_MAP, CODEX_SYNERGIES } from '../../data/codex';
import { HERBS } from '../../data/herbs';
import { CONCORD_REALM_INDEX } from '../../data/realms';
import { RELICS, TECHNIQUES } from '../../data/relicsAndTechniques';
import { towerKingAt } from '../../data/towerBestiary';
import { achievedTowerMilestone, towerChronicleCount, towerChronicleWave } from '../../engine/towerProgress';
import type { CodexEntryConfig } from '../../types/game';
import { useGameStore } from '../../store/useGameStore';
import { SceneFrame, useSceneUi } from '../layout/SceneUi';
import { InkSheet } from '../modals/InkSheet';
import { archetypeTones, herbGlyph, relicGlyph, type GlyphSpec } from '../visuals/InkGlyph';
import { ItemTile, RANK_NAMES, SheetItem } from '../visuals/ItemTile';

const VOLUMES = { herb: '百草', relic: '法宝', technique: '功法', event: '奇遇', recipe: '丹方', trial: '道果', law: '天道', upper: '上界' };
const ART_BY_CODEX = Object.fromEntries([
  ...HERBS.map((herb) => [herb.codexId, herbGlyph(herb)] as const),
  ...RELICS.map((relic) => [relic.codexId, relicGlyph(relic)] as const),
  ...TECHNIQUES.map((technique) => [technique.codexId, { kind: 'book', tone: archetypeTones[technique.archetype] }] as const),
]);

function codexGlyph(entry: CodexEntryConfig): GlyphSpec {
  return ART_BY_CODEX[entry.id] ?? (entry.category === 'recipe' ? { kind: 'bottle', tone: 'violet' } :
    entry.category === 'trial' ? { kind: 'seal', tone: 'gold' } :
    entry.category === 'law' ? { kind: 'sigil', tone: 'violet' } :
    entry.category === 'upper' ? { kind: 'heavenGate', tone: 'frost' } : { kind: 'scroll', tone: 'jade' });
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
          return <li key={wave}>
            <span className="ink-tag ink-tag-gold">第 {wave} 层</span>
            <strong> {king.name}</strong>
            <p>{king.verse}</p>
          </li>;
        })}
      </ul>
      {count > pageSize && <div className="sheet-actions">
        <button className="ink-action" disabled={offset === 0} onClick={() => setOffset(offset - pageSize)}>较近</button>
        <button className="ink-action" disabled={end <= pageSize} onClick={() => setOffset(offset + pageSize)}>更早</button>
      </div>}
    </InkSheet>
  );
}

export function CodexPanel() {
  const discovered = useGameStore((s) => s.discoveredCodex);
  const showUpper = useGameStore((s) => s.ascensionCount > 0);
  const showLaws = useGameStore((s) => s.realmIndex >= CONCORD_REALM_INDEX || s.learnedLaws.length > 0);
  const { sheet, openSheet } = useSceneUi();
  const discoveredSet = new Set(discovered);
  const [volume, setVolume] = useState<CodexEntryConfig['category']>('herb');
  const [showMissing, setShowMissing] = useState(false);

  const volumes = Object.entries(VOLUMES).filter(([id]) => (id !== 'law' || showLaws) && (id !== 'upper' || showUpper));
  const allEntries = CODEX_ENTRIES.filter((entry) => entry.category === volume);
  const discoveredEntries = allEntries.filter((entry) => discoveredSet.has(entry.id));
  const missingEntries = allEntries.filter((entry) => !discoveredSet.has(entry.id));
  // Show discovered first; reveal missing entries if none discovered yet in this volume or toggled open
  const entries = (showMissing || discoveredEntries.length === 0)
    ? [...discoveredEntries, ...missingEntries]
    : discoveredEntries;

  const selected = sheet?.startsWith('codex:entry:') ? CODEX_MAP[sheet.slice('codex:entry:'.length)] : undefined;
  const known = selected && discoveredSet.has(selected.id);
  const synergies = CODEX_SYNERGIES.filter((link) => link.requiredCodexIds.every((id) => discoveredSet.has(id))).length;

  return (
    <SceneFrame variant="codex" title="万象仙录" status={<span className="ink-tag num-tabular">{discovered.length}/{CODEX_ENTRIES.length}</span>}
      tools={<>
        {missingEntries.length > 0 && discoveredEntries.length > 0 && (
          <button type="button" className="ink-action" aria-pressed={showMissing} onClick={() => setShowMissing((v) => !v)}>
            <Eye size={14} aria-hidden="true" />{showMissing ? '收起未录' : `未录 (${missingEntries.length})`}
          </button>
        )}
        <button className="ink-action" onClick={() => openSheet('codex:synergies')}><Link2 size={15} aria-hidden="true" />羁绊 {synergies}/{CODEX_SYNERGIES.length}</button>
        <button className="ink-action" onClick={() => openSheet('codex:tower-kings')}><BookMarked size={15} aria-hidden="true" />妖王录</button>
      </>}>
      <div className="codex-stage" data-guide="codex-collection">
        <div className="codex-volumes" role="group" aria-label="图鉴分卷">
          {volumes.map(([id, title]) => (
            <button key={id} className="ink-action" aria-pressed={id === volume}
              onClick={() => setVolume(id as CodexEntryConfig['category'])}>{title}</button>
          ))}
        </div>
        <div key={volume} className="tile-grid scene-library" data-local-scroll aria-label={VOLUMES[volume]}>
          {entries.map((entry) => {
            const unlocked = discoveredSet.has(entry.id);
            return <ItemTile key={entry.id} name={entry.name} glyph={codexGlyph(entry)} rank={entry.rarity}
              marked={unlocked ? 'active' : 'locked'} badge={unlocked ? '✓' : undefined} onClick={() => openSheet(`codex:entry:${entry.id}`)} />;
          })}
        </div>
      </div>

      {sheet && selected && <InkSheet id={sheet} title={selected.name} eyebrow={`${RANK_NAMES[selected.rarity]} · ${known ? '已收录' : '未收录'}`}>
        <SheetItem glyph={codexGlyph(selected)}><p>{known ? selected.description : selected.acquisition ?? '有缘可遇。'}</p></SheetItem>
        {known && selected.acquisition && <p>出处 · {selected.acquisition}</p>}
      </InkSheet>}

      {sheet === 'codex:synergies' && <InkSheet id="codex:synergies" title="图鉴羁绊" eyebrow={`已激活 ${synergies} 组`}>
        <p>每收录一条，暴伤 +0.04，跨世保留。</p>
        <ul className="sheet-list">
          {CODEX_SYNERGIES.map((link) => (
            <li key={link.id}>
              <strong>{link.name}</strong>
              <p>{link.description}</p>
              <div className="ink-tags mt-1">
                {link.requiredCodexIds.map((id) => (
                  <span className={`ink-tag ${discoveredSet.has(id) ? '' : 'ink-tag-gold'}`} key={id}>
                    {discoveredSet.has(id) ? '✓' : '○'} {CODEX_MAP[id]?.name}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </InkSheet>}

      {sheet === 'codex:tower-kings' && <TowerChronicles />}
    </SceneFrame>
  );
}
