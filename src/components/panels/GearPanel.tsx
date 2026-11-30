import { BookOpen, Gem, Sparkles, Sword, Zap } from 'lucide-react';
import { INSCRIPTION_MAP, REFINING_TIER_MAP } from '../../data/refining';
import { RELICS, TECHNIQUES } from '../../data/relicsAndTechniques';
import { ARCHETYPE_LABEL } from '../../data/roguelike';
import { evaluateGameCave } from '../../engine/caveGrid';
import { computeDerivedStats } from '../../engine/modifierEngine';
import { canLearnTechnique, MAX_RELIC_LEVEL, relicSpiritLevel } from '../../engine/progressionEngine';
import { relicSlots, techniqueSlots } from '../../engine/trialEngine';
import { useGameStore } from '../../store/useGameStore';
import { CombatLedger } from '../layout/CombatLedger';

const RARITY_LABELS = { rare: '灵品', epic: '玄品', mythic: '天品' };

function RelicSpiritRing({ name, exp, rarity }: { name: string; exp: number; rarity: keyof typeof RARITY_LABELS }) {
  const level = relicSpiritLevel(exp);
  const percent = level >= MAX_RELIC_LEVEL ? 100 : (exp - level ** 2 * 25) / ((2 * level + 1) * 25) * 100;
  return (
    <div className="relic-spirit-ring" data-rarity={rarity} role="progressbar" aria-label={`${name}器灵温养`}
      aria-valuenow={Math.floor(percent)} aria-valuetext={`器灵 ${level} 阶，灵性 ${Math.floor(exp)}`}>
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
  const cave = evaluateGameCave(state);
  const relicLimit = relicSlots(state);
  const techniqueLimit = techniqueSlots(state);
  const stats = computeDerivedStats(state, cave);
  const techniques = [...TECHNIQUES].sort((a, b) => Number(canLearnTechnique(state, b)) - Number(canLearnTechnique(state, a)) ||
    (a.minRealmIndex ?? 4) - (b.minRealmIndex ?? 4));
  const owned = RELICS.filter((relic) => state.ownedRelics.includes(relic.id));
  const missing = RELICS.filter((relic) => !state.ownedRelics.includes(relic.id));
  const canEquipRelic = state.equippedRelics.length < relicLimit;
  const canEquipTechnique = state.equippedTechniques.length < techniqueLimit;
  return (
    <section className="space-y-4">
      <header className="ink-panel rounded-xl p-4 panel-heading">
        <div><h2><Sword size={19} aria-hidden="true" /> 藏剑道法</h2><p className="ink-intent">穿戴法宝，运转所学功法。</p></div>
        <span className="ink-tag"><Gem size={14} aria-hidden="true" /> 剑池 {cave.swordPoolCount} 座</span>
      </header>
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <section className="ink-panel rounded-xl p-4 space-y-3">
          <div className="panel-heading">
            <h3 className="gear-heading"><Sparkles size={17} aria-hidden="true" /> 本命法宝</h3>
            <span className="ink-tag num-tabular">穿戴 {state.equippedRelics.length}/{relicLimit}</span>
          </div>
          {owned.map((relic, index) => {
            const equipped = state.equippedRelics.includes(relic.id);
            const exp = state.relicSpiritExp[relic.id] ?? 0;
            const level = relicSpiritLevel(exp);
            const inscription = state.relicInscriptions[relic.id];
            return (
              <article key={relic.id} className={`gear-card ${!equipped && canEquipRelic ? 'glow-jade-action' : ''}`} data-equipped={equipped}>
                <div className="gear-relic-main">
                  <RelicSpiritRing name={relic.name} exp={exp} rarity={relic.rarity} />
                  <div className="gear-card-name">
                    <strong>{relic.name}</strong>
                    <div className="ink-tags">
                      <span className="ink-tag">{RARITY_LABELS[relic.rarity]}</span>
                      {inscription && <span className="ink-tag ink-tag-violet" title={REFINING_TIER_MAP[inscription.tierId].name}>
                        <Zap size={14} aria-hidden="true" /> {INSCRIPTION_MAP[inscription.id].name}
                      </span>}
                    </div>
                  </div>
                  <button onClick={() => state.toggleEquipRelic(relic.id)} aria-pressed={equipped}
                    disabled={!equipped && !canEquipRelic} className="ink-action">
                    {equipped ? '卸下' : '穿戴'}
                  </button>
                </div>
                <details className="folded-detail" onToggle={(event) => {
                  if (event.currentTarget.open) state.inspectRelic(relic.id);
                }}>
                  <summary data-guide={index === 0 ? 'gear-inspect' : undefined}>{relic.name} · 法宝详情</summary>
                  <p>{relic.description}</p>
                  <p>灵性 {Math.floor(exp)}{level < MAX_RELIC_LEVEL ? ` / ${(level + 1) ** 2 * 25} 进阶` : ' · 器灵圆满'}</p>
                  <p>装备后可由庚金剑池持续温养。</p>
                  {inscription && <p>{INSCRIPTION_MAP[inscription.id].description} · {REFINING_TIER_MAP[inscription.tierId].name}</p>}
                </details>
              </article>
            );
          })}
          <details className="folded-detail">
            <summary>查找尚未收集的法宝 · {missing.length} 件</summary>
            <ul className="gear-collection">
              {missing.map((relic) => <li key={relic.id}><details>
                <summary><strong>{relic.name}</strong>
                  <span>{relic.acquisition ?? (relic.sweepMinWave ? `拓印 ${relic.sweepMinWave} 层扫荡` : `第 ${relic.dropWave} 层掉落`)}</span></summary>
                <p>{relic.description}</p>
              </details></li>)}
            </ul>
          </details>
        </section>
        <section className="ink-panel rounded-xl p-4 space-y-3">
          <div className="panel-heading">
            <h3 className="gear-heading"><BookOpen size={17} aria-hidden="true" /> 藏经阁</h3>
            <span className="ink-tag num-tabular">运转 {state.equippedTechniques.length}/{techniqueLimit}</span>
          </div>
          {techniques.map((technique) => {
            const unlocked = state.unlockedTechniques.includes(technique.id);
            const equipped = state.equippedTechniques.includes(technique.id);
            const canLearn = canLearnTechnique(state, technique);
            const realmLocked = state.realmIndex < (technique.minRealmIndex ?? 4);
            return (
              <article key={technique.id} data-equipped={equipped} className={`gear-card ${canLearn ? 'glow-jade-action' : ''}`}>
                <div className="gear-technique-main">
                  <div className="gear-card-name">
                    <strong>{technique.name}</strong>
                    <span className="ink-tag">{ARCHETYPE_LABEL[technique.archetype]}</span>
                  </div>
                  <button data-guide={`gear-technique-${technique.id}`} className="ink-action"
                    aria-pressed={unlocked ? equipped : undefined}
                    onClick={() => unlocked ? state.toggleEquipTechnique(technique.id) : state.unlockTechnique(technique.id)}
                    disabled={unlocked ? !equipped && !canEquipTechnique : !canLearn}>
                    {equipped ? '卸下' : unlocked ? '运转此功' : realmLocked ? '金丹解锁' :
                      state.bestTowerWave < (technique.unlockWave ?? 0) ? `需破第 ${technique.unlockWave} 层` : `参悟 · ${technique.unlockCostStones} 灵石`}
                  </button>
                </div>
                <details className="folded-detail"><summary>功法效果</summary><p>{technique.description}</p></details>
              </article>
            );
          })}
        </section>
      </div>
      <CombatLedger stats={stats} />
    </section>
  );
}
